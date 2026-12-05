import { describe, expect, it } from 'vitest'
import { calcularMetricas } from './metricas.ts'
import { crearAzar } from './azar.ts'
import hojaJson from '../../fixtures/estadistica/hoja.json'
import paridadJson from '../../fixtures/estadistica/paridad.json'

// RF-08 · C8, C9 y C12 (S9 · S11): Monte Carlo con semilla fija (RNF-02), paridad con el archivo congelado.
const hoja = hojaJson as unknown as {
  opciones: { capital_inicial: number; semilla: number; remuestreos: number }
  operaciones: unknown[]
  saltadas: unknown[]
}
const paridad = paridadJson as unknown as { mc_dd_p95: number; mc_pf_p5: number; azar_primeros: number[] }

const calcular = (ops: unknown[], saltadas: unknown[], opciones: object): any => (calcularMetricas as any)(ops, saltadas, opciones)

const perdida = (i: number) => ({
  llenado: `2024-01-${String(i + 1).padStart(2, '0')}T22:00:00Z`,
  salida: `2024-02-${String(i + 1).padStart(2, '0')}T22:00:00Z`,
  resultado_usd: -50,
  r_neto: -1,
  costos_usd: 0,
  financiacion_usd: 0,
  riesgo_usd: 50,
})
const ganancia = (i: number) => ({
  llenado: `2024-01-${String(i + 1).padStart(2, '0')}T22:00:00Z`,
  salida: `2024-02-${String(i + 1).padStart(2, '0')}T22:00:00Z`,
  resultado_usd: 10,
  r_neto: 0.2,
  costos_usd: 0,
  financiacion_usd: 0,
  riesgo_usd: 50,
})
const OPC = { capital_inicial: 5000, semilla: 20261113, remuestreos: 1000 }

describe('RF-08 · Monte Carlo', () => {
  it('C8 · Monte Carlo con resultado conocido', () => {
    const perdidas = calcular(Array.from({ length: 10 }, (_, i) => perdida(i)), [], OPC)
    expect(Math.abs(perdidas.mc_dd_p95 - 10)).toBeLessThanOrEqual(1e-9)
    expect(perdidas.mc_pf_p5).toBe(0)

    const ganancias = calcular(Array.from({ length: 20 }, (_, i) => ganancia(i)), [], OPC)
    expect(ganancias.mc_dd_p95).toBe(0)
    expect(ganancias.mc_pf_p5).toBeNull()
  })

  it('C9 · misma semilla, mismo resultado', () => {
    const copia = JSON.parse(JSON.stringify(hoja.operaciones))
    const a = calcular(hoja.operaciones, hoja.saltadas, { ...hoja.opciones, semilla: 20261113 })
    const b = calcular(hoja.operaciones, hoja.saltadas, { ...hoja.opciones, semilla: 20261113 })
    const c = calcular(hoja.operaciones, hoja.saltadas, { ...hoja.opciones, semilla: 20261114 })
    expect(a.mc_dd_p95 === b.mc_dd_p95).toBe(true)
    expect(a.mc_pf_p5 === b.mc_pf_p5).toBe(true)
    expect(a.mc_dd_p95 !== c.mc_dd_p95 || a.mc_pf_p5 !== c.mc_pf_p5).toBe(true)
    expect(hoja.operaciones).toEqual(copia)
  })

  it('C12 · paridad en Node', () => {
    const m = calcular(hoja.operaciones, hoja.saltadas, { ...hoja.opciones, semilla: 20261113 })
    const azar = crearAzar(20261113)
    const primeros = Array.from({ length: 5 }, () => azar())
    const calculados = [m.mc_dd_p95, m.mc_pf_p5, ...primeros]
    const congelados = [paridad.mc_dd_p95, paridad.mc_pf_p5, ...paridad.azar_primeros]
    expect(congelados).toHaveLength(7)
    for (let i = 0; i < 7; i++) expect(calculados[i] === congelados[i], `valor ${i}`).toBe(true)
  })
})
