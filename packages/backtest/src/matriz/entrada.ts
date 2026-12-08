// Entrada de una corrida (RF-10 · C26–C29): lo que `radar-core` no puede hacer por RT-01 (leer archivos).
//   - Velas del CSV de RF-04 (`ts_utc` = apertura) al tipo `Vela` de RF-05 con su hora de cierre (S18): 1d = primer
//     cierre de sesión posterior a `ts_utc` con el horario de `velas/horario.ts` (o `ts_utc` + 24 h sin sesión);
//     4h = `ts_utc` + 4 h, y `cierreDiario` si ese cierre es el de una vela diaria del mismo activo.
//   - `Instrumento` de RF-05 desde `instruments.yaml` y `params.portafolio` (S16).
//   - Series diarias `ema50` y `atr14` para la gestión (S19; en 4h alineadas con `alinearDiario`, RF-09).
// Los eventos macro los carga `eventos/cargar.ts` (RF-07), que se reutiliza tal cual.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { alinearDiario, atr, ema } from 'radar-core'
import type { Clase, Costo, DireccionUsd, Instrumento, Timeframe, Vela } from 'radar-core'
import { isoUtc, leerVelas } from '../datos/csv.ts'
import { cierreSesionUtc, type SesionUtc } from '../velas/horario.ts'
import type { Yaml } from './plan.ts'

const MS_HORA = 3_600_000
const MS_DIA = 86_400_000
/** EMA de la salida de RN-11 («EMA50 al cierre diario»). */
const PERIODO_EMA_SALIDA = 50

export type InstrumentoCorrida = Instrumento & { stopTopePct: number | null }

/** Ruta relativa a la raíz del paquete del CSV de velas de un activo. */
export const archivoVelas = (activo: string, timeframe: Timeframe): string => `data/velas/${activo}_${timeframe}.csv`

function yamlActivo(instruments: Yaml, activo: string): Yaml {
  const activos = instruments['activos']
  const y = activos !== null && typeof activos === 'object' ? (activos as Yaml)[activo] : undefined
  if (y === null || typeof y !== 'object') throw new Error(`instruments.yaml: no existe el activo «${activo}»`)
  return y as Yaml
}

function sesionDe(instruments: Yaml, activo: string): SesionUtc | null {
  const s = yamlActivo(instruments, activo)['session_close_utc']
  return s === null || s === undefined ? null : (s as SesionUtc)
}

/** Hora de cierre de una vela diaria (S18). */
function cierreDiario(tsUtc: string, sesion: SesionUtc | null, cache: Map<string, string>): string {
  const ms = Date.parse(tsUtc)
  if (!Number.isFinite(ms)) throw new Error(`fecha inválida «${tsUtc}»`)
  if (sesion === null) return isoUtc(ms + MS_DIA)
  for (let d = 0; d < 7; d++) {
    const fecha = new Date(ms + d * MS_DIA).toISOString().slice(0, 10)
    let cierre = cache.get(fecha)
    if (cierre === undefined) {
      cierre = cierreSesionUtc(sesion, fecha)
      cache.set(fecha, cierre)
    }
    if (Date.parse(cierre) > ms) return cierre
  }
  throw new Error(`no hay cierre de sesión en la semana siguiente a «${tsUtc}»`)
}

function leerCsv(raiz: string, activo: string, timeframe: Timeframe) {
  const nombre = archivoVelas(activo, timeframe)
  const ruta = join(raiz, nombre)
  if (!existsSync(ruta)) throw new Error(`falta ${nombre}`)
  return leerVelas(readFileSync(ruta, 'utf8'), nombre)
}

/** Velas de `data/velas/<activo>_<tf>.csv` como `Vela` de RF-05 (C26). En 4h lee también el 1d del mismo activo. */
export function leerVelasCorrida(
  raiz: string,
  activo: string,
  timeframe: Timeframe,
  instruments: Yaml,
  cache?: Map<string, Vela[]>,
): Vela[] {
  const clave = `${raiz}\u0000${activo}\u0000${timeframe}`
  const guardadas = cache?.get(clave)
  if (guardadas) return guardadas
  let velas: Vela[]
  if (timeframe === '1d') {
    const sesion = sesionDe(instruments, activo)
    const cierres = new Map<string, string>()
    velas = leerCsv(raiz, activo, '1d').map((v) => ({
      tiempoCierreUtc: cierreDiario(v.ts_utc, sesion, cierres),
      open: v.open,
      high: v.high,
      low: v.low,
      close: v.close,
      cierreDiario: true,
    }))
  } else {
    const diarios = new Set(leerVelasCorrida(raiz, activo, '1d', instruments, cache).map((v) => Date.parse(v.tiempoCierreUtc)))
    velas = leerCsv(raiz, activo, '4h').map((v) => {
      const cierre = Date.parse(v.ts_utc) + 4 * MS_HORA
      return { tiempoCierreUtc: isoUtc(cierre), open: v.open, high: v.high, low: v.low, close: v.close, cierreDiario: diarios.has(cierre) }
    })
  }
  cache?.set(clave, velas)
  return velas
}

/** Primera y última fecha (AAAA-MM-DD, de `ts_utc`) del CSV; `['', '']` si falta (lo informa la validación previa). */
export function rangoArchivo(raiz: string, activo: string, timeframe: Timeframe): readonly [string, string] {
  if (!existsSync(join(raiz, archivoVelas(activo, timeframe)))) return ['', '']
  const v = leerCsv(raiz, activo, timeframe)
  if (v.length === 0) return ['', '']
  return [(v[0] as { ts_utc: string }).ts_utc.slice(0, 10), (v[v.length - 1] as { ts_utc: string }).ts_utc.slice(0, 10)]
}

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** `Instrumento` de RF-05 de un activo (C27 · S16): campos del yaml sin cambio; clústeres y USD de `params.portafolio`. */
export function armarInstrumento(activo: string, instruments: Yaml, params: Yaml): InstrumentoCorrida {
  const y = yamlActivo(instruments, activo)
  const p = (params['portafolio'] ?? {}) as Yaml
  const clusters = (p['clusters'] ?? {}) as Yaml
  const antiUsd = lista(p['anti_usd_largos']).includes(activo)
  const permiteCorto = y['permite_corto'] === true
  const enClusters = Object.keys(clusters).filter((nombre) => lista(clusters[nombre]).includes(activo))
  const costo = y['costo_por_operacion'] as Yaml | null | undefined
  return {
    id: activo,
    clase: y['clase'] as Clase,
    permiteCorto,
    valorPorPaso: y['valor_por_paso'] as number,
    costo: (costo ? { valor: costo['valor'], unidad: costo['unidad'] } : costo) as Costo,
    tasaLargo: y['tasa_largo'] as number,
    tasaCorto: y['tasa_corto'] as number,
    margenPct: y['margen_pct'] as number,
    clusters: { largo: [...enClusters, ...(antiUsd ? ['anti_usd'] : [])], corto: permiteCorto ? enClusters : [] },
    usd: { largo: (antiUsd ? 'contra' : null) as DireccionUsd, corto: (antiUsd ? 'favor' : null) as DireccionUsd },
    stopTopePct: (y['stop_tope_pct'] ?? null) as number | null,
  }
}

/** Series diarias de la gestión (S19, C28): EMA50 y ATR de `stop.atr_periodo` sobre las velas 1d, alineadas a `velas`. */
export function seriesGestion(
  velas: readonly Vela[],
  diarias: readonly Vela[],
  timeframe: Timeframe,
  params: Yaml,
): { ema50: number[]; atr14: number[] } {
  const periodoAtr = ((params['stop'] ?? {}) as Yaml)['atr_periodo']
  if (typeof periodoAtr !== 'number') throw new Error('params.yaml: falta stop.atr_periodo')
  const cierres = diarias.map((v) => v.close)
  const ema50 = ema(cierres, PERIODO_EMA_SALIDA)
  const atr14 = atr(diarias.map((v) => v.high), diarias.map((v) => v.low), cierres, periodoAtr)
  if (timeframe === '1d') return { ema50, atr14 }
  const tiempos = velas.map((v) => v.tiempoCierreUtc)
  return { ema50: alinearDiario(tiempos, diarias, ema50), atr14: alinearDiario(tiempos, diarias, atr14) }
}
