import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { atr, ema, rsi } from 'radar-core'
import type { Senal, Vela } from 'radar-core'
import { describe, expect, it, vi } from 'vitest'
import { parse, stringify } from 'yaml'
import { leerConfiguracion } from '../config.ts'
import { correrCorrida } from './corrida.ts'
import type { CorridaPlan } from './plan.ts'

// RF-10 · C12.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   correrCorrida(corrida, { raiz, params, instruments, estrategias?, motor? }): ResultadoCorrida   (sincrónica)
//   ResultadoCorrida = { operaciones: OperacionDetallada[], saltadas, metricas }
//   OperacionDetallada = Operacion de radar-core + { timeframe, senal: Senal, capitalAntes,
//                          indicadores: { ema20, ema50, ema200, rsi14, atr14 } (series de RF-01 en el índice de la señal) }
//   estrategias.E1 = (velas, params, instrumento, timeframe, velasDiarias?) => Senal[]
const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'config')
type Yaml = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const cfg = leerConfiguracion(CONFIG)
const PARAMS = cfg.params as Yaml

function raizConSpx(): { raiz: string; inst: Yaml; fechas: string[] } {
  const r = mkdtempSync(join(tmpdir(), 'corrida-'))
  cpSync(CONFIG, join(r, 'config'), { recursive: true })
  const inst = structuredClone(cfg.instruments) as Yaml
  for (const a of Object.values(inst['activos'] as Record<string, Yaml>)) {
    a['valor_por_paso'] ??= 1
    a['margen_pct'] ??= 5
    if (a['permite_corto']) a['tasa_corto'] ??= -1
  }
  writeFileSync(join(r, 'config', 'instruments.yaml'), stringify(inst))
  mkdirSync(join(r, 'data', 'velas'), { recursive: true })
  mkdirSync(join(r, 'events'))
  for (const e of ['fomc', 'cpi', 'nfp']) writeFileSync(join(r, 'events', `${e}.csv`), `date_utc,event,source_url\n2024-03-20,${e},https://ejemplo.invalid/${e}\n`)
  const fechas: string[] = []
  for (let d = new Date('2004-06-01T00:00:00Z'); d <= new Date('2019-03-29T00:00:00Z'); d = new Date(d.getTime() + 86_400_000)) {
    const dow = d.getUTCDay()
    if (dow !== 0 && dow !== 6) fechas.push(d.toISOString().slice(0, 10))
  }
  const filas = fechas.map((f, i) => `${f}T00:00:00Z,100,101,99,${100 + ((i % 3) - 1) * 0.1},10`)
  writeFileSync(join(r, 'data', 'velas', 'spx_1d.csv'), ['ts_utc,open,high,low,close,volume', ...filas].join('\n') + '\n')
  return { raiz: r, inst: parse(readFileSync(join(r, 'config', 'instruments.yaml'), 'utf8')) as Yaml, fechas }
}

describe('una corrida', () => {
  it('C12 · calentamiento y filtro de período', () => {
    const { raiz, inst } = raizConSpx()
    const corrida: CorridaPlan = {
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
    const fechasSenal = ['2004-12-31', '2005-01-03', '2018-12-31', '2019-01-02']
    const espia = vi.fn((velas: readonly Vela[]): Senal[] =>
      fechasSenal.map((f) => {
        const i = velas.findIndex((v) => v.tiempoCierreUtc.startsWith(f))
        return {
          estrategia: 'E1',
          indice: i,
          tiempoCierreUtc: (velas[i] as Vela).tiempoCierreUtc,
          direccion: 'largo',
          nivel: 100.5,
          stop: 98,
          objetivo: 106,
          salidaEma50: false,
          salidaMaxVelas: null,
        }
      }),
    )
    const res = correrCorrida(corrida, { raiz, params: PARAMS, instruments: inst, estrategias: { E1: espia } })

    const velasRecibidas = espia.mock.calls[0]?.[0] as readonly Vela[]
    expect(velasRecibidas[0]?.tiempoCierreUtc.slice(0, 10)).toBe('2004-06-01')
    expect(res.operaciones.map((o) => o.senal.tiempoCierreUtc.slice(0, 10))).toEqual(['2005-01-03', '2018-12-31'])
    const ultima = res.operaciones[1]
    expect(ultima?.salida.startsWith('2019-')).toBe(true)

    // Los indicadores de la fila de trades son las series de RF-01 en el índice de la señal.
    const cierres = velasRecibidas.map((v) => v.close)
    const i = res.operaciones[0]?.senal.indice as number
    expect(res.operaciones[0]?.indicadores.ema20).toBeCloseTo(ema(cierres, 20)[i] as number, 9)
    // La señal del 2005-01-03 tiene ~154 velas: la EMA200 aún no existe (RN-18) y sale como null (celda vacía).
    expect(res.operaciones[0]?.indicadores.ema200).toBeNull()
    const j = res.operaciones[1]?.senal.indice as number
    expect(res.operaciones[1]?.indicadores.ema200).toBeCloseTo(ema(cierres, 200)[j] as number, 9)
    expect(res.operaciones[0]?.indicadores.rsi14).toBeCloseTo(rsi(cierres, 14)[i] as number, 9)
    const a = atr(velasRecibidas.map((v) => v.high), velasRecibidas.map((v) => v.low), cierres, 14)
    expect(res.operaciones[0]?.indicadores.atr14).toBeCloseTo(a[i] as number, 9)
    expect(res.operaciones[0]?.capitalAntes).toBe(PARAMS['capital']['base_usd'])
    expect(res.metricas.operaciones).toBe(2)
  })

  // ADR-007: las señales que el tope de stop descarta desaparecían sin dejar rastro y ningún informe las contaba.
  it('ADR-007 · cuenta las señales que descartó el tope de stop, sin cambiar lo que se simula', () => {
    const { raiz, inst } = raizConSpx()
    const corrida: CorridaPlan = {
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
    const senal = (velas: readonly Vela[], f: string): Senal => {
      const i = velas.findIndex((v) => v.tiempoCierreUtc.startsWith(f))
      return {
        estrategia: 'E1', indice: i, tiempoCierreUtc: (velas[i] as Vela).tiempoCierreUtc,
        direccion: 'largo', nivel: 100.5, stop: 98, objetivo: 106, salidaEma50: false, salidaMaxVelas: null,
      }
    }
    // Una estrategia que, como las reales, deja pasar menos señales cuando hay tope.
    const topes: (number | null)[] = []
    const espia = vi.fn((velas: readonly Vela[], _p: unknown, instrumento: { stopTopePct: number | null }): Senal[] => {
      topes.push(instrumento.stopTopePct)
      const fechas = instrumento.stopTopePct === null ? ['2005-01-03', '2005-01-04', '2005-01-05'] : ['2005-01-03']
      return fechas.map((f) => senal(velas, f))
    })
    const res = correrCorrida(corrida, { raiz, params: PARAMS, instruments: inst, estrategias: { E1: espia } })

    // La corrió dos veces: con el tope real y, solo para contar, sin tope.
    expect(topes).toEqual([inst['activos']['spx']['stop_tope_pct'], null])
    expect(res.tope).toEqual([
      { activo: 'spx', timeframe: '1d', pct: inst['activos']['spx']['stop_tope_pct'], con_tope: 1, sin_tope: 3 },
    ])
    // Lo que se simuló es lo del tope real: una sola señal, no tres.
    expect(res.metricas.operaciones).toBe(1)
  })

  it('el embudo cuenta los rechazos del motor y agrupa los clústeres en uno solo', () => {
    const { raiz, inst } = raizConSpx()
    const corrida: CorridaPlan = {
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
    const espia = vi.fn((velas: readonly Vela[], _p: unknown, instrumento: { stopTopePct: number | null }): Senal[] => {
      const fechas = instrumento.stopTopePct === null ? ['2005-01-03', '2005-01-04'] : ['2005-01-03']
      return fechas.map((f) => {
        const i = velas.findIndex((v) => v.tiempoCierreUtc.startsWith(f))
        return {
          estrategia: 'E1' as const, indice: i, tiempoCierreUtc: (velas[i] as Vela).tiempoCierreUtc,
          direccion: 'largo' as const, nivel: 100.5, stop: 98, objetivo: 106, salidaEma50: false, salidaMaxVelas: null,
        }
      })
    })
    // Motor de mentira: ninguna operación, y rechazos de dos clústeres distintos más uno de RN-03.
    const motor = () => ({
      operaciones: [],
      abiertas: [],
      saltadas: [{ activo: 'spx', tiempoCierreUtc: '2005-01-03T00:00:00Z', motivo: 'margen' as const }],
      rechazadas: [
        { activo: 'spx', tiempoCierreUtc: '2005-01-03T00:00:00Z', motivo: 'cluster_risk_on' as const },
        { activo: 'spx', tiempoCierreUtc: '2005-01-04T00:00:00Z', motivo: 'cluster_anti_usd' as const },
        { activo: 'spx', tiempoCierreUtc: '2005-01-05T00:00:00Z', motivo: 'orden_vencida' as const },
      ],
    })
    const res = correrCorrida(corrida, { raiz, params: PARAMS, instruments: inst, estrategias: { E1: espia }, motor })

    // Entra lo que pasó el tope (1), no lo que habría sin tope (2).
    expect(res.embudo?.senales).toBe(1)
    expect(res.embudo?.operaciones).toBe(0)
    // Los dos clústeres cuentan juntos; el resto, por su nombre.
    expect(res.embudo?.motivos).toEqual({ cluster: 2, orden_vencida: 1, margen: 1 })
  })

  it('ADR-007 · sin tope (cripto spot) no hay nada que contar y no corre la estrategia de nuevo', () => {
    const { raiz, inst } = raizConSpx()
    inst['activos']['spx']['stop_tope_pct'] = null
    const corrida: CorridaPlan = {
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
    const espia = vi.fn((velas: readonly Vela[]): Senal[] => {
      const i = velas.findIndex((v) => v.tiempoCierreUtc.startsWith('2005-01-03'))
      return [{
        estrategia: 'E1', indice: i, tiempoCierreUtc: (velas[i] as Vela).tiempoCierreUtc,
        direccion: 'largo', nivel: 100.5, stop: 98, objetivo: 106, salidaEma50: false, salidaMaxVelas: null,
      }]
    })
    const res = correrCorrida(corrida, { raiz, params: PARAMS, instruments: inst, estrategias: { E1: espia } })

    expect(espia).toHaveBeenCalledTimes(1)
    expect(res.tope).toEqual([{ activo: 'spx', timeframe: '1d', pct: null, con_tope: 1, sin_tope: 1 }])
  })
})
