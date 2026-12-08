import { describe, expect, it } from 'vitest'
import { clasificarBacktest } from './clasificar.ts'

// RF-11 · C1 a C10.
// Contrato de la API que fija este test (la spec la nombra): clasificarBacktest(fila, criterios, contexto)
//   → { clasificacion: 'aprobada' | 'descartada', motivo: string[] }, con contexto = { expectativaDisenoR: number | null }.
// `criterios` = el objeto completo de criteria.yaml (RF-02 C7); `fila` = columnas de `backtests` (RF-08) + `periodo`.
const CRITERIOS = {
  diseno: {
    operaciones_min: 300,
    activos_pf_1_min: 3,
    profit_factor_min: 1.3,
    t_stat_min: 2,
    expectativa_r_min: 0.2,
    expectativa_r_min_larga: 0.35,
    duracion_larga_dias: 10,
    mc_dd_p95_max_pct: 25,
    mc_pf_p5_min: 1.1,
    peor_anio_min_pct: -8,
    mayor_ganadora_max_pct: 25,
  },
  robustez: { variantes: 6, pf_mayor_que: 1.15, dd_menor_que_pct: 20, pf_desplome: 1.0 },
  no_vistos: { pf_min: 1.1 },
  prueba: {
    operaciones_min: 50,
    profit_factor_min: 1.2,
    dd_max_pct: 18,
    expectativa_r_min: 0.15,
    expectativa_fraccion_diseno_min: 0.5,
    neto_positivo: true,
  },
  decision: { activo_pf_min: 1.0, puerta1_activos_min: 3, estados: ['activa', 'descartada'] },
  timeframe: { principal: '1d', score_4h_factor_min: 1.5, pf_min: 1.3, mc_dd_p95_max_pct: 25, ventanas_dia_max: 2 },
}

const DISENO_BASE = {
  periodo: 'diseno',
  operaciones: 400,
  profit_factor: 1.5,
  t_stat: 2.5,
  expectativa_r: 0.3,
  dias_promedio: 6,
  mc_dd_p95: 20,
  mc_pf_p5: 1.2,
  peor_anio_pct: -5,
  mayor_ganadora_pct: 10,
  drawdown_max_pct: 12,
  retorno_neto_pct: 40,
}
const SIN_CONTEXTO = { expectativaDisenoR: null }
const diseno = (cambios: Record<string, unknown> = {}): Record<string, unknown> => ({ ...DISENO_BASE, ...cambios })
const clasificar = (fila: Record<string, unknown>, ctx: { expectativaDisenoR: number | null } = SIN_CONTEXTO, criterios: unknown = CRITERIOS) =>
  clasificarBacktest(fila as never, criterios as never, ctx)

describe('clasificarBacktest', () => {
  it('C1 · diseño que cumple todo queda aprobada', () => {
    expect(clasificar(diseno())).toEqual({ clasificacion: 'aprobada', motivo: [] })
    for (const periodo of ['gestion', 'veto', 'sesgo', 'portafolio'])
      expect(clasificar(diseno({ periodo }))).toEqual({ clasificacion: 'aprobada', motivo: [] })
  })

  it('C2 · cada criterio RN-28 que falla aparece con valor y umbral', () => {
    const casos: [Record<string, unknown>, string][] = [
      [{ operaciones: 299 }, 'diseno.operaciones_min: valor 299, umbral >= 300'],
      [{ profit_factor: 1.29 }, 'diseno.profit_factor_min: valor 1.29, umbral >= 1.3'],
      [{ t_stat: 1.99 }, 'diseno.t_stat_min: valor 1.99, umbral >= 2'],
      [{ expectativa_r: 0.19 }, 'diseno.expectativa_r_min: valor 0.19, umbral >= 0.2'],
      [{ mc_dd_p95: 25.01 }, 'diseno.mc_dd_p95_max_pct: valor 25.01, umbral <= 25'],
      [{ mc_pf_p5: 1.09 }, 'diseno.mc_pf_p5_min: valor 1.09, umbral >= 1.1'],
      [{ peor_anio_pct: -8.01 }, 'diseno.peor_anio_min_pct: valor -8.01, umbral >= -8'],
      [{ mayor_ganadora_pct: 25.01 }, 'diseno.mayor_ganadora_max_pct: valor 25.01, umbral <= 25'],
    ]
    for (const [cambio, motivo] of casos) expect(clasificar(diseno(cambio)), motivo).toEqual({ clasificacion: 'descartada', motivo: [motivo] })
  })

  it('C3 · el umbral cumple y los motivos van en orden fijo', () => {
    const enUmbral = diseno({ operaciones: 300, profit_factor: 1.3, t_stat: 2, expectativa_r: 0.2, mc_dd_p95: 25, mc_pf_p5: 1.1, peor_anio_pct: -8, mayor_ganadora_pct: 25 })
    expect(clasificar(enUmbral)).toEqual({ clasificacion: 'aprobada', motivo: [] })

    const varios = clasificar(diseno({ profit_factor: 1.1, t_stat: 1.5, mayor_ganadora_pct: 30 }))
    expect(varios.clasificacion).toBe('descartada')
    expect(varios.motivo).toEqual([
      'diseno.profit_factor_min: valor 1.1, umbral >= 1.3',
      'diseno.t_stat_min: valor 1.5, umbral >= 2',
      'diseno.mayor_ganadora_max_pct: valor 30, umbral <= 25',
    ])

    // Orden completo de `diseno`: todo falla a la vez.
    const todo = clasificar(diseno({ operaciones: 1, profit_factor: 1, t_stat: 1, expectativa_r: 0.1, mc_dd_p95: 90, mc_pf_p5: 0.5, peor_anio_pct: -30, mayor_ganadora_pct: 90 }))
    expect(todo.motivo.map((m: string) => m.split(':')[0])).toEqual([
      'diseno.operaciones_min',
      'diseno.profit_factor_min',
      'diseno.t_stat_min',
      'diseno.expectativa_r_min',
      'diseno.mc_dd_p95_max_pct',
      'diseno.mc_pf_p5_min',
      'diseno.peor_anio_min_pct',
      'diseno.mayor_ganadora_max_pct',
    ])
  })

  it('C4 · duración media > 10 días exige 0,35R', () => {
    expect(clasificar(diseno({ dias_promedio: 11, expectativa_r: 0.3 }))).toEqual({
      clasificacion: 'descartada',
      motivo: ['diseno.expectativa_r_min_larga: valor 0.3, umbral >= 0.35'],
    })
    expect(clasificar(diseno({ dias_promedio: 10, expectativa_r: 0.3 }))).toEqual({ clasificacion: 'aprobada', motivo: [] })
    expect(clasificar(diseno({ dias_promedio: null, expectativa_r: 0.3 }))).toEqual({
      clasificacion: 'descartada',
      motivo: ['diseno.expectativa_r_min_larga: valor 0.3, umbral >= 0.35'],
    })
  })

  it('C5 · robustez con PF y DD estrictos', () => {
    const fila = (profit_factor: number, drawdown_max_pct: number): Record<string, unknown> => ({ periodo: 'robustez', profit_factor, drawdown_max_pct })
    expect(clasificar(fila(1.16, 19.99))).toEqual({ clasificacion: 'aprobada', motivo: [] })
    expect(clasificar(fila(1.15, 12))).toEqual({ clasificacion: 'descartada', motivo: ['robustez.pf_mayor_que: valor 1.15, umbral > 1.15'] })
    expect(clasificar(fila(1.5, 20))).toEqual({ clasificacion: 'descartada', motivo: ['robustez.dd_menor_que_pct: valor 20, umbral < 20'] })
    // Las demás métricas no se juzgan: operaciones 1 no descarta una fila de robustez.
    expect(clasificar({ ...fila(1.2, 10), operaciones: 1, t_stat: 0 })).toEqual({ clasificacion: 'aprobada', motivo: [] })
  })

  it('C6 · no vistos con PF ≥ 1,1', () => {
    expect(clasificar({ periodo: 'no_visto', profit_factor: 1.1, operaciones: 1 })).toEqual({ clasificacion: 'aprobada', motivo: [] })
    expect(clasificar({ periodo: 'no_visto', profit_factor: 1.09 })).toEqual({ clasificacion: 'descartada', motivo: ['no_vistos.pf_min: valor 1.09, umbral >= 1.1'] })
  })

  it('C7 · fuera de muestra con RN-29', () => {
    const base = { periodo: 'prueba', operaciones: 60, profit_factor: 1.3, drawdown_max_pct: 15, expectativa_r: 0.2, retorno_neto_pct: 8 }
    expect(clasificar(base, { expectativaDisenoR: 0.4 })).toEqual({ clasificacion: 'aprobada', motivo: [] })
    const casos: [Record<string, unknown>, number, string][] = [
      [{ operaciones: 49 }, 0.4, 'prueba.operaciones_min: valor 49, umbral >= 50'],
      [{ profit_factor: 1.19 }, 0.4, 'prueba.profit_factor_min: valor 1.19, umbral >= 1.2'],
      [{ drawdown_max_pct: 18.01 }, 0.4, 'prueba.dd_max_pct: valor 18.01, umbral <= 18'],
      [{ expectativa_r: 0.14 }, 0.4, 'prueba.expectativa_r_min: valor 0.14, umbral >= 0.15'],
      [{}, 0.42, 'prueba.expectativa_fraccion_diseno_min: valor 0.2, umbral >= 0.21'],
      [{ retorno_neto_pct: 0 }, 0.4, 'prueba.neto_positivo: valor 0, umbral > 0'],
    ]
    for (const [cambio, disenoR, motivo] of casos)
      expect(clasificar({ ...base, ...cambio }, { expectativaDisenoR: disenoR }), motivo).toEqual({ clasificacion: 'descartada', motivo: [motivo] })
  })

  it('C8 · lo que falta no aprueba', () => {
    expect(clasificar(diseno({ t_stat: null }))).toEqual({ clasificacion: 'descartada', motivo: ['diseno.t_stat_min: valor null, umbral >= 2'] })
    const prueba = { periodo: 'prueba', operaciones: 60, profit_factor: 1.3, drawdown_max_pct: 15, expectativa_r: 0.2, retorno_neto_pct: 8 }
    expect(clasificar(prueba, { expectativaDisenoR: null })).toEqual({
      clasificacion: 'descartada',
      motivo: ['prueba.expectativa_fraccion_diseno_min: valor 0.2, umbral >= null'],
    })
    const sinUmbral = { ...CRITERIOS, diseno: { ...CRITERIOS.diseno, mc_pf_p5_min: null } }
    expect(clasificar(diseno(), SIN_CONTEXTO, sinUmbral)).toEqual({
      clasificacion: 'descartada',
      motivo: ['diseno.mc_pf_p5_min: valor 1.2, umbral >= null'],
    })
  })

  it('C9 · guardian sin criterios queda descartada', () => {
    expect(clasificar(diseno({ periodo: 'guardian' }))).toEqual({
      clasificacion: 'descartada',
      motivo: ['periodo guardian: sin criterios pre-registrados'],
    })
  })
})

interface FilaFixture {
  codigo: string
  fila: Record<string, unknown>
  esperado: { clasificacion: string; motivo: string[] }
}

describe('fixture de 30 filas', () => {
  it('C10 · las 30 filas de prueba dan lo esperado', async () => {
    const fixture = (await import('../../fixtures/clasificacion/filas.json')).default as unknown as { criterios: Record<string, unknown>; filas: FilaFixture[] }
    const filas = fixture.filas
    expect(filas).toHaveLength(30)
    expect(new Set(filas.map((f) => f.codigo)).size).toBe(30)

    const ACTIVOS = ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt', 'dax', 'usdjpy', 'ethusdt', 'xagusd']
    const llave = (f: Record<string, unknown>): string =>
      JSON.stringify(['estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante', 'params_hash'].map((k) => f[k] ?? null))
    const llaves = new Set<string>()

    filas.forEach((f, i) => {
      // La misma búsqueda que hace el trigger: el mayor expectativa_r de las filas de diseño anteriores del mismo grupo.
      const previas = filas
        .slice(0, i)
        .map((p) => p.fila)
        .filter(
          (p) =>
            p['periodo'] === 'diseno' &&
            p['estrategia_id'] === f.fila['estrategia_id'] &&
            (p['activo_id'] ?? null) === (f.fila['activo_id'] ?? null) &&
            (p['timeframe'] ?? null) === (f.fila['timeframe'] ?? null) &&
            (p['preregistro_id'] ?? null) === (f.fila['preregistro_id'] ?? null) &&
            typeof p['expectativa_r'] === 'number',
        )
      const expectativaDisenoR = previas.length ? Math.max(...previas.map((p) => p['expectativa_r'] as number)) : null
      expect(clasificarBacktest(f.fila as never, fixture.criterios as never, { expectativaDisenoR }), f.codigo).toEqual(f.esperado)

      expect(['E1', 'E2', 'E3']).toContain(f.fila['estrategia_id'])
      expect(f.fila['activo_id'] === null || ACTIVOS.includes(f.fila['activo_id'] as string)).toBe(true)
      expect([null, '1d', '4h']).toContain(f.fila['timeframe'] ?? null)
      expect(f.fila['params_hash']).toMatch(/^[0-9a-f]{64}$/)
      const k = llave(f.fila)
      expect(llaves.has(k), `fila repetida ${f.codigo}`).toBe(false)
      llaves.add(k)
      for (const v of Object.values(f.fila)) if (typeof v === 'number') {
        expect(Math.abs(v)).toBeLessThan(1_000_000)
        expect(Math.abs(v * 10_000 - Math.round(v * 10_000))).toBeLessThan(1e-6)
      }
    })

    // Cobertura mínima: cada caso se cuenta y falla si falta uno.
    const por = (periodo: string) => filas.filter((f) => f.fila['periodo'] === periodo)
    for (const p of ['diseno', 'robustez', 'no_visto', 'prueba'])
      expect(por(p).some((f) => f.esperado.clasificacion === 'aprobada'), `aprobada en ${p}`).toBe(true)
    const soloEse = (ruta: string): boolean => filas.some((f) => f.esperado.motivo.length === 1 && (f.esperado.motivo[0] as string).startsWith(`${ruta}:`))
    for (const ruta of [
      'diseno.operaciones_min', 'diseno.profit_factor_min', 'diseno.t_stat_min', 'diseno.expectativa_r_min', 'diseno.mc_dd_p95_max_pct',
      'diseno.mc_pf_p5_min', 'diseno.peor_anio_min_pct', 'diseno.mayor_ganadora_max_pct', 'diseno.expectativa_r_min_larga',
      'robustez.pf_mayor_que', 'robustez.dd_menor_que_pct', 'no_vistos.pf_min', 'prueba.operaciones_min', 'prueba.profit_factor_min',
      'prueba.dd_max_pct', 'prueba.expectativa_r_min', 'prueba.expectativa_fraccion_diseno_min', 'prueba.neto_positivo',
    ])
      expect(soloEse(ruta), `criterio ${ruta} fallando solo`).toBe(true)
    const crit = fixture.criterios['diseno'] as Record<string, number>
    expect(filas.some((f) => f.fila['periodo'] === 'diseno' && f.fila['operaciones'] === crit['operaciones_min'] && f.esperado.clasificacion === 'aprobada'), 'fila en el umbral').toBe(true)
    expect(filas.some((f) => typeof f.fila['dias_promedio'] === 'number' && (f.fila['dias_promedio'] as number) > 10), 'dias_promedio > 10').toBe(true)
    expect(filas.some((f) => Object.values(f.fila).includes(null as never) && Object.entries(f.fila).some(([k, v]) => v === null && !['activo_id', 'timeframe', 'variante', 'preregistro_id'].includes(k))), 'métrica null').toBe(true)
    expect(por('guardian').length, 'guardian').toBeGreaterThan(0)
    for (const p of ['gestion', 'veto', 'sesgo', 'portafolio']) expect(por(p).length, p).toBeGreaterThan(0)
    expect(filas.some((f) => f.fila['activo_id'] === null && f.fila['timeframe'] === null), 'agrupada').toBe(true)
    expect(filas.some((f) => f.esperado.motivo.length >= 2), 'dos motivos o más').toBe(true)
    const pruebas = filas.map((f, i) => ({ f, i })).filter(({ f }) => f.fila['periodo'] === 'prueba')
    const tieneDiseno = ({ f, i }: { f: FilaFixture; i: number }): boolean =>
      filas.slice(0, i).some((p) => p.fila['periodo'] === 'diseno' && p.fila['estrategia_id'] === f.fila['estrategia_id'] && (p.fila['activo_id'] ?? null) === (f.fila['activo_id'] ?? null) && (p.fila['timeframe'] ?? null) === (f.fila['timeframe'] ?? null) && (p.fila['preregistro_id'] ?? null) === (f.fila['preregistro_id'] ?? null))
    expect(pruebas.some((x) => !tieneDiseno(x)), 'prueba sin diseño previo').toBe(true)
    expect(pruebas.some((x) => tieneDiseno(x)), 'prueba con diseño previo').toBe(true)
  })
})
