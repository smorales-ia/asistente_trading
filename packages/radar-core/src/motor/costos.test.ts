import { describe, expect, it } from 'vitest'
import { costoOperacionUsd, costoPorLadoPrecio } from './costos.ts'

// RF-05 · C8 (RN-15).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   costoPorLadoPrecio(costo: { valor; unidad: 'pt' | 'usd' | 'pips' | 'pct' }, precio): number
//       costo de un lado en unidades de precio (pt y usd = el valor; pips = valor × 0,0001; pct = valor % del precio)
//   costoOperacionUsd({ costo, valorPorPaso, pasos, precioEntrada, precioSalida }): number
//       costo en USD cobrado en la entrada y en la salida (2 lados)
describe('RF-05 · costos', () => {
  it('C8 · costo ida y vuelta en pt, pips y %', () => {
    const a = costoOperacionUsd({
      costo: { valor: 1, unidad: 'pt' },
      valorPorPaso: 0.01,
      pasos: 250,
      precioEntrada: 5000,
      precioSalida: 5040,
    })
    expect(a).toBeCloseTo(5.0, 6)
    const b = costoOperacionUsd({
      costo: { valor: 1.4, unidad: 'pips' },
      valorPorPaso: 1,
      pasos: 10000,
      precioEntrada: 1.1,
      precioSalida: 1.102,
    })
    expect(b).toBeCloseTo(2.8, 6)
    const c = costoOperacionUsd({
      costo: { valor: 0.15, unidad: 'pct' },
      valorPorPaso: 1,
      pasos: 0.01,
      precioEntrada: 50000,
      precioSalida: 52000,
    })
    expect(c).toBeCloseTo(1.53, 6)
  })

  it('C8 · el costo por lado en unidades de precio y nunca es negativo', () => {
    expect(costoPorLadoPrecio({ valor: 1, unidad: 'pt' }, 5000)).toBeCloseTo(1, 9)
    expect(costoPorLadoPrecio({ valor: 2, unidad: 'usd' }, 5000)).toBeCloseTo(2, 9)
    expect(costoPorLadoPrecio({ valor: 1.4, unidad: 'pips' }, 1.1)).toBeCloseTo(0.00014, 9)
    expect(costoPorLadoPrecio({ valor: 0.15, unidad: 'pct' }, 50000)).toBeCloseTo(75, 6)
    for (const unidad of ['pt', 'usd', 'pips', 'pct'] as const) {
      expect(costoPorLadoPrecio({ valor: 0, unidad }, 100)).toBe(0)
      expect(costoPorLadoPrecio({ valor: 0.5, unidad }, 100)).toBeGreaterThan(0)
    }
  })
})
