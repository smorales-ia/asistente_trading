import { describe, expect, it } from 'vitest'
import { atr, bollinger, ema, rma, rsi, sma } from './indicadores.ts'
import spxJson from '../../fixtures/indicadores/spx.json'
import ndxJson from '../../fixtures/indicadores/ndx.json'
import xauusdJson from '../../fixtures/indicadores/xauusd.json'
import eurusdJson from '../../fixtures/indicadores/eurusd.json'
import btcusdJson from '../../fixtures/indicadores/btcusd.json'

type Serie = (number | null)[]
interface Fixture {
  activo: string
  origen: string
  velas: { t: string; open: number; high: number; low: number; close: number }[]
  esperado: {
    sma20: Serie
    ema20: Serie
    ema50: Serie
    ema200: Serie
    rma14: Serie
    rsi14: Serie
    atr14: Serie
    bb20_2: { media: Serie; superior: Serie; inferior: Serie }
  }
}

const FIXTURES: [string, Fixture][] = [
  ['spx', spxJson as unknown as Fixture],
  ['ndx', ndxJson as unknown as Fixture],
  ['xauusd', xauusdJson as unknown as Fixture],
  ['eurusd', eurusdJson as unknown as Fixture],
  ['btcusd', btcusdJson as unknown as Fixture],
]

// Tolerancia relativa 1e-6 (si el esperado es 0, |calculado| <= 1e-12)
function cerca(calc: number, esp: number): boolean {
  if (Number.isNaN(calc) || Number.isNaN(esp)) return false
  if (esp === 0) return Math.abs(calc) <= 1e-12
  return Math.abs(calc - esp) / Math.abs(esp) <= 1e-6
}

function esperarSerie(calc: readonly number[], esp: readonly (number | null)[]): void {
  expect(calc).toHaveLength(esp.length)
  esp.forEach((e, i) => {
    const c = calc[i] as number
    if (e === null) expect(Number.isNaN(c), `índice ${i} debe ser NaN`).toBe(true)
    else expect(cerca(c, e), `índice ${i}: calculado ${c}, esperado ${e}`).toBe(true)
  })
}

const CIERRES = [10, 11, 13, 12, 15, 14]
const ALTOS = [11, 12, 14, 13.5, 16, 15.5]
const BAJOS = [9, 10, 11, 11.5, 12.5, 13]
const N = NaN

describe('indicadores · serie de mano', () => {
  it('C1 · sma y ema con semilla SMA (serie de mano)', () => {
    esperarSerie(sma(CIERRES, 3), [null, null, 34 / 3, 12, 40 / 3, 41 / 3])
    esperarSerie(ema(CIERRES, 3), [null, null, 34 / 3, 35 / 3, 40 / 3, 41 / 3])
    // con semilla en el primer cierre el índice 2 daría 11,75
    expect(ema(CIERRES, 3)[2]).not.toBeCloseTo(11.75, 6)
  })

  it('C2 · rma de Wilder y rsi (serie de mano)', () => {
    esperarSerie(rma(CIERRES, 3), [null, null, 34 / 3, 104 / 9, 343 / 27, 1064 / 81])
    esperarSerie(rsi(CIERRES, 3), [null, null, null, 75, 1500 / 17, 3000 / 43])
  })

  it('C3 · atr con tr[0] = high − low y cierre anterior (serie de mano)', () => {
    esperarSerie(atr(ALTOS, BAJOS, CIERRES, 3), [null, null, 7 / 3, 20 / 9, 76 / 27, 439 / 162])
  })

  it('C4 · bollinger con desviación poblacional (serie de mano)', () => {
    const b = bollinger(CIERRES, 3, 2)
    expect(b.media.slice(0, 2).every(Number.isNaN)).toBe(true)
    expect(b.superior.slice(0, 2).every(Number.isNaN)).toBe(true)
    expect(b.inferior.slice(0, 2).every(Number.isNaN)).toBe(true)
    expect(cerca(b.media[2] as number, 34 / 3)).toBe(true)
    expect(cerca(b.media[3] as number, 12)).toBe(true)
    expect(cerca(b.superior[2] as number, 13.827772)).toBe(true)
    expect(cerca(b.superior[3] as number, 13.632993)).toBe(true)
    expect(cerca(b.inferior[2] as number, 8.838895)).toBe(true)
    expect(cerca(b.inferior[3] as number, 10.367007)).toBe(true)
  })
})

describe('indicadores · pureza', () => {
  it('C5 · funciones puras: no mutan la entrada y conservan el largo', () => {
    const cierres = Object.freeze(Array.from({ length: 300 }, (_, i) => 100 + 10 * Math.sin(i / 7) + (i % 5)))
    const altos = Object.freeze(cierres.map((c) => c + 1.5))
    const bajos = Object.freeze(cierres.map((c) => c - 1.5))
    const copiaC = [...cierres]
    const copiaA = [...altos]
    const copiaB = [...bajos]
    const salidas = [
      sma(cierres, 14),
      ema(cierres, 14),
      rma(cierres, 14),
      rsi(cierres, 14),
      atr(altos, bajos, cierres, 14),
      bollinger(cierres, 14, 2).media,
      bollinger(cierres, 14, 2).superior,
      bollinger(cierres, 14, 2).inferior,
    ]
    for (const s of salidas) expect(s).toHaveLength(300)
    expect([...cierres]).toEqual(copiaC)
    expect([...altos]).toEqual(copiaA)
    expect([...bajos]).toEqual(copiaB)
  })
})

// Variante «pandas»: EMA sembrada con el primer cierre; RSI con RMA sembrada con la primera diferencia.
function emaPandas(v: readonly number[], n: number): number[] {
  const a = 2 / (n + 1)
  const out: number[] = []
  v.forEach((x, i) => out.push(i === 0 ? x : a * x + (1 - a) * (out[i - 1] as number)))
  return out
}
function rsiPandas(v: readonly number[], n: number): number[] {
  const a = 1 / n
  const out: number[] = [N]
  let g = 0
  let p = 0
  for (let i = 1; i < v.length; i++) {
    const d = (v[i] as number) - (v[i - 1] as number)
    const ga = Math.max(d, 0)
    const pe = Math.max(-d, 0)
    g = i === 1 ? ga : a * ga + (1 - a) * g
    p = i === 1 ? pe : a * pe + (1 - a) * p
    out.push(p === 0 ? 100 : 100 - 100 / (1 + g / p))
  }
  return out
}
function algunaDifiere(calc: readonly number[], esp: Serie): boolean {
  return esp.some((e, i) => e !== null && !cerca(calc[i] as number, e))
}

describe.each(FIXTURES)('indicadores · fixture %s', (activo, fx) => {
  const cierres = fx.velas.map((v) => v.close)
  const altos = fx.velas.map((v) => v.high)
  const bajos = fx.velas.map((v) => v.low)

  it(`C6 · ${activo} coincide con la referencia Pine v6`, () => {
    const e = fx.esperado
    esperarSerie(sma(cierres, 20), e.sma20)
    esperarSerie(ema(cierres, 20), e.ema20)
    esperarSerie(ema(cierres, 50), e.ema50)
    esperarSerie(ema(cierres, 200), e.ema200)
    esperarSerie(rma(cierres, 14), e.rma14)
    esperarSerie(rsi(cierres, 14), e.rsi14)
    esperarSerie(atr(altos, bajos, cierres, 14), e.atr14)
    const b = bollinger(cierres, 20, 2)
    esperarSerie(b.media, e.bb20_2.media)
    esperarSerie(b.superior, e.bb20_2.superior)
    esperarSerie(b.inferior, e.bb20_2.inferior)
  })

  it(`C7 · la semilla pandas no pasa contra ${activo}`, () => {
    expect(algunaDifiere(emaPandas(cierres, 20), fx.esperado.ema20)).toBe(true)
    expect(algunaDifiere(rsiPandas(cierres, 14), fx.esperado.rsi14)).toBe(true)
  })

  it(`C8 · forma del fixture ${activo}`, () => {
    expect(fx.origen).toBe('sintetica')
    expect(fx.velas).toHaveLength(300)
    for (const v of fx.velas) {
      expect(v.high).toBeGreaterThanOrEqual(Math.max(v.open, v.close))
      expect(v.low).toBeLessThanOrEqual(Math.min(v.open, v.close))
    }
    const hayGap = fx.velas.some((v, i) => i > 0 && v.open !== (fx.velas[i - 1] as { close: number }).close)
    expect(hayGap).toBe(true)
    const e = fx.esperado
    const series = [e.sma20, e.ema20, e.ema50, e.ema200, e.rma14, e.rsi14, e.atr14, e.bb20_2.media, e.bb20_2.superior, e.bb20_2.inferior]
    for (const s of series) expect(s).toHaveLength(300)
  })
})
