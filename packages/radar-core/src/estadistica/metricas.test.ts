import { describe, expect, it } from 'vitest'
import { calcularMetricas } from './metricas.ts'

// RF-08 · C1 a C5 (Spec §3.3 RF-08 · RN-27). Cifras inventadas; tolerancia 1e-9; porcentajes como número (1 = 1 %).
// Contrato de entrada (la spec no fija nombres más allá de los de §6.2): operación con `llenado`, `salida`,
// `resultado_usd`, `r_neto`, `costos_usd`, `financiacion_usd` y `riesgo_usd`; saltada con `motivo`;
// opciones `{ capital_inicial, semilla, remuestreos }`.
interface Op {
  llenado: string
  salida: string
  resultado_usd: number
  r_neto: number
  costos_usd: number
  financiacion_usd: number
  riesgo_usd: number
}

const op = (llenado: string, salida: string, resultado_usd: number, r_neto: number, financiacion_usd = 0, costos_usd = 5): Op => ({
  llenado,
  salida,
  resultado_usd,
  r_neto,
  costos_usd,
  financiacion_usd,
  riesgo_usd: 50,
})

const EJEMPLO_A: Op[] = [
  op('2024-01-02T22:00:00Z', '2024-01-05T22:00:00Z', 100, 2, 2.5),
  op('2024-03-04T22:00:00Z', '2024-03-05T22:00:00Z', -50, -1),
  op('2024-06-03T22:00:00Z', '2024-06-04T22:00:00Z', -50, -1),
  op('2024-09-02T22:00:00Z', '2024-09-03T22:00:00Z', -50, -1),
  op('2025-02-03T22:00:00Z', '2025-02-13T22:00:00Z', 150, 3, 5),
  op('2025-05-05T22:00:00Z', '2025-05-09T22:00:00Z', 100, 2),
]

const OPCIONES = { capital_inicial: 5000, semilla: 20261113, remuestreos: 1000 }
const saltada = (motivo: string) => ({ activo: 'spx', tiempoCierreUtc: '2024-02-01T22:00:00Z', motivo })

const calcular = (ops: Op[], saltadas: ReturnType<typeof saltada>[] = []): any =>
  (calcularMetricas as any)(ops, saltadas, OPCIONES)

const cerca = (calc: unknown, esperado: number): void => {
  expect(typeof calc).toBe('number')
  expect(Math.abs((calc as number) - esperado)).toBeLessThanOrEqual(1e-9)
}

describe('RF-08 · métricas por corrida', () => {
  it('C1 · profit factor, retorno, acierto, ratio, expectativa y mayor ganadora', () => {
    const m = calcular(EJEMPLO_A)
    expect(m.operaciones).toBe(6)
    cerca(m.profit_factor, 350 / 150)
    cerca(m.retorno_neto_pct, 4)
    cerca(m.acierto_pct, 50)
    cerca(m.ratio_promedio, 350 / 3 / 50)
    cerca(m.expectativa_r, 4 / 6)
    cerca(m.mayor_ganadora_pct, 75)
  })

  it('C2 · t-stat con desvío muestral', () => {
    const m = calcular(EJEMPLO_A)
    const muestral = 2 / 3 / (Math.sqrt(52 / 15) / Math.sqrt(6))
    const poblacional = 2 / 3 / (Math.sqrt(26 / 9) / Math.sqrt(6))
    expect(Math.abs(muestral - 0.877058)).toBeLessThan(1e-5)
    expect(Math.abs((m.t_stat as number) - 0.877058)).toBeLessThan(1e-5)
    cerca(m.t_stat, muestral)
    expect(Math.abs((m.t_stat as number) - poblacional)).toBeGreaterThan(0.01)
  })

  it('C3 · drawdown, racha y retorno por año', () => {
    const m = calcular(EJEMPLO_A)
    cerca(m.drawdown_max_pct, (150 / 5100) * 100)
    expect(m.racha_perdedora).toBe(3)
    expect(Object.keys(m.retorno_por_anio).sort()).toEqual(['2024', '2025'])
    cerca(m.retorno_por_anio['2024'], -1)
    cerca(m.retorno_por_anio['2025'], (250 / 4950) * 100)
    cerca(m.peor_anio_pct, -1)
  })

  it('C4 · costo en R, días y saltadas por tamaño', () => {
    const m = calcular(EJEMPLO_A, [saltada('riesgo_fuera_de_rango'), saltada('margen'), saltada('cluster_risk_on')])
    cerca(m.costo_promedio_r_spread, 0.1)
    cerca(m.costo_promedio_r_financiacion, 0.025)
    cerca(m.costo_promedio_r, 0.125)
    cerca(m.dias_promedio, 20 / 6)
    expect(m.saltadas_por_tamano).toBe(2)
    // gemelo de presencia: sin saltadas, ninguna cuenta
    expect(calcular(EJEMPLO_A).saltadas_por_tamano).toBe(0)
  })

  it('C5 · casos sin cifra definida', () => {
    // (a) ninguna operación
    const a = calcular([])
    expect(a.operaciones).toBe(0)
    expect(a.saltadas_por_tamano).toBe(0)
    expect(a.retorno_neto_pct).toBe(0)
    expect(a.drawdown_max_pct).toBe(0)
    expect(a.racha_perdedora).toBe(0)
    expect(a.retorno_por_anio).toEqual({})
    for (const k of [
      'profit_factor',
      'acierto_pct',
      'ratio_promedio',
      'expectativa_r',
      't_stat',
      'peor_anio_pct',
      'mayor_ganadora_pct',
      'costo_promedio_r',
      'dias_promedio',
      'mc_dd_p95',
      'mc_pf_p5',
    ]) {
      expect(a[k], `(a) ${k}`).toBeNull()
    }

    // (b) dos ganadoras: sin perdedoras no hay PF ni ratio
    const b = calcular([
      op('2024-01-02T22:00:00Z', '2024-01-03T22:00:00Z', 100, 2),
      op('2024-02-02T22:00:00Z', '2024-02-03T22:00:00Z', 50, 1),
    ])
    expect(b.profit_factor).toBeNull()
    expect(b.ratio_promedio).toBeNull()
    cerca(b.mayor_ganadora_pct, (100 / 150) * 100)

    // (c) −50, 0, −50: el 0 corta la racha
    const c = calcular([
      op('2024-01-02T22:00:00Z', '2024-01-03T22:00:00Z', -50, -1),
      op('2024-02-02T22:00:00Z', '2024-02-03T22:00:00Z', 0, 0),
      op('2024-03-02T22:00:00Z', '2024-03-03T22:00:00Z', -50, -1),
    ])
    expect(c.acierto_pct).toBe(0)
    expect(c.profit_factor).toBe(0)
    expect(c.ratio_promedio).toBeNull()
    expect(c.racha_perdedora).toBe(1)

    // (d) tres operaciones iguales: desvío 0, sin t-stat
    const d = calcular([
      op('2024-01-02T22:00:00Z', '2024-01-03T22:00:00Z', 50, 1),
      op('2024-02-02T22:00:00Z', '2024-02-03T22:00:00Z', 50, 1),
      op('2024-03-02T22:00:00Z', '2024-03-03T22:00:00Z', 50, 1),
    ])
    expect(d.t_stat).toBeNull()

    // (e) neto negativo: sin mayor ganadora
    const e = calcular([
      op('2024-01-02T22:00:00Z', '2024-01-03T22:00:00Z', -50, -1),
      op('2024-02-02T22:00:00Z', '2024-02-03T22:00:00Z', 30, 0.6),
    ])
    expect(e.mayor_ganadora_pct).toBeNull()
  })
})
