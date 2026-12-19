// Eventos macro de `events/{fomc,cpi,nfp}.csv` (RF-04 · RN-13 · Spec §7.1): baja las páginas del Fed y del BLS con
// caché en `data/raw/eventos/`, arma las filas `date_utc,event,source_url`, valida y solo entonces escribe el archivo.
// Si no baja o no valida, el archivo del repo queda intacto (es el respaldo a mano, RF-04 S4) y se valida él: si sirve,
// la orden sigue con un aviso; si no, falla nombrando el archivo y los años que faltan.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pedirConReintentos, USER_AGENT, type Dormir } from '../datos/http.ts'
import type { Resultado } from '../prereg.ts'
import { leerBls, PREFIJO_BLS, type EventoBls } from './bls.ts'
import { leerFed, type FilaEvento } from './fed.ts'

export type Evento = 'fomc' | 'cpi' | 'nfp'
export const EVENTOS: readonly Evento[] = ['fomc', 'cpi', 'nfp']

export const ENCABEZADO_EVENTOS = 'date_utc,event,source_url'
/** Años que el backtest necesita (RN-24: diseño desde 2005, prueba hasta 2026). */
export const ANIO_INICIO = 2005
export const ANIO_FIN = 2026
/** Filas mínimas por año: el Fed tiene 8 reuniones programadas; el BLS puede mover publicaciones (RF-04 S7). */
const MINIMO_POR_ANIO: Record<Evento, number> = { fomc: 8, cpi: 1, nfp: 1 }
const DOMINIO: Record<Evento, string> = {
  fomc: 'https://www.federalreserve.gov/',
  cpi: 'https://www.bls.gov/',
  nfp: 'https://www.bls.gov/',
}

const FED = 'https://www.federalreserve.gov/monetarypolicy/'
export const URL_CALENDARIO_FED = `${FED}fomccalendars.htm`
export const urlHistoricoFed = (anio: number): string => `${FED}fomchistorical${anio}.htm`
/** Calendario vigente y archivo de publicaciones del BLS (Spec §7.1: `cpi.htm`, `empsit.htm` y archivo). */
export const urlCalendarioBls = (e: EventoBls): string => `https://www.bls.gov/schedule/news_release/${PREFIJO_BLS[e]}.htm`
export const urlArchivoBls = (e: EventoBls): string => `https://www.bls.gov/bls/news-release/${PREFIJO_BLS[e]}.htm`

export const archivoEventos = (evento: Evento): string => `events/${evento}.csv`

export interface OpcionesPagina {
  raiz: string
  url: string
  fetch: typeof fetch
  sleep: Dormir
  /** Nombre en la caché; por defecto, el último tramo de la URL. */
  nombre?: string
}

/** Texto de una página: de `data/raw/eventos/<nombre>` si ya está; si no, la pide una vez y la guarda ahí. */
export async function paginaEnCache(o: OpcionesPagina): Promise<string> {
  const nombre = o.nombre ?? new URL(o.url).pathname.split('/').filter((t) => t !== '').pop() ?? 'pagina.htm'
  const ruta = join(o.raiz, 'data', 'raw', 'eventos', nombre)
  if (existsSync(ruta)) return readFileSync(ruta, 'utf8')
  const r = await pedirConReintentos(o.url, { fetch: o.fetch, sleep: o.sleep }, { headers: { 'User-Agent': USER_AGENT } })
  const html = await r.text()
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, html)
  return html
}

/** Valida un archivo de eventos; lanza un Error con el motivo (y los años que faltan, si faltan). */
export function validarEventos(evento: Evento, csv: string): void {
  const nombre = `${evento}.csv`
  const lineas = csv.split('\n').map((l) => l.replace(/\r$/, ''))
  while (lineas.length > 0 && lineas[lineas.length - 1] === '') lineas.pop()
  if (lineas[0] !== ENCABEZADO_EVENTOS) throw new Error(`${nombre}: el encabezado debe ser «${ENCABEZADO_EVENTOS}»`)
  const porAnio = new Map<number, number>()
  let anterior = ''
  lineas.slice(1).forEach((linea, i) => {
    const n = i + 2
    const c = linea.split(',')
    if (c.length !== 3) throw new Error(`${nombre}: la fila ${n} no tiene 3 columnas`)
    const [fecha, ev, url] = c as [string, string, string]
    const valida = /^\d{4}-\d{2}-\d{2}$/.test(fecha) && new Date(`${fecha}T00:00:00Z`).toISOString().slice(0, 10) === fecha
    if (!valida) throw new Error(`${nombre}: la fila ${n} tiene la fecha «${fecha}», que no es AAAA-MM-DD`)
    if (fecha === anterior) throw new Error(`${nombre}: la fecha ${fecha} está repetida (fila ${n})`)
    if (fecha < anterior) throw new Error(`${nombre}: la fila ${n} (${fecha}) está fuera de orden`)
    if (ev.trim() === '') throw new Error(`${nombre}: la fila ${n} no tiene evento`)
    if (!url.startsWith(DOMINIO[evento])) throw new Error(`${nombre}: la fila ${n} tiene una fuente fuera de ${DOMINIO[evento]}`)
    anterior = fecha
    const anio = Number(fecha.slice(0, 4))
    porAnio.set(anio, (porAnio.get(anio) ?? 0) + 1)
  })
  const minimo = MINIMO_POR_ANIO[evento]
  const faltan: string[] = []
  for (let a = ANIO_INICIO; a <= ANIO_FIN; a++) {
    const hay = porAnio.get(a) ?? 0
    if (hay < minimo) faltan.push(`${a} (${hay} de ${minimo})`)
  }
  if (faltan.length > 0) throw new Error(`${nombre}: faltan filas en los años ${faltan.join(', ')}`)
}

export function textoEventos(filas: readonly FilaEvento[]): string {
  return [ENCABEZADO_EVENTOS, ...filas.map((f) => `${f.date_utc},${f.event},${f.source_url}`)].join('\n') + '\n'
}

const delPeriodo = (f: FilaEvento): boolean => {
  const a = Number(f.date_utc.slice(0, 4))
  return a >= ANIO_INICIO && a <= ANIO_FIN
}

function unir(filas: readonly FilaEvento[]): FilaEvento[] {
  const vistas = new Set<string>()
  return filas
    .filter(delPeriodo)
    .filter((f) => (vistas.has(f.date_utc) ? false : (vistas.add(f.date_utc), true)))
    .sort((a, b) => (a.date_utc < b.date_utc ? -1 : a.date_utc > b.date_utc ? 1 : 0))
}

type Pedir = (url: string, nombre?: string) => Promise<string>

/** FOMC: el calendario vigente y, para cada año que no trae, su página histórica. */
async function filasFomc(pedir: Pedir): Promise<FilaEvento[]> {
  const calendario = leerFed(await pedir(URL_CALENDARIO_FED), URL_CALENDARIO_FED)
  const enCalendario = new Set(calendario.map((f) => Number(f.date_utc.slice(0, 4))))
  const filas = [...calendario]
  for (let a = ANIO_INICIO; a <= ANIO_FIN; a++) {
    if (enCalendario.has(a)) continue
    const url = urlHistoricoFed(a)
    filas.push(...leerFed(await pedir(url), url))
  }
  return unir(filas)
}

/** CPI o NFP: el archivo de publicaciones y el calendario vigente del BLS. */
async function filasBls(evento: EventoBls, pedir: Pedir): Promise<FilaEvento[]> {
  const archivo = urlArchivoBls(evento)
  const calendario = urlCalendarioBls(evento)
  const filas = [
    ...leerBls(await pedir(archivo, `archivo-${PREFIJO_BLS[evento]}.htm`), archivo, evento),
    ...leerBls(await pedir(calendario), calendario, evento),
  ]
  return unir(filas)
}

export interface OpcionesEventos {
  raiz: string
  evento: Evento
  fetch: typeof fetch
  sleep: Dormir
  ahora: () => Date
}

export async function actualizarEventos(o: OpcionesEventos): Promise<Resultado> {
  const archivo = archivoEventos(o.evento)
  const ruta = join(o.raiz, archivo)
  const pedir: Pedir = (url, nombre) =>
    paginaEnCache({ raiz: o.raiz, url, fetch: o.fetch, sleep: o.sleep, ...(nombre === undefined ? {} : { nombre }) })

  let motivo: string
  try {
    const filas = o.evento === 'fomc' ? await filasFomc(pedir) : await filasBls(o.evento, pedir)
    const texto = textoEventos(filas)
    validarEventos(o.evento, texto)
    const actual = existsSync(ruta) ? readFileSync(ruta, 'utf8') : null
    if (actual !== texto) {
      mkdirSync(dirname(ruta), { recursive: true })
      writeFileSync(ruta, texto)
    }
    return { codigo: 0, stdout: `eventos: ${archivo} al día (${filas.length} filas)\n`, stderr: '' }
  } catch (e) {
    motivo = (e as Error).message
  }

  try {
    if (!existsSync(ruta)) throw new Error(`${o.evento}.csv: no existe ${archivo}`)
    validarEventos(o.evento, readFileSync(ruta, 'utf8'))
  } catch (e) {
    return {
      codigo: 1,
      stdout: '',
      stderr: `eventos: no se pudo actualizar ${archivo} (${motivo}) y el archivo del repo no sirve de respaldo: ${(e as Error).message}\n`,
    }
  }
  return {
    codigo: 0,
    stdout: `eventos: aviso: no se pudo actualizar ${archivo} (${motivo}); se usa el archivo del repo (respaldo a mano)\n`,
    stderr: '',
  }
}

export interface OpcionesOrdenEventos {
  argv: readonly string[]
  raiz: string
  fetch: typeof fetch
  sleep: Dormir
  ahora: () => Date
}

/**
 * `eventos [--evento fomc|cpi|nfp]` (RF-04 S4 · Spec §7.1): actualiza el respaldo del repo sin correr toda la orden
 * `velas`, que además necesita `data/raw/**` en disco. Sirve para dejar los `events/*.csv` listos antes de una
 * corrida, donde las páginas sí se alcancen (el PC o un runner de Actions): el archivo que se puede bajar queda
 * escrito, y el que no, sale con su motivo sin frenar a los demás. Devuelve 1 si algún evento quedó sin un archivo que valide.
 */
export async function ejecutarEventos(o: OpcionesOrdenEventos): Promise<Resultado> {
  const i = o.argv.indexOf('--evento')
  const pedido = i < 0 ? undefined : o.argv[i + 1]
  const esEvento = (v: string | undefined): v is Evento => v !== undefined && (EVENTOS as readonly string[]).includes(v)
  if (i >= 0 && !esEvento(pedido)) return { codigo: 2, stdout: '', stderr: `eventos: --evento debe ser uno de ${EVENTOS.join(', ')}\n` }
  const cuales: readonly Evento[] = esEvento(pedido) ? [pedido] : EVENTOS

  let stdout = ''
  let stderr = ''
  let codigo = 0
  for (const evento of cuales) {
    const r = await actualizarEventos({ raiz: o.raiz, evento, fetch: o.fetch, sleep: o.sleep, ahora: o.ahora })
    stdout += r.stdout
    stderr += r.stderr
    if (r.codigo !== 0) codigo = r.codigo
  }
  return { codigo, stdout, stderr }
}
