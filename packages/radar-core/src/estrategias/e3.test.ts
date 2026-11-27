import { describe, expect, it } from 'vitest'
import { atr, bollinger, ema, rsi } from '../indicadores/indicadores.ts'
import { gestionarPosicion } from '../motor/gestion.ts'
import { e1, reglasE1 } from './e1.ts'
import { e2, reglasE2 } from './e2.ts'
import { e3, reglasE3 } from './e3.ts'
import spxJson from '../../fixtures/indicadores/spx.json'

// RF-09 · E3 (RN-22). Contrato de las series de `reglasE3` (la spec no fija los nombres):
// { ema50, ema200, rsi, atr, atrDiario, bollinger: { inferior, media, superior } }, arreglos alineados con las velas.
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
const P2V: any = { ...P, e3: { ...P.e3, pendiente_ema50_velas: 2 } }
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

const OHLC_C11 = [
  [100, 100.4, 99.6, 100],
  [100, 100.1, 99.4, 99.5],
  [98.9, 99, 98.2, 98.4],
  [98.5, 98.9, 98.3, 98.7],
]
const seriesC11 = (): any => ({
  ema50: llena(4, 100),
  ema200: llena(4, 100.3),
  atr: llena(4, 0.5),
  atrDiario: llena(4, 0.5),
  rsi: [50, 42, 25, 32],
  bollinger: { inferior: [98.6, 98.6, 98.6, 98.5], media: [100, 100, 100, 103], superior: [101.4, 101.4, 101.4, 107.5] },
})
const OHLC_C12 = [
  [100, 100.4, 99.6, 100],
  [100, 100.6, 99.9, 100.5],
  [101.1, 101.8, 101, 101.6],
  [101.5, 101.7, 101.1, 101.3],
]
const seriesC12 = (): any => ({
  ema50: llena(4, 100),
  ema200: llena(4, 99.7),
  atr: llena(4, 0.5),
  atrDiario: llena(4, 0.5),
  rsi: [50, 58, 75, 68],
  bollinger: { inferior: [98.6, 98.6, 98.6, 92.5], media: [100, 100, 100, 97], superior: [101.4, 101.4, 101.4, 101.5] },
})

describe('RF-09 · E3 reversión en rango', () => {
  it('C11 · E3 largo: extremo, confirmación, objetivo en la media', () => {
    const s = reglasE3(velas(OHLC_C11), seriesC11(), P2V, SPX, '1d') as any[]
    expect(s).toHaveLength(1)
    expect(s[0].indice).toBe(3)
    expect(s[0].estrategia).toBe('E3')
    expect(s[0].direccion).toBe('largo')
    cerca(s[0].nivel, 99.05)
    cerca(s[0].stop, 97.45)
    cerca(s[0].objetivo, 103)
    expect(s[0].salidaEma50).toBe(false)
    expect(s[0].salidaMaxVelas).toBe(15)
  })

  it('C12 · E3 corto', () => {
    const s = reglasE3(velas(OHLC_C12), seriesC12(), P2V, SPX, '1d') as any[]
    expect(s).toHaveLength(1)
    expect(s[0].indice).toBe(3)
    expect(s[0].direccion).toBe('corto')
    cerca(s[0].nivel, 100.95)
    cerca(s[0].stop, 102.55)
    cerca(s[0].objetivo, 97)
  })

  it('C13 · E3 sin señal si falla una condición', () => {
    const correr = (cambio: (s: any, o: number[][]) => void, p = P2V) => {
      const s = seriesC11()
      const o = OHLC_C11.map((x) => [...x])
      cambio(s, o)
      return reglasE3(velas(o), s, p, SPX, '1d') as any[]
    }
    expect(correr(() => {})).toHaveLength(1) // presencia de la base
    // (a) media 100,6: distancia 1,55 < 1R = 1,6
    expect(correr((s) => { s.bollinger.media[3] = 100.6 })).toEqual([])
    // (b) media 100,7: sale con ese objetivo
    const b = correr((s) => { s.bollinger.media[3] = 100.7 })
    expect(b).toHaveLength(1)
    cerca(b[0].objetivo, 100.7)
    // (c) EMA200 101 en la vela 3
    expect(correr((s) => { s.ema200[3] = 101 })).toEqual([])
    // (d) EMA50 de la vela 1 = 99,7: pendiente 0,3 ≥ 0,25
    expect(correr((s) => { s.ema50[1] = 99.7 })).toEqual([])
    // (e) cierre 98,45 bajo la banda inferior
    expect(correr((_, o) => { (o[3] as number[])[3] = 98.45 })).toEqual([])
    // (f) RSI 30 en la vela 2: el umbral es estricto
    expect(correr((s) => { s.rsi[2] = 30 })).toEqual([])
    // (g) P sin cambiar: la EMA50 de hace 10 velas no existe
    expect(correr(() => {}, P)).toEqual([])
  })

  it('C14 · E3 sin salida EMA50', () => {
    const [senal] = reglasE3(velas(OHLC_C11), seriesC11(), P2V, SPX, '1d') as any[]
    const entrada = (estrategia: string): any => ({
      variante: 'sin_be',
      estrategia,
      direccion: senal.direccion,
      entrada: senal.nivel,
      stopInicial: senal.stop,
      objetivo: senal.objetivo,
      velas: [
        { ts: '2025-01-10T21:00:00Z', open: 99, high: 99.3, low: 98.9, close: 99.2 },
        { ts: '2025-01-13T21:00:00Z', open: 99.2, high: 99.6, low: 98.8, close: 99 },
      ],
      ema50: [100, 100],
      atr14: [0.5, 0.5],
      swapAcumuladoPrecio: [0, 0],
      costoIdaVueltaPrecio: 0.2,
    })
    expect(gestionarPosicion(entrada(senal.estrategia)).motivo).toBe('abierta')
    expect(gestionarPosicion(entrada('E1')).motivo).toBe('ema50')

    // E1 y E2 siempre marcan salidaEma50 y sin máximo de velas (RN-11 · RN-22)
    const v1 = velas([
      [101, 101.8, 100.6, 101.5],
      [101.5, 101.6, 99.8, 100.2],
      [100.2, 100.9, 99.6, 100.4],
    ])
    const s1 = reglasE1(v1, { ema20: llena(3, 100), ema50: llena(3, 98), ema200: llena(3, 95), atr: llena(3, 1), rsi: [62, 52, 48] }, P, SPX, '1d') as any[]
    const s2 = reglasE1(
      velas([
        [99, 99.4, 98.2, 98.5],
        [98.5, 100.2, 98.4, 99.8],
      ]),
      { ema20: llena(2, 100), ema50: llena(2, 102), ema200: llena(2, 105), atr: llena(2, 1), rsi: [38, 50] },
      P,
      SPX,
      '1d',
    ) as any[]
    const P3: any = { ...P, e2: { ...P.e2, ruptura_velas: { '1d': 3, '4h': 3 } } }
    const s6 = reglasE2(
      velas([
        [99, 100, 98.5, 99.5],
        [99.5, 100.5, 99, 100],
        [100, 100.8, 99.5, 100.2],
        [100.2, 102, 100.1, 101.5],
      ]),
      { ema200: llena(4, 90), ema20: llena(4, 100), atr: llena(4, 1) },
      P3,
      SPX,
      '1d',
    ) as any[]
    const s7 = reglasE2(
      velas([
        [101, 101.5, 100, 100.5],
        [100.5, 101, 99.5, 100],
        [100, 100.5, 99.2, 99.8],
        [99.8, 99.9, 98, 98.5],
      ]),
      { ema200: llena(4, 110), ema20: llena(4, 100), atr: llena(4, 1) },
      P3,
      SPX,
      '1d',
    ) as any[]
    const todas = [...s1, ...s2, ...s6, ...s7]
    expect(todas.length).toBe(5)
    for (const x of todas) {
      expect(x.salidaEma50).toBe(true)
      expect(x.salidaMaxVelas).toBeNull()
    }
  })

  it('C15 · E3 en 4h usa el ATR diario para el filtro de tendencia', () => {
    const v = velas(OHLC_C11)
    const s = seriesC11()
    // ATR diario 0,2: |100 − 100,3| = 0,3 no es < 0,2
    expect(reglasE3(v, { ...s, atrDiario: llena(4, 0.2) }, P2V, SPX, '4h')).toEqual([])
    // ATR diario 0,5: sale la señal con el stop calculado con el ATR del timeframe
    const ok = reglasE3(v, { ...s, atrDiario: llena(4, 0.5) }, P2V, SPX, '4h') as any[]
    expect(ok).toHaveLength(1)
    cerca(ok[0].stop, 97.45)
  })

  it('C16 · ek usa los períodos de params', () => {
    const spx = (spxJson as unknown as { velas: { t: string; open: number; high: number; low: number; close: number }[] }).velas.map((x) => ({
      tiempoCierreUtc: x.t,
      open: x.open,
      high: x.high,
      low: x.low,
      close: x.close,
      cierreDiario: true,
    }))
    const P2 = JSON.parse(JSON.stringify(P))
    P2.e3.ema = [30, 100]
    P2.e3.rsi_periodo = 7
    P2.e3.bollinger = { periodo: 10, desvios: 1.5 }
    P2.stop.atr_periodo = 10
    const cierres = spx.map((x) => x.close)
    const atr10 = atr(
      spx.map((x) => x.high),
      spx.map((x) => x.low),
      cierres,
      10,
    )
    const b = bollinger(cierres, 10, 1.5)
    const series = {
      ema50: ema(cierres, 30),
      ema200: ema(cierres, 100),
      rsi: rsi(cierres, 7),
      atr: atr10,
      atrDiario: atr10,
      bollinger: { inferior: b.inferior, media: b.media, superior: b.superior },
    }
    expect(e3(spx, P2, SPX, '1d')).toEqual(reglasE3(spx, series, P2, SPX, '1d'))
    // las tres estrategias se importan sin choque de nombres
    expect(typeof e1).toBe('function')
    expect(typeof e2).toBe('function')
  })
})
