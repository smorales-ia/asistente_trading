// `pnpm backtest descargar <fuente>` (RF-03): baja mes a mes a `data/raw/` en CSV canónico y deja cada archivo con su
// sha256 en `data/manifest.json`. Caché por mes: un mes que ya está en disco y en el manifiesto no se vuelve a pedir.
// Un mes que la fuente entregó vacío (antes del inicio de la serie, sin cotización) se anota en
// `data/meses-sin-datos.json` para no volver a pedirlo; ese archivo no es un dato de mercado y no entra al manifiesto.
// Un mes que aún no termina (según `ahora`) no se baja: quedaría a medias en la caché.
// Nunca sale a la red por su cuenta: `fetch`, `sleep` y `ahora` llegan inyectados (DE-12, RT-12).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { escribirSerie, escribirVelas, isoUtc } from './csv.ts'
import { descargarBinance } from './binance.ts'
import { descargarBitstamp } from './bitstamp.ts'
import { descargarDukascopy } from './dukascopy.ts'
import { descargarFred } from './fred.ts'
import {
  FORMA_MES,
  FUENTES,
  HASTA_POR_DEFECTO,
  NOMBRES_FUENTES,
  finMes,
  mesesEntre,
  type ArchivoMes,
  type Contexto,
  type Descargador,
  type EntradaCatalogo,
} from './fuentes.ts'
import type { Dormir } from './http.ts'
import { actualizarManifiesto, carpetaSerie, leerManifiesto, rutaMes, sha256, type EntradaManifiesto } from './manifiesto.ts'
import { descargarYahoo } from './yahoo.ts'

export interface OpcionesDescarga {
  /** Carpeta del paquete (`packages/backtest`; en los tests, una carpeta temporal). */
  raiz: string
  /** Pisan el rango del catálogo (AAAA-MM). */
  desde?: string
  hasta?: string
  /** Filtran el catálogo de la fuente. */
  simbolo?: string
  timeframe?: string
  fetch: typeof fetch
  sleep: Dormir
  ahora: () => Date
}

const DESCARGADORES: Record<string, Descargador> = {
  yahoo: descargarYahoo,
  fred: descargarFred,
  dukascopy: descargarDukascopy,
  binance: descargarBinance,
  bitstamp: descargarBitstamp,
}

export const RUTA_SIN_DATOS = 'data/meses-sin-datos.json'

type SinDatos = Record<string, string[]>

function leerSinDatos(raiz: string): SinDatos {
  const ruta = join(raiz, RUTA_SIN_DATOS)
  return existsSync(ruta) ? (JSON.parse(readFileSync(ruta, 'utf8')) as SinDatos) : {}
}

function escribirSinDatos(raiz: string, sinDatos: SinDatos): void {
  const ordenado: SinDatos = {}
  for (const k of Object.keys(sinDatos).sort()) ordenado[k] = [...new Set(sinDatos[k])].sort()
  const ruta = join(raiz, RUTA_SIN_DATOS)
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, JSON.stringify(ordenado, null, 2) + '\n')
}

/** Meses ya cubiertos de una serie: en el manifiesto y en disco, o anotados como vacíos. */
function cubiertos(raiz: string, carpeta: string, manifiesto: readonly EntradaManifiesto[], sinDatos: SinDatos): Set<string> {
  const meses = new Set<string>(sinDatos[carpeta] ?? [])
  for (const e of manifiesto) {
    if (!e.path.startsWith(carpeta) || !existsSync(join(raiz, e.path))) continue
    meses.add(e.path.slice(carpeta.length).replace(/\.csv$/, ''))
  }
  return meses
}

function validarMes(nombre: string, mes: string | undefined): void {
  if (mes !== undefined && !FORMA_MES.test(mes)) throw new Error(`descargar: ${nombre} debe tener la forma AAAA-MM (llegó «${mes}»)`)
}

export async function descargar(fuente: string, opciones: OpcionesDescarga): Promise<void> {
  const descargador = DESCARGADORES[fuente]
  const catalogo = FUENTES[fuente]
  if (!descargador || !catalogo)
    throw new Error(`descargar: fuente desconocida «${fuente}»; válidas: ${NOMBRES_FUENTES.join(', ')}`)
  validarMes('--desde', opciones.desde)
  validarMes('--hasta', opciones.hasta)
  const entradas = catalogo.filter(
    (e) =>
      (opciones.simbolo === undefined || e.simbolo === opciones.simbolo) &&
      (opciones.timeframe === undefined || e.timeframe === opciones.timeframe),
  )
  if (entradas.length === 0)
    throw new Error(
      `descargar: ${fuente} no tiene ${opciones.simbolo ?? ''} ${opciones.timeframe ?? ''} en su catálogo; ` +
        `tiene ${catalogo.map((e) => `${e.simbolo} ${e.timeframe}`).join(', ')}`,
    )

  const corrida = { llamadasDukascopy: 0 }
  for (const entrada of entradas) await descargarEntrada(fuente, entrada, descargador, opciones, corrida)
}

async function descargarEntrada(
  fuente: string,
  entrada: EntradaCatalogo,
  descargador: Descargador,
  opciones: OpcionesDescarga,
  corrida: Contexto['corrida'],
): Promise<void> {
  const { raiz } = opciones
  const carpeta = carpetaSerie(fuente, entrada.simbolo, entrada.timeframe)
  const ahora = opciones.ahora().getTime()
  const desde = opciones.desde ?? entrada.desde
  const hastaPedido = opciones.hasta ?? entrada.hasta ?? HASTA_POR_DEFECTO

  const sinDatos = leerSinDatos(raiz)
  const hechos = cubiertos(raiz, carpeta, leerManifiesto(raiz) ?? [], sinDatos)
  // sin `desde` (FRED): la serie completa la primera vez; después, desde el primer mes ya cubierto
  const primero = desde ?? [...hechos].sort()[0]
  const terminado = (mes: string): boolean => finMes(mes) <= ahora
  const pendientes =
    primero === undefined ? null : mesesEntre(primero, hastaPedido).filter((m) => terminado(m) && !hechos.has(m))
  if (pendientes !== null && pendientes.length === 0) return

  const guardados: string[] = []
  const guardar = (mes: string, archivo: ArchivoMes): void => {
    if (!terminado(mes) || mes > hastaPedido) return
    const path = rutaMes(fuente, entrada.simbolo, entrada.timeframe, mes)
    const contenido = archivo.tipo === 'velas' ? escribirVelas(archivo.velas) : escribirSerie(archivo.datos)
    const claves = archivo.tipo === 'velas' ? archivo.velas.map((v) => v.ts_utc) : archivo.datos.map((d) => d.date_utc)
    if (claves.length === 0) return
    const ruta = join(raiz, path)
    mkdirSync(dirname(ruta), { recursive: true })
    writeFileSync(ruta, contenido)
    actualizarManifiesto(raiz, [
      {
        path,
        source_url: archivo.source_url,
        downloaded_at_utc: isoUtc(ahora),
        rows: claves.length,
        first_ts: claves[0] as string,
        last_ts: claves[claves.length - 1] as string,
        sha256: sha256(contenido),
      },
    ])
    guardados.push(mes)
  }

  await descargador(entrada, pendientes, hastaPedido, { red: { fetch: opciones.fetch, sleep: opciones.sleep }, guardar, corrida })

  // los meses pedidos que la fuente entregó vacíos no se vuelven a pedir
  const pedidos = pendientes ?? (guardados.length > 0 ? mesesEntre([...guardados].sort()[0] as string, hastaPedido).filter(terminado) : [])
  const vacios = pedidos.filter((m) => !guardados.includes(m) && !hechos.has(m))
  if (vacios.length > 0) {
    const actual = leerSinDatos(raiz)
    actual[carpeta] = [...(actual[carpeta] ?? []), ...vacios]
    escribirSinDatos(raiz, actual)
  }
}
