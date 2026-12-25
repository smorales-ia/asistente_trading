import { describe, expect, it } from 'vitest'
import { clasificarBacktest } from 'radar-core'
import type { Criterios, FilaClasificable } from 'radar-core'
import { leerConfiguracion } from '../config.ts'
import { evaluarEstrategia } from './criterios.ts'

// RF-13 · C5 a C10.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   evaluarEstrategia(datos: Datos, criterios: Yaml de criteria.yaml) => { filas: Fila[]; decision: 'activa' | 'descartada' }
//   Fila = { ruta: string; corrida: string; valor: number | null; umbral: string (p. ej. '>= 300'); cumple: boolean }
//   Datos: ver datos.test.ts (la corrida `veto` elegida en `diseno`; cada corrida `robustez` trae `activo_id` y `timeframe`
//   en sus metrics; `noVistos.agrupado` y `prueba.agrupado` son las métricas agrupadas).
const CRITERIOS = leerConfiguracion().criteria
type Metricas = Record<string, unknown>
interface Corrida {
  codigo: string
  metrics: Metricas
}
interface Datos {
  estrategia: 'E1' | 'E2' | 'E3'
  diseno: Corrida | null
  pfPorCombinacion: Record<string, number | null> | null
  robustez: Corrida[]
  noVistos: { corridas: Corrida[]; agrupado: Metricas | null }
  portafolio: Corrida | null
  prueba: { corridas: Corrida[]; agrupado: Metricas | null }
}

const DISENO_BASE: Metricas = {
  operaciones: 400, profit_factor: 1.5, t_stat: 2.5, expectativa_r: 0.3, dias_promedio: 6, mc_dd_p95: 20, mc_pf_p5: 1.2,
  peor_anio_pct: -5, mayor_ganadora_pct: 10, drawdown_max_pct: 12, retorno_neto_pct: 40,
}
const PF_COMBOS: Record<string, number | null> = { 'spx-1d': 1.2, 'ndx-1d': 1.1, 'xauusd-1d': 1.3, 'eurusd-1d': 0.8, 'btcusdt-1d': 0.8, 'spx-4h': 0.8, 'ndx-4h': 0.8, 'xauusd-4h': 0.8, 'eurusd-4h': 0.8, 'btcusdt-4h': 0.8 }

function robustez(activo: string, n: number, pf = 1.3, dd = 15): Corrida[] {
  return Array.from({ length: n }, (_, i) => ({
    codigo: `robustez-e1-${activo}-1d-r${i + 1}`,
    metrics: { activo_id: activo, timeframe: '1d', profit_factor: pf, drawdown_max_pct: dd },
  }))
}

/** La «estrategia que aprueba» de la spec. */
function aprueba(cambios: Partial<Datos> = {}): Datos {
  return {
    estrategia: 'E1',
    diseno: { codigo: 'veto-e1-agrupado-agrupado-sin', metrics: { ...DISENO_BASE } },
    pfPorCombinacion: { ...PF_COMBOS },
    robustez: robustez('spx', 6),
    noVistos: { corridas: [], agrupado: { profit_factor: 1.2 } },
    portafolio: null,
    prueba: { corridas: [], agrupado: { operaciones: 60, profit_factor: 1.3, drawdown_max_pct: 15, expectativa_r: 0.2, retorno_neto_pct: 8 } },
    ...cambios,
  }
}
const conDiseno = (m: Metricas): Datos => aprueba({ diseno: { codigo: 'veto-e1-agrupado-agrupado-sin', metrics: { ...DISENO_BASE, ...m } } })
const conPrueba = (m: Metricas | null): Datos => aprueba({ prueba: { corridas: [], agrupado: m } })

const fila = (f: { ruta: string; corrida: string; valor: number | null; umbral: string; cumple: boolean }) => f
const resumen = (d: Datos) => evaluarEstrategia(d, CRITERIOS).filas.map((f) => [f.ruta, f.valor, f.umbral, f.cumple])

describe('informe · evaluarEstrategia', () => {
  it('C5 · criterios del diseño con valor y umbral', () => {
    const { filas } = evaluarEstrategia(aprueba(), CRITERIOS)
    expect(filas.slice(0, 9).map(fila)).toEqual(
      [
        ['diseno.operaciones_min', 400, '>= 300'],
        ['diseno.activos_pf_1_min', 3, '>= 3'],
        ['diseno.profit_factor_min', 1.5, '>= 1.3'],
        ['diseno.t_stat_min', 2.5, '>= 2'],
        ['diseno.expectativa_r_min', 0.3, '>= 0.2'],
        ['diseno.mc_dd_p95_max_pct', 20, '<= 25'],
        ['diseno.mc_pf_p5_min', 1.2, '>= 1.1'],
        ['diseno.peor_anio_min_pct', -5, '>= -8'],
        ['diseno.mayor_ganadora_max_pct', 10, '<= 25'],
      ].map(([ruta, valor, umbral]) => ({ ruta, corrida: 'veto-e1-agrupado-agrupado-sin', valor, umbral, cumple: true })) as never,
    )

    // las filas que no cumplen dicen lo mismo que el motivo de RF-11 (en los dos sentidos)
    const malo = { profit_factor: 1.1, t_stat: 1.5, mayor_ganadora_pct: 30 }
    const peor = evaluarEstrategia(conDiseno(malo), CRITERIOS).filas.slice(0, 9)
    const fallan = peor.filter((f) => !f.cumple)
    expect(fallan.map((f) => f.ruta)).toEqual(['diseno.profit_factor_min', 'diseno.t_stat_min', 'diseno.mayor_ganadora_max_pct'])
    const motivo = clasificarBacktest({ periodo: 'diseno', ...DISENO_BASE, ...malo } as FilaClasificable, CRITERIOS as unknown as Criterios, { expectativaDisenoR: null }).motivo
    const textos = fallan.map((f) => `${f.ruta}: valor ${String(f.valor)}, umbral ${f.umbral}`)
    for (const t of textos) expect(motivo).toContain(t)
    for (const m of motivo) expect(textos).toContain(m)
  })

  it('C6 · duración media > 10 días exige 0,35R', () => {
    for (const dias of [11, null]) {
      const f = evaluarEstrategia(conDiseno({ dias_promedio: dias }), CRITERIOS).filas[4]
      expect(f).toMatchObject({ ruta: 'diseno.expectativa_r_min_larga', valor: 0.3, umbral: '>= 0.35', cumple: false })
    }
    const f = evaluarEstrategia(conDiseno({ dias_promedio: 10 }), CRITERIOS).filas[4]
    expect(f).toMatchObject({ ruta: 'diseno.expectativa_r_min', umbral: '>= 0.2', cumple: true })
  })

  it('C7 · activos con PF ≥ 1,0', () => {
    const pf = { 'spx-1d': 1.2, 'spx-4h': 0.9, 'ndx-1d': 0.99, 'ndx-4h': 0.98, 'xauusd-1d': 0.7, 'xauusd-4h': 1.0, 'eurusd-1d': 0.5, 'eurusd-4h': 0.5, 'btcusdt-1d': 1.01, 'btcusdt-4h': null }
    const f = evaluarEstrategia(aprueba({ pfPorCombinacion: pf }), CRITERIOS).filas[1]
    expect(f).toMatchObject({ ruta: 'diseno.activos_pf_1_min', valor: 3, umbral: '>= 3', cumple: true })
    const g = evaluarEstrategia(aprueba({ pfPorCombinacion: { ...pf, 'spx-1d': 0.99 } }), CRITERIOS).filas[1]
    expect(g).toMatchObject({ ruta: 'diseno.activos_pf_1_min', valor: 2, umbral: '>= 3', cumple: false })
  })

  it('C8 · robustez por variante con su desplome', () => {
    const rs = robustez('spx', 6)
    rs[1] = { ...rs[1]!, metrics: { ...rs[1]!.metrics, profit_factor: 1.15 } }
    rs[4] = { ...rs[4]!, metrics: { ...rs[4]!.metrics, profit_factor: 0.95 } }
    const { filas } = evaluarEstrategia(aprueba({ robustez: rs }), CRITERIOS)
    const r = filas.slice(9, 27)
    expect(r).toHaveLength(18)
    rs.forEach((c, i) => {
      const tres = r.slice(i * 3, i * 3 + 3)
      expect(tres.map((f) => [f.ruta, f.umbral, f.corrida])).toEqual([
        ['robustez.pf_mayor_que', '> 1.15', c.codigo],
        ['robustez.dd_menor_que_pct', '< 20', c.codigo],
        ['robustez.pf_desplome', '>= 1', c.codigo],
      ])
    })
    expect(r[3]).toMatchObject({ valor: 1.15, cumple: false })
    expect(r[5]).toMatchObject({ ruta: 'robustez.pf_desplome', cumple: true })
    expect(r[12]).toMatchObject({ cumple: false })
    expect(r[14]).toMatchObject({ ruta: 'robustez.pf_desplome', cumple: false })
    const otras = r.filter((_, i) => ![3, 12, 14].includes(i))
    for (const f of otras) expect(f.cumple, `${f.ruta} ${f.corrida}`).toBe(true)
  })

  it('C9 · no vistos y fuera de muestra agrupados', () => {
    const { filas } = evaluarEstrategia(aprueba(), CRITERIOS)
    const resto = filas.slice(27)
    expect(resto.map((f) => [f.ruta, f.corrida, f.valor, f.umbral, f.cumple])).toEqual([
      ['no_vistos.pf_min', 'no_vistos agrupado', 1.2, '>= 1.1', true],
      ['prueba.operaciones_min', 'prueba agrupado', 60, '>= 50', true],
      ['prueba.profit_factor_min', 'prueba agrupado', 1.3, '>= 1.2', true],
      ['prueba.dd_max_pct', 'prueba agrupado', 15, '<= 18', true],
      ['prueba.expectativa_r_min', 'prueba agrupado', 0.2, '>= 0.15', true],
      ['prueba.expectativa_fraccion_diseno_min', 'prueba agrupado', 0.2, '>= 0.15', true],
      ['prueba.neto_positivo', 'prueba agrupado', 8, '> 0', true],
    ])
  })

  it('C10 · decisión activa o descartada', () => {
    expect(evaluarEstrategia(aprueba(), CRITERIOS).decision).toBe('activa')
    // basta una combinación con sus 6 variantes cumpliendo
    const con2 = aprueba({ robustez: [...robustez('spx', 6), ...robustez('ndx', 6, 1.0)] })
    expect(evaluarEstrategia(con2, CRITERIOS).decision).toBe('activa')

    const spxUnaMala = robustez('spx', 6)
    spxUnaMala[2] = { ...spxUnaMala[2]!, metrics: { ...spxUnaMala[2]!.metrics, profit_factor: 1.1 } }
    const casos: [string, Datos][] = [
      ['(a) t_stat 1.9', conDiseno({ t_stat: 1.9 })],
      ['(b) una variante de spx-1d con PF 1.1', aprueba({ robustez: spxUnaMala })],
      ['(c) solo 5 variantes', aprueba({ robustez: robustez('spx', 5) })],
      ['(d) no vistos PF 1.0', aprueba({ noVistos: { corridas: [], agrupado: { profit_factor: 1.0 } } })],
      ['(e) prueba con retorno 0', conPrueba({ operaciones: 60, profit_factor: 1.3, drawdown_max_pct: 15, expectativa_r: 0.2, retorno_neto_pct: 0 })],
      ['(f) diseño null', aprueba({ diseno: null, pfPorCombinacion: null })],
      ['(g) sin robustez', aprueba({ robustez: [] })],
      ['(h) prueba null', conPrueba(null)],
    ]
    for (const [nombre, d] of casos) expect(evaluarEstrategia(d, CRITERIOS).decision, nombre).toBe('descartada')

    // puerta abierta (RN-44): el diseño descartado no detiene a la estrategia declarada, y solo a esa
    const conPuerta = (e: string) => ({ ...CRITERIOS, excepciones: { puerta_abierta: { estrategia: e } } })
    const porPuerta = evaluarEstrategia(conDiseno({ t_stat: 1.9 }), conPuerta('E1'))
    expect(porPuerta.decision).toBe('activa')
    expect(porPuerta.puertaAbierta).toBe(true)
    expect(evaluarEstrategia(conDiseno({ t_stat: 1.9 }), conPuerta('E2')).decision).toBe('descartada')
    // con el diseño cumplido, la puerta no se usa
    expect(evaluarEstrategia(aprueba(), conPuerta('E1')).puertaAbierta).toBe(false)
    // la puerta no salva el fuera de muestra
    expect(evaluarEstrategia(conPrueba(null), conPuerta('E1')).decision).toBe('descartada')

    // (f) las 9 filas de diseño con valor null y sin cumplir
    const f = evaluarEstrategia(casos[5]![1], CRITERIOS).filas
    for (const x of f.slice(0, 9)) {
      expect(x.valor, x.ruta).toBeNull()
      expect(x.cumple, x.ruta).toBe(false)
    }
    // (g) 3 filas de robustez sin corrida
    const rob = evaluarEstrategia(casos[6]![1], CRITERIOS).filas.filter((x) => x.ruta.startsWith('robustez.'))
    expect(rob.map((x) => x.ruta)).toEqual(['robustez.pf_mayor_que', 'robustez.dd_menor_que_pct', 'robustez.pf_desplome'])
    for (const x of rob) expect(x).toMatchObject({ corrida: '—', valor: null, cumple: false })
    // (h) 6 filas de prueba con valor null
    const pr = evaluarEstrategia(casos[7]![1], CRITERIOS).filas.filter((x) => x.ruta.startsWith('prueba.'))
    expect(pr).toHaveLength(6)
    for (const x of pr) expect(x.valor, x.ruta).toBeNull()
    expect(resumen(aprueba()).length).toBeGreaterThan(9)
  })
})
