import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { leerConfiguracion } from '../config.ts'
import { ORIGEN } from '../velas/origen.ts'
import { ESTRATEGIAS, planDeBloque, type CorridaPlan } from './plan.ts'

// RF-10 · C2, C3, C9, C10 y C31.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   planDeBloque(bloque, params, ctx?): CorridaPlan[]   (pura; lanza Error si falta algo declarado en params)
//   CorridaPlan = { codigo, estrategia_id: 'E1'|'E2'|'E3', activo_id, timeframe, periodo, variante, variante_gestion,
//                   veto_macro, fecha_inicio, fecha_fin, combinaciones: [{ activo, timeframe, fecha_inicio, fecha_fin }],
//                   params?: objeto completo de params.yaml con la ruta de una variante de robustez cambiada }
//   ctx = { variantesGestion?: { E1, E2, E3 }, vetoElegido?: { E1, E2, E3 }, vivas?: { E1, E2, E3 → ['spx-1d', …] },
//           rangoVelas?: (activo, timeframe) => [inicio, fin] }
const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'config')
type Yaml = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const paramsReales = (): Yaml => structuredClone(leerConfiguracion(CONFIG).params) as Yaml

const ACTIVOS = ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt']
const TFS = ['1d', '4h']
const PARES_CON_DATOS = ['spx-1d', 'ndx-1d', 'xauusd-1d', 'xauusd-4h', 'eurusd-1d', 'eurusd-4h', 'btcusdt-1d', 'btcusdt-4h']
const GESTION: Record<string, string> = { E1: 'be_1r', E2: 'sin_be', E3: 'sin_be', E4: 'sin_be', E5: 'sin_be' }
const VARIANTES_ROBUSTEZ = [
  { ruta: 'e1.ema.0', valor: 17 },
  { ruta: 'e1.ema.1', valor: 45 },
  { ruta: 'e1.rsi_periodo', valor: 12 },
  { ruta: 'e1.extension_atr', valor: 1.1 },
  { ruta: 'e1.tramo_max_velas', valor: 4 },
  { ruta: 'stop.atr_mult', valor: 1.7 },
]
const conRobustez = (variantes: unknown): Yaml => ({ ...paramsReales(), robustez: variantes === undefined ? undefined : { variantes } })

describe('plan · bloques de la matriz', () => {
  it('C1 · plan base sin 4h de índices: una corrida por estrategia y par con datos', () => {
    const plan = planDeBloque('base', paramsReales())
    // Derivado, no fijo: al sumar E4 (RN-42) el bloque pasó de 24 a 32 corridas y un número a mano se rompía.
    expect(plan).toHaveLength(ESTRATEGIAS.length * PARES_CON_DATOS.length)
    const esperados = ESTRATEGIAS.flatMap((e) =>
      PARES_CON_DATOS.map((par) => `base-${e.toLowerCase()}-${par}-base`),
    )
    expect(plan.map((c) => c.codigo).sort()).toEqual([...esperados].sort())
    expect(new Set(plan.map((c) => c.codigo)).size).toBe(ESTRATEGIAS.length * PARES_CON_DATOS.length)
    expect(plan.map((c) => c.codigo)).toContain('base-e1-spx-1d-base')
    expect(plan.map((c) => c.codigo).filter((k) => k.includes('-spx-4h-') || k.includes('-ndx-4h-'))).toEqual([])
    for (const c of plan) {
      expect(c.periodo).toBe('diseno')
      expect(c.variante).toBe('base')
      expect(c.variante_gestion).toBe('sin_be')
      expect(c.veto_macro).toBe(true)
      expect(c.combinaciones).toHaveLength(1)
      const btc = c.activo_id === 'btcusdt'
      expect(c.fecha_inicio).toBe(btc ? '2017-01-01' : '2005-01-01')
      expect(c.fecha_fin).toBe(btc ? '2021-12-31' : '2018-12-31')
    }
    const una = plan.find((c) => c.codigo === 'base-e2-xauusd-4h-base') as CorridaPlan
    expect(una).toMatchObject({ estrategia_id: 'E2', activo_id: 'xauusd', timeframe: '4h' })
  })

  it('C6 · el plan de diseño pide solo velas que se construyen', () => {
    const plan = planDeBloque('base', paramsReales())
    const delPlan = [...new Set(plan.map((c) => `${c.activo_id}-${c.timeframe}`))].sort()
    const construibles = ACTIVOS.flatMap((a) =>
      (TFS as ('1d' | '4h')[]).filter((tf) => ORIGEN[a]?.[tf] !== undefined).map((tf) => `${a}-${tf}`),
    ).sort()
    expect(delPlan).toEqual(construibles)
    expect(delPlan).toEqual([...PARES_CON_DATOS].sort())
  })

  it('C2 · gestion y veto agrupan solo las 8 combinaciones con datos', () => {
    const params = paramsReales()
    const variantes = ['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r']
    expect(params.gestion.variantes).toEqual(variantes)

    const gestion = planDeBloque('gestion', params)
    expect(gestion).toHaveLength(ESTRATEGIAS.length * variantes.length)
    const codigos = ESTRATEGIAS.flatMap((e) => variantes.map((v) => `gestion-${e.toLowerCase()}-agrupado-agrupado-${v}`))
    expect(gestion.map((c) => c.codigo).sort()).toEqual([...codigos].sort())
    for (const c of gestion) {
      expect(c.periodo).toBe('gestion')
      expect(c.veto_macro).toBe(true)
      expect(c.variante_gestion).toBe(c.variante)
      expect(c.combinaciones).toHaveLength(8)
      const pares = c.combinaciones.map((x) => `${x.activo}-${x.timeframe}`).sort()
      expect(pares).toEqual([...PARES_CON_DATOS].sort())
      for (const x of c.combinaciones) {
        const btc = x.activo === 'btcusdt'
        expect(x.fecha_inicio).toBe(btc ? '2017-01-01' : '2005-01-01')
        expect(x.fecha_fin).toBe(btc ? '2021-12-31' : '2018-12-31')
      }
    }

    const veto = planDeBloque('veto', params, { variantesGestion: GESTION })
    // Dos corridas por estrategia (con y sin veto macro): 4 × 2 = 8 al sumar E4.
    expect(veto).toHaveLength(ESTRATEGIAS.length * 2)
    expect(veto.map((c) => c.codigo).sort()).toEqual(
      ESTRATEGIAS.flatMap((e) => ['con', 'sin'].map((v) => `veto-${e.toLowerCase()}-agrupado-agrupado-${v}`)).sort(),
    )
    for (const c of veto) {
      expect(c.periodo).toBe('veto')
      expect(c.veto_macro).toBe(c.codigo.endsWith('-con'))
      expect(c.variante_gestion).toBe(GESTION[c.estrategia_id])
      expect(c.combinaciones).toHaveLength(8)
      expect(c.combinaciones.map((x) => `${x.activo}-${x.timeframe}`).sort()).toEqual([...PARES_CON_DATOS].sort())
    }
    expect(veto.filter((c) => c.estrategia_id === 'E1').every((c) => c.variante_gestion === 'be_1r')).toBe(true)
  })

  it('C9 · plan robustez con las 6 variantes declaradas', () => {
    const params = conRobustez(VARIANTES_ROBUSTEZ)
    const ctx = {
      variantesGestion: GESTION,
      vetoElegido: { E1: true, E2: true, E3: true, E4: true, E5: true },
      vivas: { E1: ['spx-1d', 'xauusd-1d'], E2: [], E3: [], E4: [], E5: [] },
    }
    const plan = planDeBloque('robustez', params, ctx)
    expect(plan).toHaveLength(12)
    const esperados = ['spx', 'xauusd'].flatMap((a) => [1, 2, 3, 4, 5, 6].map((k) => `robustez-e1-${a}-1d-r${k}`))
    expect(plan.map((c) => c.codigo).sort()).toEqual([...esperados].sort())
    for (const c of plan) {
      expect(c.periodo).toBe('robustez')
      expect(c.fecha_inicio).toBe('2005-01-01')
      expect(c.fecha_fin).toBe('2018-12-31')
      const k = Number(c.codigo.slice(-1))
      const esperado = structuredClone(params)
      const { ruta, valor } = VARIANTES_ROBUSTEZ[k - 1] as { ruta: string; valor: number }
      const partes = ruta.split('.')
      let nodo = esperado as any // eslint-disable-line @typescript-eslint/no-explicit-any
      for (const p of partes.slice(0, -1)) nodo = nodo[p]
      nodo[partes[partes.length - 1] as string] = valor
      expect(c.params).toEqual(esperado)
    }
  })

  it('C9 · robustez sin las 6 variantes declaradas (o a más de 20 %) no se arma', () => {
    const ctx = {
      variantesGestion: GESTION,
      vetoElegido: { E1: true, E2: true, E3: true },
      vivas: { E1: ['spx-1d'], E2: [], E3: [] },
    }
    const malas: unknown[] = [
      undefined,
      null,
      VARIANTES_ROBUSTEZ.slice(0, 5),
      [{ ruta: 'e1.ema.0', valor: 30 }, ...VARIANTES_ROBUSTEZ.slice(1)],
    ]
    for (const mala of malas) {
      const params = conRobustez(mala)
      expect(() => planDeBloque('robustez', params, ctx)).toThrow(/params\.robustez\.variantes/)
    }
  })

  it('C10 · planes no_vistos, portafolio y prueba', () => {
    const params = paramsReales()
    const rangos: Record<string, [string, string]> = {
      'dax-1d': ['2000-01-03', '2024-12-30'],
      'usdjpy-1d': ['2001-02-01', '2024-12-31'],
      'ethusdt-1d': ['2017-08-17', '2024-12-31'],
      'xagusd-1d': ['2003-05-05', '2024-12-30'],
    }
    const ctx = {
      variantesGestion: GESTION,
      vetoElegido: { E1: true, E2: true, E3: true },
      vivas: { E1: ['spx-1d', 'btcusdt-1d'], E2: [], E3: [] },
      rangoVelas: (activo: string, tf: string): [string, string] => rangos[`${activo}-${tf}`] as [string, string],
    }
    const noVistos = planDeBloque('no_vistos', params, ctx)
    expect(noVistos.map((c) => c.codigo).sort()).toEqual(
      ['dax', 'usdjpy', 'ethusdt', 'xagusd'].map((a) => `no_vistos-e1-${a}-1d-be_1r`).sort(),
    )
    for (const c of noVistos) {
      expect(c.periodo).toBe('no_visto')
      const [ini, fin] = rangos[`${c.activo_id}-1d`] as [string, string]
      expect([c.fecha_inicio, c.fecha_fin]).toEqual([ini, fin])
    }

    const portafolio = planDeBloque('portafolio', params, ctx)
    expect(portafolio).toHaveLength(1)
    expect(portafolio[0]).toMatchObject({ codigo: 'portafolio-e1-agrupado-agrupado-be_1r', periodo: 'portafolio' })
    expect(
      (portafolio[0] as CorridaPlan).combinaciones.map((x) => `${x.activo}-${x.timeframe}`).sort(),
    ).toEqual(['btcusdt-1d', 'spx-1d'])

    const prueba = planDeBloque('prueba', params, ctx)
    const porCodigo = Object.fromEntries(prueba.map((c) => [c.codigo, c]))
    expect(Object.keys(porCodigo).sort()).toEqual(['prueba-e1-agrupado-agrupado-be_1r', 'prueba-e1-btcusdt-1d-be_1r', 'prueba-e1-spx-1d-be_1r'])
    // RN-29 (v1.2.7): la agrupada junta las vivas con las fechas de prueba de cada activo; activo y timeframe quedan null
    expect(porCodigo['prueba-e1-agrupado-agrupado-be_1r']).toMatchObject({ periodo: 'prueba', activo_id: 'agrupado', timeframe: 'agrupado', fecha_inicio: '2019-01-01', fecha_fin: '2026-11-01' })
    expect((porCodigo['prueba-e1-agrupado-agrupado-be_1r'] as CorridaPlan).combinaciones.map((x) => `${x.activo}-${x.timeframe}-${x.fecha_inicio}`).sort()).toEqual(['btcusdt-1d-2022-01-01', 'spx-1d-2019-01-01'])
    expect(porCodigo['prueba-e1-spx-1d-be_1r']).toMatchObject({ periodo: 'prueba', fecha_inicio: '2019-01-01', fecha_fin: '2026-11-01' })
    expect(porCodigo['prueba-e1-btcusdt-1d-be_1r']).toMatchObject({ periodo: 'prueba', fecha_inicio: '2022-01-01', fecha_fin: '2026-11-01' })
  })

  it('C31 · períodos leídos de params.yaml', () => {
    const params = paramsReales()
    params.periodos = {
      diseno: ['2006-01-01', '2017-12-31'],
      diseno_btc: ['2018-01-01', '2020-12-31'],
      prueba: ['2019-01-01', '2026-11-01'],
    }
    const base = planDeBloque('base', params)
    const spx = base.find((c) => c.codigo === 'base-e1-spx-1d-base') as CorridaPlan
    const btc = base.find((c) => c.codigo === 'base-e1-btcusdt-1d-base') as CorridaPlan
    expect([spx.fecha_inicio, spx.fecha_fin]).toEqual(['2006-01-01', '2017-12-31'])
    expect([btc.fecha_inicio, btc.fecha_fin]).toEqual(['2018-01-01', '2020-12-31'])

    const prueba = planDeBloque('prueba', params, {
      variantesGestion: GESTION,
      vetoElegido: { E1: true, E2: true, E3: true },
      vivas: { E1: ['spx-1d', 'btcusdt-1d'], E2: [], E3: [] },
    })
    const p = Object.fromEntries(prueba.map((c) => [c.codigo, [c.fecha_inicio, c.fecha_fin]]))
    expect(p['prueba-e1-spx-1d-be_1r']).toEqual(['2019-01-01', '2026-11-01'])
    expect(p['prueba-e1-btcusdt-1d-be_1r']).toEqual(['2021-01-01', '2026-11-01'])
  })
})
