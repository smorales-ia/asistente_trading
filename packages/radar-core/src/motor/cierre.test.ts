import { describe, expect, it } from 'vitest'
import * as nucleo from '../mod.ts'
import { calcularCierre } from './cierre.ts'

// Tarea 132 · RF-26 · C1 a C5.
// Contrato que fija este test (la spec deja los nombres al constructor; aquí son los de la base, S2):
//   calcularCierre({ lado, entrada, entrada_real, stop_inicial, stop_actual, objetivo, pasos, valor_por_paso,
//                    abierta_en, precio, motivo, swap_usd, cerrada_en, dolar_observado })
//   → { riesgoUsd, rPlanificado, rReal, slippageR, costoTotalUsd, dias, resultadoUsd, resultadoClp }
//   `entrada` = entrada del plan (senales.entrada); `dolar_observado` es número o null.
// Fixture `fixtures/cierre/casos.json`: { "casos": [ { "id", "datos": {los 14 campos}, "esperado": {los 8} } ] }.
type Datos = Parameters<typeof calcularCierre>[0]
type Salida = ReturnType<typeof calcularCierre>
type Caso = { id: string; datos: Datos; esperado: Record<string, number | null> }

const CAMPOS = [
  'riesgoUsd',
  'rPlanificado',
  'rReal',
  'slippageR',
  'costoTotalUsd',
  'dias',
  'resultadoUsd',
  'resultadoClp',
] as const

const LARGO: Datos = {
  lado: 'largo',
  entrada: 2000,
  entrada_real: 2001,
  stop_inicial: 1970,
  stop_actual: 1970,
  objetivo: 2060,
  pasos: 10,
  valor_por_paso: 0.1,
  abierta_en: '2026-03-02T21:30:00Z',
  precio: 1960,
  motivo: 'gap',
  swap_usd: 2.5,
  cerrada_en: '2026-03-09T02:00:00Z',
  dolar_observado: 950,
}

const CORTO: Datos = {
  lado: 'corto',
  entrada: 100,
  entrada_real: 100,
  stop_inicial: 110,
  stop_actual: 110,
  objetivo: 80,
  pasos: 5,
  valor_por_paso: 1,
  abierta_en: '2026-04-01T21:00:00Z',
  precio: 80,
  motivo: 'tp',
  swap_usd: -1.2,
  cerrada_en: '2026-04-01T23:00:00Z',
  dolar_observado: null,
}

/** Compara los campos nombrados con tolerancia 1e-6; `null` exige `null`. */
function comparar(salida: Salida, esperado: Record<string, number | null>, etiqueta: string) {
  const real = salida as unknown as Record<string, number | null>
  for (const [campo, valor] of Object.entries(esperado)) {
    const obtenido = real[campo]
    if (valor === null) {
      expect(obtenido, `${etiqueta} · ${campo}`).toBeNull()
    } else {
      expect(typeof obtenido, `${etiqueta} · ${campo} es número`).toBe('number')
      expect(Math.abs((obtenido as number) - valor), `${etiqueta} · ${campo}: ${obtenido} ≠ ${valor}`).toBeLessThanOrEqual(1e-6)
    }
  }
}

async function leerCasos(): Promise<Caso[]> {
  const fixture = (await import('../../fixtures/cierre/casos.json')).default as unknown as { casos: Caso[] }
  return fixture.casos
}

describe('RF-26 · calcularCierre', () => {
  it('C1 · stop con gap registra slippage_r', () => {
    comparar(
      calcularCierre(LARGO),
      {
        riesgoUsd: 30,
        resultadoUsd: -43.5,
        rReal: -1.45,
        rPlanificado: -1,
        slippageR: 1 / 3,
        costoTotalUsd: 13.5,
        dias: 7,
        resultadoClp: -41325,
      },
      'C1',
    )
    expect((nucleo as Record<string, unknown>)['calcularCierre'], 'exportada desde mod.ts').toBe(calcularCierre)
  })

  it('C2 · objetivo en corto con abono y salida a mercado', () => {
    comparar(
      calcularCierre(CORTO),
      {
        riesgoUsd: 50,
        resultadoUsd: 101.2,
        rReal: 2.024,
        rPlanificado: 2,
        slippageR: 0,
        costoTotalUsd: -1.2,
        dias: 0,
        resultadoClp: null,
      },
      'C2 corto',
    )
    comparar(
      calcularCierre({
        ...LARGO,
        entrada_real: 2000,
        precio: 2015,
        motivo: 't25',
        swap_usd: 4,
        cerrada_en: '2026-03-27T21:30:00Z',
        dolar_observado: null,
      }),
      {
        resultadoUsd: 11,
        rReal: 11 / 30,
        rPlanificado: 0.5,
        slippageR: null,
        costoTotalUsd: 4,
        dias: 25,
        resultadoClp: null,
      },
      'C2 t25',
    )
  })

  it('C3 · casos del fixture', async () => {
    const casos = await leerCasos()
    expect(casos.length).toBeGreaterThanOrEqual(7)
    expect(new Set(casos.map((c) => c.id)).size, 'id distintos').toBe(casos.length)

    for (const motivo of ['gap', 'stop', 'tp', 'be', 't25']) {
      expect(casos.some((c) => c.datos.motivo === motivo), `falta un caso con motivo ${motivo}`).toBe(true)
    }
    const hay = (que: string, cumple: (d: Datos) => boolean) =>
      expect(casos.some((c) => cumple(c.datos)), `falta el escenario: ${que}`).toBe(true)
    const esStop = (d: Datos) => d.motivo === 'stop' || d.motivo === 'gap'
    hay('largo con stop con gap', (d) => d.lado === 'largo' && esStop(d) && d.precio < d.stop_actual)
    hay('largo con stop exacto', (d) => d.lado === 'largo' && esStop(d) && d.precio === d.stop_actual)
    hay('corto con stop con gap', (d) => d.lado === 'corto' && esStop(d) && d.precio > d.stop_actual)
    hay('corto con objetivo y swap negativo', (d) => d.lado === 'corto' && d.motivo === 'tp' && d.swap_usd < 0)
    hay('largo con be', (d) => d.lado === 'largo' && d.motivo === 'be')
    hay('largo con salida a mercado t25', (d) => d.lado === 'largo' && d.motivo === 't25')
    hay('con dolar_observado', (d) => typeof d.dolar_observado === 'number')
    hay('sin dolar_observado', (d) => d.dolar_observado === null)

    for (const caso of casos) {
      expect(Object.keys(caso.esperado).sort(), `${caso.id} · campos de salida`).toEqual([...CAMPOS].sort())
      comparar(calcularCierre(caso.datos), caso.esperado, caso.id)
    }
  })

  it('C4 · datos imposibles lanzan error', () => {
    expect(() => calcularCierre(LARGO), 'la posición de partida es válida').not.toThrow()
    const imposibles: [string, Datos][] = [
      ['precio = 0', { ...LARGO, precio: 0 }],
      ['pasos = 0', { ...LARGO, pasos: 0 }],
      ['valor_por_paso = 0', { ...LARGO, valor_por_paso: 0 }],
      ['stop_inicial = entrada del plan', { ...LARGO, stop_inicial: 2000 }],
      ['cerrada_en antes de abierta_en', { ...LARGO, cerrada_en: '2026-03-01T21:30:00Z' }],
      ['dolar_observado = 0', { ...LARGO, dolar_observado: 0 }],
    ]
    for (const [que, datos] of imposibles) {
      expect(() => calcularCierre(datos), que).toThrow()
    }
  })

  it('C5 · propiedades: identidad de R y determinismo', async () => {
    const casos = await leerCasos()
    expect(casos.length).toBeGreaterThan(0)

    // Plan llenado exacto, salida en el nivel de la orden o a mercado y swap ≥ 0: el costo nunca es negativo.
    const sinMejora = (d: Datos) => {
      const nivel = d.motivo === 'tp' ? d.objetivo : d.stop_actual
      const aMercado = ['t15', 't25', 'ema50', 'manual'].includes(d.motivo)
      return d.entrada_real === d.entrada && d.swap_usd >= 0 && (aMercado || d.precio === nivel)
    }
    const propios: Caso[] = [
      { id: 'stop exacto sin swap', datos: { ...LARGO, entrada_real: 2000, precio: 1970, motivo: 'stop', swap_usd: 0 }, esperado: {} },
    ]
    let conCostoNoNegativo = 0

    for (const { id, datos } of [...propios, ...casos]) {
      const r = calcularCierre(datos)
      expect(Math.abs(r.rReal - (r.rPlanificado - r.costoTotalUsd / r.riesgoUsd)), `${id} · rReal vs plan`).toBeLessThanOrEqual(1e-9)
      expect(Math.abs(r.rReal - r.resultadoUsd / r.riesgoUsd), `${id} · rReal vs resultado`).toBeLessThanOrEqual(1e-9)
      if (sinMejora(datos)) {
        conCostoNoNegativo++
        expect(r.costoTotalUsd, `${id} · costo`).toBeGreaterThanOrEqual(-1e-9)
      }
      expect(calcularCierre({ ...datos }), `${id} · determinismo`).toEqual(r)
    }
    expect(conCostoNoNegativo).toBeGreaterThan(0)
  })
})
