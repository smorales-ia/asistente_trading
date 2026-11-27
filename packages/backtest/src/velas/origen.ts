// De dónde sale cada vela de la matriz (RF-04 · S8 · Spec §7.1 · D-11 · issue #7 §Respuestas). No es un parámetro de
// trading: vive en código y no en `config/` (no cambia el hash del pre-registro).
//   - spx, ndx: diario copiado de Yahoo (sin 4h: Yahoo solo trae diario; RF-04 P3).
//   - dax: diario copiado de Yahoo `^GDAXI`; 4h re-muestreado de Dukascopy `DAX` 1h.
//   - xauusd, eurusd, usdjpy, xagusd: 4h y diario re-muestreados de Dukascopy 1h al cierre de sesión (RN-19).
//   - btcusdt, ethusdt: 4h y diario copiados de Binance (ya coinciden con TradingView, RN-19).
// Nada sale de Bitstamp (sin empalme, RF-04 P4) ni de FRED (no son velas).

export interface Origen {
  modo: 'copia' | 'remuestreo'
  fuente: string
  simbolo: string
  /** Timeframe de la fuente: 1h para el re-muestreo, el mismo que la salida para la copia. */
  timeframe: string
}

export type Timeframe = '4h' | '1d'

const copia = (fuente: string, simbolo: string, timeframe: Timeframe): Origen => ({ modo: 'copia', fuente, simbolo, timeframe })
const remuestreo = (simbolo: string): Origen => ({ modo: 'remuestreo', fuente: 'dukascopy', simbolo, timeframe: '1h' })

export const ORIGEN: Record<string, Partial<Record<Timeframe, Origen>>> = {
  spx: { '1d': copia('yahoo', '^GSPC', '1d') },
  ndx: { '1d': copia('yahoo', '^NDX', '1d') },
  xauusd: { '4h': remuestreo('XAUUSD'), '1d': remuestreo('XAUUSD') },
  eurusd: { '4h': remuestreo('EURUSD'), '1d': remuestreo('EURUSD') },
  btcusdt: { '4h': copia('binance', 'BTCUSDT', '4h'), '1d': copia('binance', 'BTCUSDT', '1d') },
  dax: { '1d': copia('yahoo', '^GDAXI', '1d'), '4h': remuestreo('DAX') },
  usdjpy: { '4h': remuestreo('USDJPY'), '1d': remuestreo('USDJPY') },
  ethusdt: { '4h': copia('binance', 'ETHUSDT', '4h'), '1d': copia('binance', 'ETHUSDT', '1d') },
  xagusd: { '4h': remuestreo('XAGUSD'), '1d': remuestreo('XAGUSD') },
}
