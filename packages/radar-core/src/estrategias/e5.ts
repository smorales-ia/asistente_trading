// E5 · Nuevo máximo o mínimo de 52 semanas (RF-09 · RN-43 · RN-06 · RN-07 · RN-08 · RN-11). Función pura sobre velas
// cerradas: la señal sale de la vela cerrada y solo mira velas hasta ella (Spec §5.8). Parámetros de `params.yaml`,
// nunca por activo (RN-23).
//
// Hipótesis, escrita antes de la primera corrida (ADR-012): el máximo del último año es un ancla para quienes
// participan del mercado; cuesta comprar cerca de él, así que la información buena se incorpora despacio y, una vez
// roto, el precio tiende a continuar, sin una resistencia técnica previa que lo frene (George & Hwang, 2004, publicado
// antes del período de diseño 2005–2018). Una sola condición: ni EMA, ni expansión de rango, ni filtro de sesión.
//
// Lo que los datos del proyecto dijeron y E5 respeta: las estrategias que disparan en la mitad de las velas (E1, E4)
// tienen ventaja bruta cero; E5 es, por construcción, mucho más selectiva que todas. La ventana (252 velas = 52
// semanas bursátiles; 1.512 en 4h, el ×6 que ya usa E2) es de la literatura, no de probar cuál rinde mejor.
import { atr } from '../indicadores/indicadores.ts'
import type { Direccion, Senal, Vela } from '../motor/tipos.ts'
import { armarSenal, en, hayValores, maximoPrevio, minimoPrevio, objetivoEnR, superaTope } from './comun.ts'
import type { InstrumentoEstrategia, ParamsEstrategias, SeriesE5, Timeframe } from './tipos.ts'

/** Lo que `nivelesE5` necesita: el tramo de la ruptura, el ATR de la vela y los parámetros de entrada, stop y objetivo. */
export interface EntradaNivelesE5 {
  direccion: Direccion
  /** Extremo superior del tramo: largo = máximo de la vela de ruptura; corto = mínimo de las N velas anteriores. */
  hi: number
  /** Extremo inferior del tramo: largo = máximo de las N velas anteriores; corto = mínimo de la vela de ruptura. */
  lo: number
  atr: number
  params: Pick<ParamsEstrategias, 'entrada' | 'stop' | 'objetivo'>
  instrumento: InstrumentoEstrategia
}

export interface NivelesE5 {
  nivel: number
  stop: number
  objetivo: number
}

/**
 * Entrada, stop y objetivo de E5 a partir del tramo de la ruptura (RN-06 · RN-07 · RN-08), o `null` si falta un valor,
 * R no es positivo o el stop pasa el tope de RN-07. Es el mismo cálculo de la señal de E5: lo usan el backtest
 * (`senalEn`) y el radar (`detectarSenal`, RF-23), para que no haya dos copias (Spec §1.5 regla 2).
 */
export function nivelesE5(e: EntradaNivelesE5): NivelesE5 | null {
  const { direccion, hi, lo, atr: a, params: p, instrumento } = e
  if (!hayValores(hi, lo, a)) return null
  // Entrada en el extremo de la vela de ruptura ± offset (RN-06); stop el más amplio entre el nivel roto y 1,5 ATR
  // (RN-07), igual que E2: un cierre muy alejado del máximo anual da un stop amplio, menos tamaño (RN-03) y, pasado el
  // tope del activo, descarte. Esa es toda la protección anti-persecución, sin filtro de extensión.
  const off = p.entrada.offset_atr * a
  const dist = p.stop.atr_mult * a
  const nivel = direccion === 'largo' ? hi + off : lo - off
  const stop = direccion === 'largo' ? Math.min(lo, nivel - dist) : Math.max(hi, nivel + dist)
  const objetivo = objetivoEnR(direccion, nivel, stop, p.objetivo.r)
  if (!hayValores(nivel, stop, objetivo) || !(Math.abs(nivel - stop) > 0)) return null
  if (superaTope(instrumento, nivel, stop)) return null
  return { nivel, stop, objetivo }
}

function senalEn(
  velas: readonly Vela[],
  s: SeriesE5,
  p: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  timeframe: Timeframe,
  i: number,
): Senal | null {
  const v = velas[i] as Vela
  const a = en(s.atr, i)
  const n = p.e5.ventana_velas[timeframe]
  const techo = maximoPrevio(velas, i, n)
  const piso = minimoPrevio(velas, i, n)
  if (!hayValores(a, techo, piso)) return null

  // Nuevo extremo anual, estricto: el cierre supera el máximo (o cae bajo el mínimo) de las N velas anteriores.
  let direccion: Direccion
  if (v.close > techo) direccion = 'largo'
  else if (v.close < piso) direccion = 'corto'
  else return null

  // El tramo va del nivel roto al extremo de la vela de ruptura (spec RF-23 S1).
  const largo = direccion === 'largo'
  const n5 = nivelesE5({
    direccion,
    hi: largo ? v.high : piso,
    lo: largo ? techo : v.low,
    atr: a,
    params: p,
    instrumento,
  })
  if (n5 === null) return null
  return armarSenal(velas, i, 'E5', direccion, n5.nivel, n5.stop, n5.objetivo, instrumento, null)
}

/** Reglas de E5 sobre series ya calculadas. Devuelve las señales en orden de vela. */
export function reglasE5(
  velas: readonly Vela[],
  series: SeriesE5,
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

/** Calcula la única serie de E5 (ATR de `stop.atr_periodo`, RF-01) y aplica sus reglas. */
export function e5(
  velas: readonly Vela[],
  params: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  timeframe: Timeframe = '1d',
  _velasDiarias?: readonly Vela[],
): Senal[] {
  const series: SeriesE5 = {
    atr: atr(
      velas.map((v) => v.high),
      velas.map((v) => v.low),
      velas.map((v) => v.close),
      params.stop.atr_periodo,
    ),
  }
  return reglasE5(velas, series, params, instrumento, timeframe)
}
