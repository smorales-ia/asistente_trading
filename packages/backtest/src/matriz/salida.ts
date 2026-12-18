// Salida de una corrida (RF-10 · C15 · C16 · C30 · S11 · S12 · S15 · S17): `results/<run_id>/` con `trades.csv`,
// `equity.csv`, `metrics.json`, `params_hash.txt`, `equity.svg` y `operaciones.json`, y `results/summary.csv` con una
// fila por carpeta de `results/`. Misma entrada → mismos bytes (RNF-02): sin horas del sistema ni orden de disco.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { canonicalHash } from 'radar-core'
import type { OperacionDetallada, ResultadoCorrida } from './corrida.ts'
import type { CorridaPlan, Yaml } from './plan.ts'

const MS_DIA = 86_400_000

/** `activo,timeframe` y las columnas de operaciones de Spec §7.5, en su orden (S11). */
export const COLUMNAS_TRADES = [
  'activo', 'timeframe', 'trade_id', 'side', 'signal_ts', 'tramo_len', 'tramo_high', 'tramo_low', 'ema20', 'ema50', 'ema200',
  'rsi14', 'atr14', 'entry_level', 'stop_level', 'tp_level', 'fill_ts', 'fill_price', 'gap_fill', 'exit_ts', 'exit_price',
  'exit_reason', 'days_held', 'steps', 'risk_pct', 'cost_spread_r', 'cost_funding_r', 'r_gross', 'r_net', 'params_hash',
] as const

/**
 * Los archivos que `escribirCorrida` deja en `results/<run_id>/`, en orden. Es una **lista cerrada**: quien sube o baja
 * una corrida (`corrida/reanudar.ts`) la usa como enumerado, para que nada que quede suelto en la carpeta salga del
 * runner sin que alguien lo decida.
 */
export const ARCHIVOS_CORRIDA = ['trades.csv', 'equity.csv', 'equity.svg', 'metrics.json', 'params_hash.txt', 'operaciones.json'] as const

/** Identidad de la corrida en `metrics.json` y en `summary.csv`. */
export const CLAVES_ID = [
  'codigo', 'estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante', 'variante_gestion', 'veto_macro', 'params_hash',
  'fecha_inicio', 'fecha_fin',
] as const

/** Métricas que son columnas de `backtests` (Spec §6.2), en su orden. */
export const CLAVES_METRICAS = [
  'operaciones', 'saltadas_por_tamano', 'profit_factor', 'retorno_neto_pct', 'drawdown_max_pct', 'acierto_pct',
  'ratio_promedio', 'expectativa_r', 't_stat', 'peor_anio_pct', 'mayor_ganadora_pct', 'racha_perdedora',
  'costo_promedio_r', 'dias_promedio', 'mc_dd_p95', 'mc_pf_p5',
] as const

/** Celda: números con `String(n)`, `null` (o un número no finito) como celda vacía. */
function celda(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : ''
  return String(v)
}

const lineasCsv = (filas: readonly (readonly unknown[])[]): string => filas.map((f) => f.map(celda).join(',')).join('\n') + '\n'

function filaTrade(op: OperacionDetallada, n: number, hash: string): unknown[] {
  const s = op.senal
  const riesgo = op.riesgo_usd
  const spreadR = riesgo > 0 ? op.costos_usd / riesgo : null
  const fundingR = riesgo > 0 ? op.financiacion_usd / riesgo : null
  const rGross = spreadR === null || fundingR === null ? null : op.r_neto + spreadR + fundingR
  const t = op as OperacionDetallada & { tramo_len?: unknown; tramo_high?: unknown; tramo_low?: unknown }
  return [
    op.activo,
    op.timeframe,
    n,
    s.direccion,
    s.tiempoCierreUtc,
    t.tramo_len ?? null, // S17: la señal de RF-09 no trae el tramo
    t.tramo_high ?? null,
    t.tramo_low ?? null,
    op.indicadores.ema20,
    op.indicadores.ema50,
    op.indicadores.ema200,
    op.indicadores.rsi14,
    op.indicadores.atr14,
    s.nivel,
    s.stop,
    s.objetivo,
    op.llenado,
    op.precioLlenado,
    op.precioLlenado !== s.nivel,
    op.salida,
    op.precioSalida,
    op.exit_reason,
    (Date.parse(op.salida) - Date.parse(op.llenado)) / MS_DIA,
    op.pasos,
    op.capitalAntes > 0 ? (riesgo / op.capitalAntes) * 100 : null,
    spreadR,
    fundingR,
    rGross,
    op.r_neto,
    hash,
  ]
}

/** Capital tras cada operación cerrada, en orden de salida, desde `fecha_inicio` y el capital base. */
function curva(corrida: CorridaPlan, ops: readonly OperacionDetallada[], capital: number): [string, number][] {
  const out: [string, number][] = [[`${corrida.fecha_inicio}T00:00:00Z`, capital]]
  let c = capital
  const ordenadas = ops.map((op, i) => ({ op, i })).sort((a, b) => Date.parse(a.op.salida) - Date.parse(b.op.salida) || a.i - b.i)
  for (const { op } of ordenadas) {
    c += op.resultado_usd
    out.push([op.salida, c])
  }
  return out
}

/** La curva como SVG de texto (S11: sin dependencias). Un punto por fila de `equity.csv`. */
function svg(puntos: readonly [string, number][]): string {
  const ancho = 800
  const alto = 300
  const margen = 10
  const valores = puntos.map((p) => p[1])
  const min = Math.min(...valores)
  const max = Math.max(...valores)
  const n = puntos.length
  const xy = puntos.map(([, v], i) => {
    const x = margen + (n > 1 ? (i / (n - 1)) * (ancho - 2 * margen) : 0)
    const y = alto - margen - (max > min ? ((v - min) / (max - min)) * (alto - 2 * margen) : (alto - 2 * margen) / 2)
    return `${x.toFixed(2)},${y.toFixed(2)}`
  })
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}">`,
    `  <polyline fill="none" stroke="#0F766E" stroke-width="2" points="${xy.join(' ')}"/>`,
    '</svg>',
    '',
  ].join('\n')
}

/** `results/summary.csv`: una fila por carpeta con `metrics.json`, ordenadas por `codigo` (C16). */
export function escribirResumen(results: string): void {
  const filas: unknown[][] = []
  const carpetas = readdirSync(results, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
  for (const c of carpetas) {
    const ruta = join(results, c, 'metrics.json')
    if (!existsSync(ruta)) continue
    const m = JSON.parse(readFileSync(ruta, 'utf8')) as Record<string, unknown>
    filas.push([...CLAVES_ID, ...CLAVES_METRICAS].map((k) => m[k]))
  }
  filas.sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : String(a[0]) > String(b[0]) ? 1 : 0))
  writeFileSync(join(results, 'summary.csv'), lineasCsv([[...CLAVES_ID, ...CLAVES_METRICAS], ...filas]))
}

/** Escribe la carpeta de la corrida y regenera `summary.csv`. `params` = el objeto de `params.yaml` (S12). */
export async function escribirCorrida(raiz: string, corrida: CorridaPlan, resultado: ResultadoCorrida, params: Yaml): Promise<void> {
  const hash = await canonicalHash(params)
  const capital = ((params['capital'] ?? {}) as Yaml)['base_usd']
  if (typeof capital !== 'number') throw new Error('params.yaml: falta capital.base_usd')
  const results = join(raiz, 'results')
  const dir = join(results, corrida.codigo)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })

  const ops = resultado.operaciones
  writeFileSync(join(dir, 'trades.csv'), lineasCsv([[...COLUMNAS_TRADES], ...ops.map((op, i) => filaTrade(op, i + 1, hash))]))
  const puntos = curva(corrida, ops, capital)
  writeFileSync(join(dir, 'equity.csv'), lineasCsv([['ts_utc', 'capital_usd'], ...puntos]))
  writeFileSync(join(dir, 'equity.svg'), svg(puntos))
  const metrics = {
    codigo: corrida.codigo,
    estrategia_id: corrida.estrategia_id,
    activo_id: corrida.activo_id,
    timeframe: corrida.timeframe,
    periodo: corrida.periodo,
    variante: corrida.variante,
    variante_gestion: corrida.variante_gestion,
    veto_macro: corrida.veto_macro,
    params_hash: hash,
    fecha_inicio: corrida.fecha_inicio,
    fecha_fin: corrida.fecha_fin,
    ...resultado.metricas,
  }
  writeFileSync(join(dir, 'metrics.json'), JSON.stringify(metrics, null, 2) + '\n')
  writeFileSync(join(dir, 'params_hash.txt'), `${hash}\n`)
  writeFileSync(join(dir, 'operaciones.json'), JSON.stringify({ operaciones: ops, saltadas: resultado.saltadas }, null, 2) + '\n')
  escribirResumen(results)
}
