import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { calcularMetricas, canonicalHash } from 'radar-core'
import { describe, expect, it } from 'vitest'
import { leerConfiguracion } from '../config.ts'
import type { OperacionDetallada, ResultadoCorrida } from './corrida.ts'
import type { CorridaPlan } from './plan.ts'
import { ARCHIVOS_CORRIDA, escribirCorrida } from './salida.ts'

// RF-10 · C15, C16 y C30.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   escribirCorrida(raiz, corrida, resultado, params): Promise<void>
//     escribe results/<codigo>/{trades.csv,equity.csv,metrics.json,params_hash.txt,equity.svg,operaciones.json}
//     y regenera results/summary.csv con una fila por carpeta de results/ (ordenadas por codigo).
//   ResultadoCorrida = { operaciones: OperacionDetallada[], saltadas, metricas }  (ver corrida.test.ts)
const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'config')
const PARAMS = leerConfiguracion(CONFIG).params as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const OPCIONES = { capital_inicial: PARAMS['capital']['base_usd'], semilla: PARAMS['estadistica']['semilla'], remuestreos: PARAMS['estadistica']['remuestreos'] }

const COLUMNAS_TRADES = [
  'activo', 'timeframe', 'trade_id', 'side', 'signal_ts', 'tramo_len', 'tramo_high', 'tramo_low', 'ema20', 'ema50', 'ema200', 'rsi14', 'atr14',
  'entry_level', 'stop_level', 'tp_level', 'fill_ts', 'fill_price', 'gap_fill', 'exit_ts', 'exit_price', 'exit_reason', 'days_held', 'steps',
  'risk_pct', 'cost_spread_r', 'cost_funding_r', 'r_gross', 'r_net', 'params_hash',
]
const CLAVES_ID = ['codigo', 'estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante', 'variante_gestion', 'veto_macro', 'params_hash', 'fecha_inicio', 'fecha_fin']
const CLAVES_METRICAS = [
  'operaciones', 'saltadas_por_tamano', 'profit_factor', 'retorno_neto_pct', 'drawdown_max_pct', 'acierto_pct', 'ratio_promedio', 'expectativa_r',
  't_stat', 'peor_anio_pct', 'mayor_ganadora_pct', 'racha_perdedora', 'costo_promedio_r', 'dias_promedio', 'mc_dd_p95', 'mc_pf_p5',
]

const raizVacia = (): string => {
  const r = mkdtempSync(join(tmpdir(), 'salida-'))
  mkdirSync(join(r, 'results'))
  return r
}

const CORRIDA: CorridaPlan = {
  codigo: 'base-e1-spx-1d-base',
  estrategia_id: 'E1',
  activo_id: 'spx',
  timeframe: '1d',
  periodo: 'diseno',
  variante: 'base',
  variante_gestion: 'sin_be',
  veto_macro: true,
  fecha_inicio: '2005-01-01',
  fecha_fin: '2018-12-31',
  combinaciones: [{ activo: 'spx', timeframe: '1d', fecha_inicio: '2005-01-01', fecha_fin: '2018-12-31' }],
}

function opDet(extra: Partial<OperacionDetallada> = {}): OperacionDetallada {
  return {
    activo: 'spx',
    timeframe: '1d',
    llenado: '2010-03-02T21:00:00Z',
    salida: '2010-03-09T21:00:00Z',
    precioLlenado: 1107,
    precioSalida: 1135,
    exit_reason: 'tp',
    motivo: 'objetivo',
    pasos: 2,
    resultado_usd: 92.5,
    costos_usd: 5,
    financiacion_usd: 2.5,
    riesgo_usd: 50,
    r_neto: 1.85,
    senal: {
      estrategia: 'E1',
      indice: 1500,
      tiempoCierreUtc: '2010-03-01T21:00:00Z',
      direccion: 'largo',
      nivel: 1105,
      stop: 1090,
      objetivo: 1135,
      salidaEma50: true,
      salidaMaxVelas: null,
    },
    capitalAntes: 5000,
    indicadores: { ema20: 1100.5, ema50: 1090.25, ema200: 1050.125, rsi14: 55.5, atr14: 10.75 },
    ...extra,
  }
}

function resultado(ops: OperacionDetallada[], saltadas = [{ activo: 'spx', tiempoCierreUtc: '2010-05-01T21:00:00Z', motivo: 'margen' as const }]): ResultadoCorrida {
  return { operaciones: ops, saltadas, metricas: calcularMetricas(ops, saltadas, OPCIONES) } as ResultadoCorrida
}

const leer = (r: string, codigo: string, archivo: string): string => readFileSync(join(r, 'results', codigo, archivo), 'utf8')
const csv = (texto: string): string[][] => texto.trimEnd().split('\n').map((l) => l.split(','))

describe('salida de una corrida', () => {
  it('C15 · archivos de una corrida', async () => {
    const r = raizVacia()
    const ops = [
      opDet({ llenado: '2010-03-12T21:00:00Z', salida: '2010-03-19T21:00:00Z', resultado_usd: -50, r_neto: -1, costos_usd: 5, financiacion_usd: 0 }),
      opDet({ salida: '2010-03-09T21:00:00Z' }),
      opDet({ llenado: '2010-04-02T21:00:00Z', salida: '2010-04-09T21:00:00Z', resultado_usd: 40, r_neto: 0.8 }),
    ]
    const res = resultado(ops)
    await escribirCorrida(r, CORRIDA, res, PARAMS)

    expect(readdirSync(join(r, 'results', CORRIDA.codigo)).sort()).toEqual(
      ['equity.csv', 'equity.svg', 'metrics.json', 'operaciones.json', 'params_hash.txt', 'trades.csv'],
    )
    // `ARCHIVOS_CORRIDA` es la lista cerrada que usa `corrida/reanudar.ts` para subir y bajar una corrida: si esta
    // función deja un archivo más (o uno menos), la lista tiene que cambiar en el mismo commit o el bucket se queda
    // sin él en silencio (RO-01).
    expect([...ARCHIVOS_CORRIDA].sort()).toEqual(readdirSync(join(r, 'results', CORRIDA.codigo)).sort())
    const hash = await canonicalHash(PARAMS)
    expect(leer(r, CORRIDA.codigo, 'params_hash.txt')).toBe(`${hash}\n`)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)

    const trades = csv(leer(r, CORRIDA.codigo, 'trades.csv'))
    expect(trades[0]).toEqual(COLUMNAS_TRADES)
    expect(trades).toHaveLength(4)
    const iHash = COLUMNAS_TRADES.indexOf('params_hash')
    for (const f of trades.slice(1)) expect(f[iHash]).toBe(hash)

    const equity = csv(leer(r, CORRIDA.codigo, 'equity.csv'))
    expect(equity[0]).toEqual(['ts_utc', 'capital_usd'])
    expect(equity).toHaveLength(5)
    expect(equity[1]?.[0]?.startsWith('2005-01-01')).toBe(true)
    expect(Number(equity[1]?.[1])).toBe(PARAMS['capital']['base_usd'])
    const fechas = equity.slice(2).map((f) => f[0] as string)
    expect(fechas).toEqual([...fechas].sort())
    expect(Number(equity[4]?.[1])).toBeCloseTo(5000 + 92.5 - 50 + 40, 6)

    const m = JSON.parse(leer(r, CORRIDA.codigo, 'metrics.json')) as Record<string, unknown>
    for (const k of [...CLAVES_ID, ...CLAVES_METRICAS, 'retorno_por_anio', 'costo_promedio_r_spread', 'costo_promedio_r_financiacion']) expect(m).toHaveProperty(k)
    expect(m).toMatchObject({ codigo: CORRIDA.codigo, estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', periodo: 'diseno', variante: 'base', variante_gestion: 'sin_be', veto_macro: true, params_hash: hash, fecha_inicio: '2005-01-01', fecha_fin: '2018-12-31' })
    for (const k of [...CLAVES_METRICAS, 'retorno_por_anio', 'costo_promedio_r_spread', 'costo_promedio_r_financiacion'])
      expect(m[k]).toEqual(JSON.parse(JSON.stringify((res.metricas as unknown as Record<string, unknown>)[k])))

    const svg = leer(r, CORRIDA.codigo, 'equity.svg')
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"')
    const puntos = /<polyline[^>]*\spoints="([^"]*)"/.exec(svg)?.[1] ?? ''
    expect(puntos.trim().split(/\s+/)).toHaveLength(4)

    const o = JSON.parse(leer(r, CORRIDA.codigo, 'operaciones.json')) as { operaciones: Record<string, unknown>[]; saltadas: Record<string, unknown>[] }
    expect(Object.keys(o).sort()).toEqual(['operaciones', 'saltadas'])
    expect(o.operaciones).toHaveLength(3)
    for (const k of ['activo', 'timeframe', 'llenado', 'salida', 'resultado_usd', 'r_neto', 'costos_usd', 'financiacion_usd', 'riesgo_usd']) expect(o.operaciones[0]).toHaveProperty(k)
    expect(o.saltadas).toHaveLength(1)
    expect(o.saltadas[0]).toMatchObject({ motivo: 'margen' })
  })

  it('C16 · summary.csv con una fila por corrida', async () => {
    const r = raizVacia()
    const meta = (codigo: string): Record<string, unknown> => ({
      codigo, estrategia_id: 'E1', activo_id: 'x', timeframe: '1d', periodo: 'diseno', variante: 'base', variante_gestion: 'sin_be', veto_macro: true,
      params_hash: 'a'.repeat(64), fecha_inicio: '2005-01-01', fecha_fin: '2018-12-31', operaciones: 1, saltadas_por_tamano: 0, profit_factor: 1.5,
      retorno_neto_pct: 1, drawdown_max_pct: 1, acierto_pct: 50, ratio_promedio: 1, expectativa_r: 0.2, t_stat: 1, peor_anio_pct: -1,
      mayor_ganadora_pct: 10, racha_perdedora: 1, costo_promedio_r: 0.1, dias_promedio: 5, mc_dd_p95: 5, mc_pf_p5: 1.1,
    })
    for (const c of ['base-e1-spx-1d-base', 'base-e2-ndx-4h-base']) {
      mkdirSync(join(r, 'results', c))
      writeFileSync(join(r, 'results', c, 'metrics.json'), JSON.stringify(meta(c)))
    }
    const nueva: CorridaPlan = { ...CORRIDA, codigo: 'veto-e1-agrupado-agrupado-con', activo_id: 'agrupado', timeframe: 'agrupado', periodo: 'veto', variante: 'con' }
    await escribirCorrida(r, nueva, resultado([opDet()]), PARAMS)

    const filas = csv(readFileSync(join(r, 'results', 'summary.csv'), 'utf8'))
    expect(filas[0]).toEqual([...CLAVES_ID, ...CLAVES_METRICAS])
    expect(filas).toHaveLength(4)
    expect(filas.slice(1).map((f) => f[0])).toEqual(['base-e1-spx-1d-base', 'base-e2-ndx-4h-base', 'veto-e1-agrupado-agrupado-con'])
  })

  it('C30 · columnas de una operación en trades.csv', async () => {
    const r = raizVacia()
    await escribirCorrida(r, CORRIDA, resultado([opDet()]), PARAMS)
    const [cab, datos] = csv(leer(r, CORRIDA.codigo, 'trades.csv')) as [string[], string[]]
    const col = (n: string): string => datos[cab.indexOf(n)] as string
    expect(col('activo')).toBe('spx')
    expect(col('timeframe')).toBe('1d')
    expect(col('side')).toBe('largo')
    expect(col('signal_ts')).toBe('2010-03-01T21:00:00Z')
    expect(col('entry_level')).toBe('1105')
    expect(col('stop_level')).toBe('1090')
    expect(col('tp_level')).toBe('1135')
    expect(col('fill_price')).toBe('1107')
    expect(col('gap_fill')).toBe('true')
    expect(col('exit_reason')).toBe('tp')
    expect(col('days_held')).toBe('7')
    expect(col('steps')).toBe('2')
    expect(Number(col('risk_pct'))).toBeCloseTo(1, 9)
    expect(Number(col('cost_spread_r'))).toBeCloseTo(0.1, 9)
    expect(Number(col('cost_funding_r'))).toBeCloseTo(0.05, 9)
    expect(Number(col('r_net'))).toBeCloseTo(1.85, 9)
    expect(Number(col('r_gross'))).toBeCloseTo(2, 9)
    expect(col('ema20')).toBe('1100.5')
    expect(col('ema50')).toBe('1090.25')
    expect(col('ema200')).toBe('1050.125')
    expect(col('rsi14')).toBe('55.5')
    expect(col('atr14')).toBe('10.75')
    // La señal no trae el tramo (S17): las tres celdas quedan vacías.
    expect(col('tramo_len')).toBe('')
    expect(col('tramo_high')).toBe('')
    expect(col('tramo_low')).toBe('')

    // Un indicador sin valor (null) también sale como celda vacía.
    const r2 = raizVacia()
    await escribirCorrida(r2, CORRIDA, resultado([opDet({ indicadores: { ema20: null, ema50: 1, ema200: 1, rsi14: 1, atr14: 1 } as OperacionDetallada['indicadores'] })]), PARAMS)
    const [cab2, datos2] = csv(leer(r2, CORRIDA.codigo, 'trades.csv')) as [string[], string[]]
    expect(datos2[cab2.indexOf('ema20')]).toBe('')
  })
})
