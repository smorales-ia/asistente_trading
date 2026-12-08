import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { descargar } from './descargar.ts'
import { actualizarManifiesto } from './manifiesto.ts'

// RF-03 · C9. Contrato de la API: ver yahoo.test.ts (descargar). El manifiesto se produce con una descarga de
// Yahoo y luego otra de FRED (en ese orden, para que el orden por `path` no sea el de llegada).
const T0 = 1704067200 // 2024-01-01T00:00:00Z
function yahoo(): Response {
  const ts = [0, 1, 2].map((i) => T0 + i * 86400)
  const q = {
    open: [1, 2, 3],
    high: [2, 3, 4],
    low: [0.5, 1.5, 2.5],
    close: [1.5, 2.5, 3.5],
    volume: [10, 20, 30],
  }
  return new Response(JSON.stringify({ chart: { result: [{ timestamp: ts, indicators: { quote: [q] } }], error: null } }))
}
const fred = (): Response => new Response('observation_date,DGS10\n2024-01-02,3.95\n2024-01-03,4.01\n')

describe('manifiesto · forma', () => {
  it('C9 · forma del manifiesto', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'manifiesto-'))
    const f = vi.fn(async (url: string | URL | Request, _init?: RequestInit) =>
      String(url).includes('yahoo') ? yahoo() : fred(),
    )
    const comun = {
      raiz,
      fetch: f as unknown as typeof fetch,
      sleep: async () => {},
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    }
    await descargar('yahoo', { ...comun, desde: '2024-01', hasta: '2024-01', simbolo: '^GSPC' })
    await descargar('fred', { ...comun, simbolo: 'DGS10' })

    const m = JSON.parse(readFileSync(join(raiz, 'data', 'manifest.json'), 'utf8')) as Record<string, unknown>[]
    expect(Array.isArray(m)).toBe(true)
    expect(m.length).toBeGreaterThanOrEqual(2)
    for (const e of m) {
      expect(Object.keys(e).sort()).toEqual(
        ['downloaded_at_utc', 'first_ts', 'last_ts', 'path', 'rows', 'sha256', 'source_url'],
      )
      expect(typeof e.rows).toBe('number')
      expect(String(e.path).startsWith('data/raw/')).toBe(true)
      expect(String(e.sha256)).toMatch(/^[0-9a-f]{64}$/)
      const bytes = readFileSync(join(raiz, String(e.path)))
      expect(e.sha256).toBe(createHash('sha256').update(bytes).digest('hex'))
      expect(Date.parse(String(e.downloaded_at_utc))).toBe(Date.parse('2026-11-26T20:00:00Z'))
      expect(String(e.downloaded_at_utc)).toMatch(/^2026-11-26T20:00:00(\.000)?Z$/)
    }
    const rutas = m.map((e) => String(e.path))
    expect(rutas.some((r) => r.startsWith('data/raw/fred/'))).toBe(true)
    expect(rutas.some((r) => r.startsWith('data/raw/yahoo/'))).toBe(true)
    expect(rutas).toEqual([...rutas].sort())
  })

  it('C6 · la costura de BTC queda en el manifiesto', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'manifiesto-'))
    const entrada = (path: string) => ({
      path,
      source_url: 'https://ejemplo.invalid/x',
      downloaded_at_utc: '2026-11-26T20:00:00Z',
      rows: 1,
      first_ts: '2017-08-01T00:00:00Z',
      last_ts: '2017-08-01T00:00:00Z',
      sha256: 'a'.repeat(64),
    })
    actualizarManifiesto(raiz, [
      entrada('data/raw/bitstamp/BTCUSD/4h/2017-08.csv'),
      entrada('data/raw/binance/BTCUSDT/4h/2017-08.csv'),
      entrada('data/raw/binance/BTCUSDT/1d/2017-08.csv'),
      entrada('data/raw/binance/BTCUSDT/4h/2017-09.csv'),
    ])
    const m = JSON.parse(readFileSync(join(raiz, 'data', 'manifest.json'), 'utf8')) as Record<string, unknown>[]
    expect(m).toHaveLength(4)
    const costura = { activo: 'btcusdt', bitstamp_hasta: '2017-08-16', binance_desde: '2017-08-17', ajuste_precio: false }
    const conCostura = m.filter((e) => String(e.path).endsWith('2017-08.csv'))
    expect(conCostura).toHaveLength(3)
    for (const e of conCostura) {
      const claves = Object.keys(e)
      expect(claves).toHaveLength(8)
      expect(claves[7]).toBe('costura')
      expect(e.costura).toEqual(costura)
      expect(Object.keys(e.costura as object)).toEqual(['activo', 'bitstamp_hasta', 'binance_desde', 'ajuste_precio'])
    }
    const sin = m.find((e) => String(e.path).endsWith('2017-09.csv')) as Record<string, unknown>
    expect(Object.keys(sin)).toEqual(['path', 'source_url', 'downloaded_at_utc', 'rows', 'first_ts', 'last_ts', 'sha256'])
  })
})
