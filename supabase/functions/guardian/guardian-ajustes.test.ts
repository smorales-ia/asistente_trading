// Tarea 152 · RF-24 · Edge Function `guardian` (C7 a C10). La base es un mock en memoria; sin red, datos inventados.
// `posiciones_guardian()` trae además clase, costo_valor, costo_unidad, tasa_largo, tasa_corto, valor_por_paso y pasos,
// y cada vela `cierre` y `atr14`.
import { describe, expect, it, vi } from 'vitest'
import { correrGuardian } from './guardian.ts'

const JOB = '33333333-3333-3333-3333-333333333333'
const POSICION = '44444444-4444-4444-4444-444444444444'
const RESUMEN = { posiciones: 1, evaluadas: 1, nuevas: 1, omitidas_mercado_cerrado: 0, sin_vela: 0, errores: 0 }

type Vela = { ts: string; cierre: string; high: number; low: number; close: number; ema50: number; atr14: number }

/** Vela diaria con cierre a las 22:00Z, recibida 5 s después. */
const diaria = (fecha: string, cambios: Partial<Vela> = {}): Vela => ({
  ts: `${fecha}T22:00:05Z`,
  cierre: `${fecha}T22:00:00Z`,
  high: 104,
  low: 96,
  close: 101,
  ema50: 98,
  atr14: 1.5,
  ...cambios,
})

const VELAS = [diaria('2026-03-02'), diaria('2026-03-03'), diaria('2026-03-04', { high: 105, close: 102 })]

const posicion = (extra: Record<string, unknown> = {}) => ({
  id: POSICION,
  activo_id: 'xauusd',
  lado: 'largo',
  estrategia_id: 'E5',
  variante_gestion: 'be_1r',
  timeframe: '1d',
  entrada_real: 100,
  stop_inicial: 95,
  stop_actual: 95,
  pasos: 2,
  abierta_en: '2026-03-02T21:30:00Z',
  horario_mercado: null,
  clase: 'oro',
  costo_valor: 0.3,
  costo_unidad: 'usd',
  tasa_largo: 3.65,
  tasa_corto: 3.65,
  valor_por_paso: 1,
  velas: VELAS,
  ...extra,
})

function base(fila: Record<string, unknown>) {
  return {
    iniciarJob: vi.fn(async (_job: string) => JOB),
    posicionesGuardian: vi.fn(async (): Promise<never[]> => structuredClone([fila]) as never[]),
    registrarEvaluacion: vi.fn(async (_evaluacion: unknown) => true),
    terminarJob: vi.fn(async (_id: string, _cierre: { estado: string; detalle: unknown }) => {}),
  }
}

type Registrada = { posicion_id: string; dia: string; regla: string; accion: string; datos: Record<string, unknown> }

/** La única evaluación registrada. */
function evaluacion(db: ReturnType<typeof base>): Registrada {
  expect(db.registrarEvaluacion, JSON.stringify(db.terminarJob.mock.calls)).toHaveBeenCalledTimes(1)
  return db.registrarEvaluacion.mock.calls[0]?.[0] as Registrada
}

function cierreJob(db: ReturnType<typeof base>): unknown {
  expect(db.terminarJob).toHaveBeenCalledTimes(1)
  expect(db.terminarJob.mock.calls[0]?.[0]).toBe(JOB)
  return db.terminarJob.mock.calls[0]?.[1]
}

const AHORA = new Date('2026-03-04T22:10:00Z')

describe('Tanda 3 · RF-24 · correrGuardian', () => {
  it('C7 · la evaluación guarda el BE exacto y la financiación estimada', async () => {
    const db = base(posicion())
    await correrGuardian(db, AHORA)
    const e = evaluacion(db)
    expect(e).toMatchObject({ posicion_id: POSICION, dia: '2026-03-04', regla: 'be', accion: 'mover_stop_be' })
    expect(e.datos['stop_propuesto']).toBeCloseTo(100.62, 9)
    expect(e.datos['financiacion_usd']).toBeCloseTo(0.04, 9)
    expect(e.datos['financiacion_r']).toBeCloseTo(0.004, 9)
    expect(cierreJob(db)).toEqual({ estado: 'ok', detalle: RESUMEN })

    const sinBe = base(posicion({ variante_gestion: 'sin_be' }))
    await correrGuardian(sinBe, AHORA)
    const n = evaluacion(sinBe)
    expect(n).toMatchObject({ regla: 'ninguna', datos: { stop_propuesto: null } })
    expect(n.datos['financiacion_r']).toBeCloseTo(0.004, 9)
  })

  it('C8 · con trailing registra el stop propuesto', async () => {
    const db = base(
      posicion({ variante_gestion: 'trailing_2atr_tras_1r', velas: [...VELAS, diaria('2026-03-05', { close: 104 })] }),
    )
    await correrGuardian(db, new Date('2026-03-05T22:10:00Z'))
    const e = evaluacion(db)
    expect(e).toMatchObject({ regla: 'be', accion: 'mover_stop_trail' })
    expect(e.datos['stop_propuesto']).toBeCloseTo(101, 9)
  })

  it('C9 · sin costos no avisa un BE sin precio', async () => {
    const db = base(posicion({ costo_valor: null }))
    await correrGuardian(db, AHORA)
    expect(db.registrarEvaluacion).not.toHaveBeenCalled()
    expect(cierreJob(db)).toEqual({ estado: 'error', detalle: { ...RESUMEN, evaluadas: 0, nuevas: 0, errores: 1 } })

    const sinBe = base(posicion({ costo_valor: null, variante_gestion: 'sin_be' }))
    await correrGuardian(sinBe, AHORA)
    expect(evaluacion(sinBe)).toMatchObject({ regla: 'ninguna', datos: { financiacion_usd: null, financiacion_r: null } })
    expect(cierreJob(sinBe)).toMatchObject({ estado: 'ok' })
  })

  it('C10 · en 4h cuenta la vela de las 00:00 UTC y no evalúa la EMA50', async () => {
    const velas: Vela[] = []
    for (let ms = Date.parse('2026-03-16T04:00:00Z'); ms <= Date.parse('2026-03-17T20:00:00Z'); ms += 4 * 3_600_000) {
      const cierre = new Date(ms).toISOString()
      velas.push({
        ts: new Date(ms + 5000).toISOString(),
        cierre,
        high: 104,
        low: 96,
        close: cierre === '2026-03-17T00:00:00.000Z' ? 97 : 101,
        ema50: 98,
        atr14: 1.5,
      })
    }
    const btc = {
      activo_id: 'btcusdt',
      variante_gestion: 'sin_be',
      timeframe: '4h',
      pasos: 1,
      costo_valor: null,
      clase: 'cripto',
      abierta_en: '2026-03-16T01:00:00Z',
    }
    const ahora = new Date('2026-03-17T21:10:00Z')
    const db = base(posicion({ ...btc, velas }))
    await correrGuardian(db, ahora)
    expect(evaluacion(db)).toMatchObject({
      dia: '2026-03-17',
      regla: 'ninguna',
      datos: { dias: 1, vela: { ts: '2026-03-17T00:00:00.000Z' } },
    })

    const sinVela = base(posicion({ ...btc, velas: velas.filter((v) => v.cierre !== '2026-03-17T00:00:00.000Z') }))
    await correrGuardian(sinVela, ahora)
    expect(sinVela.registrarEvaluacion).not.toHaveBeenCalled()
    expect(cierreJob(sinVela)).toMatchObject({ estado: 'ok', detalle: { sin_vela: 1, evaluadas: 0 } })
  })
})
