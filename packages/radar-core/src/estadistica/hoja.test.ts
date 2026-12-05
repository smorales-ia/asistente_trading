import { describe, expect, it } from 'vitest'
import { calcularMetricas } from './metricas.ts'
import hojaJson from '../../fixtures/estadistica/hoja.json'

// RF-08 · C10: valores contra la hoja congelada (`hoja.json`, producida por el generador independiente).
// Contrato de la hoja: { opciones: { capital_inicial, semilla, remuestreos }, operaciones[], saltadas[], azar_primeros[], esperado }.
interface Hoja {
  opciones: { capital_inicial: number; semilla: number; remuestreos: number }
  operaciones: { salida: string; resultado_usd: number }[]
  saltadas: { motivo: string }[]
  azar_primeros: number[]
  esperado: Record<string, unknown>
}
const hoja = hojaJson as unknown as Hoja

function comparar(ruta: string, calc: unknown, esp: unknown): void {
  if (esp === null) {
    expect(calc, ruta).toBeNull()
  } else if (typeof esp === 'number') {
    expect(typeof calc, ruta).toBe('number')
    expect(Math.abs((calc as number) - esp), ruta).toBeLessThanOrEqual(1e-9)
  } else if (typeof esp === 'object') {
    const c = calc as Record<string, unknown>
    expect(Object.keys(c).sort(), ruta).toEqual(Object.keys(esp as object).sort())
    for (const k of Object.keys(esp as object)) comparar(`${ruta}.${k}`, c[k], (esp as Record<string, unknown>)[k])
  } else {
    expect(calc, ruta).toBe(esp)
  }
}

describe('RF-08 · hoja congelada', () => {
  it('C10 · valores contra la hoja congelada', () => {
    // condiciones del Dado
    expect(hoja.operaciones.length).toBeGreaterThanOrEqual(60)
    const anios = new Set(hoja.operaciones.map((o) => o.salida.slice(0, 4)))
    expect(anios.size).toBeGreaterThanOrEqual(3)
    expect(hoja.operaciones.some((o) => o.resultado_usd === 0)).toBe(true)
    expect(hoja.operaciones.some((o) => o.resultado_usd > 0)).toBe(true)
    expect(hoja.operaciones.some((o) => o.resultado_usd < 0)).toBe(true)
    const motivos = hoja.saltadas.map((s) => s.motivo)
    expect(motivos).toContain('riesgo_fuera_de_rango')
    expect(motivos).toContain('margen')
    expect(motivos.some((m) => m !== 'riesgo_fuera_de_rango' && m !== 'margen')).toBe(true)

    const m = (calcularMetricas as any)(hoja.operaciones, hoja.saltadas, hoja.opciones) as Record<string, unknown>
    // `esperado` trae todas las claves que devuelve calcularMetricas, incluidas las de Monte Carlo
    for (const k of Object.keys(m)) expect(Object.keys(hoja.esperado), `falta ${k} en esperado`).toContain(k)
    expect(Object.keys(hoja.esperado)).toContain('mc_dd_p95')
    expect(Object.keys(hoja.esperado)).toContain('mc_pf_p5')
    const aniosCalc = Object.keys(m.retorno_por_anio as object).sort()
    expect(aniosCalc).toEqual([...anios].sort())
    for (const k of Object.keys(hoja.esperado)) comparar(k, m[k], hoja.esperado[k])
  })
})
