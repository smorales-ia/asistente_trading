import { describe, expect, it } from 'vitest'
import { ORIGEN } from './origen.ts'

// RF-04 · C9.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   ORIGEN: Record<activo, { '4h'?: Origen; '1d'?: Origen }>
//   Origen = { modo: 'copia' | 'remuestreo'; fuente: string; simbolo: string; timeframe: string }
//   (timeframe = el de la fuente: 1h para el re-muestreo, el mismo para la copia)
const copia = (fuente: string, simbolo: string, timeframe: string) => ({ modo: 'copia', fuente, simbolo, timeframe })
const remuestreo = (simbolo: string) => ({ modo: 'remuestreo', fuente: 'dukascopy', simbolo, timeframe: '1h' })

describe('origen · de dónde sale cada vela', () => {
  it('C9 · de dónde sale cada vela', () => {
    expect(Object.keys(ORIGEN).sort()).toEqual(
      ['btcusdt', 'dax', 'ethusdt', 'eurusd', 'ndx', 'spx', 'usdjpy', 'xagusd', 'xauusd'],
    )
    expect(ORIGEN).toEqual({
      spx: { '1d': copia('yahoo', '^GSPC', '1d') },
      ndx: { '1d': copia('yahoo', '^NDX', '1d') },
      dax: { '1d': copia('yahoo', '^GDAXI', '1d'), '4h': remuestreo('DAX') },
      xauusd: { '4h': remuestreo('XAUUSD'), '1d': remuestreo('XAUUSD') },
      eurusd: { '4h': remuestreo('EURUSD'), '1d': remuestreo('EURUSD') },
      usdjpy: { '4h': remuestreo('USDJPY'), '1d': remuestreo('USDJPY') },
      xagusd: { '4h': remuestreo('XAGUSD'), '1d': remuestreo('XAGUSD') },
      btcusdt: ORIGEN.btcusdt,
      ethusdt: { '4h': copia('binance', 'ETHUSDT', '4h'), '1d': copia('binance', 'ETHUSDT', '1d') },
    })
    expect(ORIGEN.spx).not.toHaveProperty('4h')
    expect(ORIGEN.ndx).not.toHaveProperty('4h')
    const texto = JSON.stringify(ORIGEN)
    expect(texto).not.toContain('fred')
  })

  it('C5 · btcusdt declara los dos tramos del empalme', () => {
    const btc = JSON.stringify(ORIGEN.btcusdt)
    for (const t of ['bitstamp', 'BTCUSD', 'binance', 'BTCUSDT', '2017-08-17']) expect(btc).toContain(t)
    const otros = { ...ORIGEN } as Record<string, unknown>
    delete otros.btcusdt
    expect(JSON.stringify(otros)).not.toContain('bitstamp')
    expect(JSON.stringify(ORIGEN)).not.toContain('fred')
    expect(ORIGEN.ethusdt).toEqual({ '4h': copia('binance', 'ETHUSDT', '4h'), '1d': copia('binance', 'ETHUSDT', '1d') })
  })
})
