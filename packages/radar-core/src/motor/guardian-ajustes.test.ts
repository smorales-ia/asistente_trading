// Tarea 152 · RF-24 (C1 a C6): BE exacto, financiación estimada, trailing y 4h en el guardián. Datos inventados, sin red.
// Contrato que fija este test (spec RF-24 §3):
//   evaluarGuardian({ …, costos?: { clase, costo: { valor, unidad }, tasaPct, pasos, valorPorPaso }, sinSeriesDiarias? })
//     velas: { ts, high, low, close, ema50, atr14? }[]
//     → { regla, accion, stopPropuesto, financiacionUsd, financiacionR, … }
import { describe, expect, it } from 'vitest'
import { costoPorLadoPrecio, evaluarGuardian, financiacionUsd, gestionarPosicion, precioBreakEven } from '../mod.ts'

type Entrada = Parameters<typeof evaluarGuardian>[0]
type VelaG = Entrada['velas'][number] & { atr14?: number | null }
type Cambios = Record<string, { high?: number; low?: number; close?: number; ema50?: number; atr14?: number | null }>

const K = { clase: 'oro' as const, costo: { valor: 0.3, unidad: 'usd' as const }, tasaPct: 3.65, pasos: 2, valorPorPaso: 1 }

/** Velas de P: una por día hábil desde el lunes 2026-03-02, a las 21:00Z, con los cambios de cada fecha. */
function velas(hasta: string, cambios: Cambios = {}, base: Cambios[string] = {}): VelaG[] {
  const out: VelaG[] = []
  for (let ms = Date.parse('2026-03-02T00:00:00Z'); ms <= Date.parse(`${hasta}T00:00:00Z`); ms += 86_400_000) {
    const d = new Date(ms)
    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue
    const fecha = d.toISOString().slice(0, 10)
    out.push({ ts: `${fecha}T21:00:00Z`, high: 104, low: 96, close: 101, ema50: 98, atr14: 1.5, ...base, ...cambios[fecha] })
  }
  return out
}

const P = (serie: VelaG[], extra: Partial<Entrada> = {}): Entrada => ({
  variante: 'sin_be',
  estrategia: 'E5',
  direccion: 'largo',
  entrada: 100,
  stopInicial: 95,
  stopActual: 95,
  velas: serie,
  ...extra,
})

/** Serie de C1: toca +1R (105) el miércoles 04; 2 días de financiación (lunes y martes). */
const serieC1 = () => velas('2026-03-04', { '2026-03-04': { high: 105, close: 102 } })
/** Serie de C4: +1R el 04 y última vela el 05 con cierre 104 y ATR 1,5 → trailing 101. */
const serieC4 = (ultima: Cambios[string] = {}) =>
  velas('2026-03-05', { '2026-03-04': { high: 105 }, '2026-03-05': { close: 104, ...ultima } })

describe('Tanda 3 · RF-24 · evaluarGuardian', () => {
  it('C1 · el BE es el precio exacto de radar-core con costos y swap', () => {
    const r = evaluarGuardian(P(serieC1(), { variante: 'be_1r', costos: K }))
    expect(r).toMatchObject({ regla: 'be', accion: 'mover_stop_be' })
    expect(r.stopPropuesto).toBeCloseTo(100.62, 9)
    expect(r.financiacionUsd).toBeCloseTo(0.04, 9)
    expect(r.financiacionR).toBeCloseTo(0.004, 9)
    expect(r.stopPropuesto).toBeCloseTo(precioBreakEven('largo', 100, 2 * costoPorLadoPrecio(K.costo, 100), 0.04 / 2), 9)
  })

  it('C2 · avisa BE mientras el stop no llegue al BE exacto, en largo y en corto', () => {
    const largo = (stopActual: number) => evaluarGuardian(P(serieC1(), { variante: 'be_1r', costos: K, stopActual })).regla
    expect([100.5, 100.62, 101].map(largo)).toEqual(['be', 'ninguna', 'ninguna'])

    const serie = velas('2026-03-04', { '2026-03-04': { low: 95, close: 98 } }, { ema50: 103 })
    const corto = (stopActual: number) =>
      evaluarGuardian(P(serie, { variante: 'be_1r', costos: K, direccion: 'corto', stopInicial: 105, stopActual }))
    for (const stopActual of [105, 99.5]) {
      const r = corto(stopActual)
      expect(r.regla, `stop ${stopActual}`).toBe('be')
      expect(r.stopPropuesto, `stop ${stopActual}`).toBeCloseTo(99.38, 9)
    }
    expect(corto(99.38).regla).toBe('ninguna')
  })

  it('C3 · sin costos no hay BE; la financiación es null', () => {
    expect(() => evaluarGuardian(P(serieC1(), { variante: 'be_1r' }))).toThrow(/costos/)
    expect(evaluarGuardian(P(serieC1()))).toMatchObject({
      regla: 'ninguna',
      stopPropuesto: null,
      financiacionUsd: null,
      financiacionR: null,
    })
    const conK = evaluarGuardian(P(serieC1(), { costos: K }))
    expect(conK).toMatchObject({ regla: 'ninguna', stopPropuesto: null })
    expect(conK.financiacionR).toBeCloseTo(0.004, 9)
  })

  it('C4 · con trailing propone el stop nuevo de radar-core, solo a favor', () => {
    const trailing = { variante: 'trailing_2atr_tras_1r' as const }
    const r = evaluarGuardian(P(serieC4(), trailing))
    expect(r).toMatchObject({ regla: 'be', accion: 'mover_stop_trail' })
    expect(r.stopPropuesto).toBeCloseTo(101, 9)
    for (const stopActual of [101, 101.5]) {
      expect(evaluarGuardian(P(serieC4(), { ...trailing, stopActual })), `stop ${stopActual}`).toMatchObject({
        regla: 'ninguna',
        accion: 'ninguna',
      })
    }
    const sin1R = velas('2026-03-05', { '2026-03-05': { close: 104 } })
    expect(evaluarGuardian(P(sin1R, trailing))).toMatchObject({ regla: 'ninguna', accion: 'ninguna' })
    expect(() => evaluarGuardian(P(serieC4({ atr14: null }), trailing))).toThrow()
    expect(evaluarGuardian(P(serieC4(), { variante: 'be_1r', costos: K }))).toMatchObject({ accion: 'mover_stop_be' })
  })

  it('C5 · igual que gestionarPosicion en BE y en trailing', () => {
    const serie = velas('2026-03-06', {
      '2026-03-04': { high: 105, close: 102 },
      '2026-03-05': { high: 106, low: 101, close: 104 },
      '2026-03-06': { high: 107, low: 102, close: 105 },
    })
    const swap = serie.map(
      (v) => financiacionUsd({ clase: 'oro', nocional: 200, tasaPct: 3.65, llenadoUtc: serie[0]!.ts, salidaUtc: v.ts }) / 2,
    )
    for (const variante of ['be_1r', 'trailing_2atr_tras_1r'] as const) {
      const backtest = gestionarPosicion({
        variante,
        estrategia: 'E5',
        direccion: 'largo',
        entrada: 100,
        stopInicial: 95,
        objetivo: 110,
        velas: serie.map((v, i) => ({ ts: v.ts, high: v.high, low: v.low, close: v.close, open: serie[i - 1]?.close ?? 101 })),
        ema50: serie.map((v) => v.ema50),
        atr14: serie.map(() => 1.5),
        swapAcumuladoPrecio: swap,
        costoIdaVueltaPrecio: 0.6,
      })
      const i = backtest.stops.findIndex((s) => s !== 95)
      expect(i, variante).toBe(2)

      const vivo = serie.map((_, k) =>
        evaluarGuardian(P(serie.slice(0, k + 1), { variante, ...(variante === 'be_1r' ? { costos: K } : {}) })),
      )
      expect(vivo.findIndex((r) => r.regla !== 'ninguna'), variante).toBe(i)
      expect(vivo[i]?.stopPropuesto, variante).toBeCloseTo(backtest.stops[i]!, 9)
    }
  })

  it('C6 · sin series diarias no evalúa EMA50 ni trailing', () => {
    const bajoEma = velas('2026-03-09', { '2026-03-09': { close: 97.9, ema50: 98 } })
    expect(evaluarGuardian(P(bajoEma))).toMatchObject({ regla: 'ema50' })
    expect(evaluarGuardian(P(bajoEma, { sinSeriesDiarias: true }))).toMatchObject({ regla: 'ninguna', accion: 'ninguna' })

    expect(
      evaluarGuardian(P(serieC4({ atr14: null }), { variante: 'trailing_2atr_tras_1r', sinSeriesDiarias: true })),
    ).toMatchObject({ regla: 'ninguna', accion: 'ninguna' })
    expect(evaluarGuardian(P(velas('2026-03-17'), { sinSeriesDiarias: true }))).toMatchObject({ regla: 't15' })
    // BE corre igual sin series diarias.
    expect(evaluarGuardian(P(serieC1(), { variante: 'be_1r', costos: K, sinSeriesDiarias: true }))).toMatchObject({
      regla: 'be',
      accion: 'mover_stop_be',
    })
  })

  it('RF-24 · BE con el swap hasta el toque: al día siguiente con el stop ya en el BE devuelve ninguna', () => {
    for (const [variante, toque] of [
      ['be_1r', 105],
      ['be_1_5r', 107.5],
    ] as const) {
      // La serie de C1 más la vela 2026-03-05 (high 104, low 96, close 101, ema50 98).
      const serie = velas('2026-03-05', { '2026-03-04': { high: toque, close: 102 } })
      const r = (stopActual: number, s = serie) => evaluarGuardian(P(s, { variante, costos: K, stopActual }))

      expect(r(100.62), variante).toMatchObject({ regla: 'ninguna', accion: 'ninguna', stopPropuesto: null })
      const sinMover = r(95)
      expect(sinMover, variante).toMatchObject({ regla: 'be', accion: 'mover_stop_be' })
      expect(sinMover.stopPropuesto, variante).toBeCloseTo(100.62, 9)
      // La financiación estimada que se devuelve sigue hasta la última vela (lunes a jueves; el oro cobra triple el miércoles).
      expect(sinMover.financiacionUsd, variante).toBeCloseTo(0.1, 9)
      expect(sinMover.financiacionR, variante).toBeCloseTo(0.01, 9)
      // Manda la primera vela que tocó: volver a tocar al día siguiente no cambia el BE.
      const otroToque = velas('2026-03-05', { '2026-03-04': { high: toque }, '2026-03-05': { high: toque + 1 } })
      expect(r(100.62, otroToque), variante).toMatchObject({ regla: 'ninguna', accion: 'ninguna' })

      // El mismo BE que fija gestionarPosicion en la vela del toque.
      const backtest = gestionarPosicion({
        variante,
        estrategia: 'E5',
        direccion: 'largo',
        entrada: 100,
        stopInicial: 95,
        objetivo: 110,
        velas: serie.map((v) => ({ ts: v.ts, high: v.high, low: v.low, close: v.close, open: 101 })),
        ema50: serie.map((v) => v.ema50),
        atr14: serie.map(() => 1.5),
        swapAcumuladoPrecio: serie.map(
          (v) => financiacionUsd({ clase: 'oro', nocional: 200, tasaPct: 3.65, llenadoUtc: serie[0]!.ts, salidaUtc: v.ts }) / 2,
        ),
        costoIdaVueltaPrecio: 0.6,
      })
      expect(sinMover.stopPropuesto, variante).toBeCloseTo(backtest.stops[2]!, 9)
    }
  })
})
