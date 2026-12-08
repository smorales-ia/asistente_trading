// De dónde sale cada vela de la matriz (RF-04 · S8 · Spec §7.1 · D-11 · issue #7 §Respuestas). No es un parámetro de
// trading: vive en código y no en `config/` (no cambia el hash del pre-registro).
//   - spx, ndx: diario copiado de Yahoo (sin 4h: Yahoo solo trae diario; RF-04 P3).
//   - dax: diario copiado de Yahoo `^GDAXI`; 4h re-muestreado de Dukascopy `DAX` 1h.
//   - xauusd, eurusd, usdjpy, xagusd: 4h y diario re-muestreados de Dukascopy 1h al cierre de sesión (RN-19).
//   - ethusdt: 4h y diario copiados de Binance (ya coinciden con TradingView, RN-19).
//   - btcusdt: empalme (issue #32 · SC-24 · RN-24 + Spec §7.1). Velas con apertura antes de 2017-08-17T00:00Z salen de
//     Bitstamp BTCUSD 4h (el 4h copiado; el diario re-muestreado al cierre de sesión de btcusdt, RN-19) y desde esa hora
//     de Binance BTCUSDT (4h y diario copiados). Sin ajuste de precio y sin rellenar huecos en la costura (Spec §5.8).
// Nada sale de FRED (no son velas). La costura queda anotada en `data/manifest.json` (`manifiesto.ts`).

export interface Origen {
  modo: 'copia' | 'remuestreo'
  fuente: string
  simbolo: string
  /** Timeframe de la fuente: 1h o 4h para el re-muestreo, el mismo que la salida para la copia. */
  timeframe: string
}

/** Dos fuentes en una serie: `antes` para las velas que abren antes de `costura`, `despues` desde `costura`. */
export interface Empalme {
  modo: 'empalme'
  /** Primer instante UTC del tramo `despues` (`AAAA-MM-DDTHH:MM:SSZ`). */
  costura: string
  antes: Origen
  despues: Origen
}

export type Timeframe = '4h' | '1d'

/** La costura de BTC (issue #32): la misma que se anota en `data/manifest.json`, en ese orden de claves. */
export const COSTURA_BTC = {
  activo: 'btcusdt',
  bitstamp_hasta: '2017-08-16',
  binance_desde: '2017-08-17',
  ajuste_precio: false,
} as const

const copia = (fuente: string, simbolo: string, timeframe: Timeframe): Origen => ({ modo: 'copia', fuente, simbolo, timeframe })
const remuestreo = (simbolo: string, fuente = 'dukascopy', timeframe = '1h'): Origen => ({ modo: 'remuestreo', fuente, simbolo, timeframe })
const empalmeBtc = (antes: Origen, despues: Origen): Empalme => ({
  modo: 'empalme',
  costura: `${COSTURA_BTC.binance_desde}T00:00:00Z`,
  antes,
  despues,
})

export const ORIGEN: Record<string, Partial<Record<Timeframe, Origen | Empalme>>> = {
  spx: { '1d': copia('yahoo', '^GSPC', '1d') },
  ndx: { '1d': copia('yahoo', '^NDX', '1d') },
  xauusd: { '4h': remuestreo('XAUUSD'), '1d': remuestreo('XAUUSD') },
  eurusd: { '4h': remuestreo('EURUSD'), '1d': remuestreo('EURUSD') },
  btcusdt: {
    '4h': empalmeBtc(copia('bitstamp', 'BTCUSD', '4h'), copia('binance', 'BTCUSDT', '4h')),
    '1d': empalmeBtc(remuestreo('BTCUSD', 'bitstamp', '4h'), copia('binance', 'BTCUSDT', '1d')),
  },
  dax: { '1d': copia('yahoo', '^GDAXI', '1d'), '4h': remuestreo('DAX') },
  usdjpy: { '4h': remuestreo('USDJPY'), '1d': remuestreo('USDJPY') },
  ethusdt: { '4h': copia('binance', 'ETHUSDT', '4h'), '1d': copia('binance', 'ETHUSDT', '1d') },
  xagusd: { '4h': remuestreo('XAGUSD'), '1d': remuestreo('XAGUSD') },
}
