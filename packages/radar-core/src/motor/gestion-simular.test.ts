import { describe, expect, it } from 'vitest'
import { gestionarPosicion } from './gestion.ts'
import { simular } from './simular.ts'
import type { Instrumento, Senal, Vela } from './tipos.ts'

// RF-06 · C16 a C19 (enganche de la gestión en la simulación).
// El contrato de `simular` está descrito en fills.test.ts. Una decisión que fija este test: cada operación lleva a la
// vez `exit_reason` (valores de Spec §7.5, RF-05) y `motivo` (el de `gestionarPosicion`, RF-06): para el día 15 son
// `t15` y `tiempo_dia_15`; para stop, be, trail y ema50 los dos coinciden.
const vela = (fecha: string, o: number, h: number, l: number, c: number): Vela => ({
  tiempoCierreUtc: `${fecha}T21:00:00Z`,
  open: o,
  high: h,
  low: l,
  close: c,
  cierreDiario: true,
})
// Instrumento P de la spec: sin clúster ni dirección USD, clase forex, valor por paso 1, margen 5 %, costo 0,1 por lado
const P = (extra: Partial<Instrumento> = {}): Instrumento => ({
  id: 'P',
  clase: 'forex',
  permiteCorto: true,
  valorPorPaso: 1,
  costo: { valor: 0.1, unidad: 'pt' },
  tasaLargo: 0,
  tasaCorto: 0,
  margenPct: 5,
  clusters: { largo: [], corto: [] },
  usd: { largo: null, corto: null },
  ...extra,
})
const SENAL_BASE = { nivel: 100, stop: 95, objetivo: 110 }
const senalEn = (velas: Vela[], o: Partial<Senal> = {}): Senal => ({
  estrategia: 'E1',
  indice: 0,
  tiempoCierreUtc: (velas[0] as Vela).tiempoCierreUtc,
  direccion: 'largo',
  salidaEma50: true,
  salidaMaxVelas: null,
  ...SENAL_BASE,
  ...o,
})
const enIndice = (s: Senal) => (cerradas: readonly Vela[]): Senal | null => (cerradas.length - 1 === s.indice ? s : null)
type Config = Parameters<typeof simular>[0]
type Variante = NonNullable<Config['varianteGestion']>
function correr(
  instrumento: Instrumento,
  velas: Vela[],
  senal: Senal,
  series: { ema50?: (number | null)[]; atr14?: number[] },
  varianteGestion?: Variante,
) {
  return simular({
    capitalInicial: 5000,
    activos: [{ instrumento, velas, senal: enIndice(senal), ...series }],
    ...(varianteGestion === undefined ? {} : { varianteGestion }),
    vetoMacro: false,
    eventosMacro: [],
    horasPreviasVeto: 24,
    riesgoMaxFinDeSemanaPct: 2,
  })
}

// Escenario de C16: la vela de señal y las seis velas del escenario A
const VELAS_16: Vela[] = [
  vela('2024-03-01', 99, 99.6, 98.6, 99),
  vela('2024-03-04', 99, 100.5, 98.5, 100),
  vela('2024-03-05', 100, 106, 100.5, 105.5),
  vela('2024-03-06', 105, 105.5, 100, 101),
  vela('2024-03-07', 101, 108, 100.5, 107),
  vela('2024-03-08', 107, 107.5, 99, 99.5),
  vela('2024-03-11', 99.5, 100, 94, 94.5),
]
const plana = (n: number, valor: number): number[] => Array.from({ length: n }, () => valor)
const SERIES_16 = { ema50: plana(7, 90), atr14: plana(7, 1) }

describe('RF-06 · gestión en la simulación', () => {
  it('C16 · la simulación aplica la variante declarada', () => {
    const esperado: [Variante, string, number, string, number][] = [
      ['sin_be', '2024-03-11T21:00:00Z', 95, 'stop', -1.04],
      ['be_1r', '2024-03-06T21:00:00Z', 100.2, 'be', 0],
      ['be_1_5r', '2024-03-08T21:00:00Z', 100.2, 'be', 0],
      ['trailing_2atr_tras_1r', '2024-03-06T21:00:00Z', 103.5, 'trail', 0.66],
    ]
    for (const [variante, salida, precio, motivo, rNeto] of esperado) {
      const r = correr(P(), VELAS_16, senalEn(VELAS_16), SERIES_16, variante)
      const op = r.operaciones[0]
      expect(op?.llenado, variante).toBe('2024-03-04T21:00:00Z')
      expect(op?.precioLlenado, variante).toBeCloseTo(100, 6)
      expect(op?.pasos, variante).toBe(10)
      expect(op?.salida, variante).toBe(salida)
      expect(op?.precioSalida, variante).toBeCloseTo(precio, 6)
      expect(op?.exit_reason, variante).toBe(motivo)
      expect(op?.r_neto, variante).toBeCloseTo(rNeto, 6)
    }
    // sin varianteGestion el resultado es el de sin_be
    const porDefecto = correr(P(), VELAS_16, senalEn(VELAS_16), SERIES_16).operaciones[0]
    expect(porDefecto?.exit_reason).toBe('stop')
    expect(porDefecto?.r_neto).toBeCloseTo(-1.04, 6)
    // el trailing sin serie atr14 lanza un Error que nombra atr14
    expect(() => correr(P(), VELAS_16, senalEn(VELAS_16), { ema50: SERIES_16.ema50 }, 'trailing_2atr_tras_1r')).toThrow(/atr14/)
  })

  it('C17 · el BE de la simulación incluye la financiación', () => {
    // 1.000 USD de nocional a 36,5 % = 1 USD por día = 0,1 de precio por día con 10 pasos
    const r = correr(P({ clase: 'cripto', tasaLargo: 36.5 }), VELAS_16, senalEn(VELAS_16), SERIES_16, 'be_1r')
    const op = r.operaciones[0]
    expect(op?.salida).toBe('2024-03-06T21:00:00Z')
    expect(op?.precioSalida).toBeCloseTo(100.3, 6) // 100 + 0,2 de costos + 0,1 de un día de financiación
    expect(op?.exit_reason).toBe('be')
    expect(op?.motivo).toBe('be')
    expect(op?.r_neto).toBeCloseTo(-0.02, 6) // (3 − 2 − 2) ÷ 50
  })

  it('C18 · la simulación sale contra la EMA50 en E1', () => {
    const ema = [90, 90, 90, 102, 90, 90, 90]
    const e1 = correr(P(), VELAS_16, senalEn(VELAS_16), { ema50: ema, atr14: SERIES_16.atr14 }, 'sin_be').operaciones[0]
    expect(e1?.salida).toBe('2024-03-06T21:00:00Z')
    expect(e1?.precioSalida).toBeCloseTo(101, 6)
    expect(e1?.exit_reason).toBe('ema50')
    expect(e1?.r_neto).toBeCloseTo(0.16, 6)
    const e3 = correr(
      P(),
      VELAS_16,
      senalEn(VELAS_16, { estrategia: 'E3', salidaEma50: false, salidaMaxVelas: 15 }),
      { ema50: ema, atr14: SERIES_16.atr14 },
      'sin_be',
    ).operaciones[0]
    expect(e3?.salida).toBe('2024-03-11T21:00:00Z')
    expect(e3?.precioSalida).toBeCloseTo(95, 6)
    expect(e3?.exit_reason).toBe('stop')
    const sinSerie = correr(P(), VELAS_16, senalEn(VELAS_16), { atr14: SERIES_16.atr14 }, 'sin_be').operaciones[0]
    expect(sinSerie?.salida).toBe('2024-03-11T21:00:00Z')
    expect(sinSerie?.precioSalida).toBeCloseTo(95, 6)
    expect(sinSerie?.exit_reason).toBe('stop')
  })

  it('C19 · una sola regla del día 15 en el bloque', () => {
    const fechas: string[] = []
    for (let ms = Date.parse('2024-04-01T00:00:00Z'); ms <= Date.parse('2024-04-30T00:00:00Z'); ms += 86400000) {
      const d = new Date(ms)
      if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) fechas.push(d.toISOString().slice(0, 10))
    }
    const velas = [vela('2024-03-29', 99, 99.6, 98.6, 99), ...fechas.map((f) => vela(f, 100, 102, 98, 100.5))]
    const r = correr(P(), velas, senalEn(velas), {}, 'sin_be')
    const op = r.operaciones[0]
    expect(op?.salida).toBe('2024-04-16T21:00:00Z')
    expect(op?.precioSalida).toBeCloseTo(100.5, 6)
    expect(op?.motivo).toBe('tiempo_dia_15')
    expect(op?.exit_reason).toBe('t15')

    const g = gestionarPosicion({
      variante: 'sin_be',
      estrategia: 'E1',
      direccion: 'largo',
      entrada: 100,
      stopInicial: 95,
      objetivo: 110,
      costoIdaVueltaPrecio: 0.2,
      swapAcumuladoPrecio: plana(fechas.length, 0),
      atr14: plana(fechas.length, 1),
      ema50: plana(fechas.length, 90),
      velas: velas.slice(1).map((x) => ({ ts: x.tiempoCierreUtc, open: x.open, high: x.high, low: x.low, close: x.close })),
    })
    expect(g.tsSalida).toBe('2024-04-16T21:00:00Z')
    expect(g.precioSalida).toBeCloseTo(100.5, 6)
    expect(g.motivo).toBe('tiempo_dia_15')
  })
})
