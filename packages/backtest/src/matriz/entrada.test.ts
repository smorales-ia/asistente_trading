import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { alinearDiario, atr, ema } from 'radar-core'
import type { ConfigSimulacion, Senal, Vela } from 'radar-core'
import { describe, expect, it, vi } from 'vitest'
import { parse, stringify } from 'yaml'
import { leerConfiguracion } from '../config.ts'
import { correrCorrida } from './corrida.ts'
import { ejecutarCorrer } from './correr.ts'
import { armarInstrumento, leerVelasCorrida } from './entrada.ts'
import type { CorridaPlan } from './plan.ts'

// RF-10 · C26, C27, C28 y C29.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   leerVelasCorrida(raiz, activo, timeframe, instruments): Vela[]      (raiz con data/velas/<activo>_<tf>.csv)
//   armarInstrumento(activo, instruments, params): Instrumento & { stopTopePct: number | null }
//   correrCorrida(corrida, { raiz, params, instruments, estrategias?, motor? }): ResultadoCorrida   (sincrónica)
//     estrategias.E1 = (velas, params, instrumento, timeframe, velasDiarias?) => Senal[]   (la forma de `e1` de radar-core)
//     motor = (config: ConfigSimulacion) => ResultadoSimulacion                           (por defecto `simular` de radar-core)
//   ejecutarCorrer({ argv, raiz, env, fetch, simular?, clasificar? }): Promise<{ codigo, stdout, stderr }>
const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'config')
type Yaml = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const cfg = leerConfiguracion(CONFIG)
const PARAMS = cfg.params as Yaml

function instrumentosCompletos(): Yaml {
  const inst = structuredClone(cfg.instruments) as Yaml
  for (const a of Object.values(inst['activos'] as Record<string, Yaml>)) {
    a['valor_por_paso'] ??= 1
    a['margen_pct'] ??= 5
    if (a['permite_corto']) a['tasa_corto'] ??= -1
  }
  return inst
}

function crearRaiz(): string {
  const r = mkdtempSync(join(tmpdir(), 'entrada-'))
  cpSync(CONFIG, join(r, 'config'), { recursive: true })
  writeFileSync(join(r, 'config', 'instruments.yaml'), stringify(instrumentosCompletos()))
  mkdirSync(join(r, 'data', 'velas'), { recursive: true })
  mkdirSync(join(r, 'events'))
  mkdirSync(join(r, 'results'))
  const fechas = { fomc: '2024-03-20', cpi: '2024-04-10', nfp: '2024-04-05' }
  for (const [e, f] of Object.entries(fechas)) writeFileSync(join(r, 'events', `${e}.csv`), `date_utc,event,source_url\n${f},${e},https://ejemplo.invalid/${e}\n`)
  return r
}

const ENCABEZADO = 'ts_utc,open,high,low,close,volume'
const escribirCsv = (r: string, nombre: string, filas: string[]): void =>
  writeFileSync(join(r, 'data', 'velas', nombre), [ENCABEZADO, ...filas].join('\n') + '\n')
const fila = (ts: string, c: number): string => `${ts},${c},${c + 1},${c - 1},${c},10`

describe('entrada de una corrida', () => {
  it('C26 · velas del CSV al tipo Vela con su cierre', () => {
    const r = crearRaiz()
    escribirCsv(r, 'xauusd_1d.csv', [fila('2024-01-14T22:00:00Z', 2000), fila('2024-07-14T21:00:00Z', 2300)])
    escribirCsv(r, 'xauusd_4h.csv', ['22:00', '02:00', '06:00', '10:00', '14:00', '18:00'].map((h, i) => {
      const dia = i === 0 ? '2024-01-14' : '2024-01-15'
      return fila(`${dia}T${h}:00Z`, 2000 + i)
    }))
    escribirCsv(r, 'btcusdt_1d.csv', [fila('2024-01-15T00:00:00Z', 42000)])
    const inst = parse(readFileSync(join(r, 'config', 'instruments.yaml'), 'utf8')) as Yaml

    const d = leerVelasCorrida(r, 'xauusd', '1d', inst)
    expect(d.map((v) => v.tiempoCierreUtc)).toEqual(['2024-01-15T22:00:00Z', '2024-07-15T21:00:00Z'])
    expect(d.every((v) => v.cierreDiario)).toBe(true)
    expect(d[0]).toMatchObject({ open: 2000, high: 2001, low: 1999, close: 2000 })

    const btc = leerVelasCorrida(r, 'btcusdt', '1d', inst)
    expect(btc[0]).toMatchObject({ tiempoCierreUtc: '2024-01-16T00:00:00Z', cierreDiario: true, close: 42000 })

    const h4 = leerVelasCorrida(r, 'xauusd', '4h', inst)
    expect(h4).toHaveLength(6)
    expect(h4.map((v) => v.tiempoCierreUtc)).toEqual([
      '2024-01-15T02:00:00Z',
      '2024-01-15T06:00:00Z',
      '2024-01-15T10:00:00Z',
      '2024-01-15T14:00:00Z',
      '2024-01-15T18:00:00Z',
      '2024-01-15T22:00:00Z',
    ])
    expect(h4.map((v) => v.cierreDiario)).toEqual([false, false, false, false, false, true])
  })

  it('C27 · instrumento desde los yaml', () => {
    const inst = instrumentosCompletos()
    const yaml = inst['activos'] as Record<string, Yaml>
    const y = yaml['spx'] as Yaml
    const params = { ...PARAMS, portafolio: { ...PARAMS['portafolio'], clusters: { risk_on: ['spx', 'ndx', 'btcusdt'] }, anti_usd_largos: ['eurusd', 'xauusd', 'spx', 'ndx', 'btcusdt'] } }

    const spx = armarInstrumento('spx', inst, params)
    expect(spx.clusters).toEqual({ largo: ['risk_on', 'anti_usd'], corto: ['risk_on'] })
    expect(spx.usd).toEqual({ largo: 'contra', corto: 'favor' })
    expect(spx).toMatchObject({
      id: 'spx',
      clase: y['clase'],
      permiteCorto: true,
      valorPorPaso: y['valor_por_paso'],
      costo: { valor: y['costo_por_operacion']['valor'], unidad: y['costo_por_operacion']['unidad'] },
      tasaLargo: y['tasa_largo'],
      tasaCorto: y['tasa_corto'],
      margenPct: y['margen_pct'],
      stopTopePct: y['stop_tope_pct'],
    })

    const btc = armarInstrumento('btcusdt', inst, params)
    expect(btc.clusters).toEqual({ largo: ['risk_on', 'anti_usd'], corto: [] })
    expect(btc.permiteCorto).toBe(false)
    expect(btc.usd.largo).toBe('contra')

    const oro = armarInstrumento('xauusd', inst, params)
    expect(oro.clusters).toEqual({ largo: ['anti_usd'], corto: [] })
    expect(oro.usd).toEqual({ largo: 'contra', corto: 'favor' })

    const yen = armarInstrumento('usdjpy', inst, params)
    expect(yen.clusters).toEqual({ largo: [], corto: [] })
    expect(yen.usd).toEqual({ largo: null, corto: null })
  })

  it('C28 · series diarias para el motor y la estrategia', () => {
    const r = crearRaiz()
    const dias: string[] = []
    for (let d = new Date('2024-01-01T00:00:00Z'); d <= new Date('2024-04-30T00:00:00Z'); d = new Date(d.getTime() + 86_400_000)) {
      const dow = d.getUTCDay()
      if (dow !== 0 && dow !== 6) dias.push(d.toISOString().slice(0, 10))
    }
    escribirCsv(r, 'xauusd_1d.csv', dias.map((d, i) => fila(`${d}T22:00:00Z`, 2000 + i * 3 + (i % 5) * 7)))
    escribirCsv(r, 'xauusd_4h.csv', dias.flatMap((d, i) => ['22:00', '02:00', '06:00', '10:00', '14:00', '18:00'].map((h, k) => fila(`${d}T${h}:00Z`, 2000 + i * 3 + k))))
    const inst = parse(readFileSync(join(r, 'config', 'instruments.yaml'), 'utf8')) as Yaml
    const corrida = (tf: '1d' | '4h'): CorridaPlan => ({
      codigo: `base-e1-xauusd-${tf}-base`,
      estrategia_id: 'E1',
      activo_id: 'xauusd',
      timeframe: tf,
      periodo: 'diseno',
      variante: 'base',
      variante_gestion: 'sin_be',
      veto_macro: true,
      fecha_inicio: '2024-01-01',
      fecha_fin: '2024-12-31',
      combinaciones: [{ activo: 'xauusd', timeframe: tf, fecha_inicio: '2024-01-01', fecha_fin: '2024-12-31' }],
    })
    const sinSenales = vi.fn((..._a: unknown[]): Senal[] => [])
    const motor = vi.fn((_c: ConfigSimulacion) => ({ operaciones: [], abiertas: [], saltadas: [], rechazadas: [] }))

    correrCorrida(corrida('1d'), { raiz: r, params: PARAMS, instruments: inst, estrategias: { E1: sinSenales }, motor })
    const diarias = leerVelasCorrida(r, 'xauusd', '1d', inst)
    const cierres = diarias.map((v) => v.close)
    const ema50 = ema(cierres, 50)
    const atr14 = atr(diarias.map((v) => v.high), diarias.map((v) => v.low), cierres, PARAMS['stop']['atr_periodo'])
    const a1 = motor.mock.calls[0]?.[0].activos[0]
    expect(a1?.ema50).toEqual(ema50)
    expect(a1?.atr14).toEqual(atr14)
    expect(sinSenales.mock.calls[0]?.[4]).toBeUndefined()

    sinSenales.mockClear()
    motor.mockClear()
    correrCorrida(corrida('4h'), { raiz: r, params: PARAMS, instruments: inst, estrategias: { E1: sinSenales }, motor })
    expect(sinSenales.mock.calls[0]?.[4]).toEqual(diarias)
    const velas4h = leerVelasCorrida(r, 'xauusd', '4h', inst) as Vela[]
    const tiempos = velas4h.map((v) => v.tiempoCierreUtc)
    const a4 = motor.mock.calls[0]?.[0].activos[0]
    expect(a4?.ema50).toEqual(alinearDiario(tiempos, diarias, ema50))
    expect(a4?.atr14).toEqual(alinearDiario(tiempos, diarias, atr14))
    expect(Number.isNaN(a4?.ema50?.[0])).toBe(true)
    expect(Number.isNaN(a4?.ema50?.[velas4h.length - 1])).toBe(false)
  })

  it('C29 · eventos macro para el veto', async () => {
    const r = crearRaiz()
    escribirCsv(r, 'spx_1d.csv', [fila('2010-01-04T00:00:00Z', 100), fila('2010-01-05T00:00:00Z', 101)])
    const inst = parse(readFileSync(join(r, 'config', 'instruments.yaml'), 'utf8')) as Yaml
    const base: CorridaPlan = {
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
    const motor = vi.fn((_c: ConfigSimulacion) => ({ operaciones: [], abiertas: [], saltadas: [], rechazadas: [] }))
    const ctx = { raiz: r, params: PARAMS, instruments: inst, estrategias: { E1: (): Senal[] => [] }, motor }
    correrCorrida(base, ctx)
    correrCorrida({ ...base, veto_macro: false }, ctx)
    const [con, sin] = motor.mock.calls.map((l) => l[0])
    expect(con?.vetoMacro).toBe(true)
    expect(sin?.vetoMacro).toBe(false)
    const esperados = [
      { fechaUtc: '2024-03-20', evento: 'fomc' },
      { fechaUtc: '2024-04-05', evento: 'nfp' },
      { fechaUtc: '2024-04-10', evento: 'cpi' },
    ]
    expect(con?.eventosMacro).toEqual(esperados)
    expect(sin?.eventosMacro).toEqual(esperados)

    // Un archivo de eventos solo con el encabezado: la orden falla y no simula.
    writeFileSync(join(r, 'events', 'cpi.csv'), 'date_utc,event,source_url\n')
    for (const a of ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt'])
      for (const tf of ['1d', '4h']) escribirCsv(r, `${a}_${tf}.csv`, [fila('2010-01-04T00:00:00Z', 100)])
    const simular = vi.fn()
    const fetchFalso = vi.fn()
    const res = await ejecutarCorrer({ argv: ['--bloque', 'base'], raiz: r, env: {}, fetch: fetchFalso as unknown as typeof fetch, simular })
    expect(res.codigo).not.toBe(0)
    expect(res.stdout + res.stderr).toContain('cpi.csv')
    expect(simular).not.toHaveBeenCalled()
    expect(readdirSync(join(r, 'results'))).toEqual([])
  })
})
