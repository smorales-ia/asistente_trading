// Tipos de las estrategias E1 a E5 (RF-09 · Spec §5.2). TypeScript puro, sin dependencias (RT-01).
// `Vela` y `Senal` son las de `motor/tipos.ts` (RF-05): una sola señal para backtest y radar (Spec §1.5 regla 2).
import type { Senal, Vela } from '../motor/tipos.ts'

export type { Senal, Vela }

export type Timeframe = '1d' | '4h'

/** Lo que la estrategia necesita del activo: su id y el tope de stop de RN-07 (`stop_tope_pct`; `null` = sin tope). */
export interface InstrumentoEstrategia {
  id: string
  stopTopePct: number | null
}

/** Series de indicadores alineadas con las velas (`NaN` mientras no hay valor, RN-18). */
export type Serie = readonly number[]

/** E1 (RN-20): EMA20, EMA50 y EMA200 de `e1.ema`, RSI de `e1.rsi_periodo` y ATR de `stop.atr_periodo`. */
export interface SeriesE1 {
  ema20: Serie
  ema50: Serie
  ema200: Serie
  rsi: Serie
  atr: Serie
}

/** E4 (RN-42): las dos EMA de tendencia y el ATR. Sin RSI ni Bollinger: E4 tiene tres condiciones, no seis. */
export interface SeriesE4 {
  ema50: Serie
  ema200: Serie
  atr: Serie
}

/** E2 (RN-21): EMA de tendencia (`e2.ema_tendencia`) y ATR. Sin EMA de extensión desde v1.2.4. */
export interface SeriesE2 {
  ema200: Serie
  atr: Serie
}

/** E5 (RN-43): solo el ATR. Una condición, ningún indicador de tendencia: el nuevo extremo anual ya es la tendencia. */
export interface SeriesE5 {
  atr: Serie
}

/** E3 (RN-22): EMA50 y EMA200 de `e3.ema`, RSI, ATR del timeframe, ATR diario y Bollinger de `e3.bollinger`. */
export interface SeriesE3 {
  ema50: Serie
  ema200: Serie
  rsi: Serie
  atr: Serie
  atrDiario: Serie
  bollinger: { inferior: Serie; media: Serie; superior: Serie }
}

/** Parámetros de las estrategias con la forma anidada de `params.yaml` (RF-02); nunca por activo (RN-23). */
export interface ParamsEstrategias {
  e1: {
    ema: readonly number[]
    rsi_periodo: number
    rsi_largo: readonly number[]
    rsi_corto: readonly number[]
    tramo_max_velas: number
    extension_atr: number
  }
  e2: {
    ema_tendencia: number
    ruptura_velas: Readonly<Record<Timeframe, number>>
    expansion_atr: number
    sesion_4h_utc: readonly string[]
  }
  e5: {
    ventana_velas: Readonly<Record<Timeframe, number>>
  }
  e4: {
    ema: readonly number[]
    pausa_min_velas: number
    pausa_max_velas: number
    pausa_rango_atr: number
  }
  e3: {
    ema: readonly number[]
    rsi_periodo: number
    bollinger: { periodo: number; desvios: number }
    rsi_sobreventa: number
    rsi_sobrecompra: number
    sin_tendencia_atr: number
    pendiente_ema50_velas: number
    pendiente_ema50_atr: number
    salida_velas: number
  }
  entrada: { offset_atr: number }
  stop: { atr_periodo: number; atr_mult: number }
  objetivo: { r: number; e3_min_r: number }
}
