import { describe, expect, it } from 'vitest'
import { drawdownMaxPct } from './montecarlo.ts'
import casosJson from '../../fixtures/caida/casos.json'

// Tarea 152 · RF-28 · C2 (RN-46 «la misma función»): el fixture que también lee el pgTAP de `caida_maxima_pct` dice lo
// mismo que `drawdownMaxPct`. Datos inventados.
const casos = casosJson as unknown as { id: string; capital: number; resultados: number[]; esperado: number }[]

const MINIMOS = [
  { nombre: 'lista vacía', resultados: [] as number[], capital: null, esperado: 0 },
  { nombre: '[-100,-100,-50,-50,-50] con 5000', resultados: [-100, -100, -50, -50, -50], capital: 5000, esperado: 7 },
  { nombre: '[100,-300,500,-200] con 5000', resultados: [100, -300, 500, -200], capital: 5000, esperado: 5.769 },
]

describe('RF-28 · caida_maxima_pct y radar-core', () => {
  it('RF-28 · C2 · el fixture es drawdownMaxPct', () => {
    for (const minimo of MINIMOS) {
      const caso = casos.find(
        (c) =>
          JSON.stringify(c.resultados) === JSON.stringify(minimo.resultados) &&
          (minimo.capital === null || c.capital === minimo.capital),
      )
      expect(caso, minimo.nombre).toBeDefined()
      expect(caso!.esperado, minimo.nombre).toBeCloseTo(minimo.esperado, 3)
    }
    const soloGanancias = casos.filter((c) => c.resultados.length > 0 && c.resultados.every((r) => r > 0))
    expect(soloGanancias.length, 'falta un caso de solo ganancias').toBeGreaterThan(0)
    for (const c of soloGanancias) expect(c.esperado, c.id).toBe(0)
    for (const c of casos) {
      expect(Math.abs(drawdownMaxPct(c.resultados, c.capital) - c.esperado), c.id).toBeLessThan(1e-9)
    }
  })
})
