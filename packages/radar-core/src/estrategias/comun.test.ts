import { describe, expect, it } from 'vitest'
import { alinearDiario } from './comun.ts'

// RF-09 · C15 (S7): el timeframe superior va desplazado, sin mirar el futuro (Spec §5.8).
describe('RF-09 · funciones comunes', () => {
  it('C15 · alinearDiario sin mirar el futuro', () => {
    const diarias = [
      { tiempoCierreUtc: '2025-01-14T21:00:00Z', open: 1, high: 1, low: 1, close: 1, cierreDiario: true },
      { tiempoCierreUtc: '2025-01-15T21:00:00Z', open: 1, high: 1, low: 1, close: 1, cierreDiario: true },
    ]
    const cierres4h = ['2025-01-14T17:00:00Z', '2025-01-15T13:00:00Z', '2025-01-15T21:00:00Z', '2025-01-16T01:00:00Z']
    const r = alinearDiario(cierres4h, diarias, [5, 7])
    expect(r).toHaveLength(4)
    expect(Number.isNaN(r[0])).toBe(true)
    expect(r.slice(1)).toEqual([5, 7, 7])
  })
})
