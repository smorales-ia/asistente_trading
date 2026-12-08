import { existsSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { descargar } from './descargar.ts'

// RF-03 · C4. Contrato de la API: ver yahoo.test.ts (descargar). `dukascopy-node` se simula entero (sin red).
// La librería real devuelve, con format 'json', objetos { timestamp (ms), open, high, low, close, volume }.
const simulado = vi.hoisted(() => {
  const getHistoricalRates = vi.fn()
  return { getHistoricalRates, default: { getHistoricalRates } }
})
vi.mock('dukascopy-node', () => simulado)

function archivos(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)],
  )
}

describe('dukascopy · descarga', () => {
  it('C4 · Dukascopy mes a mes con pausa de 2–3 s', async () => {
    const eventos: string[] = []
    simulado.getHistoricalRates.mockReset()
    simulado.getHistoricalRates.mockImplementation(async (arg: { dates: { from: Date | string | number } }) => {
      eventos.push('duka')
      const t0 = new Date(arg.dates.from).getTime()
      return [0, 1, 2].map((i) => ({
        timestamp: t0 + i * 3600_000,
        open: 2050 + i,
        high: 2055 + i,
        low: 2045 + i,
        close: 2052 + i,
        volume: 10 + i,
      }))
    })
    const sleep = vi.fn(async (ms: number) => {
      eventos.push(`sleep:${ms}`)
    })
    const f = vi.fn(async () => {
      throw new Error('red prohibida en tests')
    })
    const raiz = mkdtempSync(join(tmpdir(), 'duka-'))

    await descargar('dukascopy', {
      raiz,
      desde: '2024-01',
      hasta: '2024-02',
      simbolo: 'XAUUSD',
      fetch: f as unknown as typeof fetch,
      sleep,
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    })

    expect(simulado.getHistoricalRates).toHaveBeenCalledTimes(2)
    const [a, b] = simulado.getHistoricalRates.mock.calls.map((c) => c[0] as { timeframe: string; instrument: string; dates: { from: unknown; to: unknown } })
    for (const arg of [a, b]) {
      expect(arg?.timeframe).toBe('h1')
      expect(String(arg?.instrument).toLowerCase()).toBe('xauusd')
    }
    const t = (x: unknown): number => new Date(x as Date | string | number).getTime()
    // primer y último instante de cada mes (el último: entre 23:00 del último día y el 00:00 del mes siguiente)
    expect(t(a?.dates.from)).toBe(Date.UTC(2024, 0, 1))
    expect(t(a?.dates.to)).toBeGreaterThanOrEqual(Date.UTC(2024, 0, 31, 23))
    expect(t(a?.dates.to)).toBeLessThanOrEqual(Date.UTC(2024, 1, 1))
    expect(t(b?.dates.from)).toBe(Date.UTC(2024, 1, 1))
    expect(t(b?.dates.to)).toBeGreaterThanOrEqual(Date.UTC(2024, 1, 29, 23))
    expect(t(b?.dates.to)).toBeLessThanOrEqual(Date.UTC(2024, 2, 1))

    // pausa entre el primer y el segundo mes
    const i1 = eventos.indexOf('duka')
    const i2 = eventos.indexOf('duka', i1 + 1)
    const pausas = eventos.slice(i1 + 1, i2).filter((e) => e.startsWith('sleep:'))
    expect(pausas).toHaveLength(1)
    const ms = Number((pausas[0] as string).slice('sleep:'.length))
    expect(ms).toBeGreaterThanOrEqual(2000)
    expect(ms).toBeLessThanOrEqual(3000)

    const guardados = archivos(join(raiz, 'data', 'raw', 'dukascopy'))
    expect(guardados).toHaveLength(2)
    expect(guardados.some((g) => g.includes('2024-01'))).toBe(true)
    expect(guardados.some((g) => g.includes('2024-02'))).toBe(true)
    expect(f).not.toHaveBeenCalled()
  })
})
