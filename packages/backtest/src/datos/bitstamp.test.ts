import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { descargar } from './descargar.ts'

// RF-03 · C8. Contrato de la API: ver yahoo.test.ts (descargar). Bitstamp `ohlc` pagina con `start` y `limit`;
// aquí 1200 velas de 4 h (200 días desde 2015-01-01) que el doble sirve en dos páginas: 1000 y 200.
const T0 = Date.UTC(2015, 0, 1) / 1000
const PASO = 14400
const TOTAL = 1200

function pagina(start: number, limit: number): Response {
  const desde = Math.max(0, Math.ceil((start - T0) / PASO))
  const ohlc = Array.from({ length: Math.max(0, Math.min(limit, TOTAL - desde)) }, (_, j) => {
    const k = desde + j
    return {
      timestamp: String(T0 + k * PASO),
      open: `${250 + k}.5`,
      high: `${251 + k}.5`,
      low: `${249 + k}.5`,
      close: `${250 + k}.75`,
      volume: `${10 + (k % 7)}.25`,
    }
  })
  return new Response(JSON.stringify({ data: { pair: 'BTC/USD', ohlc } }), { status: 200 })
}

describe('bitstamp · descarga', () => {
  it('C8 · Bitstamp paginado', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'bitstamp-'))
    const f = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
      const u = new URL(String(url))
      return pagina(Number(u.searchParams.get('start')), Number(u.searchParams.get('limit')))
    })
    await descargar('bitstamp', {
      raiz,
      desde: '2015-01',
      hasta: '2015-08',
      simbolo: 'BTCUSD',
      timeframe: '4h',
      fetch: f as unknown as typeof fetch,
      sleep: async () => {},
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    })

    expect(f).toHaveBeenCalledTimes(2)
    const urls = f.mock.calls.map((c) => new URL(String(c[0])))
    for (const u of urls) {
      expect(u.pathname).toContain('/api/v2/ohlc/btcusd/')
      expect(u.searchParams.get('step')).toBe('14400')
      expect(u.searchParams.get('limit')).toBe('1000')
    }
    const ultimaDeLaPrimera = T0 + 999 * PASO
    expect(Number(urls[1]?.searchParams.get('start'))).toBeGreaterThan(ultimaDeLaPrimera)

    const ruta = join(raiz, 'data', 'manifest.json')
    expect(existsSync(ruta)).toBe(true)
    const m = JSON.parse(readFileSync(ruta, 'utf8')) as { path: string; rows: number }[]
    expect(m.length).toBeGreaterThanOrEqual(1)
    expect(m.reduce((s, e) => s + e.rows, 0)).toBe(1200)
  })

  it('C7 · la descarga de Bitstamp anota la costura', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'bitstamp-'))
    const a0 = Date.UTC(2017, 7, 1) / 1000
    const f = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
      const u = new URL(String(url))
      const start = Number(u.searchParams.get('start'))
      const limit = Number(u.searchParams.get('limit'))
      const desde = Math.max(0, Math.ceil((start - a0) / PASO))
      const ohlc = Array.from({ length: Math.max(0, Math.min(limit, 186 - desde)) }, (_, j) => {
        const k = desde + j
        return { timestamp: String(a0 + k * PASO), open: `${4000 + k}`, high: `${4002 + k}`, low: `${3998 + k}`, close: `${4001 + k}`, volume: '10' }
      })
      return new Response(JSON.stringify({ data: { pair: 'BTC/USD', ohlc } }), { status: 200 })
    })
    await descargar('bitstamp', {
      raiz,
      desde: '2017-08',
      hasta: '2017-08',
      simbolo: 'BTCUSD',
      timeframe: '4h',
      fetch: f as unknown as typeof fetch,
      sleep: async () => {},
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    })
    const m = JSON.parse(readFileSync(join(raiz, 'data', 'manifest.json'), 'utf8')) as Record<string, unknown>[]
    const e = m.find((x) => x.path === 'data/raw/bitstamp/BTCUSD/4h/2017-08.csv') as Record<string, unknown>
    expect(e).toBeDefined()
    expect(e.costura).toEqual({ activo: 'btcusdt', bitstamp_hasta: '2017-08-16', binance_desde: '2017-08-17', ajuste_precio: false })
    expect(e.sha256).toBe(createHash('sha256').update(readFileSync(join(raiz, String(e.path)))).digest('hex'))
  })
})
