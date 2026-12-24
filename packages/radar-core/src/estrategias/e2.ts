// E2 · Ruptura con expansión de rango (RF-09 · RN-21 · RN-06 · RN-07 · RN-08 · RN-11). Función pura sobre velas
// cerradas (Spec §5.8): solo precios de apertura, máximo, mínimo y cierre. Parámetros de `params.yaml`, nunca por activo.
import { atr, ema } from '../indicadores/indicadores.ts'
import type { Direccion, Senal, Vela } from '../motor/tipos.ts'
import { armarSenal, en, hayValores, maximoPrevio, minimoPrevio, minutosDeHora, minutosUtc, objetivoEnR } from './comun.ts'
import type { InstrumentoEstrategia, ParamsEstrategias, SeriesE2, Timeframe } from './tipos.ts'

/** RN-21: en 4h la vela de señal cierra dentro de la sesión UTC (bordes inclusivos, S5), salvo BTC (S10). */
const SIN_FILTRO_SESION = 'btcusdt'

function enSesion(v: Vela, p: ParamsEstrategias, instrumento: InstrumentoEstrategia, timeframe: Timeframe): boolean {
  if (timeframe !== '4h' || instrumento.id === SIN_FILTRO_SESION) return true
  const [desde, hasta] = p.e2.sesion_4h_utc
  const m = minutosUtc(v.tiempoCierreUtc)
  return m >= minutosDeHora(desde as string) && m <= minutosDeHora(hasta as string)
}

function senalEn(
  velas: readonly Vela[],
  s: SeriesE2,
  p: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  timeframe: Timeframe,
  i: number,
): Senal | null {
  const v = velas[i] as Vela
  const e200 = en(s.ema200, i)
  const a = en(s.atr, i)
  const n = p.e2.ruptura_velas[timeframe]
  const techo = maximoPrevio(velas, i, n)
  const piso = minimoPrevio(velas, i, n)
  if (!hayValores(e200, a, techo, piso)) return null

  // Tendencia y ruptura estrictas (S5, S6): el nivel roto es el máximo (o mínimo) de las N velas anteriores.
  let direccion: Direccion
  if (v.close > e200 && v.close > techo) direccion = 'largo'
  else if (v.close < e200 && v.close < piso) direccion = 'corto'
  else return null

  if (!(v.high - v.low >= p.e2.expansion_atr * a)) return null
  // Sin filtro de extensión (RN-21, v1.2.4): medía la distancia a la EMA20, la media de las mismas 20 velas cuyo
  // máximo se acaba de romper, así que contradecía la propia ruptura. La función anti-persecución la cumple el stop,
  // anclado al nivel roto: un cierre más alejado da un stop más amplio, que achica el tamaño (RN-03) y, si supera el
  // tope del activo, descarta la operación (RN-07).
  if (!enSesion(v, p, instrumento, timeframe)) return null

  // Entrada en el extremo de la vela de ruptura ± offset (S1); stop el más amplio entre el nivel roto y 1,5 ATR (S2).
  const off = p.entrada.offset_atr * a
  const dist = p.stop.atr_mult * a
  const nivel = direccion === 'largo' ? v.high + off : v.low - off
  const stop = direccion === 'largo' ? Math.min(techo, nivel - dist) : Math.max(piso, nivel + dist)
  const objetivo = objetivoEnR(direccion, nivel, stop, p.objetivo.r)
  return armarSenal(velas, i, 'E2', direccion, nivel, stop, objetivo, instrumento, null)
}

/** Reglas de E2 sobre series ya calculadas. Devuelve las señales en orden de vela. */
export function reglasE2(
  velas: readonly Vela[],
  series: SeriesE2,
  params: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  timeframe: Timeframe = '1d',
): Senal[] {
  const out: Senal[] = []
  for (let i = 0; i < velas.length; i++) {
    const s = senalEn(velas, series, params, instrumento, timeframe, i)
    if (s) out.push(s)
  }
  return out
}

/** Calcula las series de E2 con los indicadores de RF-01 y los períodos de `params`, y aplica sus reglas. */
export function e2(
  velas: readonly Vela[],
  params: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  timeframe: Timeframe = '1d',
  _velasDiarias?: readonly Vela[],
): Senal[] {
  const cierres = velas.map((v) => v.close)
  const series: SeriesE2 = {
    ema200: ema(cierres, params.e2.ema_tendencia),
    atr: atr(
      velas.map((v) => v.high),
      velas.map((v) => v.low),
      cierres,
      params.stop.atr_periodo,
    ),
  }
  return reglasE2(velas, series, params, instrumento, timeframe)
}
