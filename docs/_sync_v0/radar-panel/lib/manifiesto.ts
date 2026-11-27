import { hexDe } from './backtest'

export type FuenteDatos = 'Yahoo' | 'FRED' | 'Dukascopy' | 'Binance' | 'Bitstamp'

export type ArchivoDatos = {
  archivo: string
  descripcion: string
  fuente: FuenteDatos
  filas: number
  primera: string
  ultima: string
  sha256: string
  descargado: string
}

type Base = Omit<ArchivoDatos, 'sha256' | 'primera' | 'ultima' | 'descargado'> & {
  primera: string
  ultima: string
  descargado: string
}

const archivos: Base[] = [
  { archivo: 'yahoo/spx_1d.csv', descripcion: 'S&P 500 · 1d', fuente: 'Yahoo', filas: 3521, primera: '2012-01-03', ultima: '2025-12-31', descargado: '2026-01-04' },
  { archivo: 'yahoo/ndx_1d.csv', descripcion: 'NASDAQ 100 · 1d', fuente: 'Yahoo', filas: 3521, primera: '2012-01-03', ultima: '2025-12-31', descargado: '2026-01-04' },
  { archivo: 'yahoo/gc_1d.csv', descripcion: 'Oro · 1d', fuente: 'Yahoo', filas: 3518, primera: '2012-01-03', ultima: '2025-12-31', descargado: '2026-01-04' },
  { archivo: 'dukascopy/spx_4h.csv', descripcion: 'S&P 500 · 4h', fuente: 'Dukascopy', filas: 20944, primera: '2012-01-02', ultima: '2025-12-31', descargado: '2026-01-04' },
  { archivo: 'dukascopy/ndx_4h.csv', descripcion: 'NASDAQ 100 · 4h', fuente: 'Dukascopy', filas: 20951, primera: '2012-01-02', ultima: '2025-12-31', descargado: '2026-01-04' },
  { archivo: 'dukascopy/xauusd_4h.csv', descripcion: 'Oro · 4h', fuente: 'Dukascopy', filas: 21312, primera: '2012-01-02', ultima: '2025-12-31', descargado: '2026-01-04' },
  { archivo: 'dukascopy/eurusd_1d.csv', descripcion: 'EUR/USD · 1d', fuente: 'Dukascopy', filas: 3643, primera: '2012-01-02', ultima: '2025-12-31', descargado: '2026-01-04' },
  { archivo: 'dukascopy/eurusd_4h.csv', descripcion: 'EUR/USD · 4h', fuente: 'Dukascopy', filas: 21858, primera: '2012-01-02', ultima: '2025-12-31', descargado: '2026-01-04' },
  { archivo: 'bitstamp/btcusd_1d.csv', descripcion: 'BTC · 1d, antes de Binance', fuente: 'Bitstamp', filas: 1323, primera: '2014-01-02', ultima: '2017-08-16', descargado: '2026-01-04' },
  { archivo: 'binance/btcusdt_1d.csv', descripcion: 'BTC · 1d', fuente: 'Binance', filas: 3060, primera: '2017-08-17', ultima: '2025-12-31', descargado: '2026-01-04' },
  { archivo: 'binance/btcusdt_4h.csv', descripcion: 'BTC · 4h', fuente: 'Binance', filas: 18354, primera: '2017-08-17', ultima: '2025-12-31', descargado: '2026-01-04' },
  { archivo: 'yahoo/si_1d.csv', descripcion: 'Plata · 1d · no visto', fuente: 'Yahoo', filas: 3518, primera: '2012-01-03', ultima: '2021-12-31', descargado: '2026-01-05' },
  { archivo: 'yahoo/gdaxi_1d.csv', descripcion: 'DAX · 1d · no visto', fuente: 'Yahoo', filas: 2553, primera: '2012-01-02', ultima: '2021-12-30', descargado: '2026-01-05' },
  { archivo: 'dukascopy/gbpusd_1d.csv', descripcion: 'GBP/USD · 1d · no visto', fuente: 'Dukascopy', filas: 2604, primera: '2012-01-02', ultima: '2021-12-31', descargado: '2026-01-05' },
  { archivo: 'binance/ethusdt_1d.csv', descripcion: 'ETH · 1d · no visto', fuente: 'Binance', filas: 1598, primera: '2017-08-17', ultima: '2021-12-31', descargado: '2026-01-05' },
  { archivo: 'fred/dgs10.csv', descripcion: 'Tasa del Tesoro a 10 años', fuente: 'FRED', filas: 3500, primera: '2012-01-03', ultima: '2025-12-31', descargado: '2026-01-05' },
  { archivo: 'fred/cpiaucsl.csv', descripcion: 'IPC de EE. UU. (mensual)', fuente: 'FRED', filas: 168, primera: '2012-01-01', ultima: '2025-12-01', descargado: '2026-01-05' },
  { archivo: 'fred/payems.csv', descripcion: 'Empleo no agrícola (mensual)', fuente: 'FRED', filas: 168, primera: '2012-01-01', ultima: '2025-12-01', descargado: '2026-01-05' },
]

const iso = (d: string) => `${d}T12:00:00Z`

export const MANIFIESTO: ArchivoDatos[] = archivos.map((a) => ({
  ...a,
  primera: iso(a.primera),
  ultima: iso(a.ultima),
  descargado: iso(a.descargado),
  sha256: hexDe(`sha256:${a.archivo}`),
}))
