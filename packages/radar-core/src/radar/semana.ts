// Foto de la semana (Tanda 3 · RF-31 · Spec §4.2 Flujo A · §4.6 RF-31 P1 y RF-23 P3 · RN-02 · RN-39). La calcula la Edge
// Function `semana` que llama `RD-semana` el domingo: escalón de riesgo con la misma escalera de `detectar`
// (`reconstruirEscalera`, RNF-01) y caída del capital cerrado desde su máximo. Pura: sin reloj ni azar (RNF-02).
import type { Cierre } from '../motor/escalera.ts'
import { reconstruirEscalera } from './detectar.ts'

export interface EntradaSemana {
  /** `parametros.contenido.capital.base_usd` vigente (el mismo de `detectar`). */
  capitalBase: number
  /** Cierres de las posiciones cerradas, en cualquier orden. */
  cierres: readonly Cierre[]
  /** Instantes de llenado de todas las posiciones, en cualquier orden. */
  llenados: readonly string[]
}

export interface EstadoSemana {
  /** Riesgo por operación de la semana, en % (RN-39). */
  escalonRiesgoPct: number
  /** Caída del capital cerrado desde su máximo, en % (spec RF-31 S2). Sin cierres, 0. */
  drawdownPct: number
}

export function estadoSemana(e: EntradaSemana): EstadoSemana {
  const escalonRiesgoPct = reconstruirEscalera(e).riesgoPct()
  // Capital cerrado en orden de cierre desde `capitalBase` (la cuenta con que la escalera elige su banda).
  const ordenados = [...e.cierres].sort((a, b) => Date.parse(a.tiempoCierreUtc) - Date.parse(b.tiempoCierreUtc))
  let capital = e.capitalBase
  let pico = e.capitalBase
  for (const c of ordenados) {
    capital += c.resultadoUsd
    pico = Math.max(pico, capital)
  }
  const drawdownPct = pico > 0 ? ((pico - capital) / pico) * 100 : 0
  return { escalonRiesgoPct, drawdownPct }
}
