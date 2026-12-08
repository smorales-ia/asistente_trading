// `data/manifest.json` (RF-03 · RNF-08): arreglo con una entrada por archivo de `data/raw/`, ordenado por `path`. Los
// archivos del mes de la costura de BTC (Bitstamp hasta 2017-08-16, Binance desde 2017-08-17, issue #32) llevan además
// la clave `costura` (constante `COSTURA_BTC` de `velas/origen.ts`, la misma que usa el empalme de las velas).
// Disposición de la caché (RF-03 S3): `data/raw/<fuente>/<símbolo sin caracteres fuera de [A-Za-z0-9_-]>/<tf>/<AAAA-MM>.csv`.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { COSTURA_BTC, ORIGEN } from '../velas/origen.ts'

export const RUTA_MANIFIESTO = 'data/manifest.json'

export type Costura = { -readonly [K in keyof typeof COSTURA_BTC]: (typeof COSTURA_BTC)[K] }

export interface EntradaManifiesto {
  path: string
  source_url: string
  downloaded_at_utc: string
  rows: number
  first_ts: string
  last_ts: string
  sha256: string
  /** Solo en los archivos del mes de la costura de BTC (issue #32): la pone `textoManifiesto`. */
  costura?: Costura
}

/** Nombre de carpeta del símbolo (`^GSPC` → `GSPC`). */
export const carpetaSimbolo = (simbolo: string): string => simbolo.replace(/[^A-Za-z0-9_-]/g, '')

/** Carpeta de una serie dentro del paquete, con barra final (`data/raw/yahoo/GSPC/1d/`). */
export const carpetaSerie = (fuente: string, simbolo: string, timeframe: string): string =>
  `data/raw/${fuente}/${carpetaSimbolo(simbolo)}/${timeframe}/`

/** Ruta del archivo de un mes, relativa al paquete. */
export const rutaMes = (fuente: string, simbolo: string, timeframe: string, mes: string): string =>
  `${carpetaSerie(fuente, simbolo, timeframe)}${mes}.csv`

export function sha256(bytes: Buffer | string): string {
  return createHash('sha256').update(bytes).digest('hex')
}

export function sha256Archivo(ruta: string): string {
  return sha256(readFileSync(ruta))
}

/** Entradas del manifiesto de `raiz`, o `null` si no hay manifiesto. */
export function leerManifiesto(raiz: string): EntradaManifiesto[] | null {
  const ruta = join(raiz, RUTA_MANIFIESTO)
  if (!existsSync(ruta)) return null
  const valor: unknown = JSON.parse(readFileSync(ruta, 'utf8'))
  if (!Array.isArray(valor)) throw new Error(`${RUTA_MANIFIESTO}: la raíz debe ser un arreglo`)
  return valor as EntradaManifiesto[]
}

const ordenar = (entradas: readonly EntradaManifiesto[]): EntradaManifiesto[] =>
  [...entradas].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))

/** Archivos que contienen la costura de BTC: el mes de cada lado en cada serie de los empalmes de `ORIGEN`. */
function rutasCostura(): Set<string> {
  const rutas = new Set<string>()
  for (const o of Object.values(ORIGEN[COSTURA_BTC.activo] ?? {})) {
    if (o?.modo !== 'empalme') continue
    rutas.add(rutaMes(o.antes.fuente, o.antes.simbolo, o.antes.timeframe, COSTURA_BTC.bitstamp_hasta.slice(0, 7)))
    rutas.add(rutaMes(o.despues.fuente, o.despues.simbolo, o.despues.timeframe, COSTURA_BTC.binance_desde.slice(0, 7)))
  }
  return rutas
}
const RUTAS_COSTURA = rutasCostura()

/**
 * Texto canónico del manifiesto: claves en orden fijo (las 7 de RF-03 y, solo en los archivos de la costura de BTC,
 * `costura` al final), entradas por `path`, 2 espacios y salto final.
 */
export function textoManifiesto(entradas: readonly EntradaManifiesto[]): string {
  const limpias = ordenar(entradas).map((e) => ({
    path: e.path,
    source_url: e.source_url,
    downloaded_at_utc: e.downloaded_at_utc,
    rows: e.rows,
    first_ts: e.first_ts,
    last_ts: e.last_ts,
    sha256: e.sha256,
    ...(RUTAS_COSTURA.has(e.path) ? { costura: { ...COSTURA_BTC } } : {}),
  }))
  return JSON.stringify(limpias, null, 2) + '\n'
}

export function escribirManifiesto(raiz: string, entradas: readonly EntradaManifiesto[]): void {
  const ruta = join(raiz, RUTA_MANIFIESTO)
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, textoManifiesto(entradas))
}

/** Agrega o reemplaza (por `path`) entradas y escribe el manifiesto. */
export function actualizarManifiesto(raiz: string, nuevas: readonly EntradaManifiesto[]): void {
  const porRuta = new Map((leerManifiesto(raiz) ?? []).map((e) => [e.path, e]))
  for (const e of nuevas) porRuta.set(e.path, e)
  escribirManifiesto(raiz, [...porRuta.values()])
}
