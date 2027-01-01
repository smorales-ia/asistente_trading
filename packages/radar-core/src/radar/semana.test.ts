// Tarea 152 · RF-31 (C2, C3): escalón de riesgo y caída de la semana con la misma escalera de `detectar` (RNF-01).
// Datos inventados, sin red.
//   estadoSemana({ capitalBase, cierres, llenados }) → { escalonRiesgoPct, drawdownPct }
import { describe, expect, it } from 'vitest'
import { estadoSemana, reconstruirEscalera } from '../mod.ts'

const llenados = ['2026-11-02T21:10:00Z', '2026-11-10T21:10:00Z', '2026-11-17T21:10:00Z', '2026-12-01T21:10:00Z']
// En desorden a propósito.
const cierres = [
  { tiempoCierreUtc: '2026-11-19T21:00:00Z', resultadoUsd: -150, rNeto: -0.5 },
  { tiempoCierreUtc: '2026-11-05T21:00:00Z', resultadoUsd: 200, rNeto: 0.8 },
  { tiempoCierreUtc: '2026-11-12T21:00:00Z', resultadoUsd: -300, rNeto: -1 },
]

describe('Tanda 3 · RF-31 · estadoSemana', () => {
  it('RF-31 · C2 · escalón y caída desde el máximo con la escalera de detectar', () => {
    const r = estadoSemana({ capitalBase: 5000, cierres, llenados })
    expect(r.escalonRiesgoPct).toBe(0.5)
    expect(r.drawdownPct).toBeCloseTo(8.653846, 5)
    expect(r.escalonRiesgoPct).toBe(reconstruirEscalera({ capitalBase: 5000, cierres, llenados }).riesgoPct())
  })

  it('RF-31 · C3 · sin cierres y con ganancia: escalón 1 % y caída 0', () => {
    expect(estadoSemana({ capitalBase: 5000, cierres: [], llenados: [] })).toEqual({ escalonRiesgoPct: 1, drawdownPct: 0 })
    const ganancia = [{ tiempoCierreUtc: '2026-11-05T21:00:00Z', resultadoUsd: 300, rNeto: 1 }]
    expect(estadoSemana({ capitalBase: 5000, cierres: ganancia, llenados: [] })).toEqual({ escalonRiesgoPct: 1, drawdownPct: 0 })
  })
})
