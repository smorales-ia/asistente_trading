// Reanudación de la corrida (RF-18 · RN-25 · RN-26 · RO-01 · ADR-005): una corrida que se corta no vuelve a empezar de
// cero. Cada bloque que termina deja sus `results/<run_id>/` y una marca en el bucket privado `datos-mercado`, bajo
// `corridas/<pre-registro>/`; la corrida siguiente baja esas carpetas y se salta los bloques ya corridos.
//   - La marca es `corridas/<prereg>/bloques/<bloque>.json`. Un archivo por bloque: nadie reescribe la marca de otro,
//     así que no hay lectura-y-escritura que se pueda perder. Se escribe **al final**, después de subir los archivos:
//     si falla una subida, el bloque queda sin marca y se rehace entero, nunca a medias.
//   - **Una marca solo sirve si es del mismo trabajo, y eso son tres huellas, no una** (RN-25): el pre-registro
//     (`hashPrereg` de `config/`), el código que decide números (`huellaCodigo`) y los datos descargados
//     (`huellaDatos`, el manifiesto). Si cualquiera no calza, la marca se ignora diciendo cuál y el bloque se corre de
//     nuevo: un informe no puede mezclar dos versiones de parámetros, de código ni de datos.
//   - **Al guardar un bloque se borran las marcas de los que vienen después** (los bloques dependen en cadena: veto ←
//     gestion, robustez ← veto, no_vistos ← robustez, portafolio y prueba ← no_vistos). Si no, un `corrida manual
//     --bloque gestion` dejaría vivas marcas calculadas con el gestion viejo.
//   - **Todo lo que viene del bucket es dato, no verdad.** Los nombres de carpeta y de archivo pasan por una lista
//     cerrada (la de `escribirCorrida`) y por `destinoSeguro`; cada archivo se verifica por sha256 antes de aceptarlo;
//     y el `commit` se valida con la misma forma que el del entorno, porque termina impreso en el log del runner, que
//     interpreta sus propias órdenes `::…::`.
//   - Bajar, subir y borrar reintentan ante error de red o 5xx: un 500 suelto no puede tumbar una corrida de horas.
// Ningún error lleva la clave ni el cuerpo de la respuesta de Storage (RNF-06).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'
import { sha256 } from '../datos/manifiesto.ts'
import { ARCHIVOS_CORRIDA } from '../matriz/salida.ts'
import { BUCKET_DATOS, rutaObjeto } from './datos-mercado.ts'
import { ErrorCorrida, llamar, type Cliente } from './supabase.ts'

/** Carpeta de las marcas y de los resultados de un pre-registro dentro del bucket. */
export const prefijoCorrida = (preregId: string): string => `corridas/${preregId}/`
export const rutaMarca = (preregId: string, bloque: string): string => `${prefijoCorrida(preregId)}bloques/${bloque}.json`
export const rutaResultado = (preregId: string, run: string, archivo: string): string =>
  `${prefijoCorrida(preregId)}results/${run}/${archivo}`

/** Intentos por pedido al bucket y espera antes del primer reintento (se duplica: 1 s, 2 s). */
export const MAX_INTENTOS = 3
export const ESPERA_BASE_MS = 1000
/** Forma de un commit: la misma que acepta `commitDelEntorno`. Nada más entra al log desde una marca. */
const COMMIT = /^[0-9a-f]{7,40}$/

/** Nombres que se aceptan como carpeta de corrida: un solo tramo, sin rutas, sin `.` ni `..`. */
const NOMBRE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const nombreSeguro = (n: unknown): n is string => typeof n === 'string' && !isAbsolute(n) && !n.includes('\\') && NOMBRE.test(n)
/** Archivos que se guardan de una corrida: la lista cerrada que escribe `escribirCorrida`, no lo que haya en la carpeta. */
const archivoDeCorrida = (n: unknown): n is string => typeof n === 'string' && (ARCHIVOS_CORRIDA as readonly string[]).includes(n)

/**
 * Ruta de destino de un archivo restaurado, o null si no queda dentro de `results/`. Dos barreras: los nombres pasan
 * por la lista cerrada y, además, la ruta se resuelve y se comprueba que caiga bajo `results/`, igual que hace
 * `rutaSegura` con el manifiesto en `datos-mercado.ts`.
 */
export function destinoSeguro(raiz: string, run: unknown, archivo: unknown): string | null {
  if (!nombreSeguro(run) || !archivoDeCorrida(archivo)) return null
  const base = resolve(raiz, 'results')
  const destino = resolve(raiz, 'results', run, archivo)
  return destino.startsWith(base + sep) ? destino : null
}

/** Tipo de contenido por extensión (los archivos de `ARCHIVOS_CORRIDA`). */
export function tipoDe(archivo: string): string {
  if (archivo.endsWith('.json')) return 'application/json'
  if (archivo.endsWith('.csv')) return 'text/csv'
  if (archivo.endsWith('.svg')) return 'image/svg+xml'
  return 'text/plain'
}

/** Las tres huellas que identifican el trabajo de un bloque. */
export interface Huellas {
  prereg: string
  codigo: string
  datos: string
}

/** Marca de un bloque terminado. */
export interface MarcaBloque {
  bloque: string
  hash_prereg: string
  huella_codigo: string
  huella_datos: string
  /** Carpetas de `results/` que dejó el bloque. */
  corridas: string[]
  /** Archivo → sha256, por corrida. */
  archivos: Record<string, Record<string, string>>
  commit: string | null
  terminado_en: string
}

const SHA256 = /^[0-9a-f]{64}$/

/**
 * Lee y valida una marca; devuelve null si no es del formato esperado o si no es la del bloque pedido (una marca de
 * `base` copiada a `bloques/gestion.json` no vale como `gestion`).
 */
export function leerMarca(texto: string, raiz: string, bloque: string): MarcaBloque | null {
  let valor: unknown
  try {
    valor = JSON.parse(texto)
  } catch {
    return null
  }
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return null
  const m = valor as Record<string, unknown>
  if (m['bloque'] !== bloque) return null
  if (typeof m['hash_prereg'] !== 'string' || m['hash_prereg'] === '') return null
  if (typeof m['huella_codigo'] !== 'string' || typeof m['huella_datos'] !== 'string') return null
  if (!Array.isArray(m['corridas']) || !m['corridas'].every(nombreSeguro)) return null
  const archivos = m['archivos']
  if (archivos === null || typeof archivos !== 'object' || Array.isArray(archivos)) return null
  const porCorrida: Record<string, Record<string, string>> = {}
  for (const run of m['corridas'] as string[]) {
    const mapa = (archivos as Record<string, unknown>)[run]
    if (mapa === null || typeof mapa !== 'object' || Array.isArray(mapa)) return null
    const entradas = Object.entries(mapa as Record<string, unknown>)
    if (entradas.length === 0) return null
    for (const [archivo, hash] of entradas) {
      if (destinoSeguro(raiz, run, archivo) === null) return null
      if (typeof hash !== 'string' || !SHA256.test(hash)) return null
    }
    porCorrida[run] = Object.fromEntries(entradas.map(([a, h]) => [a, String(h)]))
  }
  return {
    bloque,
    hash_prereg: m['hash_prereg'],
    huella_codigo: m['huella_codigo'],
    huella_datos: m['huella_datos'],
    corridas: m['corridas'] as string[],
    archivos: porCorrida,
    commit: typeof m['commit'] === 'string' && COMMIT.test(m['commit']) ? m['commit'] : null,
    terminado_en: typeof m['terminado_en'] === 'string' ? m['terminado_en'] : '',
  }
}

/** Qué huella de la marca no calza con la de esta corrida, o null si calzan las tres. */
export function huellaQueNoCalza(marca: MarcaBloque, h: Huellas): string | null {
  if (marca.hash_prereg !== h.prereg) return 'otros parámetros pre-registrados'
  if (marca.huella_codigo !== h.codigo) return 'otro código de los que deciden los números'
  if (marca.huella_datos !== h.datos) return 'otros datos descargados'
  return null
}

export interface OpcionesReanudar {
  cliente: Cliente
  raiz: string
  preregId: string
  huellas: Huellas
  sleep: (ms: number) => Promise<void>
}

/**
 * Pedido al bucket con reintentos ante error de red o 5xx (nunca ante un 4xx, que no mejora esperando). Devuelve la
 * respuesta; quien llama decide qué hacer con un 404.
 */
async function pedirBucket(o: OpcionesReanudar, path: string, que: string, p: Parameters<typeof llamar>[3] = {}): Promise<Response> {
  let ultima: Response | null = null
  for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
    if (intento > 1) await o.sleep(ESPERA_BASE_MS * 2 ** (intento - 2))
    try {
      const r = await llamar(o.cliente, rutaObjeto(path), que, p)
      if (r.ok || r.status < 500) return r
      ultima = r
    } catch (e) {
      if (intento === MAX_INTENTOS) throw e
    }
  }
  if (ultima !== null) return ultima
  throw new ErrorCorrida(`no se pudo ${que} (error de red) tras ${MAX_INTENTOS} intentos`)
}

/** Escribe un archivo restaurado; cualquier fallo del sistema de archivos sale como ErrorCorrida legible. */
function escribirRestaurado(destino: string, bytes: Buffer, path: string): void {
  try {
    mkdirSync(dirname(destino), { recursive: true })
    writeFileSync(destino, bytes)
  } catch (e) {
    throw new ErrorCorrida(`no se pudo dejar ${path} en results/ (${(e as Error).message})`)
  }
}

/**
 * Baja del bucket los bloques ya corridos de este pre-registro y deja sus carpetas en `results/`.
 * Devuelve los bloques que la corrida puede saltarse y el texto para el log, una línea por bloque.
 */
export async function bloquesYaCorridos(o: OpcionesReanudar, bloques: readonly string[]): Promise<{ hechos: Set<string>; stdout: string }> {
  const hechos = new Set<string>()
  let stdout = ''
  for (const bloque of bloques) {
    const que = `consultar la marca del bloque ${bloque} en el bucket ${BUCKET_DATOS}`
    const r = await pedirBucket(o, rutaMarca(o.preregId, bloque), que)
    if (r.status === 400 || r.status === 404) continue
    if (!r.ok) throw new ErrorCorrida(`Storage respondió ${r.status} al ${que}`)
    const marca = leerMarca(await r.text(), o.raiz, bloque)
    if (marca === null) {
      stdout += `reanudar: la marca del bloque ${bloque} no tiene el formato esperado; el bloque se corre de nuevo\n`
      continue
    }
    const distinta = huellaQueNoCalza(marca, o.huellas)
    if (distinta !== null) {
      stdout += `reanudar: el bloque ${bloque} se corrió con ${distinta}; se corre de nuevo\n`
      continue
    }
    for (const run of marca.corridas) {
      for (const [archivo, hash] of Object.entries(marca.archivos[run] ?? {})) {
        const path = rutaResultado(o.preregId, run, archivo)
        const queArchivo = `bajar ${path} del bucket ${BUCKET_DATOS}`
        const ra = await pedirBucket(o, path, queArchivo)
        if (!ra.ok) throw new ErrorCorrida(`Storage respondió ${ra.status} al ${queArchivo}`)
        const bytes = Buffer.from(await ra.arrayBuffer())
        if (sha256(bytes) !== hash)
          throw new ErrorCorrida(`${path} no calza con el sha256 de la marca del bloque ${bloque}; no se escribió nada en results/`)
        const destino = destinoSeguro(o.raiz, run, archivo)
        if (destino === null) throw new ErrorCorrida(`la marca del bloque ${bloque} nombra una ruta fuera de results/; no se escribió nada`)
        escribirRestaurado(destino, bytes, path)
      }
    }
    hechos.add(bloque)
    const desde = marca.commit === null ? '' : ` (commit ${marca.commit})`
    stdout += `reanudar: el bloque ${bloque} ya estaba corrido${desde}: ${marca.corridas.length} corrida(s) bajadas, no se vuelve a correr\n`
  }
  return { hechos, stdout }
}

/**
 * Archivos de `results/<run>/` que se guardan: los de `ARCHIVOS_CORRIDA`, la lista cerrada que escribe
 * `escribirCorrida`. Lo que no esté en esa lista no sale del runner, aunque quede en la carpeta.
 */
export function archivosDe(raiz: string, run: string): string[] {
  const dir = join(raiz, 'results', run)
  if (!existsSync(dir)) return []
  const hay = new Set(readdirSync(dir, { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name))
  return ARCHIVOS_CORRIDA.filter((a) => hay.has(a))
}

/**
 * Sube los resultados de un bloque recién corrido, borra las marcas de los bloques que dependen de él y deja la suya.
 * `siguientes` son los bloques posteriores en el orden de RN-26: sus resultados salieron del bloque viejo.
 */
export async function guardarBloque(
  o: OpcionesReanudar,
  bloque: string,
  corridas: readonly string[],
  siguientes: readonly string[],
  commit: string | null,
  ahora: () => Date,
): Promise<string> {
  const archivos: Record<string, Record<string, string>> = {}
  for (const run of corridas) {
    const lista = archivosDe(o.raiz, run)
    if (lista.length === 0) continue
    archivos[run] = {}
    for (const archivo of lista) {
      const cuerpo = readFileSync(join(o.raiz, 'results', run, archivo))
      archivos[run][archivo] = sha256(cuerpo)
      await subirAlBucket(o, rutaResultado(o.preregId, run, archivo), new Uint8Array(cuerpo), tipoDe(archivo))
    }
  }
  const borradas = await borrarMarcas(o, siguientes)
  const guardadas = Object.keys(archivos).sort()
  const marca: MarcaBloque = {
    bloque,
    hash_prereg: o.huellas.prereg,
    huella_codigo: o.huellas.codigo,
    huella_datos: o.huellas.datos,
    corridas: guardadas,
    archivos,
    commit: commit !== null && COMMIT.test(commit) ? commit : null,
    terminado_en: ahora().toISOString(),
  }
  const texto = JSON.stringify(marca, null, 2) + '\n'
  await subirAlBucket(o, rutaMarca(o.preregId, bloque), new TextEncoder().encode(texto), 'application/json')
  const cola = borradas.length === 0 ? '' : `; se invalidaron las marcas de ${borradas.join(', ')}`
  return `reanudar: el bloque ${bloque} quedó guardado en el bucket ${BUCKET_DATOS} (${guardadas.length} corrida(s))${cola}\n`
}

/** Borra las marcas de los bloques dados; devuelve las que existían. Un 404 es «no estaba», no un error. */
export async function borrarMarcas(o: OpcionesReanudar, bloques: readonly string[]): Promise<string[]> {
  const borradas: string[] = []
  for (const bloque of bloques) {
    const que = `borrar la marca del bloque ${bloque} del bucket ${BUCKET_DATOS}`
    const r = await pedirBucket(o, rutaMarca(o.preregId, bloque), que, { metodo: 'DELETE' })
    if (r.status === 400 || r.status === 404) continue
    if (!r.ok) throw new ErrorCorrida(`Storage respondió ${r.status} al ${que}`)
    borradas.push(bloque)
  }
  return borradas
}

/** Sube un contenido al bucket con upsert; el error nombra la operación y el código, nunca el cuerpo (RNF-06). */
export async function subirAlBucket(o: OpcionesReanudar, path: string, cuerpo: Uint8Array, tipo: string): Promise<void> {
  const que = `subir ${path} al bucket ${BUCKET_DATOS}`
  const r = await pedirBucket(o, path, que, { metodo: 'POST', cuerpo, extra: { 'Content-Type': tipo, 'x-upsert': 'true' } })
  if (!r.ok) throw new ErrorCorrida(`Storage respondió ${r.status} al ${que}`)
}

/** El commit que corre, si Actions lo pasó por el entorno. */
export const commitDelEntorno = (env: Readonly<Record<string, string | undefined>>): string | null => {
  const sha = env['GITHUB_SHA']
  return typeof sha === 'string' && COMMIT.test(sha) ? sha : null
}

/** Carpetas de `results/` con `metrics.json`, en orden alfabético (las corridas que deja `correr`). */
export function corridasEnDisco(raiz: string): string[] {
  const results = join(raiz, 'results')
  if (!existsSync(results)) return []
  return readdirSync(results, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(results, d.name, 'metrics.json')))
    .map((d) => d.name)
    .sort()
}
