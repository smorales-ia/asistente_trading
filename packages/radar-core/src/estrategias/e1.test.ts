import { describe, expect, it } from 'vitest'
import { atr, ema, rsi } from '../indicadores/indicadores.ts'
import { e1, reglasE1 } from './e1.ts'
import spxJson from '../../fixtures/indicadores/spx.json'

// RF-09 · E1 (RN-20 · RN-06 · RN-07 · RN-08). Contrato de las series de `reglasE1` (la spec no fija los nombres):
// { ema20, ema50, ema200, rsi, atr }, arreglos alineados con las velas. Velas en formato O/H/L/C, diarias desde 2025-01-06 21:00Z.
const P: any = {
  e1: { ema: [20, 50, 200], rsi_periodo: 14, rsi_largo: [40, 55], rsi_corto: [45, 60], tramo_max_velas: 5, extension_atr: 1 },
  e2: {
    ema_tendencia: 200,
    ema_extension: 20,
    ruptura_velas: { '1d': 20, '4h': 120 },
    expansion_atr: 1.2,
    extension_atr: 2,
    sesion_4h_utc: ['07:00', '21:00'],
  },
  e3: {
    ema: [50, 200],
    rsi_periodo: 14,
    bollinger: { periodo: 20, desvios: 2 },
    rsi_sobreventa: 30,
    rsi_sobrecompra: 70,
    sin_tendencia_atr: 1.0,
    pendiente_ema50_velas: 10,
    pendiente_ema50_atr: 0.5,
    salida_velas: 15,
  },
  entrada: { offset_atr: 0.1 },
  stop: { atr_periodo: 14, atr_mult: 1.5 },
  objetivo: { r: 2, e3_min_r: 1 },
}
const SPX = { id: 'spx', stopTopePct: 2.5 }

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

// Caso de C1: tramo largo de 1 y 2 velas.
const OHLC_C1 = [
  [101, 101.8, 100.6, 101.5],
  [101.5, 101.6, 99.8, 100.2],
  [100.2, 100.9, 99.6, 100.4],
]
const seriesC1 = () => ({ ema20: llena(3, 100), ema50: llena(3, 98), ema200: llena(3, 95), atr: llena(3, 1), rsi: [62, 52, 48] })

describe('RF-09 · E1 pullback en tendencia', () => {
  it('C1 · E1 largo: tramo, nivel, stop y objetivo 2R', () => {
    const s = reglasE1(velas(OHLC_C1), seriesC1(), P, SPX, '1d') as any[]
    expect(s).toHaveLength(2)
    expect(s.map((x) => x.indice)).toEqual([1, 2])
    cerca(s[0].nivel, 101.7)
    cerca(s[0].stop, 99.8)
    cerca(s[0].objetivo, 105.5)
    cerca(s[1].nivel, 101.7)
    cerca(s[1].stop, 99.6)
    cerca(s[1].objetivo, 105.9)
    for (const x of s) {
      expect(x.estrategia).toBe('E1')
      expect(x.direccion).toBe('largo')
      expect(x.salidaEma50).toBe(true)
      expect(x.salidaMaxVelas).toBeNull()
    }
    expect(s[0].tiempoCierreUtc).toBe(fechaDiaria(1))
  })

  it('C2 · E1 corto', () => {
    const v = velas([
      [99, 99.4, 98.2, 98.5],
      [98.5, 100.2, 98.4, 99.8],
    ])
    const series = { ema20: llena(2, 100), ema50: llena(2, 102), ema200: llena(2, 105), atr: llena(2, 1), rsi: [38, 50] }
    const s = reglasE1(v, series, P, SPX, '1d') as any[]
    expect(s).toHaveLength(1)
    expect(s[0].indice).toBe(1)
    expect(s[0].direccion).toBe('corto')
    cerca(s[0].nivel, 98.3)
    cerca(s[0].stop, 100.2)
    cerca(s[0].objetivo, 94.5)
    expect(s[0].salidaEma50).toBe(true)
    expect(s[0].salidaMaxVelas).toBeNull()
  })

  it('C3 · E1 sin señal si falla una condición', () => {
    const v = velas(OHLC_C1)
    const indices = (series: object) => (reglasE1(v, series as any, P, SPX, '1d') as any[]).map((x) => x.indice)
    const base = seriesC1()
    expect(indices(base)).toEqual([1, 2]) // presencia de la base
    // (a) RSI 56 en la vela 1: solo queda la de 2
    expect(indices({ ...base, rsi: [62, 56, 48] })).toEqual([2])
    // (b) RSI 55: el rango es inclusivo
    expect(indices({ ...base, rsi: [62, 55, 48] })).toContain(1)
    // (c) EMA200 = 99: sin señal
    expect(indices({ ...base, ema200: llena(3, 99) })).toEqual([])
    // (d) ATR 0,15 en la vela 1: |100,2 − 100| > 0,15
    expect(indices({ ...base, atr: [1, 0.15, 1] })).not.toContain(1)
    // (e) EMA200 NaN en la vela 1
    expect(indices({ ...base, ema200: [95, Number.NaN, 95] })).not.toContain(1)
  })

  it('C4 · tramo de más de 5 velas no da señal', () => {
    const ohlc = [OHLC_C1[0] as number[], ...Array.from({ length: 7 }, () => [101.5, 101.6, 99.8, 100.2])]
    const n = ohlc.length
    const series = { ema20: llena(n, 100), ema50: llena(n, 98), ema200: llena(n, 95), atr: llena(n, 1), rsi: [62, ...llena(7, 50)] }
    const s = reglasE1(velas(ohlc), series, P, SPX, '1d') as any[]
    expect(s.map((x) => x.indice)).toEqual([1, 2, 3, 4, 5])
  })

  it('C5 · tope de stop RN-07', () => {
    const v = velas(OHLC_C1)
    const eur = reglasE1(v, seriesC1(), P, { id: 'eurusd', stopTopePct: 1.2 }, '1d') as any[]
    expect(eur).toEqual([])
    const btc = reglasE1(v, seriesC1(), P, { id: 'btcusdt', stopTopePct: null }, '1d') as any[]
    expect(btc.map((x) => x.indice)).toEqual([1, 2])
  })

  it('C16 · ek usa los períodos de params', () => {
    const velasSpx = (spxJson as unknown as { velas: { t: string; open: number; high: number; low: number; close: number }[] }).velas.map((x) => ({
      tiempoCierreUtc: x.t,
      open: x.open,
      high: x.high,
      low: x.low,
      close: x.close,
      cierreDiario: true,
    }))
    const P2 = JSON.parse(JSON.stringify(P))
    P2.e1.ema = [10, 30, 100]
    P2.e1.rsi_periodo = 7
    P2.stop.atr_periodo = 10
    const cierres = velasSpx.map((x) => x.close)
    const series = {
      ema20: ema(cierres, 10),
      ema50: ema(cierres, 30),
      ema200: ema(cierres, 100),
      rsi: rsi(cierres, 7),
      atr: atr(
        velasSpx.map((x) => x.high),
        velasSpx.map((x) => x.low),
        cierres,
        10,
      ),
    }
    const esperado = reglasE1(velasSpx, series, P2, SPX, '1d')
    const obtenido = e1(velasSpx, P2, SPX, '1d')
    expect(obtenido).toEqual(esperado)
    // con los períodos por defecto el resultado no tiene por qué coincidir: ek lee los de params
    const porDefecto = e1(velasSpx, P, SPX, '1d')
    expect(JSON.stringify(porDefecto) === JSON.stringify(obtenido) && obtenido.length > 0).toBe(false)
  })
})
