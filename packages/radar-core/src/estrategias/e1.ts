// E1 · Pullback en tendencia (RF-09 · RN-20 · RN-06 · RN-07 · RN-08 · RN-11). Función pura sobre velas cerradas: la
// señal sale de la vela cerrada y solo mira velas hasta ella (Spec §5.8). Parámetros de `params.yaml`, nunca por activo.
import { atr, ema, rsi } from '../indicadores/indicadores.ts'
import type { Direccion, Senal, Vela } from '../motor/tipos.ts'
import { armarSenal, en, hayValores, objetivoEnR } from './comun.ts'
import type { InstrumentoEstrategia, ParamsEstrategias, SeriesE1, Timeframe } from './tipos.ts'

/** Vela `k` dentro del tramo (S4): en largo, mínimo ≤ EMA20 y cierre ≥ EMA50; en corto, máximo ≥ EMA20 y cierre ≤ EMA50. */
function enTramo(v: Vela, ema20: number, ema50: number, direccion: Direccion): boolean {
  if (!hayValores(ema20, ema50)) return false
  return direccion === 'largo' ? v.low <= ema20 && v.close >= ema50 : v.high >= ema20 && v.close <= ema50
}

function senalEn(
  velas: readonly Vela[],
  s: SeriesE1,
  p: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  i: number,
): Senal | null {
  const v = velas[i] as Vela
  const e20 = en(s.ema20, i)
  const e50 = en(s.ema50, i)
  const e200 = en(s.ema200, i)
  const r = en(s.rsi, i)
  const a = en(s.atr, i)
  if (!hayValores(e20, e50, e200, r, a)) return null

  // Tendencia en la vela de señal (estricta, S5).
  let direccion: Direccion
  if (v.close > e50 && e50 > e200) direccion = 'largo'
  else if (v.close < e50 && e50 < e200) direccion = 'corto'
  else return null

  // Tramo: racha máxima de velas consecutivas que termina en la de señal (S4); si supera el máximo, no hay señal.
  const max = p.e1.tramo_max_velas
  let velasTramo = 0
  for (let k = i; k >= 0 && velasTramo <= max; k--) {
    if (!enTramo(velas[k] as Vela, en(s.ema20, k), en(s.ema50, k), direccion)) break
    velasTramo++
  }
  if (velasTramo < 1 || velasTramo > max) return null

  // RSI dentro del rango (inclusivo) y extensión acotada.
  const rango = direccion === 'largo' ? p.e1.rsi_largo : p.e1.rsi_corto
  if (!(r >= (rango[0] as number) && r <= (rango[1] as number))) return null
  if (!(Math.abs(v.close - e20) <= p.e1.extension_atr * a)) return null

  let alto = Number.NEGATIVE_INFINITY
  let bajo = Number.POSITIVE_INFINITY
  for (let k = i - velasTramo + 1; k <= i; k++) {
    alto = Math.max(alto, (velas[k] as Vela).high)
    bajo = Math.min(bajo, (velas[k] as Vela).low)
  }
  // Entrada en el extremo del tramo ± offset (RN-06); stop el más amplio entre el tramo y 1,5 ATR (RN-07).
  const off = p.entrada.offset_atr * a
  const dist = p.stop.atr_mult * a
  const nivel = direccion === 'largo' ? alto + off : bajo - off
  const stop = direccion === 'largo' ? Math.min(bajo, nivel - dist) : Math.max(alto, nivel + dist)
  const objetivo = objetivoEnR(direccion, nivel, stop, p.objetivo.r)
  return armarSenal(velas, i, 'E1', direccion, nivel, stop, objetivo, instrumento, null)
}

/** Reglas de E1 sobre series ya calculadas. Devuelve las señales en orden de vela. */
export function reglasE1(
  velas: readonly Vela[],
  series: SeriesE1,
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

/** Calcula las series de E1 con los indicadores de RF-01 y los períodos de `params`, y aplica sus reglas. */
export function e1(
  velas: readonly Vela[],
  params: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  timeframe: Timeframe = '1d',
  _velasDiarias?: readonly Vela[],
): Senal[] {
  const cierres = velas.map((v) => v.close)
  const [rapida, media, lenta] = params.e1.ema
  const series: SeriesE1 = {
    ema20: ema(cierres, rapida as number),
    ema50: ema(cierres, media as number),
    ema200: ema(cierres, lenta as number),
    rsi: rsi(cierres, params.e1.rsi_periodo),
    atr: atr(
      velas.map((v) => v.high),
      velas.map((v) => v.low),
      cierres,
      params.stop.atr_periodo,
    ),
  }
  return reglasE1(velas, series, params, instrumento, timeframe)
}
