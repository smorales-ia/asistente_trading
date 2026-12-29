// RF-24 · reglas duras del guardián (C1 a C8 · RN-09 · RN-10 · RN-11 · RN-32). Datos inventados, sin red.
// Contrato que fija este test (la spec no nombraba los campos):
//   evaluarGuardian({ variante, estrategia, direccion, entrada, stopInicial, stopActual, velas })
//     velas: { ts, high, low, close, ema50 }[] desde la del llenado (velas[0]); evalúa al cierre de la última
//     → { regla, accion, dias, tocado1R, rFlotante }
//   mercadoAbierto(fecha 'AAAA-MM-DD', horario | null) → boolean
import { describe, expect, it } from 'vitest'
import { evaluarGuardian, gestionarPosicion, mercadoAbierto } from '../mod.ts'
import * as nucleo from '../mod.ts'

type Entrada = Parameters<typeof evaluarGuardian>[0]
type VelaG = Entrada['velas'][number]
type Horario = Parameters<typeof mercadoAbierto>[1]
type Cambios = Record<string, { high?: number; low?: number; close?: number; ema50?: number }>

const INICIO = '2026-03-02'

/** Velas de P: una por día hábil, a las 21:00Z, con los cambios de cada fecha. */
function velas(hasta: string, cambios: Cambios = {}, base: Cambios[string] = {}): VelaG[] {
  const out: VelaG[] = []
  for (let ms = Date.parse(`${INICIO}T00:00:00Z`); ms <= Date.parse(`${hasta}T00:00:00Z`); ms += 86_400_000) {
    const d = new Date(ms)
    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue
    const fecha = d.toISOString().slice(0, 10)
    out.push({ ts: `${fecha}T21:00:00Z`, high: 104, low: 96, close: 101, ema50: 98, ...base, ...cambios[fecha] })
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

describe('RF-24 · evaluarGuardian', () => {
  it('C1 · día 15 sin +1R cierra (t15)', () => {
    const r = evaluarGuardian(P(velas('2026-03-17')))
    expect(r).toMatchObject({ regla: 't15', accion: 'cerrar', dias: 15, tocado1R: false })
    expect(r.rFlotante).toBeCloseTo(0.2, 10)
  })

  it('C2 · con +1R no hay t15; el día 25 cierra siempre', () => {
    const toque: Cambios = { '2026-03-05': { high: 105.5 } }
    expect(evaluarGuardian(P(velas('2026-03-17', toque)))).toMatchObject({ regla: 'ninguna', accion: 'ninguna', tocado1R: true })
    expect(evaluarGuardian(P(velas('2026-03-27', toque)))).toMatchObject({ regla: 't25', accion: 'cerrar', dias: 25 })
  })

  it('C3 · cierre contra EMA50 en E5, no en E3, también en corto', () => {
    const serie = velas('2026-03-09', { '2026-03-09': { close: 97.9, ema50: 98 } })
    for (const estrategia of ['E1', 'E2', 'E5'] as const) {
      expect(evaluarGuardian(P(serie, { estrategia })), estrategia).toMatchObject({ regla: 'ema50', accion: 'cerrar', dias: 7 })
    }
    expect(evaluarGuardian(P(serie, { estrategia: 'E3' }))).toMatchObject({ regla: 'ninguna', accion: 'ninguna' })

    const corto: Partial<Entrada> = { direccion: 'corto', stopInicial: 105, stopActual: 105 }
    const contra = velas('2026-03-09', { '2026-03-09': { close: 102.1 } }, { ema50: 102 })
    expect(evaluarGuardian(P(contra, corto))).toMatchObject({ regla: 'ema50', accion: 'cerrar' })
    const aFavor = velas('2026-03-09', { '2026-03-09': { close: 101.9 } }, { ema50: 102 })
    expect(evaluarGuardian(P(aFavor, corto))).toMatchObject({ regla: 'ninguna', accion: 'ninguna' })
  })

  it('C4 · prioridad de las reglas', () => {
    const bajoEma = { close: 97.9, ema50: 98 }
    expect(evaluarGuardian(P(velas('2026-03-17', { '2026-03-17': bajoEma })))).toMatchObject({ regla: 't15' })
    expect(evaluarGuardian(P(velas('2026-03-27', { '2026-03-27': bajoEma })))).toMatchObject({ regla: 't25' })
    // EMA50 antes que BE: la misma vela toca +1R y cierra bajo la EMA50.
    const ambas = velas('2026-03-04', { '2026-03-04': { high: 105, ...bajoEma } })
    expect(evaluarGuardian(P(ambas, { variante: 'be_1r' }))).toMatchObject({ regla: 'ema50', accion: 'cerrar' })
  })

  it('C5 · BE solo según la variante y si el stop no está en la entrada', () => {
    const con = (high: number): VelaG[] => velas('2026-03-04', { '2026-03-04': { high, close: 102 } })
    const nada = { regla: 'ninguna', accion: 'ninguna' }
    const be = { regla: 'be', accion: 'mover_stop_be' }
    // Tanda 3 · RF-24 C17: con costo 0 y tasa 0 el BE exacto es la entrada.
    const costos = { clase: 'oro' as const, costo: { valor: 0, unidad: 'usd' as const }, tasaPct: 0, pasos: 1, valorPorPaso: 1 }
    expect(evaluarGuardian(P(con(105), { variante: 'be_1r', costos }))).toMatchObject(be)
    expect(evaluarGuardian(P(con(105), { variante: 'be_1r', costos, stopActual: 100.5 }))).toMatchObject(nada)
    expect(evaluarGuardian(P(con(105), { variante: 'be_1r', costos, stopActual: 100 }))).toMatchObject(nada)
    expect(evaluarGuardian(P(con(105), { variante: 'sin_be' }))).toMatchObject(nada)
    expect(evaluarGuardian(P(con(105), { variante: 'be_1_5r', costos }))).toMatchObject(nada)
    expect(evaluarGuardian(P(con(107.5), { variante: 'be_1_5r', costos }))).toMatchObject(be)

    const corta = velas('2026-03-04', { '2026-03-04': { low: 95, close: 98 } }, { ema50: 103 })
    const corto: Partial<Entrada> = { direccion: 'corto', variante: 'be_1r', costos, stopInicial: 105 }
    expect(evaluarGuardian(P(corta, { ...corto, stopActual: 105 }))).toMatchObject(be)
    expect(evaluarGuardian(P(corta, { ...corto, stopActual: 99.5 }))).toMatchObject(nada)
  })

  it('C6 · igual que gestionarPosicion del backtest', () => {
    const casos = [
      { motivo: 'tiempo_dia_15', regla: 't15', serie: velas('2026-03-20') },
      { motivo: 'tiempo_dia_25', regla: 't25', serie: velas('2026-04-02', { '2026-03-05': { high: 105.5 } }) },
      { motivo: 'ema50', regla: 'ema50', serie: velas('2026-03-20', { '2026-03-09': { close: 97.9 } }) },
    ]
    for (const c of casos) {
      const backtest = gestionarPosicion({
        variante: 'sin_be',
        estrategia: 'E5',
        direccion: 'largo',
        entrada: 100,
        stopInicial: 95,
        objetivo: 110,
        velas: c.serie.map((v, i) => ({ ts: v.ts, high: v.high, low: v.low, close: v.close, open: c.serie[i - 1]?.close ?? 101 })),
        ema50: c.serie.map((v) => v.ema50),
        atr14: c.serie.map(() => 1),
        swapAcumuladoPrecio: c.serie.map(() => 0),
        costoIdaVueltaPrecio: 0,
      })
      expect(backtest.motivo, c.motivo).toBe(c.motivo)

      const reglas = c.serie.map((_, k) => evaluarGuardian(P(c.serie.slice(0, k + 1))).regla)
      const primera = reglas.findIndex((r) => r !== 'ninguna')
      expect(primera, c.motivo).toBe(backtest.indiceSalida)
      expect(reglas[primera], c.motivo).toBe(c.regla)
    }
  })
})

describe('RF-24 · mercadoAbierto', () => {
  it('C7 · días de mercado del activo', () => {
    const horario = { dias: [1, 2, 3, 4, 5], feriados: ['2026-12-25'] } as Horario
    expect(mercadoAbierto('2026-12-25', horario)).toBe(false)
    expect(mercadoAbierto('2026-12-26', horario)).toBe(false)
    expect(mercadoAbierto('2026-12-24', horario)).toBe(true)
    expect(mercadoAbierto('2026-12-28', null)).toBe(true)
    expect(mercadoAbierto('2026-12-26', null)).toBe(false)
    expect(() => mercadoAbierto('2026-12-28', { dias: 'lunes' } as unknown as Horario)).toThrow()
  })
})

describe('RF-24 · radar-core', () => {
  it('C8 · exportado desde mod.ts', () => {
    expect(typeof (nucleo as Record<string, unknown>)['evaluarGuardian']).toBe('function')
    expect(typeof (nucleo as Record<string, unknown>)['mercadoAbierto']).toBe('function')
  })
})
