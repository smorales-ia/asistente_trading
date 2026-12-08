// Tamaño en pasos del broker (RF-05 · RN-03): pasos = floor(riesgo ÷ (distancia × valor_por_paso)). La operación se
// salta (no se cuenta como operada) si el riesgo real queda fuera del rango ejecutable o si el margen supera el 25 % del
// capital libre. El rango 0,7–1,1 % de RN-03 se aplica como 70 %–110 % del riesgo del escalón vigente (supuesto S6).
import type { MotivoSaltada } from './tipos.ts'

export const RANGO_EJECUTABLE = [0.7, 1.1] as const
export const MARGEN_MAX_CAPITAL_LIBRE = 0.25
const EPS = 1e-9

export interface EntradaTamano {
  capital: number
  /** Riesgo del escalón vigente en % (1 = 1 %). */
  riesgoPct: number
  /** |nivel − stop| en unidades de precio. */
  distancia: number
  valorPorPaso: number
  precio: number
  margenPct: number
  /** Margen ya usado por posiciones y órdenes colocadas. */
  margenUsadoUsd: number
}

export interface Tamano {
  ejecutable: boolean
  motivo?: MotivoSaltada
  pasos: number
  riesgoUsd: number
  riesgoRealPct: number
  nocional: number
  margenUsd: number
}

/** floor tolerante al ruido de coma flotante (1,1 − 1,095 no da 0,005 exacto). */
function pisoEstable(x: number): number {
  return Math.floor(x + EPS * Math.max(1, Math.abs(x)))
}

export function calcularTamano(e: EntradaTamano): Tamano {
  if (!(e.distancia > 0) || !(e.valorPorPaso > 0)) throw new Error('calcularTamano: distancia y valorPorPaso deben ser positivos')
  const riesgoObjetivo = (e.capital * e.riesgoPct) / 100
  const pasos = Math.max(0, pisoEstable(riesgoObjetivo / (e.distancia * e.valorPorPaso)))
  const riesgoUsd = pasos * e.distancia * e.valorPorPaso
  const riesgoRealPct = e.capital > 0 ? (riesgoUsd / e.capital) * 100 : 0
  const nocional = pasos * e.valorPorPaso * Math.abs(e.precio)
  const margenUsd = (nocional * e.margenPct) / 100
  const base = { pasos, riesgoUsd, riesgoRealPct, nocional, margenUsd }
  const [min, max] = RANGO_EJECUTABLE
  if (pasos <= 0 || riesgoRealPct < min * e.riesgoPct - EPS || riesgoRealPct > max * e.riesgoPct + EPS)
    return { ejecutable: false, motivo: 'riesgo_fuera_de_rango', ...base }
  if (margenUsd > MARGEN_MAX_CAPITAL_LIBRE * (e.capital - e.margenUsadoUsd) + EPS)
    return { ejecutable: false, motivo: 'margen', ...base }
  return { ejecutable: true, ...base }
}
