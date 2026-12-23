import { describe, expect, it } from 'vitest'
import { e4, reglasE4 } from './e4.ts'

// RF-09 · E4 (RN-42 · RN-06 · RN-07 · RN-08). Contrato de las series de `reglasE4`: { ema50, ema200, atr }, arreglos
// alineados con las velas. Velas diarias en formato O/H/L/C desde 2025-01-06 21:00Z, igual que el test de E1.
//
// Estos casos fijan la hipótesis escrita antes de la primera corrida (ADR-010): tendencia establecida + pausa de
// volatilidad, tres condiciones y nada más. Si la corrida sale mal, estos números NO se ajustan para mejorarla.
const P: any = {
  e4: { ema: [50, 200], pausa_min_velas: 3, pausa_max_velas: 6, pausa_rango_atr: 1.0 },
  entrada: { offset_atr: 0.1 },
  stop: { atr_periodo: 14, atr_mult: 1.5 },
  objetivo: { r: 2, e3_min_r: 1 },
}
const SPX = { id: 'spx', stopTopePct: 2.5 }
const SIN_TOPE = { id: 'btcusdt', stopTopePct: null }

const fechaDiaria = (i: number): string => new Date(Date.UTC(2025, 0, 6 + i, 21, 0, 0)).toISOString().replace('.000Z', 'Z')
const velas = (ohlc: readonly (readonly number[])[]) =>
  ohlc.map((f, i) => ({
    tiempoCierreUtc: fechaDiaria(i),
    open: f[0] as number,
    high: f[1] as number,
    low: f[2] as number,
    close: f[3] as number,
    cierreDiario: true,
  }))
const llena = (n: number, v: number): number[] => new Array<number>(n).fill(v)
const cerca = (a: number, b: number): void => expect(Math.abs(a - b)).toBeLessThanOrEqual(1e-9)

// Tres velas de rango 0,6 (< 1,0 × ATR de 1): pausa de 3, el mínimo que pide `pausa_min_velas`.
const PAUSA_3 = [
  [101.0, 101.3, 100.7, 101.0],
  [101.0, 101.4, 100.8, 101.2],
  [101.2, 101.5, 100.9, 101.1],
]
const series = (n: number, e50 = 98, e200 = 95) => ({ ema50: llena(n, e50), ema200: llena(n, e200), atr: llena(n, 1) })

describe('RF-09 · E4 continuación tras pausa de volatilidad', () => {
  it('largo: dispara en la 3.ª vela de la pausa, con nivel, stop y objetivo 2R', () => {
    const s = reglasE4(velas(PAUSA_3), series(3), P, SPX, '1d') as any[]
    expect(s).toHaveLength(1)
    expect(s[0].indice).toBe(2)
    expect(s[0].direccion).toBe('largo')
    expect(s[0].estrategia).toBe('E4')
    // Nivel: máximo de las 3 velas (101,5) + 0,1 × ATR.
    cerca(s[0].nivel, 101.6)
    // Stop (RN-07): el más amplio entre el mínimo de la pausa (100,7) y 1,5 ATR bajo el nivel (100,1) → 100,1.
    cerca(s[0].stop, 100.1)
    // Objetivo 2R sobre una R de 1,5.
    cerca(s[0].objetivo, 104.6)
  })

  it('corto: el reflejo exacto, con la tendencia invertida', () => {
    const ohlc = PAUSA_3.map((f) => [200 - (f[0] as number), 200 - (f[2] as number), 200 - (f[1] as number), 200 - (f[3] as number)])
    const s = reglasE4(velas(ohlc), series(3, 202, 205), P, SPX, '1d') as any[]
    expect(s).toHaveLength(1)
    expect(s[0].direccion).toBe('corto')
    cerca(s[0].nivel, 98.4)
    cerca(s[0].stop, 99.9)
    cerca(s[0].objetivo, 95.4)
  })

  it('sin tendencia establecida no hay señal, aunque la pausa sea perfecta', () => {
    // EMA50 bajo la EMA200: ni largo (pide close > e50 > e200) ni corto (pide close < e50 < e200, y el cierre está arriba).
    expect(reglasE4(velas(PAUSA_3), series(3, 98, 99), P, SPX, '1d')).toHaveLength(0)
    // Y con las EMA empatadas tampoco: la tendencia es estricta, sin empates.
    expect(reglasE4(velas(PAUSA_3), series(3, 98, 98), P, SPX, '1d')).toHaveLength(0)
  })

  it('con menos velas de pausa que el mínimo no hay señal', () => {
    // Solo dos velas estrechas: la racha no llega a 3.
    const s = reglasE4(velas(PAUSA_3.slice(0, 2)), series(2), P, SPX, '1d')
    expect(s).toHaveLength(0)
  })

  it('una vela ancha corta la pausa: la racha vuelve a empezar', () => {
    // La 2.ª vela tiene rango 2,0 (> 1,0 × ATR): rompe la racha, así que en la 4.ª solo van 2 velas estrechas.
    const ohlc = [PAUSA_3[0] as number[], [101, 102.5, 100.5, 101.2], PAUSA_3[1] as number[], PAUSA_3[2] as number[]]
    expect(reglasE4(velas(ohlc), series(4), P, SPX, '1d')).toHaveLength(0)
  })

  it('una pausa más larga que el máximo deja de serlo y no da señal', () => {
    // Siete velas estrechas seguidas: en la 7.ª la racha es 7 > 6, así que ya no es una pausa.
    const larga = [...PAUSA_3, ...PAUSA_3, PAUSA_3[0] as number[]]
    const s = reglasE4(velas(larga), series(7), P, SPX, '1d') as any[]
    expect(s.map((x) => x.indice), 'dispara en la 3.ª a la 6.ª, no en la 7.ª').toEqual([2, 3, 4, 5])
  })

  it('sin ATR todavía (las primeras velas) no inventa señales', () => {
    const sinAtr = { ema50: llena(3, 98), ema200: llena(3, 95), atr: [Number.NaN, Number.NaN, Number.NaN] }
    expect(reglasE4(velas(PAUSA_3), sinAtr as any, P, SPX, '1d')).toHaveLength(0)
  })

  it('respeta el tope de stop de RN-07 y lo deja pasar cuando el activo no tiene tope', () => {
    // Con un tope de 0,1 % el stop de 1,5 queda muy por encima y la señal no se arma.
    expect(reglasE4(velas(PAUSA_3), series(3), P, { id: 'spx', stopTopePct: 0.1 }, '1d')).toHaveLength(0)
    // El mismo caso sin tope (cripto spot, RN-07) sí da señal.
    expect(reglasE4(velas(PAUSA_3), series(3), P, SIN_TOPE, '1d')).toHaveLength(1)
  })

  it('e4() calcula sus propias series y encuentra la pausa al final de una tendencia real', () => {
    // 219 velas subiendo 1,5 por vela con rango 2 (su ATR también vale 2, así que TODAS cuentan como pausa: por eso
    // hace falta una vela ancha que corte la racha antes de la pausa de verdad). Hallazgo del primer intento de este
    // test: con velas planas la racha nunca se corta y E4 no dispara nunca. El código está bien; el fixture no lo estaba.
    const base: number[][] = []
    for (let i = 0; i < 219; i++) {
      const o = 100 + i * 1.5
      base.push([o, o + 2, o, o + 1.5])
    }
    const ultimo = 100 + 219 * 1.5
    const ancha = [ultimo, ultimo + 5, ultimo, ultimo + 2] // rango 5 > ATR: corta la racha
    const p0 = ultimo + 2
    const pausa = [
      [p0, p0 + 0.3, p0 - 0.3, p0],
      [p0, p0 + 0.4, p0 - 0.2, p0 + 0.2],
      [p0 + 0.2, p0 + 0.5, p0 - 0.1, p0 + 0.1],
    ]
    const s = e4(velas([...base, ancha, ...pausa]), P, SIN_TOPE, '1d') as any[]
    expect(s.length, 'con tendencia alcista y una pausa al final tiene que haber señal').toBeGreaterThan(0)
    expect(s.every((x) => x.estrategia === 'E4')).toBe(true)
    expect(s.every((x) => x.direccion === 'largo')).toBe(true)
    // La última señal sale de la pausa final, no de la vela ancha.
    // base 0..218, la vela ancha en 219, la pausa en 220-222: la racha de 3 se completa en la 222.
    expect(s[s.length - 1].indice).toBe(222)
  })
})
