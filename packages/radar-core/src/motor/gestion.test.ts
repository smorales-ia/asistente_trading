import { describe, expect, it } from 'vitest'
import { VARIANTES_GESTION, gestionarPosicion, precioBreakEven } from '../mod.ts'

// RF-06 · C1 a C15 (gestión de posición como variante declarada).
// La entrada y la salida de `gestionarPosicion` son las de la spec (§3 SÍ). Todas las velas cierran a las 21:00Z salvo
// que el caso diga otra hora; `cierreDiario` se omite (vale true) salvo en C13.
type Entrada = Parameters<typeof gestionarPosicion>[0]
type VelaG = Entrada['velas'][number]

const ts = (fecha: string, hora = '21'): string => `${fecha}T${hora}:00:00Z`
const v = (fecha: string, o: number, h: number, l: number, c: number): VelaG => ({ ts: ts(fecha), open: o, high: h, low: l, close: c })
const llenar = (n: number, valor: number): number[] => Array.from({ length: n }, () => valor)
function habiles(desde: string, hasta: string): string[] {
  const out: string[] = []
  for (let ms = Date.parse(`${desde}T00:00:00Z`); ms <= Date.parse(`${hasta}T00:00:00Z`); ms += 86400000) {
    const d = new Date(ms)
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) out.push(d.toISOString().slice(0, 10))
  }
  return out
}

// Escenario base A
const VELAS_A: VelaG[] = [
  v('2024-03-04', 99, 100.5, 98.5, 100),
  v('2024-03-05', 100, 106, 100.5, 105.5),
  v('2024-03-06', 105, 105.5, 100, 101),
  v('2024-03-07', 101, 108, 100.5, 107),
  v('2024-03-08', 107, 107.5, 99, 99.5),
  v('2024-03-11', 99.5, 100, 94, 94.5),
]
const SWAP_A = [0, 0.05, 0.1, 0.15, 0.2, 0.25]
const escenarioA = (variante: Entrada['variante'], velas: VelaG[] = VELAS_A): Entrada => ({
  variante,
  estrategia: 'E1',
  direccion: 'largo',
  entrada: 100,
  stopInicial: 95,
  objetivo: 110,
  costoIdaVueltaPrecio: 0.2,
  swapAcumuladoPrecio: SWAP_A.slice(0, velas.length),
  atr14: llenar(velas.length, 1),
  ema50: llenar(velas.length, 90),
  velas,
})
// Caso largo E1 sin_be con series planas (C9 a C13 y C15)
const plano = (variante: Entrada['variante'], velas: VelaG[], extra: Partial<Entrada> = {}): Entrada => ({
  variante,
  estrategia: 'E1',
  direccion: 'largo',
  entrada: 100,
  stopInicial: 95,
  objetivo: 110,
  costoIdaVueltaPrecio: 0.2,
  swapAcumuladoPrecio: llenar(velas.length, 0),
  atr14: llenar(velas.length, 1),
  ema50: llenar(velas.length, 90),
  velas,
  ...extra,
})

describe('RF-06 · variantes y BE', () => {
  it('C1 · las cuatro variantes de RN-09 desde mod.ts', () => {
    expect(typeof gestionarPosicion).toBe('function')
    expect(typeof precioBreakEven).toBe('function')
    expect([...VARIANTES_GESTION]).toEqual(['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r'])
  })

  it('C2 · sin_be deja correr hasta el stop inicial', () => {
    const r = gestionarPosicion(escenarioA('sin_be'))
    expect(r.indiceSalida).toBe(5)
    expect(r.tsSalida).toBe('2024-03-11T21:00:00Z')
    expect(r.precioSalida).toBeCloseTo(95, 6)
    expect(r.motivo).toBe('stop')
    expect(r.rBruto).toBeCloseTo(-1, 6)
    for (const otra of ['be_1r', 'be_1_5r', 'trailing_2atr_tras_1r'] as const)
      expect(gestionarPosicion(escenarioA(otra)).rBruto).not.toBeCloseTo(-1, 3)
  })

  it('C3 · be_1r mueve a BE al tocar 1R', () => {
    const r = gestionarPosicion(escenarioA('be_1r'))
    expect(r.stops[1]).toBeCloseTo(100.25, 6)
    expect(r.indiceSalida).toBe(2)
    expect(r.precioSalida).toBeCloseTo(100.25, 6)
    expect(r.motivo).toBe('be')
    expect(r.rBruto).toBeCloseTo(0.05, 6)
  })

  it('C4 · be_1_5r mueve a BE al tocar 1,5R', () => {
    const r = gestionarPosicion(escenarioA('be_1_5r'))
    expect(r.stops[1]).toBeCloseTo(95, 6)
    expect(r.stops[2]).toBeCloseTo(95, 6)
    expect(r.stops[3]).toBeCloseTo(100.35, 6)
    expect(r.indiceSalida).toBe(4)
    expect(r.precioSalida).toBeCloseTo(100.35, 6)
    expect(r.motivo).toBe('be')
    expect(r.rBruto).toBeCloseTo(0.07, 6)
  })

  it('C5 · trailing de 2 ATR tras 1R', () => {
    const r = gestionarPosicion(escenarioA('trailing_2atr_tras_1r'))
    expect(r.stops[0]).toBeCloseTo(95, 6)
    expect(r.stops[1]).toBeCloseTo(103.5, 6)
    expect(r.indiceSalida).toBe(2)
    expect(r.precioSalida).toBeCloseTo(103.5, 6)
    expect(r.motivo).toBe('trail')
    expect(r.rBruto).toBeCloseTo(0.7, 6)
    // el rBruto de cada variante es distinto del de las demás
    const rs = (['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r'] as const).map((x) => gestionarPosicion(escenarioA(x)).rBruto as number)
    expect(new Set(rs.map((x) => x.toFixed(6))).size).toBe(4)
  })

  it('C6 · el trailing nunca baja el stop', () => {
    const velas = [
      VELAS_A[0] as VelaG,
      VELAS_A[1] as VelaG,
      v('2024-03-06', 105.5, 106, 104, 104.5),
      v('2024-03-07', 104.5, 107, 104, 106.8),
    ]
    const r = gestionarPosicion(escenarioA('trailing_2atr_tras_1r', velas))
    expect(r.stops).toHaveLength(4)
    ;[95, 103.5, 103.5, 104.8].forEach((s, k) => expect(r.stops[k], `stops[${k}]`).toBeCloseTo(s, 6))
    expect(r.motivo).toBe('abierta')
  })

  it('C7 · BE incluye costos y swap, nunca el precio exacto', () => {
    expect(precioBreakEven('corto', 100, 0.2, 0.15)).toBeCloseTo(99.65, 6)
    expect(precioBreakEven('largo', 100, 0.2, 0.15)).toBeCloseTo(100.35, 6)
    expect(precioBreakEven('corto', 100, 0.2, 0.15)).not.toBe(100)
    expect(precioBreakEven('largo', 100, 0.2, 0.15)).not.toBe(100)
  })

  it('C8 · be_1r en corto', () => {
    const velas = [v('2024-03-04', 101, 101.5, 99.5, 100), v('2024-03-05', 100, 100.5, 94.5, 95.5), v('2024-03-06', 95.5, 100, 95, 99.8)]
    const r = gestionarPosicion({
      variante: 'be_1r',
      estrategia: 'E1',
      direccion: 'corto',
      entrada: 100,
      stopInicial: 105,
      objetivo: 90,
      costoIdaVueltaPrecio: 0.2,
      swapAcumuladoPrecio: [0, 0.05, 0.1],
      ema50: llenar(3, 110),
      atr14: llenar(3, 1),
      velas,
    })
    expect(r.stops[1]).toBeCloseTo(99.75, 6)
    expect(r.indiceSalida).toBe(2)
    expect(r.precioSalida).toBeCloseTo(99.75, 6)
    expect(r.motivo).toBe('be')
    expect(r.rBruto).toBeCloseTo(0.05, 6)
  })
})

describe('RF-06 · salidas por tiempo y por EMA50', () => {
  const dias = habiles('2024-04-01', '2024-04-30')
  const planas = (fechas: string[]): VelaG[] => fechas.map((f) => v(f, 100, 102, 98, 100.5))

  it('C9 · día 15 cuenta días calendario desde el llenado', () => {
    const velas = planas(dias)
    const r = gestionarPosicion(plano('sin_be', velas))
    expect(r.indiceSalida).toBe(11)
    expect(r.tsSalida).toBe('2024-04-16T21:00:00Z')
    expect(r.precioSalida).toBeCloseTo(100.5, 6)
    expect(r.motivo).toBe('tiempo_dia_15')
    expect(r.tsSalida).not.toBe('2024-04-15T21:00:00Z') // la vela del día 14 no cierra
  })

  it('C10 · tocar 1R evita el día 15; el día 25 cierra siempre', () => {
    const velas = planas(dias).map((x) => (x.ts === ts('2024-04-03') ? v('2024-04-03', 100, 105.5, 98, 101) : x))
    const r = gestionarPosicion(plano('sin_be', velas))
    expect(r.tsSalida).toBe('2024-04-26T21:00:00Z')
    expect(r.precioSalida).toBeCloseTo(100.5, 6)
    expect(r.motivo).toBe('tiempo_dia_25')
  })

  it('C11 · día 15 en fin de semana cierra la vela siguiente', () => {
    const velas = planas(habiles('2024-04-05', '2024-04-30'))
    const r = gestionarPosicion(plano('sin_be', velas))
    expect(r.tsSalida).not.toBe('2024-04-19T21:00:00Z') // 14 días
    expect(r.tsSalida).toBe('2024-04-22T21:00:00Z') // 17 días: la primera con ≥ 15
    expect(r.motivo).toBe('tiempo_dia_15')
  })

  it('C12 · salida contra EMA50 en E1 y E2, no en E3', () => {
    const velas = [v('2024-03-04', 99, 100.5, 98.5, 100), v('2024-03-05', 100, 101, 99, 99.4), v('2024-03-06', 99.4, 100, 99, 99.8)]
    const ema = [90, 99.5, 99.5]
    for (const estrategia of ['E1', 'E2'] as const) {
      const r = gestionarPosicion(plano('sin_be', velas, { estrategia, ema50: ema }))
      expect(r.indiceSalida, estrategia).toBe(1)
      expect(r.precioSalida, estrategia).toBeCloseTo(99.4, 6)
      expect(r.motivo, estrategia).toBe('ema50')
    }
    expect(gestionarPosicion(plano('sin_be', velas, { estrategia: 'E3', ema50: ema })).motivo).toBe('abierta')
    // espejo en corto
    const vc = [v('2024-03-04', 101, 101.5, 99.5, 100), v('2024-03-05', 100, 101, 99, 100.6)]
    const rc = gestionarPosicion(
      plano('sin_be', vc, { estrategia: 'E2', direccion: 'corto', stopInicial: 105, objetivo: 90, ema50: [110, 100.5] }),
    )
    expect(rc.indiceSalida).toBe(1)
    expect(rc.precioSalida).toBeCloseTo(100.6, 6)
    expect(rc.motivo).toBe('ema50')
  })

  it('C13 · en 4 h las reglas corren solo al cierre diario', () => {
    const velas: VelaG[] = [
      { ts: ts('2024-03-04', '13'), open: 99, high: 100.5, low: 98.5, close: 100, cierreDiario: false },
      { ts: ts('2024-03-04', '17'), open: 100, high: 106, low: 100, close: 105.5, cierreDiario: false },
      { ts: ts('2024-03-04', '21'), open: 105.5, high: 105.8, low: 104, close: 105, cierreDiario: true },
    ]
    const r = gestionarPosicion(plano('be_1r', velas, { ema50: [null, 105.6, 90] }))
    expect(r.motivo).toBe('abierta') // la vela de las 17:00Z no cierra por EMA50 aunque close < ema50
    expect(r.stops).toHaveLength(3)
    ;[95, 95, 100.2].forEach((s, k) => expect(r.stops[k], `stops[${k}]`).toBeCloseTo(s, 6))
  })

  it('C14 · sin mirar el futuro', () => {
    const base = gestionarPosicion(escenarioA('be_1r'))
    const cambiadas = [...VELAS_A.slice(0, 3), v('2024-03-07', 50, 50, 50, 50), v('2024-03-08', 50, 50, 50, 50), v('2024-03-11', 50, 50, 50, 50)]
    const otra = gestionarPosicion(escenarioA('be_1r', cambiadas))
    expect(otra.indiceSalida).toBe(base.indiceSalida)
    expect(otra.precioSalida).toBe(base.precioSalida)
    expect(otra.motivo).toBe(base.motivo)
    expect(otra.rBruto).toBe(base.rBruto)
    expect(otra.stops.slice(0, 3)).toEqual(base.stops.slice(0, 3))
  })

  it('C15 · 1R se mide con distanciaR desde el llenado', () => {
    const velas = [v('2024-03-04', 101, 101.5, 100.5, 101), v('2024-03-05', 101, 106.2, 101, 106), v('2024-03-06', 106, 106, 101, 101.5)]
    const r = gestionarPosicion(plano('be_1r', velas, { entrada: 101, distanciaR: 5 }))
    expect(r.stops[1]).toBeCloseTo(101.2, 6)
    expect(r.indiceSalida).toBe(2)
    expect(r.precioSalida).toBeCloseTo(101.2, 6)
    expect(r.motivo).toBe('be')
    expect(r.rBruto).toBeCloseTo(0.04, 6)
  })
})
