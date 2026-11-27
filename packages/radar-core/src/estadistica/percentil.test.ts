import { describe, expect, it } from 'vitest'
import { percentil } from './percentil.ts'

// RF-08 · C7 (S2): interpolación lineal de hoja de cálculo (PERCENTIL.INC).
describe('RF-08 · percentil', () => {
  it('C7 · PERCENTIL.INC', () => {
    const valores = Array.from({ length: 1000 }, (_, i) => i + 1)
    // desordenados con un orden determinista (sin azar)
    const desordenados = valores.map((_, i) => valores[(i * 377 + 1) % 1000] as number)
    expect(new Set(desordenados).size).toBe(1000)
    expect(desordenados[0]).not.toBe(1)
    expect(Math.abs(percentil(desordenados, 0.95) - 950.05)).toBeLessThanOrEqual(1e-9)
    expect(Math.abs(percentil(desordenados, 0.05) - 50.95)).toBeLessThanOrEqual(1e-9)
    expect(percentil([3, 1, 2], 0.5)).toBe(2)
  })
})
