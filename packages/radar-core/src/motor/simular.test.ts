import { beforeEach, describe, expect, it, vi } from 'vitest'
import { gestionarPosicion } from './gestion.ts'
import { simular } from './simular.ts'
import type { Instrumento, Senal, Vela } from './tipos.ts'

// RF-05 · C24 a C28 (bucle de simulación, R neto, salidas por tiempo, calendario único).
// El contrato de `simular` está descrito en fills.test.ts. Aquí además:
//   abiertas[]: { activo, llenado, precioLlenado, pasos, riesgo_usd }; saltadas[]: { activo, tiempoCierreUtc, motivo } con
//   motivo `riesgo_fuera_de_rango` o `margen`; todo lo demás que no llega a operación va en `rechazadas`.
// `gestionarPosicion` se espía con un vi.mock que la deja pasar al original (el espía del spec, sin depender de que el
// namespace del módulo sea reescribible).
vi.mock('./gestion.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('./gestion.ts')>()
  return { ...real, gestionarPosicion: vi.fn(real.gestionarPosicion) }
})
const espia = vi.mocked(gestionarPosicion)
beforeEach(() => {
  espia.mockClear()
})

const vela = (fecha: string, o: number, h: number, l: number, c: number, hora = '21'): Vela => ({
  tiempoCierreUtc: `${fecha}T${hora}:00:00Z`,
  open: o,
  high: h,
  low: l,
  close: c,
  cierreDiario: true,
})
const instr = (id: string, extra: Partial<Instrumento> = {}): Instrumento => ({
  id,
  clase: 'cripto',
  permiteCorto: true,
  valorPorPaso: 1,
  costo: { valor: 0, unidad: 'pt' },
  tasaLargo: 0,
  tasaCorto: 0,
  margenPct: 5,
  clusters: { largo: [], corto: [] },
  usd: { largo: null, corto: null },
  ...extra,
})
const senalEn = (velas: Vela[], indice: number, o: Partial<Senal> = {}): Senal => ({
  estrategia: 'E1',
  indice,
  tiempoCierreUtc: (velas[indice] as Vela).tiempoCierreUtc,
  direccion: 'largo',
  nivel: 100,
  stop: 85,
  objetivo: 130,
  salidaEma50: true,
  salidaMaxVelas: null,
  ...o,
})
const enIndice = (s: Senal) => (cerradas: readonly Vela[]): Senal | null => (cerradas.length - 1 === s.indice ? s : null)
type Config = Parameters<typeof simular>[0]
function correr(activos: Config['activos'], extra: Partial<Config> = {}) {
  return simular({
    capitalInicial: 5000,
    activos,
    vetoMacro: false,
    eventosMacro: [],
    horasPreviasVeto: 24,
    riesgoMaxFinDeSemanaPct: 2,
    ...extra,
  })
}
const colocadas = (r: ReturnType<typeof simular>): string[] =>
  [...r.operaciones.map((o) => o.activo), ...r.abiertas.map((a) => a.activo)].sort()
function habiles(desde: string, hasta: string): string[] {
  const out: string[] = []
  for (let ms = Date.parse(`${desde}T00:00:00Z`); ms <= Date.parse(`${hasta}T00:00:00Z`); ms += 86400000) {
    const d = new Date(ms)
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) out.push(d.toISOString().slice(0, 10))
  }
  return out
}
const plana = (fecha: string, hora = '21'): Vela => vela(fecha, 100, 102, 98, 100.5, hora)

// Escenario de C24: índice con costos y financiación; llena el martes, toca el objetivo el miércoles
const indice = () =>
  instr('spx', { clase: 'indice', valorPorPaso: 0.01, margenPct: 5, costo: { valor: 1, unidad: 'pt' }, tasaLargo: 6.39 })
const velasC24 = [
  vela('2025-03-03', 4990, 4995, 4985, 4990),
  vela('2025-03-04', 4995, 5010, 4990, 5005),
  vela('2025-03-05', 5005, 5050, 5000, 5045),
]
const senalC24 = (): Senal => senalEn(velasC24, 0, { nivel: 5000, stop: 4980, objetivo: 5040 })

describe('RF-05 · simulación', () => {
  it('C24 · R neto con costos y financiación', () => {
    const r = correr([{ instrumento: indice(), velas: velasC24, senal: enIndice(senalC24()) }])
    expect(r.operaciones).toHaveLength(1)
    expect(r.abiertas).toHaveLength(0)
    const op = r.operaciones[0]
    expect(op?.activo).toBe('spx')
    expect(op?.pasos).toBe(250)
    expect(op?.precioLlenado).toBeCloseTo(5000, 6)
    expect(op?.precioSalida).toBeCloseTo(5040, 6)
    expect(op?.exit_reason).toBe('tp')
    expect(op?.costos_usd).toBeCloseTo(5.0, 6)
    expect(op?.financiacion_usd).toBeCloseTo(2.188356, 6)
    expect(op?.riesgo_usd).toBeCloseTo(50, 6)
    expect(op?.resultado_usd).toBeCloseTo(92.811644, 6)
    expect(op?.r_neto).toBeCloseTo(1.856233, 6)
    expect(op?.llenado).toBe('2025-03-04T21:00:00Z')
    expect(op?.salida).toBe('2025-03-05T21:00:00Z')
  })

  it('C25 · costos y swap en unidades de precio para la gestión', () => {
    correr([{ instrumento: indice(), velas: velasC24, senal: enIndice(senalC24()) }])
    expect(espia).toHaveBeenCalled()
    const arg = espia.mock.calls[0]?.[0]
    expect(arg?.entrada).toBeCloseTo(5000, 6)
    expect(arg?.stopInicial).toBeCloseTo(4980, 6)
    expect(arg?.objetivo).toBeCloseTo(5040, 6)
    expect(arg?.variante).toBe('sin_be')
    expect(arg?.distanciaR).toBeCloseTo(20, 6)
    expect(arg?.costoIdaVueltaPrecio).toBeCloseTo(2.0, 6)
    // swap = financiación (USD) ÷ (pasos × valorPorPaso): un día = 2,188356 ÷ 2,5 = 0,8753424
    // (la spec de RF-05 lo pone en el índice 0 y la de RF-06 C17 en el 1: aquí solo se exige que esté en la serie)
    const swap = arg?.swapAcumuladoPrecio ?? []
    expect(swap).toHaveLength(arg?.velas.length ?? -1)
    expect(swap.some((x) => Math.abs(x - 0.8753424) < 1e-6)).toBe(true)

    // costo en % del precio de llenado: 2 × 0,0015 × 50.000 = 150
    espia.mockClear()
    const velas = [vela('2025-03-03', 49900, 49950, 49800, 49900), vela('2025-03-04', 49990, 50100, 49900, 50050), vela('2025-03-05', 50050, 50200, 49950, 50100)]
    const pct = instr('btcusdt', { valorPorPaso: 0.1, costo: { valor: 0.15, unidad: 'pct' } })
    correr([{ instrumento: pct, velas, senal: enIndice(senalEn(velas, 0, { nivel: 50000, stop: 49500, objetivo: 52000 })) }])
    expect(espia).toHaveBeenCalled()
    expect(espia.mock.calls[0]?.[0].entrada).toBeCloseTo(50000, 6)
    expect(espia.mock.calls[0]?.[0].costoIdaVueltaPrecio).toBeCloseTo(150, 6)
  })

  it('C26 · salidas por tiempo', () => {
    const fechas = habiles('2025-03-03', '2025-03-31')
    const armar = (cambio?: Vela): Vela[] => [
      plana('2025-02-28'),
      ...fechas.map((f) => (cambio && cambio.tiempoCierreUtc.startsWith(f) ? cambio : plana(f))),
    ]
    const run = (velas: Vela[]) =>
      correr([{ instrumento: instr('T'), velas, senal: enIndice(senalEn(velas, 0, { stop: 95, objetivo: 110 })) }])

    // sin tocar +1R: sale al cierre del día 15 (2025-03-18)
    const sin = run(armar())
    expect(sin.operaciones).toHaveLength(1)
    const op15 = sin.operaciones[0]
    expect(op15?.llenado).toBe('2025-03-03T21:00:00Z')
    expect(op15?.salida).toBe('2025-03-18T21:00:00Z')
    expect(op15?.exit_reason).toBe('t15')
    expect(op15?.precioSalida).toBeCloseTo(100.5, 6)

    // tocó +1R antes: sigue abierta y sale el día 25 (2025-03-28)
    const con = run(armar(vela('2025-03-05', 100, 105.5, 98, 101)))
    const op25 = con.operaciones[0]
    expect(op25?.salida).toBe('2025-03-28T21:00:00Z')
    expect(op25?.exit_reason).toBe('t25')
    expect(op25?.precioSalida).toBeCloseTo(100.5, 6)

    // E3 en 4 h con salidaMaxVelas 15: sale al cierre de su vela 15 (la de llenado es la 1)
    const v4h: Vela[] = [{ ...plana('2025-03-02', '21') }]
    for (const f of habiles('2025-03-03', '2025-03-07'))
      for (const h of ['01', '05', '09', '13', '17', '21']) v4h.push({ ...vela(f, 100, 101, 99, 100.5, h), cierreDiario: h === '21' })
    const e3 = correr([
      {
        instrumento: instr('T'),
        velas: v4h,
        senal: enIndice(senalEn(v4h, 0, { estrategia: 'E3', salidaEma50: false, salidaMaxVelas: 15, objetivo: 1000 })),
      },
    ])
    const opE3 = e3.operaciones[0]
    expect(opE3?.exit_reason).toBe('t15v')
    expect(opE3?.llenado).toBe((v4h[1] as Vela).tiempoCierreUtc)
    expect(opE3?.salida).toBe((v4h[15] as Vela).tiempoCierreUtc)
    expect(opE3?.precioSalida).toBeCloseTo(100.5, 6)

    // sin salida al acabar las velas: queda en abiertas, no en las cerradas
    const corta = armar().slice(0, 4)
    const abierta = run(corta)
    expect(abierta.operaciones).toHaveLength(0)
    expect(abierta.abiertas).toHaveLength(1)
    expect(abierta.abiertas[0]?.activo).toBe('T')
  })

  it('C27 · exit_reason de Spec §7.5 tras la gestión', () => {
    const velas = [
      vela('2024-03-01', 99, 99.6, 98.6, 99),
      vela('2024-03-04', 99.5, 101, 99, 100.5),
      vela('2024-03-05', 100, 106, 100.5, 105.5),
      vela('2024-03-06', 105, 105.5, 99, 101),
      vela('2024-03-07', 101, 101.5, 94, 94.5),
    ]
    const run = (varianteGestion: 'sin_be' | 'be_1r' | 'trailing_2atr_tras_1r') =>
      correr(
        [
          {
            instrumento: instr('T'),
            velas,
            senal: enIndice(senalEn(velas, 0, { stop: 95, objetivo: 110 })),
            atr14: velas.map(() => 1),
          },
        ],
        { varianteGestion },
      ).operaciones[0]
    const be = run('be_1r')
    expect(be?.exit_reason).toBe('be')
    expect(be?.precioSalida).toBeCloseTo(100, 6)
    const trail = run('trailing_2atr_tras_1r')
    expect(trail?.exit_reason).toBe('trail')
    expect(trail?.precioSalida).toBeCloseTo(103.5, 6)
    const stop = run('sin_be')
    expect(stop?.exit_reason).toBe('stop')
    expect(stop?.precioSalida).toBeCloseTo(95, 6)
  })

  it('C28 · calendario único ordenado por hora UTC', () => {
    const cluster = { clusters: { largo: ['anti_usd'], corto: [] as string[] }, usd: { largo: 'contra' as const, corto: 'favor' as const } }
    const par = (id: string, extra: Partial<Instrumento>, hora: string) => {
      const velas = [vela('2025-01-15', 99, 99.6, 98.6, 99, hora), vela('2025-01-16', 99.5, 101, 99, 100.5, hora)]
      return { instrumento: instr(id, extra), velas, senal: enIndice(senalEn(velas, 0)) }
    }
    const spx = (hora: string) => par('spx', { clase: 'indice', ...cluster }, hora)
    const oro = (hora: string) => par('xauusd', { clase: 'oro', ...cluster }, hora)
    const rechazos = (r: ReturnType<typeof simular>) => r.rechazadas.map((x) => `${x.activo}:${x.motivo}`)

    // S&P cierra 21:00 y oro 22:00: entra S&P y el oro queda rechazado
    const a = correr([oro('22'), spx('21')])
    expect(colocadas(a)).toEqual(['spx'])
    expect(rechazos(a)).toEqual(['xauusd:cluster_anti_usd'])
    // con las horas invertidas, al revés
    const b = correr([spx('22'), oro('21')])
    expect(colocadas(b)).toEqual(['xauusd'])
    expect(rechazos(b)).toEqual(['spx:cluster_anti_usd'])

    // misma hora: entradas por id ascendente, sin importar el orden del arreglo
    const c = correr([par('beta', { clase: 'forex', ...cluster }, '21'), par('alfa', { clase: 'forex', ...cluster }, '21')])
    expect(colocadas(c)).toEqual(['alfa'])
    expect(rechazos(c)).toEqual(['beta:cluster_anti_usd'])

    // misma hora: primero las salidas. `zeta` (id mayor) sale por stop en la vela que cierra a la misma hora en que
    // `alfa` emite su señal: si las entradas fueran primero, el clúster de `zeta` aún ocupado rechazaría a `alfa`
    const velasZeta = [
      vela('2025-01-13', 99, 99.6, 98.6, 99),
      vela('2025-01-14', 99.5, 101, 99, 100.5),
      vela('2025-01-15', 99, 99.5, 80, 85),
    ]
    const zeta = { instrumento: instr('zeta', { clase: 'forex', ...cluster }), velas: velasZeta, senal: enIndice(senalEn(velasZeta, 0)) }
    const d = correr([zeta, par('alfa', { clase: 'forex', ...cluster }, '21')])
    expect(d.operaciones.map((o) => o.activo)).toEqual(['zeta'])
    expect(d.operaciones[0]?.exit_reason).toBe('stop')
    expect(d.abiertas.map((x) => x.activo)).toEqual(['alfa'])
    expect(d.rechazadas).toHaveLength(0)
  })

  it('C13 · una señal con 0 pasos queda saltada y no genera operación (simulación)', () => {
    const velas = [vela('2025-03-03', 990, 995, 985, 990), vela('2025-03-04', 995, 1010, 990, 1005)]
    const r = correr([
      {
        instrumento: instr('T', { valorPorPaso: 0.1 }),
        velas,
        senal: enIndice(senalEn(velas, 0, { nivel: 1000, stop: 400, objetivo: 2000 })),
      },
    ])
    expect(r.operaciones).toHaveLength(0)
    expect(r.abiertas).toHaveLength(0)
    expect(r.saltadas.map((s) => s.motivo)).toEqual(['riesgo_fuera_de_rango'])
  })

  it('C14 · una señal con margen sobre 25 % queda saltada con motivo margen (simulación)', () => {
    const r = correr([
      { instrumento: instr('T', { valorPorPaso: 0.01, margenPct: 20 }), velas: velasC24, senal: enIndice(senalC24()) },
    ])
    expect(r.operaciones).toHaveLength(0)
    expect(r.saltadas.map((s) => s.motivo)).toEqual(['margen'])
  })

  it('C23 · un corto en un activo sin permiteCorto no coloca orden (simulación)', () => {
    const velas = [vela('2025-03-03', 99, 99.6, 98.6, 99), vela('2025-03-04', 99.5, 101, 49, 60)]
    const btc = instr('btcusdt', { permiteCorto: false })
    const r = correr([{ instrumento: btc, velas, senal: enIndice(senalEn(velas, 0, { direccion: 'corto', nivel: 95, stop: 105, objetivo: 70 })) }])
    expect(colocadas(r)).toEqual([])
    expect(r.rechazadas.map((x) => x.motivo)).toEqual(['sin_corto'])
  })
})
