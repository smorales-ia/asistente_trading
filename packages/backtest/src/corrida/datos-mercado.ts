// Paso de datos de `pnpm backtest corrida` (RF-18 · Spec §7.1 · RF-03 · RF-04): los datos descargados de las corridas
// en Actions viven en el bucket privado `datos-mercado` con el mismo manifiesto.
//   - Si el bucket tiene `data/manifest.json`: lo baja, baja cada archivo que lista y corre `verificar-datos`.
//   - Si no (400 o 404): si el bucket tiene la semilla `data/semilla.json` (la suben desde el PC una o varias fuentes con
//     `datos/semilla.ts <fuente...> --subir`, issue #69: hoy el runner de GitHub no alcanza a FRED), baja cada archivo
//     que lista y suma sus entradas al manifiesto local, para
//     que `descargar` dé esos meses por cubiertos; después corre `descargar` de las 5 fuentes y `verificar-datos`, y sube
//     cada archivo del manifiesto y al final el manifiesto (x-upsert). La semilla nunca se escribe desde aquí.
//   - En los dos casos, después `velas`.
// Un `path` del manifiesto o de la semilla que no queda dentro de `data/raw/` corta el paso antes de pedir o escribir
// nada. Ningún error lleva la clave ni el cuerpo de la respuesta de Storage (RNF-06).
// **Todo pedido al bucket reintenta** (`pedirObjeto`): una corrida baja o sube más de mil archivos de a uno, así que un
// 500 suelto o un corte de red no puede tumbar horas de trabajo. Es el mismo criterio que ya usaba `reanudar.ts`, que
// ahora lo toma de aquí: solo se reintenta ante error de red o 5xx, nunca ante un 4xx, que no mejora esperando.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'
import type { Dormir } from '../datos/http.ts'
import { actualizarManifiesto, RUTA_MANIFIESTO, type EntradaManifiesto } from '../datos/manifiesto.ts'
import type { Resultado } from '../prereg.ts'
import { crearCliente, ErrorCorrida, fallo, llamar, type Cliente, type OpcionesCorrida } from './supabase.ts'

export const BUCKET_DATOS = 'datos-mercado'
/** Fuentes de `descargar` (RF-03), en el orden en que se corren. */
export const FUENTES = ['yahoo', 'fred', 'dukascopy', 'binance', 'bitstamp'] as const
/** Semilla de datos sembrada desde el PC (issue #69, una o varias fuentes): mismo formato que `data/manifest.json`. */
export const RUTA_SEMILLA = 'data/semilla.json'
const PREFIJO_RAW = 'data/raw/'

export type OpcionesDatos = Pick<OpcionesCorrida, 'raiz' | 'env' | 'fetch' | 'ejecutar' | 'sleep'>

/** Ruta del objeto `path` del bucket `datos-mercado` en la API de Storage. */
export const rutaObjeto = (path: string): string =>
  `/storage/v1/object/${BUCKET_DATOS}/${path.split('/').map(encodeURIComponent).join('/')}`

/** Intentos por pedido al bucket y espera antes del primer reintento (se duplica: 1 s, 2 s). */
export const MAX_INTENTOS = 3
export const ESPERA_BASE_MS = 1000

/**
 * Pedido al bucket con reintentos ante error de red o 5xx (nunca ante un 4xx, que no mejora esperando). Devuelve la
 * respuesta; quien llama decide qué hacer con un 404. Si todos los intentos fallaron por red, lanza `ErrorCorrida`.
 */
export async function pedirObjeto(
  c: Cliente,
  sleep: Dormir,
  path: string,
  que: string,
  p: Parameters<typeof llamar>[3] = {},
): Promise<Response> {
  let ultima: Response | null = null
  for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
    if (intento > 1) await sleep(ESPERA_BASE_MS * 2 ** (intento - 2))
    try {
      const r = await llamar(c, rutaObjeto(path), que, p)
      if (r.ok || r.status < 500) return r
      ultima = r
    } catch (e) {
      if (intento === MAX_INTENTOS) throw e
    }
  }
  if (ultima !== null) return ultima
  throw new ErrorCorrida(`no se pudo ${que} (error de red) tras ${MAX_INTENTOS} intentos`)
}

/** Un `path` del manifiesto es seguro si es relativo, empieza con `data/raw/`, no trae `.`, `..` ni `\` y queda dentro. */
function rutaSegura(raiz: string, path: unknown): string | null {
  if (typeof path !== 'string' || !path.startsWith(PREFIJO_RAW) || isAbsolute(path) || path.includes('\\')) return null
  const partes = path.split('/')
  if (partes.some((p) => p === '' || p === '.' || p === '..')) return null
  const base = resolve(raiz, 'data', 'raw')
  const destino = resolve(raiz, path)
  return destino.startsWith(base + sep) ? destino : null
}

/** Valida las entradas del manifiesto y devuelve sus `path`. */
function pathsDelManifiesto(raiz: string, valor: unknown, origen: string): string[] {
  if (!Array.isArray(valor)) throw new ErrorCorrida(`${origen}: el manifiesto debe ser una lista de entradas`)
  return valor.map((e) => {
    const path = e !== null && typeof e === 'object' ? (e as Record<string, unknown>)['path'] : undefined
    if (rutaSegura(raiz, path) === null)
      throw new ErrorCorrida(`${origen}: el path «${String(path)}» no queda dentro de ${PREFIJO_RAW}; no se bajó ni se escribió nada`)
    return path as string
  })
}

async function correrOrden(o: OpcionesDatos, argv: string[]): Promise<void> {
  const codigo = await o.ejecutar(argv)
  if (codigo !== 0) throw new ErrorCorrida(`«${argv.join(' ')}» terminó con código ${codigo}; la corrida se detuvo ahí`)
}

/** Baja cada `path` (ya validado) del bucket a `raiz/<path>`. */
async function bajarArchivos(c: Cliente, sleep: Dormir, raiz: string, paths: readonly string[]): Promise<void> {
  for (const path of paths) {
    const r = await pedirObjeto(c, sleep, path, `bajar ${path} del bucket ${BUCKET_DATOS}`)
    if (!r.ok) throw new ErrorCorrida(`Storage respondió ${r.status} al bajar ${path} del bucket ${BUCKET_DATOS}`)
    const destino = join(raiz, path)
    mkdirSync(dirname(destino), { recursive: true })
    writeFileSync(destino, Buffer.from(await r.arrayBuffer()))
  }
}

/** Baja el manifiesto y los archivos del bucket. */
async function bajarDelBucket(c: Cliente, sleep: Dormir, raiz: string, manifiesto: Buffer): Promise<string> {
  let valor: unknown
  try {
    valor = JSON.parse(manifiesto.toString('utf8'))
  } catch {
    throw new ErrorCorrida(`el ${RUTA_MANIFIESTO} del bucket ${BUCKET_DATOS} no es JSON válido`)
  }
  const paths = pathsDelManifiesto(raiz, valor, `${RUTA_MANIFIESTO} del bucket ${BUCKET_DATOS}`)
  await bajarArchivos(c, sleep, raiz, paths)
  const ruta = join(raiz, RUTA_MANIFIESTO)
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, manifiesto)
  return `datos: ${paths.length} archivo(s) bajados del bucket ${BUCKET_DATOS}\n`
}

/**
 * Siembra desde `data/semilla.json` del bucket, si está: valida todos los `path`, baja cada archivo y suma sus entradas
 * al manifiesto local (así `descargar` no vuelve a pedir esos meses). Sin semilla (400 o 404), no hace nada.
 */
async function sembrarDelBucket(c: Cliente, sleep: Dormir, raiz: string): Promise<string> {
  const que = `consultar ${RUTA_SEMILLA} en el bucket ${BUCKET_DATOS}`
  const r = await pedirObjeto(c, sleep, RUTA_SEMILLA, que)
  if (r.status === 400 || r.status === 404) return `datos: el bucket ${BUCKET_DATOS} no tiene ${RUTA_SEMILLA}; no se siembra nada\n`
  if (!r.ok) throw new ErrorCorrida(`Storage respondió ${r.status} al ${que}`)
  let valor: unknown
  try {
    valor = JSON.parse(Buffer.from(await r.arrayBuffer()).toString('utf8'))
  } catch {
    throw new ErrorCorrida(`el ${RUTA_SEMILLA} del bucket ${BUCKET_DATOS} no es JSON válido; no se bajó nada`)
  }
  const paths = pathsDelManifiesto(raiz, valor, `${RUTA_SEMILLA} del bucket ${BUCKET_DATOS}`)
  await bajarArchivos(c, sleep, raiz, paths)
  actualizarManifiesto(raiz, valor as EntradaManifiesto[])
  return `datos: ${paths.length} archivo(s) sembrados desde ${RUTA_SEMILLA} del bucket ${BUCKET_DATOS}\n`
}

/** Sube `raiz/<path>` al objeto `path` del bucket (x-upsert); un código que no es 2xx corta sin el cuerpo. */
export async function subirArchivo(c: Cliente, sleep: Dormir, raiz: string, path: string, tipo: string): Promise<void> {
  const r = await pedirObjeto(c, sleep, path, `subir ${path} al bucket ${BUCKET_DATOS}`, {
    metodo: 'POST',
    cuerpo: new Uint8Array(readFileSync(join(raiz, path))),
    extra: { 'Content-Type': tipo, 'x-upsert': 'true' },
  })
  if (!r.ok) throw new ErrorCorrida(`Storage respondió ${r.status} al subir ${path} al bucket ${BUCKET_DATOS}`)
}

/** Sube cada archivo del manifiesto local y al final el manifiesto. */
async function subirAlBucket(c: Cliente, sleep: Dormir, raiz: string): Promise<string> {
  const ruta = join(raiz, RUTA_MANIFIESTO)
  if (!existsSync(ruta)) throw new ErrorCorrida(`descargar no dejó ${RUTA_MANIFIESTO}; no se subió nada`)
  let valor: unknown
  try {
    valor = JSON.parse(readFileSync(ruta, 'utf8'))
  } catch {
    throw new ErrorCorrida(`${RUTA_MANIFIESTO} local no es JSON válido; no se subió nada`)
  }
  const paths = pathsDelManifiesto(raiz, valor, `${RUTA_MANIFIESTO} local`)
  for (const path of paths) await subirArchivo(c, sleep, raiz, path, 'text/csv')
  await subirArchivo(c, sleep, raiz, RUTA_MANIFIESTO, 'application/json')
  return `datos: ${paths.length} archivo(s) y el manifiesto subidos al bucket ${BUCKET_DATOS}\n`
}

export async function prepararDatos(o: OpcionesDatos): Promise<Resultado> {
  const cliente = crearCliente(o.env, o.fetch)
  if (typeof cliente === 'string') return fallo('', `datos: ${cliente}`)
  let out = ''
  try {
    const r = await pedirObjeto(cliente, o.sleep, RUTA_MANIFIESTO, `consultar ${RUTA_MANIFIESTO} en el bucket ${BUCKET_DATOS}`)
    if (r.ok) {
      const manifiesto = Buffer.from(await r.arrayBuffer())
      out += await bajarDelBucket(cliente, o.sleep, o.raiz, manifiesto)
      await correrOrden(o, ['verificar-datos'])
    } else if (r.status === 400 || r.status === 404) {
      out += `datos: el bucket ${BUCKET_DATOS} no tiene ${RUTA_MANIFIESTO}; se descargan las ${FUENTES.length} fuentes\n`
      out += await sembrarDelBucket(cliente, o.sleep, o.raiz)
      for (const fuente of FUENTES) await correrOrden(o, ['descargar', fuente])
      await correrOrden(o, ['verificar-datos'])
      out += await subirAlBucket(cliente, o.sleep, o.raiz)
    } else {
      throw new ErrorCorrida(`Storage respondió ${r.status} al consultar ${RUTA_MANIFIESTO} en el bucket ${BUCKET_DATOS}`)
    }
    await correrOrden(o, ['velas'])
    return { codigo: 0, stdout: out, stderr: '' }
  } catch (e) {
    if (e instanceof ErrorCorrida) return fallo(out, `datos: ${e.message}`)
    throw e
  }
}
