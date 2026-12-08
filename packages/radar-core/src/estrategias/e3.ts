// E3 · Reversión en rango (RF-09 · RN-22 · RN-06 · RN-07 · RN-08 · RN-11). Función pura sobre velas cerradas: la señal
// sale en la vela de confirmación y solo mira velas hasta ella; el ATR diario en 4h va desplazado (Spec §5.8 · S7).
// Sin salida contra la EMA50 (RN-11); la salida por tiempo viaja en `salidaMaxVelas` y la ejecuta el motor (RF-05).
import { atr, bollinger, ema, rsi } from '../indicadores/indicadores.ts'
import type { Direccion, Senal, Vela } from '../motor/tipos.ts'
import { alinearDiario, armarSenal, en, hayValores } from './comun.ts'
import type { InstrumentoEstrategia, ParamsEstrategias, SeriesE3, Timeframe } from './tipos.ts'

function senalEn(
  velas: readonly Vela[],
  s: SeriesE3,
  p: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  i: number,
): Senal | null {
  const j = i - 1
  const atras = i - p.e3.pendiente_ema50_velas
  if (j < 0 || atras < 0) return null
  const vi = velas[i] as Vela
  const vj = velas[j] as Vela
  const rsiJ = en(s.rsi, j)
  const infJ = en(s.bollinger.inferior, j)
  const supJ = en(s.bollinger.superior, j)
  const infI = en(s.bollinger.inferior, i)
  const media = en(s.bollinger.media, i)
  const supI = en(s.bollinger.superior, i)
  const e50 = en(s.ema50, i)
  const e50Atras = en(s.ema50, atras)
  const e200 = en(s.ema200, i)
  const a = en(s.atr, i)
  const aDiario = en(s.atrDiario, i)
  if (!hayValores(rsiJ, infJ, supJ, infI, media, supI, e50, e50Atras, e200, a, aDiario)) return null

  // Vela de extremo j (umbrales estrictos, S5) y confirmación en i: el cierre vuelve dentro de la banda.
  let direccion: Direccion
  if (rsiJ < p.e3.rsi_sobreventa && vj.close < infJ) direccion = 'largo'
  else if (rsiJ > p.e3.rsi_sobrecompra && vj.close > supJ) direccion = 'corto'
  else return null
  if (!(vi.close >= infI && vi.close <= supI)) return null

  // Sin tendencia en i, con el ATR diario (S7).
  if (!(Math.abs(e50 - e200) < p.e3.sin_tendencia_atr * aDiario)) return null
  if (!(Math.abs(e50 - e50Atras) < p.e3.pendiente_ema50_atr * aDiario)) return null

  // Entrada en el extremo de j e i ± offset (S1); stop en el extremo de j ∓ 1,5 ATR (S2); objetivo = media fija (S8).
  const off = p.entrada.offset_atr * a
  const dist = p.stop.atr_mult * a
  const nivel = direccion === 'largo' ? Math.max(vj.high, vi.high) + off : Math.min(vj.low, vi.low) - off
  const stop = direccion === 'largo' ? vj.low - dist : vj.high + dist
  const riesgo = Math.abs(nivel - stop)
  const recorrido = direccion === 'largo' ? media - nivel : nivel - media
  if (!(recorrido >= p.objetivo.e3_min_r * riesgo)) return null
  return armarSenal(velas, i, 'E3', direccion, nivel, stop, media, instrumento, p.e3.salida_velas)
}

/** Reglas de E3 sobre series ya calculadas. Devuelve las señales en orden de vela. */
export function reglasE3(
  velas: readonly Vela[],
  series: SeriesE3,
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

/**
 * Calcula las series de E3 con los indicadores de RF-01 y los períodos de `params`, y aplica sus reglas. En `1d` el
 * ATR diario es el mismo ATR; en `4h` sale de `velasDiarias`, alineado con `alinearDiario` (obligatorias en 4h).
 */
export function e3(
  velas: readonly Vela[],
  params: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  timeframe: Timeframe = '1d',
  velasDiarias?: readonly Vela[],
): Senal[] {
  const cierres = velas.map((v) => v.close)
  const [rapida, lenta] = params.e3.ema
  const periodoAtr = params.stop.atr_periodo
  const atrTf = atr(
    velas.map((v) => v.high),
    velas.map((v) => v.low),
    cierres,
    periodoAtr,
  )
  let atrDiario: number[] = atrTf
  if (timeframe === '4h') {
    if (!velasDiarias) throw new Error('E3 en 4h necesita las velas diarias para el ATR diario (RN-22)')
    const diario = atr(
      velasDiarias.map((v) => v.high),
      velasDiarias.map((v) => v.low),
      velasDiarias.map((v) => v.close),
      periodoAtr,
    )
    atrDiario = alinearDiario(
      velas.map((v) => v.tiempoCierreUtc),
      velasDiarias,
      diario,
    )
  }
  const b = bollinger(cierres, params.e3.bollinger.periodo, params.e3.bollinger.desvios)
  const series: SeriesE3 = {
    ema50: ema(cierres, rapida as number),
    ema200: ema(cierres, lenta as number),
    rsi: rsi(cierres, params.e3.rsi_periodo),
    atr: atrTf,
    atrDiario,
    bollinger: { inferior: b.inferior, media: b.media, superior: b.superior },
  }
  return reglasE3(velas, series, params, instrumento, timeframe)
}
