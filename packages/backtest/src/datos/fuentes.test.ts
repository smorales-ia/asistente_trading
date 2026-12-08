import { describe, expect, it } from 'vitest'
import { FUENTES } from './fuentes.ts'

// RF-03 · C1.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   FUENTES: Record<string, readonly { simbolo: string; timeframe: string; desde?: string; hasta?: string }[]>
//   (desde y hasta en forma AAAA-MM)
const pares = (fuente: string): string[] =>
  (FUENTES[fuente] ?? []).map((e) => `${e.simbolo}|${e.timeframe}`).sort()

describe('fuentes · catálogo', () => {
  it('C1 · catálogo de RF-03', () => {
    expect(Object.keys(FUENTES).sort()).toEqual(['binance', 'bitstamp', 'dukascopy', 'fred', 'yahoo'])
    expect(Object.keys(FUENTES)).not.toContain('stooq')

    expect(pares('yahoo')).toEqual(['^GDAXI|1d', '^GSPC|1d', '^NDX|1d'])
    expect(pares('fred')).toEqual(['DGS10|1d', 'DTWEXBGS|1d'])
    expect(pares('dukascopy')).toEqual(['DAX|1h', 'EURUSD|1h', 'USDJPY|1h', 'XAGUSD|1h', 'XAUUSD|1h'])
    expect(pares('binance')).toEqual(['BTCUSDT|1d', 'BTCUSDT|4h', 'ETHUSDT|1d', 'ETHUSDT|4h'])
    expect(pares('bitstamp')).toEqual(['BTCUSD|4h'])

    for (const e of FUENTES.binance ?? []) expect(e.desde).toBe('2017-08')
    for (const e of FUENTES.bitstamp ?? []) {
      expect(e.desde).toBe('2011-01')
      expect(e.hasta).toBe('2017-12')
    }
  })
})
