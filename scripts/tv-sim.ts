// RF-38 · simulador del webhook de TradingView (Spec §4.3 RF-38 · §7.2 · §12.3). Hace de TradingView: lee un archivo con
// uno o varios avisos (el JSON del Pine, RF-30), les pone el secreto `k` = TV_SECRET del entorno y los manda por POST a la
// Edge Function `ingest` local o de `dev`. Es la herramienta de la prueba de punta a punta de RF-21 y RF-23.
//
//   node scripts/tv-sim.ts <archivo.json> [--destino local|dev] [--ip <ip>] [--duplicado] [--ninguna]
//                          [--secreto-malo] [--esperar <código>]
//
// Corre con Node 22 (borra los tipos; sin tsx ni dependencias, spec RF-38 S1) y solo usa módulos node:*.
// Nunca toca prd: si DOPPLER_CONFIG o DOPPLER_ENVIRONMENT valen «prd», no envía nada (RT-08, S4); no hay opción de URL
// a mano. Ninguna línea escrita trae el secreto ni el cuerpo enviado o recibido (RNF-04).
// Código de salida: 0 = todas las respuestas con el código esperado · 1 = alguna no, o sin respuesta · 2 = error de uso.
import { readFile } from 'node:fs/promises'
import process from 'node:process'

type Fetch = (url: string, opciones: RequestInit) => Promise<Response>

export interface EntradaSimular {
  argv: readonly string[]
  env: Readonly<Record<string, string | undefined>>
  fetch: Fetch
  leer: (ruta: string) => Promise<string>
  escribir: (linea: string) => void
}

/** Primera IP de TradingView (Spec §7.2): sin `--ip`, `ingest` local la ve como origen y no responde 403. */
const IP_TRADINGVIEW = '52.89.214.238'
const URL_LOCAL = 'http://127.0.0.1:54321/functions/v1/ingest'
/** TradingView corta a los 3 s (Spec §7.2). */
const CORTE_MS = 3000

const USO = [
  'uso: node scripts/tv-sim.ts <archivo.json> [opciones]',
  '  --destino local|dev   local (por defecto) = ingest servida en esta máquina; dev = SUPABASE_URL del entorno',
  '  --ip <ip>             manda x-forwarded-for con esa IP (sin --ip: la de TradingView en local, ninguna en dev)',
  '  --duplicado           manda cada aviso dos veces seguidas, igual (el reintento de TradingView)',
  '  --ninguna             manda cada aviso con s = ninguna (el latido)',
  '  --secreto-malo        manda un k distinto de TV_SECRET (para el 401)',
  '  --esperar <código>    código HTTP esperado en todas las respuestas (por defecto 200)',
  'El secreto k sale siempre de TV_SECRET del entorno.',
]

interface Opciones {
  archivo: string
  destino: string
  ip: string | null
  duplicado: boolean
  ninguna: boolean
  secretoMalo: boolean
  esperado: number
}

class ErrorUso extends Error {}

function leerOpciones(argv: readonly string[]): Opciones {
  const o: Opciones = { archivo: '', destino: 'local', ip: null, duplicado: false, ninguna: false, secretoMalo: false, esperado: 200 }
  let archivo: string | null = null
  const valor = (i: number, opcion: string): string => {
    const v = argv[i + 1]
    if (v === undefined || v.startsWith('--') || v === '') throw new ErrorUso(`tv-sim: falta el valor de ${opcion}`)
    return v
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string
    if (a === '--duplicado') o.duplicado = true
    else if (a === '--ninguna') o.ninguna = true
    else if (a === '--secreto-malo') o.secretoMalo = true
    else if (a === '--destino') o.destino = valor(i++, a)
    else if (a === '--ip') o.ip = valor(i++, a)
    else if (a === '--esperar') {
      const v = valor(i++, a)
      if (!/^\d+$/.test(v) || Number(v) < 100 || Number(v) > 599) throw new ErrorUso('tv-sim: --esperar pide un código HTTP entre 100 y 599')
      o.esperado = Number(v)
    } else if (a.startsWith('--')) throw new ErrorUso(`tv-sim: opción desconocida «${a}»`)
    else if (archivo !== null) throw new ErrorUso('tv-sim: se espera un solo archivo de avisos')
    else archivo = a
  }
  if (archivo === null) throw new ErrorUso('tv-sim: falta el archivo de avisos')
  o.archivo = archivo
  return o
}

/** URL de `ingest` según el destino; `dev` sale de SUPABASE_URL sin la barra final. */
function destinoUrl(destino: string, env: EntradaSimular['env']): string {
  if (destino === 'local') return URL_LOCAL
  if (destino === 'dev') {
    const base = (env['SUPABASE_URL'] ?? '').replace(/\/+$/, '')
    if (base === '') throw new ErrorUso('tv-sim: --destino dev necesita SUPABASE_URL en el entorno')
    return `${base}/functions/v1/ingest`
  }
  throw new ErrorUso('tv-sim: --destino acepta solo local o dev')
}

async function leerAvisos(ruta: string, leer: EntradaSimular['leer']): Promise<Record<string, unknown>[]> {
  let texto: string
  try {
    texto = await leer(ruta)
  } catch {
    throw new ErrorUso('tv-sim: no se pudo leer el archivo de avisos')
  }
  let datos: unknown
  try {
    datos = JSON.parse(texto)
  } catch {
    // Sin el mensaje de JSON.parse: trae un trozo del archivo, que puede tener un k.
    throw new ErrorUso('tv-sim: el archivo de avisos no es JSON válido')
  }
  const esAviso = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x)
  const lista = Array.isArray(datos) ? datos : [datos]
  if (lista.length === 0) throw new ErrorUso('tv-sim: la lista de avisos está vacía')
  if (!lista.every(esAviso)) throw new ErrorUso('tv-sim: cada aviso debe ser un objeto JSON')
  return lista
}

/** Corre el simulador con todo inyectado (para probarlo sin red). Devuelve el código de salida. */
export async function simular(e: EntradaSimular): Promise<number> {
  const { argv, env, escribir } = e
  if (argv.length === 0) {
    for (const l of USO) escribir(l)
    return 2
  }
  let o: Opciones
  let url: string
  let avisos: Record<string, unknown>[]
  let secreto: string
  try {
    o = leerOpciones(argv)
    if (env['DOPPLER_CONFIG'] === 'prd' || env['DOPPLER_ENVIRONMENT'] === 'prd')
      throw new ErrorUso('tv-sim: el entorno es el de prd (DOPPLER_CONFIG o DOPPLER_ENVIRONMENT); no se envía nada')
    secreto = env['TV_SECRET'] ?? ''
    if (secreto === '') throw new ErrorUso('tv-sim: falta TV_SECRET en el entorno')
    url = destinoUrl(o.destino, env)
    avisos = await leerAvisos(o.archivo, e.leer)
  } catch (err) {
    escribir(err instanceof ErrorUso ? err.message : 'tv-sim: error inesperado al preparar los envíos')
    return 2
  }

  const k = o.secretoMalo ? (secreto === 'secreto-malo-de-tv-sim' ? 'secreto-malo-de-tv-sim-2' : 'secreto-malo-de-tv-sim') : secreto
  const ip = o.ip ?? (o.destino === 'local' ? IP_TRADINGVIEW : null)
  const envios: { aviso: Record<string, unknown>; cuerpo: string }[] = []
  for (const aviso of avisos) {
    const enviado = o.ninguna ? { ...aviso, s: 'ninguna', k } : { ...aviso, k }
    const cuerpo = JSON.stringify(enviado)
    envios.push({ aviso: enviado, cuerpo })
    if (o.duplicado) envios.push({ aviso: enviado, cuerpo })
  }

  const n = envios.length
  let aciertos = 0
  for (const [i, { aviso, cuerpo }] of envios.entries()) {
    const cabecera = `[${i + 1}/${n}] ${String(aviso['s'])} ${String(aviso['sym'])} ${String(aviso['t'])} →`
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (ip !== null) headers['x-forwarded-for'] = ip
    const inicio = performance.now()
    try {
      const r = await e.fetch(url, { method: 'POST', headers, body: cuerpo, signal: AbortSignal.timeout(CORTE_MS) })
      const ms = Math.round(performance.now() - inicio)
      if (r.status === o.esperado) aciertos++
      escribir(`${cabecera} ${r.status} en ${ms} ms`)
    } catch (err) {
      const nombre = err !== null && typeof err === 'object' ? (err as { name?: unknown }).name : undefined
      const motivo = nombre === 'TimeoutError' || nombre === 'AbortError' ? 'corte a los 3 s' : 'error de red'
      escribir(`${cabecera} sin respuesta (${motivo})`)
    }
  }
  escribir(`tv-sim: ${aciertos}/${n} con el código esperado ${o.esperado}`)
  return aciertos === n ? 0 : 1
}

// Solo corre si se lanza este archivo (al importarlo, en las pruebas, no envía nada).
if (process.argv[1] !== undefined && process.argv[1].endsWith('tv-sim.ts')) {
  process.exitCode = await simular({
    argv: process.argv.slice(2),
    env: process.env,
    fetch: (url, opciones) => fetch(url, opciones),
    leer: (ruta) => readFile(ruta, 'utf8'),
    escribir: (linea) => console.log(linea),
  })
}
