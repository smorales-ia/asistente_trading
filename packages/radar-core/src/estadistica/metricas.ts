// Métricas de una corrida (RF-08 · RN-27 · Spec §6.2): funciones puras sobre las operaciones cerradas del motor,
// procesadas en el orden recibido (por salida, S3). Lo que RN-27 dice «en R» va en R; lo demás en USD de la cuenta.
// Una cifra sin definición matemática vale `null` (S8): `metrics.json` (RF-10) es JSON y no admite `Infinity`.
import { drawdownMaxPct, montecarlo } from './montecarlo.ts'
import type { Metricas, OpcionesMetricas, OperacionCerrada, SaltadaCorrida } from './tipos.ts'

const MS_DIA = 86_400_000
/** Motivos de salto por tamaño (RN-03; RF-05 C12 y C13). */
const MOTIVOS_TAMANO = new Set(['riesgo_fuera_de_rango', 'margen'])

const promedio = (xs: readonly number[]): number => xs.reduce((s, x) => s + x, 0) / xs.length

/** Desvío muestral (n − 1, S4). */
function desvioMuestral(xs: readonly number[]): number {
  const m = promedio(xs)
  const suma = xs.reduce((s, x) => s + (x - m) * (x - m), 0)
  return Math.sqrt(suma / (xs.length - 1))
}

function fechaMs(iso: string): number {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) throw new Error(`fecha inválida: «${iso}»`)
  return ms
}

/** Retorno de cada año UTC de salida (S5): Σ del año ÷ capital cerrado al empezar ese año × 100. */
function retornoPorAnio(operaciones: readonly OperacionCerrada[], capitalInicial: number): Record<string, number> {
  const base = new Map<string, number>()
  const suma = new Map<string, number>()
  let capital = capitalInicial
  for (const o of operaciones) {
    const anio = String(new Date(fechaMs(o.salida)).getUTCFullYear()).padStart(4, '0')
    if (!base.has(anio)) {
      base.set(anio, capital)
      suma.set(anio, 0)
    }
    suma.set(anio, (suma.get(anio) as number) + o.resultado_usd)
    capital += o.resultado_usd
  }
  const out: Record<string, number> = {}
  for (const [anio, b] of base) out[anio] = ((suma.get(anio) as number) / b) * 100
  return out
}

/** Mayor número de perdedoras seguidas; una operación con resultado 0 corta la racha (S6). */
function rachaPerdedora(resultados: readonly number[]): number {
  let racha = 0
  let maxima = 0
  for (const r of resultados) {
    racha = r < 0 ? racha + 1 : 0
    if (racha > maxima) maxima = racha
  }
  return maxima
}

/** Métricas de RN-27 de una corrida (S3–S9). No modifica las listas recibidas. */
export function calcularMetricas(
  operaciones: readonly OperacionCerrada[],
  saltadas: readonly SaltadaCorrida[],
  opciones: OpcionesMetricas,
): Metricas {
  const n = operaciones.length
  const capital = opciones.capital_inicial
  const resultados = operaciones.map((o) => o.resultado_usd)
  const ganadoras = resultados.filter((r) => r > 0)
  const perdedoras = resultados.filter((r) => r < 0)
  const ganado = ganadoras.reduce((s, r) => s + r, 0)
  const perdido = -perdedoras.reduce((s, r) => s + r, 0)
  const neto = resultados.reduce((s, r) => s + r, 0)
  const rNeto = operaciones.map((o) => o.r_neto)

  const expectativa = n > 0 ? promedio(rNeto) : null
  let tStat: number | null = null
  if (n >= 2 && expectativa !== null) {
    const sd = desvioMuestral(rNeto)
    if (sd > 0) tStat = expectativa / (sd / Math.sqrt(n))
  }

  const porAnio = retornoPorAnio(operaciones, capital)
  const anios = Object.values(porAnio)
  const spread = n > 0 ? promedio(operaciones.map((o) => o.costos_usd / o.riesgo_usd)) : null
  const financiacion = n > 0 ? promedio(operaciones.map((o) => o.financiacion_usd / o.riesgo_usd)) : null
  const mc = montecarlo(resultados, opciones)

  return {
    operaciones: n,
    saltadas_por_tamano: saltadas.filter((s) => MOTIVOS_TAMANO.has(s.motivo)).length,
    profit_factor: perdedoras.length > 0 ? ganado / perdido : null,
    retorno_neto_pct: (neto / capital) * 100,
    drawdown_max_pct: drawdownMaxPct(resultados, capital),
    acierto_pct: n > 0 ? (ganadoras.length / n) * 100 : null,
    ratio_promedio:
      ganadoras.length > 0 && perdedoras.length > 0 ? ganado / ganadoras.length / (perdido / perdedoras.length) : null,
    expectativa_r: expectativa,
    t_stat: tStat,
    peor_anio_pct: anios.length > 0 ? Math.min(...anios) : null,
    mayor_ganadora_pct: n > 0 && neto > 0 ? (Math.max(...resultados) / neto) * 100 : null,
    racha_perdedora: rachaPerdedora(resultados),
    costo_promedio_r: spread !== null && financiacion !== null ? spread + financiacion : null,
    costo_promedio_r_spread: spread,
    costo_promedio_r_financiacion: financiacion,
    dias_promedio: n > 0 ? promedio(operaciones.map((o) => (fechaMs(o.salida) - fechaMs(o.llenado)) / MS_DIA)) : null,
    mc_dd_p95: mc.mc_dd_p95,
    mc_pf_p5: mc.mc_pf_p5,
    retorno_por_anio: porAnio,
  }
}
