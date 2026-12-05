// Equivalencia CSV ↔ JSON de los fixtures (RF-14 · Spec §3.3 · §7.5 · RNF-01). El CSV canónico manda; el JSON de
// `packages/radar-core/fixtures/` es su espejo:
//   - `<raíz backtest>/fixtures/<activo>_<tf>_indicadores.csv` ↔ `<raíz radar-core>/fixtures/series/<mismo nombre>.json`;
//   - `<raíz backtest>/fixtures/<e>_<activo>_<tf>_trades.csv` ↔ `<raíz radar-core>/fixtures/<e>/<mismo nombre>.json`.
// Regla del espejo (C6): número si la celda es un número decimal, `null` si está vacía y el texto en otro caso. Las filas
// de una serie con `warmup` = 1 quedan fuera de la comparación (Spec §3.3 RF-14 «Listo cuando»). Solo lee.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

export type FilaEspejo = Record<string, number | string | null>

const DECIMAL = /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/
const SERIE = /_indicadores$/
const TRADES = /^(e\d+)_.+_trades$/
const CARPETA_ESTRATEGIA = /^e\d+$/

/** Valor del espejo JSON de una celda del CSV (C6). */
export const valorEspejo = (celda: string): number | string | null => (celda === '' ? null : DECIMAL.test(celda) ? Number(celda) : celda)

/** Filas de un CSV canónico (coma, `\n`, sin comillas) como objetos del espejo JSON. */
export function csvAEspejo(texto: string): FilaEspejo[] {
  const lineas = texto.split('\n').filter((l, i, todas) => !(l === '' && i === todas.length - 1))
  const [cabecera, ...filas] = lineas
  const columnas = (cabecera ?? '').split(',')
  return filas.map((f) => {
    const celdas = f.split(',')
    const o: FilaEspejo = {}
    columnas.forEach((c, i) => (o[c] = valorEspejo(celdas[i] ?? '')))
    return o
  })
}

/** Texto JSON del espejo: un objeto por línea, salto final (determinista, RNF-02). */
export const textoEspejo = (filas: readonly FilaEspejo[]): string =>
  filas.length === 0 ? '[]\n' : `[\n${filas.map((f) => JSON.stringify(f)).join(',\n')}\n]\n`

export interface OpcionesComparar {
  raizBacktest: string
  raizRadarCore: string
}

export interface ResultadoComparar {
  /** Pares CSV ↔ JSON encontrados (los dos archivos existen). */
  pares: number
  diferencias: string[]
}

const nombres = (carpeta: string, extension: string): string[] =>
  existsSync(carpeta) && statSync(carpeta).isDirectory()
    ? readdirSync(carpeta).filter((n) => n.endsWith(extension)).map((n) => n.slice(0, -extension.length)).sort()
    : []

/** Carpeta relativa del espejo de un CSV, o `null` si el nombre no es de una serie ni de operaciones. */
function carpetaEspejo(nombre: string): string | null {
  if (SERIE.test(nombre)) return 'series'
  const m = TRADES.exec(nombre)
  return m ? (m[1] as string) : null
}

const mostrar = (v: unknown): string => (v === undefined ? 'sin valor' : JSON.stringify(v))

/** Diferencias entre las filas del CSV (que manda) y las de su espejo JSON. */
function compararPar(nombre: string, csv: FilaEspejo[], json: unknown, esSerie: boolean): string[] {
  const archivo = `${nombre}.json`
  if (!Array.isArray(json)) return [`${archivo}: no es un arreglo JSON (manda el CSV ${nombre}.csv)`]
  if (json.length !== csv.length) return [`${archivo}: tiene ${json.length} filas y ${nombre}.csv tiene ${csv.length} (manda el CSV)`]
  const out: string[] = []
  csv.forEach((fila, i) => {
    if (esSerie && fila['warmup'] === 1) return
    const id = esSerie ? `ts_utc ${String(fila['ts_utc'])}` : `trade_id ${String(fila['trade_id'])}`
    const espejo = json[i] as unknown
    if (espejo === null || typeof espejo !== 'object' || Array.isArray(espejo)) {
      out.push(`${archivo}: fila ${i + 1} (${id}) no es un objeto (manda el CSV)`)
      return
    }
    const o = espejo as Record<string, unknown>
    for (const col of Object.keys(fila)) {
      if (o[col] !== fila[col])
        out.push(`${archivo}: fila ${i + 1} (${id}), columna ${col}: CSV ${mostrar(fila[col])}, JSON ${mostrar(o[col])} (manda el CSV)`)
    }
    for (const col of Object.keys(o)) if (!(col in fila)) out.push(`${archivo}: fila ${i + 1} (${id}), columna ${col} no está en el CSV (manda el CSV)`)
  })
  return out
}

/** Empareja los CSV de `<raíz backtest>/fixtures/` con su espejo y los compara (C11, C12). */
export function compararFixtures(opciones: OpcionesComparar): ResultadoComparar {
  const dirCsv = join(opciones.raizBacktest, 'fixtures')
  const dirJson = join(opciones.raizRadarCore, 'fixtures')
  const diferencias: string[] = []
  let pares = 0
  const conCsv = new Set<string>()

  for (const nombre of nombres(dirCsv, '.csv')) {
    const carpeta = carpetaEspejo(nombre)
    if (carpeta === null) {
      diferencias.push(`${nombre}.csv: el nombre no es de una serie (<activo>_<tf>_indicadores) ni de operaciones (<e>_<activo>_<tf>_trades)`)
      continue
    }
    conCsv.add(`${carpeta}/${nombre}`)
    const rutaJson = join(dirJson, carpeta, `${nombre}.json`)
    if (!existsSync(rutaJson)) {
      diferencias.push(`${nombre}.csv: falta su espejo ${carpeta}/${nombre}.json (manda el CSV)`)
      continue
    }
    pares++
    let json: unknown
    try {
      json = JSON.parse(readFileSync(rutaJson, 'utf8'))
    } catch {
      diferencias.push(`${carpeta}/${nombre}.json: no es JSON válido (manda el CSV)`)
      continue
    }
    diferencias.push(...compararPar(nombre, csvAEspejo(readFileSync(join(dirCsv, `${nombre}.csv`), 'utf8')), json, carpeta === 'series'))
  }

  const carpetas = existsSync(dirJson) ? readdirSync(dirJson).filter((n) => n === 'series' || CARPETA_ESTRATEGIA.test(n)).sort() : []
  for (const carpeta of carpetas) {
    for (const nombre of nombres(join(dirJson, carpeta), '.json'))
      if (!conCsv.has(`${carpeta}/${nombre}`)) diferencias.push(`${carpeta}/${nombre}.json: no tiene su CSV ${nombre}.csv en fixtures/`)
  }
  return { pares, diferencias }
}
