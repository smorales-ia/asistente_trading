// E4 · Continuación tras pausa de volatilidad (RF-09 · RN-42 · RN-06 · RN-07 · RN-08 · RN-11). Función pura sobre
// velas cerradas: la señal sale de la vela cerrada y solo mira velas hasta ella (Spec §5.8). Parámetros de
// `params.yaml`, nunca por activo.
//
// Hipótesis, escrita antes de la primera corrida (ADR-010): en una tendencia ya establecida, varias velas de rango
// estrecho son una pausa y no un cambio, así que la salida de esa pausa suele continuar la tendencia.
//
// Tres condiciones, no seis: tendencia, pausa y nada más. E2 pide cinco y dos se pelean entre sí (la expansión aleja
// el cierre de la EMA20 que el filtro de extensión quiere cerca); E3 pide seis condiciones raras que se multiplican.
// Por eso E2 generó 337 señales en catorce años y E3 solo 102 (ADR-009).
import { atr, ema } from '../indicadores/indicadores.ts'
import type { Direccion, Senal, Vela } from '../motor/tipos.ts'
import { armarSenal, en, hayValores, objetivoEnR } from './comun.ts'
import type { InstrumentoEstrategia, ParamsEstrategias, SeriesE4, Timeframe } from './tipos.ts'

/** Vela `k` en pausa: su rango (máximo − mínimo) cabe dentro de `pausa_rango_atr` veces el ATR de esa misma vela. */
function enPausa(v: Vela, atrK: number, factor: number): boolean {
  if (!hayValores(atrK)) return false
  return v.high - v.low <= factor * atrK
}

function senalEn(
  velas: readonly Vela[],
  s: SeriesE4,
  p: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  i: number,
): Senal | null {
  const v = velas[i] as Vela
  const e50 = en(s.ema50, i)
  const e200 = en(s.ema200, i)
  const a = en(s.atr, i)
  if (!hayValores(e50, e200, a)) return null

  // Tendencia en la vela de señal, la misma de E1 (RN-20): estricta, sin empates.
  let direccion: Direccion
  if (v.close > e50 && e50 > e200) direccion = 'largo'
  else if (v.close < e50 && e50 < e200) direccion = 'corto'
  else return null

  // Pausa: racha de velas de rango estrecho que termina en la de señal. Se cuenta hacia atrás y se corta en la
  // primera vela ancha; si la racha pasa del máximo, la pausa dejó de serlo y no hay señal (igual que el tramo de E1).
  const min = p.e4.pausa_min_velas
  const max = p.e4.pausa_max_velas
  let velasPausa = 0
  for (let k = i; k >= 0 && velasPausa <= max; k--) {
    if (!enPausa(velas[k] as Vela, en(s.atr, k), p.e4.pausa_rango_atr)) break
    velasPausa++
  }
  if (velasPausa < min || velasPausa > max) return null

  let alto = Number.NEGATIVE_INFINITY
  let bajo = Number.POSITIVE_INFINITY
  for (let k = i - velasPausa + 1; k <= i; k++) {
    alto = Math.max(alto, (velas[k] as Vela).high)
    bajo = Math.min(bajo, (velas[k] as Vela).low)
  }

  // Entrada al romper el extremo de la pausa ± offset (RN-06).
  const off = p.entrada.offset_atr * a
  const nivel = direccion === 'largo' ? alto + off : bajo - off
  // Stop: el más amplio entre el extremo opuesto de la pausa y 1,5 ATR, como manda RN-07 para todas las estrategias.
  // La pausa es estrecha por definición, así que en la práctica manda el ATR: E4 **no** tiene el stop más corto que
  // las demás, y el tamaño por RN-03 no cambia por venir de una pausa (ADR-010 §Lo que se cayó al implementarla).
  const dist = p.stop.atr_mult * a
  const stop = direccion === 'largo' ? Math.min(bajo, nivel - dist) : Math.max(alto, nivel + dist)
  const objetivo = objetivoEnR(direccion, nivel, stop, p.objetivo.r)
  return armarSenal(velas, i, 'E4', direccion, nivel, stop, objetivo, instrumento, null)
}

/** Reglas de E4 sobre series ya calculadas. Devuelve las señales en orden de vela. */
export function reglasE4(
  velas: readonly Vela[],
  series: SeriesE4,
  params: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  _timeframe: Timeframe = '1d',
): Senal[] {
  const out: Senal[] = []
  for (let i = 0; i < velas.length; i++) {
    const s = senalEn(velas, series, params, instrumento, i)
    if (s) out.push(s)
  }
  return out
}

/** Calcula las series de E4 con los indicadores de RF-01 y los períodos de `params`, y aplica sus reglas. */
export function e4(
  velas: readonly Vela[],
  params: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  timeframe: Timeframe = '1d',
  _velasDiarias?: readonly Vela[],
): Senal[] {
  const cierres = velas.map((v) => v.close)
  const [media, lenta] = params.e4.ema
  const series: SeriesE4 = {
    ema50: ema(cierres, media as number),
    ema200: ema(cierres, lenta as number),
    atr: atr(
      velas.map((v) => v.high),
      velas.map((v) => v.low),
      cierres,
      params.stop.atr_periodo,
    ),
  }
  return reglasE4(velas, series, params, instrumento, timeframe)
}
