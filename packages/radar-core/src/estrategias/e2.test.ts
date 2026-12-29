import { describe, expect, it } from 'vitest'
import { atr, ema } from '../indicadores/indicadores.ts'
import { e2, reglasE2 } from './e2.ts'
import spxJson from '../../fixtures/indicadores/spx.json'

// RF-09 · E2 (RN-21). Contrato de las series de `reglasE2` (la spec no fija los nombres): { ema20, ema200, atr }.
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
const conRuptura = (r: Record<string, number>): any => ({ ...P, e2: { ...P.e2, ruptura_velas: r } })
const P3 = conRuptura({ '1d': 3, '4h': 3 })
const SPX = { id: 'spx', stopTopePct: 2.5 }
const BTC = { id: 'btcusdt', stopTopePct: null }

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

const OHLC_C6 = [
  [99, 100, 98.5, 99.5],
  [99.5, 100.5, 99, 100],
  [100, 100.8, 99.5, 100.2],
  [100.2, 102, 100.1, 101.5],
]
const seriesC6 = () => ({ ema200: llena(4, 90), atr: llena(4, 1) })

describe('RF-09 · E2 ruptura con expansión de rango', () => {
  it('C6 · E2 largo: ruptura, nivel, stop más amplio', () => {
    const s = reglasE2(velas(OHLC_C6), seriesC6(), P3, SPX, '1d') as any[]
    expect(s).toHaveLength(1)
    expect(s[0].indice).toBe(3)
    expect(s[0].estrategia).toBe('E2')
    expect(s[0].direccion).toBe('largo')
    cerca(s[0].nivel, 102.1)
    cerca(s[0].stop, 100.6)
    cerca(s[0].objetivo, 105.1)
    expect(s[0].salidaEma50).toBe(true)
    expect(s[0].salidaMaxVelas).toBeNull()

    // con ATR 0,5 y EMA20 101 en la vela 3 gana el nivel roto
    const b = reglasE2(velas(OHLC_C6), { ema200: llena(4, 90), atr: [1, 1, 1, 0.5] }, P3, SPX, '1d') as any[]
    expect(b).toHaveLength(1)
    cerca(b[0].nivel, 102.05)
    cerca(b[0].stop, 100.8)
    cerca(b[0].objetivo, 104.55)
  })

  it('C7 · E2 corto', () => {
    const v = velas([
      [101, 101.5, 100, 100.5],
      [100.5, 101, 99.5, 100],
      [100, 100.5, 99.2, 99.8],
      [99.8, 99.9, 98, 98.5],
    ])
    const s = reglasE2(v, { ema200: llena(4, 110), atr: llena(4, 1) }, P3, SPX, '1d') as any[]
    expect(s).toHaveLength(1)
    expect(s[0].indice).toBe(3)
    expect(s[0].direccion).toBe('corto')
    cerca(s[0].nivel, 97.9)
    cerca(s[0].stop, 99.4)
    cerca(s[0].objetivo, 94.9)
  })

  it('C8 · E2 sin señal si falla una condición', () => {
    const con = (cambio: (o: number[][]) => void, series = seriesC6()) => {
      const o = OHLC_C6.map((x) => [...x])
      cambio(o)
      return reglasE2(velas(o), series, P3, SPX, '1d') as any[]
    }
    expect(con(() => {})).toHaveLength(1) // presencia de la base
    // (a) rango 1,1 < 1,2 ATR
    expect(con((o) => { (o[3] as number[])[1] = 101.6; (o[3] as number[])[2] = 100.5 })).toEqual([])
    // (c) EMA200 102
    expect(con(() => {}, { ...seriesC6(), ema200: llena(4, 102) })).toEqual([])
    // (d) cierre igual al máximo previo: la ruptura es estricta
    expect(con((o) => { (o[3] as number[])[3] = 100.8 })).toEqual([])
  })

  it('C8bis · E2 v1.2.4: sin filtro de extensión, y lo anti-persecución lo cumplen el stop y el tope de RN-07', () => {
    // El filtro |cierre − EMA20| ≤ 2 ATR se retiró en v1.2.4: medía contra la media de las mismas velas cuya cima se
    // rompe. Su función la cumple el stop, anclado al nivel roto, más el tope del activo.

    // (a) extensión 2,5 ATR sobre una EMA20 de 100: el filtro viejo la rechazaba. Ahora nace, porque su stop (anclado
    //     al nivel roto, 100,8) deja un riesgo de 1,9 sobre 102,7 = 1,85 %, dentro del tope de 2,5 % del S&P.
    const extendida = velas([
      [100, 100.5, 99.5, 100],
      [100, 100.5, 99.5, 100],
      [100, 100.8, 99.6, 100.2],
      [101, 102.6, 101, 102.5],
    ])
    const a = reglasE2(extendida, { ema200: llena(4, 90), atr: llena(4, 1) }, P3, SPX, '1d') as any[]
    expect(a).toHaveLength(1)
    expect(a[0].direccion).toBe('largo')
    cerca(a[0].nivel, 102.7)
    cerca(a[0].stop, 100.8) // el nivel roto, no 1,5 ATR bajo la entrada: gana el más amplio
    cerca(a[0].objetivo, 106.5)

    // (b) una ruptura mucho más extendida sí queda fuera, pero por el tope de stop (RN-07), no por un filtro de
    //     extensión: su stop al nivel roto deja un riesgo de 5,3 sobre 106,1 = 5 %, el doble del tope del S&P.
    const muyExtendida = velas([
      [100, 100.5, 99.5, 100],
      [100, 100.5, 99.5, 100],
      [100, 100.8, 99.6, 100.2],
      [100.2, 106, 100, 105.8],
    ])
    expect(reglasE2(muyExtendida, { ema200: llena(4, 90), atr: llena(4, 1) }, P3, SPX, '1d')).toEqual([])
    // y en un activo sin tope (BTC, S10) la misma vela sí da señal, con el stop en el nivel roto
    const c = reglasE2(muyExtendida, { ema200: llena(4, 90), atr: llena(4, 1) }, P3, BTC, '1d') as any[]
    expect(c).toHaveLength(1)
    cerca(c[0].nivel, 106.1)
    cerca(c[0].stop, 100.8)
    expect(c[0].nivel - c[0].stop).toBeGreaterThan(5)
  })

  it('C9 · E2 en 4h: sesión UTC, BTC sin filtro y N de 4h', () => {
    const cuatroH = (horaUltima: number) => {
      // la vela 3 cierra a `horaUltima` del 2025-01-07; las anteriores, de 4 en 4 horas hacia atrás
      const base = Date.UTC(2025, 0, 7, horaUltima, 0, 0)
      return OHLC_C6.map(([open, high, low, close], i) => ({
        tiempoCierreUtc: new Date(base - (3 - i) * 4 * 3_600_000).toISOString().replace('.000Z', 'Z'),
        open: open as number,
        high: high as number,
        low: low as number,
        close: close as number,
        cierreDiario: false,
      }))
    }
    const idx = (v: ReturnType<typeof cuatroH>, inst: object, p = P3) => (reglasE2(v, seriesC6(), p, inst as any, '4h') as any[]).map((x) => x.indice)
    expect(idx(cuatroH(23), SPX)).toEqual([])
    expect(idx(cuatroH(23), BTC)).toEqual([3])
    expect(idx(cuatroH(21), SPX)).toEqual([3])
    const s = reglasE2(cuatroH(21), seriesC6(), P3, SPX, '4h') as any[]
    cerca(s[0].nivel, 102.1)
    cerca(s[0].stop, 100.6)
    cerca(s[0].objetivo, 105.1)

    // N de 4h = 5: en 4h no hay señal y en 1d sí
    const P5 = conRuptura({ '1d': 3, '4h': 5 })
    expect(idx(cuatroH(21), SPX, P5)).toEqual([])
    expect((reglasE2(velas(OHLC_C6), seriesC6(), P5, SPX, '1d') as any[]).map((x) => x.indice)).toEqual([3])
  })

  it('C10 · E2 no lee volumen', () => {
    const base = reglasE2(velas(OHLC_C6), seriesC6(), P3, SPX, '1d')
    expect(base).toHaveLength(1)
    for (const vol of [0, 1e9, Number.NaN, 5]) {
      const v = velas(OHLC_C6).map((x) => ({ ...x, volume: vol }))
      expect(reglasE2(v as any, seriesC6(), P3, SPX, '1d')).toEqual(base)
    }
    const spx = (spxJson as unknown as { velas: { t: string; open: number; high: number; low: number; close: number }[] }).velas.map((x) => ({
      tiempoCierreUtc: x.t,
      open: x.open,
      high: x.high,
      low: x.low,
      close: x.close,
      cierreDiario: true,
    }))
    const sinVolumen = e2(spx, P, SPX, '1d')
    for (const vol of [0, 1e9, Number.NaN, 5]) {
      expect(e2(spx.map((x) => ({ ...x, volume: vol })) as any, P, SPX, '1d')).toEqual(sinVolumen)
    }
    // la ausencia de «volum» en e2.ts la mide el grep de la spec (C10)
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
    P2.e2.ema_tendencia = 100
    P2.e2.ema_extension = 10
    P2.stop.atr_periodo = 10
    const cierres = spx.map((x) => x.close)
    const series = {
      ema200: ema(cierres, 100),
      ema20: ema(cierres, 10),
      atr: atr(
        spx.map((x) => x.high),
        spx.map((x) => x.low),
        cierres,
        10,
      ),
    }
    expect(e2(spx, P2, SPX, '1d')).toEqual(reglasE2(spx, series, P2, SPX, '1d'))
  })
})
