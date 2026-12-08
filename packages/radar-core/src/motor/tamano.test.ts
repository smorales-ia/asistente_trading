import { describe, expect, it } from 'vitest'
import { calcularTamano } from './tamano.ts'

// RF-05 · C12 a C14 (RN-03).
// Contrato de la API que fija este test (la spec no nombra la función):
//   calcularTamano({ capital, riesgoPct, distancia, valorPorPaso, precio, margenPct, margenUsadoUsd }):
//       { ejecutable: boolean; motivo?: 'riesgo_fuera_de_rango' | 'margen'; pasos; riesgoUsd; riesgoRealPct; nocional; margenUsd }
//   riesgoPct = riesgo del escalón vigente en % (1 = 1 %); pasos = floor(capital × riesgoPct/100 ÷ (distancia × valorPorPaso));
//   rango ejecutable = 70 %–110 % del riesgo del escalón (S6); margen = nocional × margenPct/100 ≤ 25 % del capital libre
//   (capital − margenUsadoUsd); nocional = pasos × valorPorPaso × precio; riesgoRealPct es % del capital.
const base = { capital: 5000, valorPorPaso: 0.01, precio: 5000, margenPct: 5, margenUsadoUsd: 0 }

describe('RF-05 · tamaño', () => {
  it('C12 · pasos con floor', () => {
    const a = calcularTamano({ ...base, riesgoPct: 1, distancia: 20 })
    expect(a.ejecutable).toBe(true)
    expect(a.pasos).toBe(250)
    expect(a.riesgoUsd).toBeCloseTo(50, 6)
    expect(a.riesgoRealPct).toBeCloseTo(1.0, 6)
    const b = calcularTamano({ ...base, riesgoPct: 1, distancia: 30 })
    expect(b.ejecutable).toBe(true)
    expect(b.pasos).toBe(166)
    expect(b.riesgoUsd).toBeCloseTo(49.8, 6)
    expect(b.riesgoRealPct).toBeCloseTo(0.996, 6)
    const c = calcularTamano({ ...base, riesgoPct: 0.5, distancia: 20 })
    expect(c.ejecutable).toBe(true)
    expect(c.pasos).toBe(125)
    expect(c.riesgoRealPct).toBeCloseTo(0.5, 6)
  })

  it('C13 · salto por riesgo fuera de rango', () => {
    const k = { capital: 5000, valorPorPaso: 0.1, precio: 1000, margenPct: 5, margenUsadoUsd: 0 }
    const a = calcularTamano({ ...k, riesgoPct: 1, distancia: 300 })
    expect(a.pasos).toBe(1)
    expect(a.riesgoRealPct).toBeCloseTo(0.6, 6)
    expect(a.ejecutable).toBe(false)
    expect(a.motivo).toBe('riesgo_fuera_de_rango')
    const b = calcularTamano({ ...k, riesgoPct: 1, distancia: 600 })
    expect(b.pasos).toBe(0)
    expect(b.ejecutable).toBe(false)
    expect(b.motivo).toBe('riesgo_fuera_de_rango')
    const c = calcularTamano({ ...k, riesgoPct: 0.5, distancia: 150 })
    expect(c.pasos).toBe(1)
    expect(c.riesgoRealPct).toBeCloseTo(0.3, 6)
    expect(c.ejecutable).toBe(false)
    expect(c.motivo).toBe('riesgo_fuera_de_rango')
    // gemelo de presencia: con distancia 150 y escalón 1 % sí se opera
    const d = calcularTamano({ ...k, riesgoPct: 1, distancia: 150 })
    expect(d.ejecutable).toBe(true)
    expect(d.pasos).toBe(3)
    expect([a, b, c].filter((r) => !r.ejecutable)).toHaveLength(3)
  })

  it('C14 · salto por margen sobre 25 % del capital libre', () => {
    const ok = calcularTamano({ ...base, riesgoPct: 1, distancia: 20, margenPct: 5 })
    expect(ok.ejecutable).toBe(true)
    expect(ok.nocional).toBeCloseTo(12500, 6)
    expect(ok.margenUsd).toBeCloseTo(625, 6)
    const alto = calcularTamano({ ...base, riesgoPct: 1, distancia: 20, margenPct: 20 })
    expect(alto.ejecutable).toBe(false)
    expect(alto.motivo).toBe('margen')
    expect(alto.margenUsd).toBeCloseTo(2500, 6)
    // el límite es sobre el capital libre: con 3.000 de margen ya usado, 625 > 25 % × 2.000
    const ocupado = calcularTamano({ ...base, riesgoPct: 1, distancia: 20, margenPct: 5, margenUsadoUsd: 3000 })
    expect(ocupado.ejecutable).toBe(false)
    expect(ocupado.motivo).toBe('margen')
  })
})
