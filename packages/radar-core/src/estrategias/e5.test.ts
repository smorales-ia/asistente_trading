import { describe, expect, it } from 'vitest'
import { e5, reglasE5 } from './e5.ts'

// RF-09 · E5 (RN-43 · RN-06 · RN-07 · RN-08). Contrato de las series de `reglasE5`: { atr }, alineado con las velas.
// Velas diarias O/H/L/C desde 2025-01-06 21:00Z, igual que los tests de E1 y E4.
//
// Estos casos fijan la hipótesis escrita antes de la primera corrida (ADR-012): nuevo máximo o mínimo de 52 semanas,
// una condición y nada más. La ventana real es 252 velas (1.512 en 4h); acá se usan 3 y 5 para que los casos quepan
// en pocas velas sin cambiar la regla. Si la corrida sale mal, estos números NO se ajustan para mejorarla.
const P: any = {
  e5: { ventana_velas: { '1d': 3, '4h': 5 } },
  entrada: { offset_atr: 0.1 },
  stop: { atr_periodo: 14, atr_mult: 1.5 },
  objetivo: { r: 2, e3_min_r: 1 },
}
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
const espejo = (ohlc: readonly (readonly number[])[]) =>
  ohlc.map((f) => [200 - (f[0] as number), 200 - (f[2] as number), 200 - (f[1] as number), 200 - (f[3] as number)])

// Tres velas previas con máximo 101,8 y mínimo 99; la cuarta cierra en 102,6, sobre el máximo.
const RUPTURA = [
  [100, 101, 99, 100],
  [100, 101.5, 99.5, 101],
  [101, 101.8, 100.2, 101.2],
  [101.2, 103, 101, 102.6],
]

describe('RF-09 · E5 nuevo máximo o mínimo de 52 semanas', () => {
  it('C1 · largo: el cierre supera el máximo de las N velas previas; nivel, stop y objetivo 2R', () => {
    const s = reglasE5(velas(RUPTURA), { atr: llena(4, 1) }, P, SPX, '1d') as any[]
    expect(s).toHaveLength(1)
    expect(s[0].indice).toBe(3)
    expect(s[0].direccion).toBe('largo')
    expect(s[0].estrategia).toBe('E5')
    cerca(s[0].nivel, 103.1) // máximo de la vela de ruptura + 0,1 ATR (RN-06)
    cerca(s[0].stop, 101.6) // el más amplio entre el nivel roto (101,8) y 1,5 ATR bajo el nivel (101,6): RN-07
    cerca(s[0].objetivo, 106.1) // 2R sobre R = 1,5
  })

  it('C2 · corto: el reflejo exacto', () => {
    const s = reglasE5(velas(espejo(RUPTURA)), { atr: llena(4, 1) }, P, SPX, '1d') as any[]
    expect(s).toHaveLength(1)
    expect(s[0].direccion).toBe('corto')
    cerca(s[0].nivel, 96.9)
    cerca(s[0].stop, 98.4)
    cerca(s[0].objetivo, 93.9)
  })

  it('C3 · sin N velas previas no hay señal: la ventana es la regla, no se acorta al empezar', () => {
    // Solo dos velas antes de la ruptura: la ventana de 3 no se completa.
    expect(reglasE5(velas(RUPTURA.slice(1)), { atr: llena(3, 1) }, P, SPX, '1d')).toHaveLength(0)
  })

  it('C4 · el extremo anual es estricto: empatar el máximo no es romperlo', () => {
    const empate = [...RUPTURA.slice(0, 3), [101.2, 102, 101, 101.8]]
    expect(reglasE5(velas(empate), { atr: llena(4, 1) }, P, SPX, '1d')).toHaveLength(0)
  })

  it('C5 · la anti-persecución la cumple el tope de RN-07, no un filtro: muy extendida, fuera en el S&P y dentro en BTC', () => {
    const muyExtendida = [
      [100, 100.5, 99.5, 100],
      [100, 100.5, 99.5, 100],
      [100, 100.8, 99.6, 100.2],
      [100.2, 106, 100, 105.8],
    ]
    // stop al nivel roto (100,8) sobre un nivel de 106,1: 5 % de riesgo, el doble del tope del S&P → descartada
    expect(reglasE5(velas(muyExtendida), { atr: llena(4, 1) }, P, SPX, '1d')).toEqual([])
    const c = reglasE5(velas(muyExtendida), { atr: llena(4, 1) }, P, BTC, '1d') as any[]
    expect(c).toHaveLength(1)
    cerca(c[0].nivel, 106.1)
    cerca(c[0].stop, 100.8)
  })

  it('C6 · la ventana depende del timeframe: en 4h pide más velas', () => {
    // Con 4 velas, la ventana de 1d (3) se completa y la de 4h (5) no.
    expect(reglasE5(velas(RUPTURA), { atr: llena(4, 1) }, P, SPX, '1d')).toHaveLength(1)
    expect(reglasE5(velas(RUPTURA), { atr: llena(4, 1) }, P, SPX, '4h')).toHaveLength(0)
  })

  it('C7 · contrato de la señal (RN-11): sale contra la EMA50 y no tiene tope de velas propio', () => {
    const s = reglasE5(velas(RUPTURA), { atr: llena(4, 1) }, P, SPX, '1d') as any[]
    expect(s[0].salidaEma50).toBe(true)
    expect(s[0].salidaMaxVelas).toBeNull()
  })

  it('C8 · `e5` calcula el ATR y coincide con `reglasE5`; sin ATR (calentamiento) no hay señal', () => {
    // 16 velas: las 14 primeras calientan el ATR; la 15 es una ruptura con ATR ya definido.
    const planas = Array.from({ length: 15 }, () => [100, 100.5, 99.5, 100])
    const ohlc = [...planas, [100, 103, 100, 102.5]]
    // En BTC (sin tope): el ATR real sube a ~1,14 con la vela de ruptura y el riesgo queda en 2,53 %, que en el S&P el
    // tope de 2,5 % descartaría (eso lo prueba C5); acá se prueba el cálculo del ATR, no el tope.
    const s = e5(velas(ohlc), P, BTC, '1d') as any[]
    expect(s).toHaveLength(1)
    expect(s[0].indice).toBe(15)
    expect(s[0].nivel - s[0].stop).toBeGreaterThan(1.5) // R > 1,5 ATR plano: el ATR calculado ya incluye la ruptura
    // Con ATR = NaN en las primeras velas, una ruptura ahí no da señal: hayValores la frena.
    const temprana = [[100, 100.5, 99.5, 100], [100, 100.5, 99.5, 100], [100, 100.5, 99.5, 100], [100, 103, 100, 102.5]]
    expect(e5(velas(temprana), P, BTC, '1d')).toHaveLength(0)
  })
})
