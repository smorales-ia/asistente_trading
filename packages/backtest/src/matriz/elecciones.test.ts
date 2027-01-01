import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { leerConfiguracion } from '../config.ts'
import {
  agrupar,
  diagnosticoDiseno,
  pfPorCombinacion,
  varianteGestionElegida,
  vetoElegido,
  vivasTrasDiseno,
  vivasTrasNoVistos,
  vivasTrasRobustez,
} from './elecciones.ts'

// RF-10 · C4, C5, C7, C8, C10 (evaluación de no vistos) y C25.
// Contrato de la API que fija este test (la spec no nombra las funciones; todas síncronas, leen `results/`):
//   varianteGestionElegida(results, params): { E1..E4 → variante }
//   vetoElegido(results): { E1..E4 → boolean }
//   vivasTrasDiseno({ results, params, criterios, clasificar }): { E1..E4 → ['spx-1d', …] }
//   vivasTrasRobustez({ results, params, criterios, clasificar }, vivas): igual
//   vivasTrasNoVistos({ results, params, criterios, clasificar }, vivas): igual (busca `no_vistos-<e>-*` en results)
//   agrupar(codigos, results, { calcularMetricas? }?): Metricas   (params: <raíz>/config/params.yaml, raíz = dirname(results))
//   pfPorCombinacion(carpetaDeLaCorrida, { calcularMetricas? }?): { '<activo>-<tf>': number | null }
//   clasificar(fila, criterios, contexto) → { clasificacion, motivo }  (la de RF-11, inyectada)
const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'config')
const cfg = leerConfiguracion(CONFIG)
const PARAMS = cfg.params
const CRITERIOS = cfg.criteria
// Los criterios reales declaran la puerta abierta de E5 y E2 (RN-44, v1.2.8); estos tests de diseño son sobre E2 sin puerta.
const SOLO_E5 = { ...CRITERIOS, excepciones: { ...(CRITERIOS['excepciones'] as Record<string, unknown>), puerta_abierta: { estrategias: ['E5'] } } }
const HASH = 'a'.repeat(64)

function raiz(): { raiz: string; results: string } {
  const r = mkdtempSync(join(tmpdir(), 'elecciones-'))
  cpSync(CONFIG, join(r, 'config'), { recursive: true })
  mkdirSync(join(r, 'results'))
  return { raiz: r, results: join(r, 'results') }
}

interface Op {
  activo: string
  timeframe: string
  salida: string
  resultado_usd: number
}
const op = (activo: string, timeframe: string, resultado_usd: number, salida = '2010-03-01T21:00:00Z') => ({
  activo,
  timeframe,
  llenado: '2010-02-20T21:00:00Z',
  salida,
  precioLlenado: 100,
  precioSalida: 101,
  exit_reason: 'tp',
  motivo: 'objetivo',
  pasos: 1,
  resultado_usd,
  costos_usd: 1,
  financiacion_usd: 0,
  riesgo_usd: 100,
  r_neto: resultado_usd / 100,
})

function sembrar(results: string, codigo: string, meta: Record<string, unknown>, ops: unknown[] = [], saltadas: unknown[] = []): void {
  const d = join(results, codigo)
  mkdirSync(d, { recursive: true })
  const metrics = { codigo, estrategia_id: 'E1', activo_id: 'agrupado', timeframe: 'agrupado', variante_gestion: 'sin_be', veto_macro: true, params_hash: HASH, ...meta }
  writeFileSync(join(d, 'metrics.json'), JSON.stringify(metrics))
  writeFileSync(join(d, 'operaciones.json'), JSON.stringify({ operaciones: ops, saltadas }))
}

// Operaciones que dan el PF pedido en cada combinación (ganancia / pérdida de 100 USD).
function opsConPf(pf: Record<string, number>, fecha = '2010-03-01T21:00:00Z'): Op[] {
  return Object.entries(pf).flatMap(([par, valor]) => {
    const [a, tf] = par.split('-') as [string, string]
    return [op(a, tf, valor * 100, fecha), op(a, tf, -100, fecha)]
  })
}
const TODAS = ['spx-1d', 'spx-4h', 'ndx-1d', 'ndx-4h', 'xauusd-1d', 'xauusd-4h', 'eurusd-1d', 'eurusd-4h', 'btcusdt-1d', 'btcusdt-4h']
const pfs = (altos: Record<string, number>): Record<string, number> => Object.fromEntries(TODAS.map((p) => [p, altos[p] ?? 0.5]))

describe('elecciones entre bloques', () => {
  it('C4 · variante de gestión por mayor PF agregado', () => {
    const { results } = raiz()
    const variantes = (PARAMS['gestion'] as { variantes: string[] }).variantes
    expect(variantes).toEqual(['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r'])
    const e1 = [1.2, 1.4, 1.4, 1.1]
    variantes.forEach((v, i) => {
      sembrar(results, `gestion-e1-agrupado-agrupado-${v}`, { estrategia_id: 'E1', periodo: 'gestion', variante: v, variante_gestion: v, profit_factor: e1[i] })
      sembrar(results, `gestion-e2-agrupado-agrupado-${v}`, { estrategia_id: 'E2', periodo: 'gestion', variante: v, variante_gestion: v, profit_factor: 1.0 })
      sembrar(results, `gestion-e3-agrupado-agrupado-${v}`, { estrategia_id: 'E3', periodo: 'gestion', variante: v, variante_gestion: v, profit_factor: 0.9 })
    })
    const elegidas = varianteGestionElegida(results, PARAMS)
    expect(elegidas['E1']).toBe('be_1r')
    expect(elegidas['E2']).toBe('sin_be')
  })

  it('C5 · el veto se quita solo si empeora el PF', () => {
    const { results } = raiz()
    const pf: Record<string, [number, number]> = { e1: [1.3, 1.35], e2: [1.3, 1.3], e3: [1.4, 1.35] }
    for (const [e, [con, sin]] of Object.entries(pf)) {
      sembrar(results, `veto-${e}-agrupado-agrupado-con`, { estrategia_id: e.toUpperCase(), periodo: 'veto', variante: 'con', veto_macro: true, profit_factor: con })
      sembrar(results, `veto-${e}-agrupado-agrupado-sin`, { estrategia_id: e.toUpperCase(), periodo: 'veto', variante: 'sin', veto_macro: false, profit_factor: sin })
    }
    // E4 (RN-42) y E5 (RN-43) no tienen corridas sembradas en este caso: salen con el valor por defecto.
    expect(vetoElegido(results)).toEqual({ E1: false, E2: true, E3: true, E4: true, E5: true })
  })

  it('C7 · vivas tras el diseño', () => {
    const { results } = raiz()
    const e1 = opsConPf(pfs({ 'spx-1d': 1.2, 'spx-4h': 0.9, 'ndx-1d': 1.0, 'xauusd-1d': 1.5 }))
    const e3 = opsConPf(pfs({ 'spx-1d': 1.1, 'ndx-4h': 1.2 }))
    const e2 = opsConPf(pfs({ 'spx-1d': 1.5, 'ndx-1d': 1.5, 'xauusd-1d': 1.5 }))
    const base = { periodo: 'veto' }
    sembrar(results, 'veto-e1-agrupado-agrupado-con', { ...base, estrategia_id: 'E1', variante: 'con', profit_factor: 1.3 }, e1)
    sembrar(results, 'veto-e1-agrupado-agrupado-sin', { ...base, estrategia_id: 'E1', variante: 'sin', veto_macro: false, profit_factor: 1.35 }, e1)
    sembrar(results, 'veto-e2-agrupado-agrupado-con', { ...base, estrategia_id: 'E2', variante: 'con', profit_factor: 1.3 }, e2)
    sembrar(results, 'veto-e2-agrupado-agrupado-sin', { ...base, estrategia_id: 'E2', variante: 'sin', veto_macro: false, profit_factor: 1.3 }, e2)
    sembrar(results, 'veto-e3-agrupado-agrupado-con', { ...base, estrategia_id: 'E3', variante: 'con', profit_factor: 1.4 }, e3)
    sembrar(results, 'veto-e3-agrupado-agrupado-sin', { ...base, estrategia_id: 'E3', variante: 'sin', veto_macro: false, profit_factor: 1.35 }, e3)

    const clasificar = vi.fn((fila: Record<string, unknown>, _criterios?: unknown, _contexto?: unknown) => {
      const aprobada = fila['codigo'] === 'veto-e1-agrupado-agrupado-sin' || fila['codigo'] === 'veto-e3-agrupado-agrupado-con'
      return { clasificacion: aprobada ? 'aprobada' : 'descartada', motivo: aprobada ? [] : ['x: valor 1, umbral >= 2'] }
    })
    const vivas = vivasTrasDiseno({ results, params: PARAMS, criterios: SOLO_E5, clasificar })
    expect(clasificar).toHaveBeenCalledTimes(3)
    for (const llamada of clasificar.mock.calls) expect(llamada[1]).toEqual(SOLO_E5)
    const filas = Object.fromEntries(clasificar.mock.calls.map((l) => [String(l[0]['codigo']), l[0]]))
    expect(Object.keys(filas).sort()).toEqual(['veto-e1-agrupado-agrupado-sin', 'veto-e2-agrupado-agrupado-con', 'veto-e3-agrupado-agrupado-con'])
    expect(filas['veto-e1-agrupado-agrupado-sin']).toMatchObject({ periodo: 'veto', profit_factor: 1.35 })
    expect([...(vivas['E1'] as string[])].sort()).toEqual(['ndx-1d', 'spx-1d', 'xauusd-1d'])
    expect(vivas['E2']).toEqual([])
    expect(vivas['E3']).toEqual([])
  })

  it('el diagnóstico del diseño dice, por estrategia, por qué pasó o por qué no', () => {
    const { results } = raiz()
    const e1 = opsConPf(pfs({ 'spx-1d': 1.2, 'spx-4h': 0.9, 'ndx-1d': 1.0, 'xauusd-1d': 1.5 }))
    const e3 = opsConPf(pfs({ 'spx-1d': 1.1, 'ndx-4h': 1.2 }))
    const e2 = opsConPf(pfs({ 'spx-1d': 1.5, 'ndx-1d': 1.5, 'xauusd-1d': 1.5 }))
    const base = { periodo: 'veto' }
    sembrar(results, 'veto-e1-agrupado-agrupado-con', { ...base, estrategia_id: 'E1', variante: 'con', profit_factor: 1.3 }, e1)
    sembrar(results, 'veto-e1-agrupado-agrupado-sin', { ...base, estrategia_id: 'E1', variante: 'sin', veto_macro: false, profit_factor: 1.35 }, e1)
    sembrar(results, 'veto-e2-agrupado-agrupado-con', { ...base, estrategia_id: 'E2', variante: 'con', profit_factor: 1.3 }, e2)
    sembrar(results, 'veto-e2-agrupado-agrupado-sin', { ...base, estrategia_id: 'E2', variante: 'sin', veto_macro: false, profit_factor: 1.3 }, e2)
    sembrar(results, 'veto-e3-agrupado-agrupado-con', { ...base, estrategia_id: 'E3', variante: 'con', profit_factor: 1.4 }, e3)
    sembrar(results, 'veto-e3-agrupado-agrupado-sin', { ...base, estrategia_id: 'E3', variante: 'sin', veto_macro: false, profit_factor: 1.35 }, e3)

    const clasificar = (fila: Record<string, unknown>) => {
      const aprobada = fila['codigo'] === 'veto-e1-agrupado-agrupado-sin' || fila['codigo'] === 'veto-e3-agrupado-agrupado-con'
      return { clasificacion: aprobada ? 'aprobada' : 'descartada', motivo: aprobada ? [] : ['profit_factor: 1,30, umbral >= 1,3', 't_stat: 1,10, umbral >= 2'] }
    }
    const lineas = diagnosticoDiseno({ results, params: PARAMS, criterios: SOLO_E5, clasificar })

    // Cinco estrategias desde RN-43: E4 y E5 no tienen corridas sembradas y su línea lo dice.
    expect(lineas).toHaveLength(5)
    // E1 aprobada y con los 3 activos que pide `diseno.activos_pf_1_min`.
    expect(lineas[0]).toContain('diseño: E1 (veto-e1-agrupado-agrupado-sin): aprobada, pasa con 3 de 3 activos con PF ≥ 1')
    expect(lineas[0]).toContain('(combinaciones: spx-1d, ndx-1d, xauusd-1d)')
    // E2 ni siquiera aprobó: el log lleva los motivos tal como los dio la clasificación.
    expect(lineas[1]).toBe(
      'diseño: E2 (veto-e2-agrupado-agrupado-con): descartada — profit_factor: 1,30, umbral >= 1,3; t_stat: 1,10, umbral >= 2',
    )
    // E3 aprobó pero se queda corta de activos: 2 de 3.
    expect(lineas[2]).toContain('diseño: E3 (veto-e3-agrupado-agrupado-con): aprobada, no pasa con 2 de 3 activos')
  })

  it('con muestra corta el diagnóstico dice NO COMPROBABLE, no «descartada»', () => {
    const { results } = raiz()
    const ops = opsConPf(pfs({ 'spx-1d': 1.2, 'ndx-1d': 1.1 }))
    const base = { periodo: 'veto' }
    for (const e of ['e1', 'e2', 'e3'])
      for (const v of ['con', 'sin'])
        sembrar(results, `veto-${e}-agrupado-agrupado-${v}`, { ...base, estrategia_id: e.toUpperCase(), variante: v, veto_macro: v === 'con', profit_factor: 1.1, operaciones: e === 'e1' ? 35 : 400 }, ops)

    const clasificar = () => ({ clasificacion: 'descartada', motivo: ['diseno.operaciones_min: valor 35, umbral >= 300'] })
    const lineas = diagnosticoDiseno({ results, params: PARAMS, criterios: SOLO_E5, clasificar })

    // E1 tiene 35 operaciones de 300: no se puede afirmar que falle.
    expect(lineas[0]).toContain('NO COMPROBABLE — solo 35 operaciones de las 300 que pide el diseño')
    expect(lineas[0]).not.toContain(': descartada —')
    // E2 y E3 tienen muestra de sobra: su rechazo sí es un rechazo.
    expect(lineas[1]).toContain(': descartada —')
    expect(lineas[1]).not.toContain('NO COMPROBABLE')
    expect(lineas[2]).toContain(': descartada —')
  })

  it('el diagnóstico avisa cuando falta la corrida de veto en results/', () => {
    const { results } = raiz()
    const lineas = diagnosticoDiseno({
      results,
      params: PARAMS,
      criterios: CRITERIOS,
      clasificar: () => ({ clasificacion: 'aprobada', motivo: [] }),
    })
    expect(lineas).toEqual([
      'diseño: E1 (veto-e1-agrupado-agrupado-con): sin corrida de veto en results/; no se pudo juzgar',
      'diseño: E2 (veto-e2-agrupado-agrupado-con): sin corrida de veto en results/; no se pudo juzgar',
      'diseño: E3 (veto-e3-agrupado-agrupado-con): sin corrida de veto en results/; no se pudo juzgar',
      'diseño: E4 (veto-e4-agrupado-agrupado-con): sin corrida de veto en results/; no se pudo juzgar',
      'diseño: E5 (veto-e5-agrupado-agrupado-con): sin corrida de veto en results/; no se pudo juzgar',
    ])
  })

  it('C8 · robustez pasa o no pasa en las 6 variantes', () => {
    const { results } = raiz()
    const vivas = { E1: ['spx-1d', 'ndx-1d', 'xauusd-1d'], E2: [], E3: [] }
    for (const a of ['spx', 'ndx', 'xauusd'])
      for (let k = 1; k <= 6; k++)
        sembrar(results, `robustez-e1-${a}-1d-r${k}`, { estrategia_id: 'E1', activo_id: a, timeframe: '1d', periodo: 'robustez', variante: `r${k}`, profit_factor: 1.3, drawdown_max_pct: 10 })
    const clasificar = vi.fn((fila: Record<string, unknown>, _criterios?: unknown, _contexto?: unknown) =>
      fila['codigo'] === 'robustez-e1-ndx-1d-r4'
        ? { clasificacion: 'descartada', motivo: ['robustez.pf_mayor_que: valor 1.1, umbral > 1.15'] }
        : { clasificacion: 'aprobada', motivo: [] },
    )
    const vivasFinal = vivasTrasRobustez({ results, params: PARAMS, criterios: CRITERIOS, clasificar }, vivas)
    expect(clasificar).toHaveBeenCalledTimes(18)
    for (const l of clasificar.mock.calls) expect(l[0]).toMatchObject({ periodo: 'robustez' })
    expect([...(vivasFinal['E1'] as string[])].sort()).toEqual(['spx-1d', 'xauusd-1d'])
  })

  it('C10 · evaluación de no vistos con agrupar', () => {
    const { results } = raiz()
    const vivas = { E1: ['spx-1d', 'btcusdt-1d'], E2: [], E3: [] }
    const activos = ['dax', 'usdjpy', 'ethusdt', 'xagusd']
    const codigos = activos.map((a) => `no_vistos-e1-${a}-1d-be_1r`)
    activos.forEach((a, i) =>
      sembrar(
        results,
        `no_vistos-e1-${a}-1d-be_1r`,
        { estrategia_id: 'E1', activo_id: a, timeframe: '1d', periodo: 'no_visto', variante: 'be_1r' },
        [op(a, '1d', 150, `2010-0${i + 1}-01T21:00:00Z`), op(a, '1d', -100, `2011-0${i + 1}-01T21:00:00Z`)],
      ),
    )
    const esperado = agrupar(codigos, results)
    const aprobar = vi.fn((_fila?: unknown, _criterios?: unknown, _contexto?: unknown) => ({ clasificacion: 'aprobada', motivo: [] as string[] }))
    const vivasFinal = vivasTrasNoVistos({ results, params: PARAMS, criterios: CRITERIOS, clasificar: aprobar }, vivas)
    expect(aprobar).toHaveBeenCalledTimes(1)
    expect(aprobar.mock.calls[0]?.[0]).toMatchObject({ ...esperado, periodo: 'no_visto' })
    expect([...(vivasFinal['E1'] as string[])].sort()).toEqual(['btcusdt-1d', 'spx-1d'])

    const descartar = vi.fn((_fila?: unknown, _criterios?: unknown, _contexto?: unknown) => ({ clasificacion: 'descartada', motivo: ['no_vistos.pf_min: valor 1, umbral >= 1.1'] }))
    const sinVivas = vivasTrasNoVistos({ results, params: PARAMS, criterios: CRITERIOS, clasificar: descartar }, vivas)
    expect(sinVivas['E1']).toEqual([])
  })

  it('C25 · agrupar y PF por combinación exportados', () => {
    const { results } = raiz()
    sembrar(
      results,
      'no_vistos-e1-dax-1d-be_1r',
      { activo_id: 'dax', timeframe: '1d', periodo: 'no_visto' },
      [op('dax', '1d', 100, '2010-03-01T21:00:00Z'), op('dax', '1d', -50, '2012-05-01T21:00:00Z')],
      [{ activo: 'dax', tiempoCierreUtc: '2010-04-01T21:00:00Z', motivo: 'margen' }],
    )
    sembrar(
      results,
      'no_vistos-e1-usdjpy-1d-be_1r',
      { activo_id: 'usdjpy', timeframe: '1d', periodo: 'no_visto' },
      [op('usdjpy', '1d', 80, '2011-01-01T21:00:00Z'), op('usdjpy', '1d', -40, '2012-05-01T21:00:00Z')],
    )
    const sentinela = { profit_factor: 123 }
    const espia = vi.fn((..._args: unknown[]) => sentinela)
    const r = agrupar(['no_vistos-e1-usdjpy-1d-be_1r', 'no_vistos-e1-dax-1d-be_1r'], results, { calcularMetricas: espia })
    expect(r).toBe(sentinela)
    expect(espia).toHaveBeenCalledTimes(1)
    const [ops, saltadas, opciones] = espia.mock.calls[0] as [{ activo: string; salida: string }[], unknown[], unknown]
    expect(ops.map((o) => `${o.salida.slice(0, 10)}:${o.activo}`)).toEqual([
      '2010-03-01:dax',
      '2011-01-01:usdjpy',
      '2012-05-01:usdjpy',
      '2012-05-01:dax',
    ])
    expect(saltadas).toHaveLength(1)
    expect(opciones).toEqual({
      capital_inicial: (PARAMS['capital'] as { base_usd: number }).base_usd,
      semilla: (PARAMS['estadistica'] as { semilla: number }).semilla,
      remuestreos: (PARAMS['estadistica'] as { remuestreos: number }).remuestreos,
    })

    const carpeta = join(results, 'veto-e1-agrupado-agrupado-sin')
    sembrar(results, 'veto-e1-agrupado-agrupado-sin', { periodo: 'veto' }, opsConPf(pfs({ 'spx-1d': 1.2, 'spx-4h': 0.9, 'ndx-1d': 1.0, 'xauusd-1d': 1.5 })))
    const porPar = pfPorCombinacion(carpeta)
    expect(Object.keys(porPar).sort()).toEqual([...TODAS].sort())
    expect(porPar['spx-1d']).toBeCloseTo(1.2, 9)
    expect(porPar['spx-4h']).toBeCloseTo(0.9, 9)
    expect(porPar['xauusd-1d']).toBeCloseTo(1.5, 9)

    // Sin pérdidas, calcularMetricas da PF null y la clave queda en null.
    sembrar(results, 'veto-e2-agrupado-agrupado-con', { periodo: 'veto' }, [op('spx', '1d', 100)])
    expect(pfPorCombinacion(join(results, 'veto-e2-agrupado-agrupado-con'))).toEqual({ 'spx-1d': null })
  })
})

describe('RN-44 · puerta abierta pre-registrada (excepciones.puerta_abierta)', () => {
  // criteria.yaml declara E5. El diseño la descarta; sus combinaciones con PF ≥ 1,0 siguen igual, y el log lo dice.
  const e5 = () => opsConPf(pfs({ 'spx-1d': 1.2, 'ndx-1d': 1.1, 'xauusd-4h': 1.3, 'eurusd-1d': 0.8, 'btcusdt-1d': 0.9 }))
  const descartada = { clasificacion: 'descartada', motivo: ['diseno.profit_factor_min: valor 1.26, umbral >= 1.3'] }
  const sembrarE5 = (results: string) => {
    sembrar(results, 'veto-e5-agrupado-agrupado-con', { periodo: 'veto', estrategia_id: 'E5', variante: 'con', profit_factor: 1.2 }, e5())
    sembrar(results, 'veto-e5-agrupado-agrupado-sin', { periodo: 'veto', estrategia_id: 'E5', variante: 'sin', veto_macro: false, profit_factor: 1.26 }, e5())
  }

  it('E5 descartada en el diseño sigue viva con sus combinaciones de PF ≥ 1,0', () => {
    const { results } = raiz()
    sembrarE5(results)
    const vivas = vivasTrasDiseno({ results, params: PARAMS, criterios: CRITERIOS, clasificar: () => descartada })
    expect(vivas['E5']).toEqual(['spx-1d', 'ndx-1d', 'xauusd-4h'])
    expect(vivas['E1']).toEqual([])
    const lineas = diagnosticoDiseno({ results, params: PARAMS, criterios: CRITERIOS, clasificar: () => descartada })
    const e5Linea = lineas.find((l) => l.startsWith('diseño: E5'))
    expect(e5Linea).toContain('descartada en el diseño (diseno.profit_factor_min: valor 1.26, umbral >= 1.3)')
    expect(e5Linea).toContain('PUERTA ABIERTA (RN-44)')
    expect(e5Linea).toContain('pasa con 3 de 3 activos')
  })

  it('v1.2.8 · la lista declarada abre la puerta a E2 también, y a E1 no', () => {
    const { results } = raiz()
    sembrarE5(results)
    const e2 = opsConPf(pfs({ 'spx-1d': 1.5, 'ndx-1d': 1.5, 'xauusd-1d': 1.5 }))
    sembrar(results, 'veto-e2-agrupado-agrupado-con', { periodo: 'veto', estrategia_id: 'E2', variante: 'con', profit_factor: 1.1 }, e2)
    sembrar(results, 'veto-e2-agrupado-agrupado-sin', { periodo: 'veto', estrategia_id: 'E2', variante: 'sin', veto_macro: false, profit_factor: 1.12 }, e2)
    sembrar(results, 'veto-e1-agrupado-agrupado-sin', { periodo: 'veto', estrategia_id: 'E1', variante: 'sin', veto_macro: false, profit_factor: 1.12 }, e2)
    const deps = { results, params: PARAMS, criterios: CRITERIOS, clasificar: () => descartada }
    const vivas = vivasTrasDiseno(deps)
    expect(vivas['E2']).toEqual(['spx-1d', 'ndx-1d', 'xauusd-1d'])
    expect(vivas['E5']).toEqual(['spx-1d', 'ndx-1d', 'xauusd-4h'])
    expect(vivas['E1']).toEqual([])
    expect(diagnosticoDiseno(deps).find((l) => l.startsWith('diseño: E2'))).toContain('PUERTA ABIERTA (RN-44)')
    // con la lista reducida a E5, E2 queda fuera
    expect(vivasTrasDiseno({ ...deps, criterios: SOLO_E5 })['E2']).toEqual([])
  })

  it('la puerta no aprueba: con menos de 3 activos con PF ≥ 1,0, E5 no pasa', () => {
    const { results } = raiz()
    const pocas = opsConPf(pfs({ 'spx-1d': 1.2, 'ndx-1d': 1.1, 'xauusd-4h': 0.9 }))
    sembrar(results, 'veto-e5-agrupado-agrupado-con', { periodo: 'veto', estrategia_id: 'E5', variante: 'con', profit_factor: 1.2 }, pocas)
    sembrar(results, 'veto-e5-agrupado-agrupado-sin', { periodo: 'veto', estrategia_id: 'E5', variante: 'sin', veto_macro: false, profit_factor: 1.26 }, pocas)
    const deps = { results, params: PARAMS, criterios: CRITERIOS, clasificar: () => descartada }
    expect(vivasTrasDiseno(deps)['E5']).toEqual([])
    expect(diagnosticoDiseno(deps).find((l) => l.startsWith('diseño: E5'))).toContain('no pasa con 2 de 3 activos')
  })

  it('sin declaración no hay puerta: con los mismos datos y criterios sin excepciones, E5 queda fuera', () => {
    const { results } = raiz()
    sembrarE5(results)
    const sinExcepciones = { ...CRITERIOS } as Record<string, unknown>
    delete sinExcepciones['excepciones']
    const deps = { results, params: PARAMS, criterios: sinExcepciones, clasificar: () => descartada }
    expect(vivasTrasDiseno(deps)['E5']).toEqual([])
    expect(diagnosticoDiseno(deps).find((l) => l.startsWith('diseño: E5'))).toBe(
      'diseño: E5 (veto-e5-agrupado-agrupado-sin): descartada — diseno.profit_factor_min: valor 1.26, umbral >= 1.3',
    )
  })
})

