import { describe, expect, it } from 'vitest'
import { alinearVelas } from './alinear.ts'

// RF-04 · C3 a C8.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   alinearVelas(velas, { modo: 'remuestreo' | 'copia', timeframe: '4h' | '1d', sessionCloseUtc?: { invierno; verano } }): Vela[]
//   Vela = { ts_utc: 'AAAA-MM-DDTHH:MM:SSZ' (apertura); open; high; low; close; volume: number }
//   Entrada del re-muestreo: velas de 1 h ascendentes. Sin vela de origen no hay vela; una vela a medio formar
//   (su cierre queda después del cierre de la última vela de origen) no se emite.
interface Vela {
  ts_utc: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}
const INVIERNO = { invierno: '22:00', verano: '21:00' }
const iso = (ms: number): string => new Date(ms).toISOString().replace('.000Z', 'Z')
const H = 3600_000

/** `n` velas 1h desde `desde` (ISO), con valores base y `cambios` por posición. */
function horas(desde: string, n: number, cambios: Record<number, Partial<Vela>> = {}): Vela[] {
  const t0 = Date.parse(desde)
  return Array.from({ length: n }, (_, i) => ({
    ts_utc: iso(t0 + i * H),
    open: 2055,
    high: 2070,
    low: 2045,
    close: 2055,
    volume: 10,
    ...cambios[i],
  }))
}
const alinear = (velas: Vela[], timeframe: '4h' | '1d', cierre = INVIERNO): Vela[] =>
  alinearVelas(velas, { modo: 'remuestreo', timeframe, sessionCloseUtc: cierre })

describe('alinear · re-muestreo y copia', () => {
  it('C3 · vela diaria de invierno cierra a las 22:00 UTC', () => {
    // 25 velas: 22:00Z del domingo 14 … 22:00Z del lunes 15
    const velas = horas('2024-01-14T22:00:00Z', 25, {
      0: { open: 2050 },
      5: { high: 2075 },
      9: { low: 2040 },
      23: { close: 2060 }, // la de 21:00Z
      24: { high: 2100 }, // la de 22:00Z ya es de la sesión siguiente
    })
    const r = alinear(velas, '1d')
    expect(r).toEqual([
      { ts_utc: '2024-01-14T22:00:00Z', open: 2050, high: 2075, low: 2040, close: 2060, volume: 240 },
    ])
    expect(r.every((v) => v.high !== 2100)).toBe(true)
  })

  it('C4 · vela diaria de verano cierra a las 21:00 UTC', () => {
    // 24 velas 21:00Z del domingo 14 … 20:00Z del lunes 15 y una más a las 21:00Z
    const velas = horas('2024-07-14T21:00:00Z', 25, { 23: { close: 3333 }, 24: { close: 4444, high: 5000 } })
    const r = alinear(velas, '1d', INVIERNO)
    expect(r).toHaveLength(1)
    expect(r[0]?.ts_utc).toBe('2024-07-14T21:00:00Z')
    expect(r[0]?.close).toBe(3333)
    expect(r[0]?.volume).toBe(240)
    expect(r[0]?.high).not.toBe(5000)
  })

  it('C5 · velas 4h que terminan en el cierre de sesión', () => {
    const invierno = horas('2024-01-14T22:00:00Z', 24, { 20: { volume: 1 }, 21: { volume: 2 }, 22: { volume: 3 }, 23: { volume: 4, close: 2099 } })
    const r = alinear(invierno, '4h')
    expect(r.map((v) => v.ts_utc)).toEqual([
      '2024-01-14T22:00:00Z',
      '2024-01-15T02:00:00Z',
      '2024-01-15T06:00:00Z',
      '2024-01-15T10:00:00Z',
      '2024-01-15T14:00:00Z',
      '2024-01-15T18:00:00Z',
    ])
    // la de 18:00Z junta exactamente las velas 1h de 18, 19, 20 y 21:00Z (posiciones 20 a 23)
    expect(r[5]?.volume).toBe(1 + 2 + 3 + 4)
    expect(r[5]?.close).toBe(2099)
    expect(r[0]?.volume).toBe(40)

    const verano = horas('2024-07-14T21:00:00Z', 24)
    const rv = alinear(verano, '4h', { invierno: '22:00', verano: '21:00' })
    expect(rv.map((v) => v.ts_utc)).toEqual([
      '2024-07-14T21:00:00Z',
      '2024-07-15T01:00:00Z',
      '2024-07-15T05:00:00Z',
      '2024-07-15T09:00:00Z',
      '2024-07-15T13:00:00Z',
      '2024-07-15T17:00:00Z',
    ])
  })

  it('C6 · fin de semana sin vela y domingo al lunes', () => {
    const viernes = horas('2024-01-11T22:00:00Z', 24) // abre jueves 22:00Z; la última, viernes 21:00Z
    const lunes = horas('2024-01-14T23:00:00Z', 23, { 0: { volume: 7 } }) // domingo 23:00Z … lunes 21:00Z
    const r = alinear([...viernes, ...lunes], '1d')
    // sesión del viernes 12 y del lunes 15; ninguna del sábado 13 ni del domingo 14
    expect(r.map((v) => v.ts_utc)).toEqual(['2024-01-11T22:00:00Z', '2024-01-14T22:00:00Z'])
    expect(r[1]?.volume).toBe(7 + 22 * 10)
    expect(r[1]?.open).toBe(2055)
  })

  it('C7 · vela a medio formar no se emite', () => {
    const velas = horas('2024-01-14T22:00:00Z', 18) // la última abre 15:00Z del lunes y cierra 16:00Z
    expect(velas[17]?.ts_utc).toBe('2024-01-15T15:00:00Z')
    expect(alinear(velas, '1d')).toEqual([])
    const r4 = alinear(velas, '4h').map((v) => v.ts_utc)
    expect(r4).toContain('2024-01-15T10:00:00Z')
    expect(r4).not.toContain('2024-01-15T14:00:00Z')
    expect(r4).toHaveLength(4)
  })

  it('C8 · Binance y Yahoo se copian sin re-muestrear', () => {
    const tres = (t0: string, paso: number, base: number): Vela[] =>
      [0, 1, 2].map((i) => ({
        ts_utc: iso(Date.parse(t0) + i * paso),
        open: base + i,
        high: base + i + 5,
        low: base + i - 5,
        close: base + i + 1.5,
        volume: 100 + i,
      }))
    const btc1d = tres('2024-01-01T00:00:00Z', 86400_000, 42000)
    const btc4h = tres('2024-01-01T00:00:00Z', 4 * H, 42000.5)
    const gspc = tres('2024-01-02T00:00:00Z', 86400_000, 4700)
    expect(alinearVelas(btc1d, { modo: 'copia', timeframe: '1d' })).toEqual(btc1d)
    expect(alinearVelas(btc4h, { modo: 'copia', timeframe: '4h' })).toEqual(btc4h)
    expect(alinearVelas(gspc, { modo: 'copia', timeframe: '1d' })).toEqual(gspc)
  })
})
