import { describe, expect, it } from 'vitest'
import { simular } from './simular.ts'
import type { Instrumento, Senal, Vela } from './tipos.ts'
import { riesgoAbiertoCfd } from './vetos.ts'

// RF-07 · C7 a C11 (los frenos dentro de la simulación). El contrato de `simular` está descrito en fills.test.ts;
// `abiertas[]` trae además `riesgo_usd` (1R en USD con el stop de salida inicial) y `rechazadas[].motivo` lleva
// `veto_macro`, `viernes` o `fin_de_semana_riesgo`.
// «Instrumento de prueba» y «señal de prueba» de la spec: valor por paso 1, margen 5 %, costos y tasas 0, sin clúster;
// señal larga con nivel 100, stop 85 y objetivo 130 (3 pasos, riesgo 45 USD = 0,9 %); vela de llenado 99,5/101/99/100,5.
const vela = (fecha: string, hora = '20', o = 99.5, h = 101, l = 99, c = 100.5): Vela => ({
  tiempoCierreUtc: `${fecha}T${hora}:00:00Z`,
  open: o,
  high: h,
  low: l,
  close: c,
  cierreDiario: true,
})
const instr = (id: string, clase: Instrumento['clase']): Instrumento => ({
  id,
  clase,
  permiteCorto: true,
  valorPorPaso: 1,
  costo: { valor: 0, unidad: 'pt' },
  tasaLargo: 0,
  tasaCorto: 0,
  margenPct: 5,
  clusters: { largo: [], corto: [] },
  usd: { largo: null, corto: null },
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
// una o varias señales por activo, cada una en su índice
const enIndices = (ss: Senal[]) => (cerradas: readonly Vela[]): Senal | null => ss.find((s) => s.indice === cerradas.length - 1) ?? null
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
const motivos = (r: ReturnType<typeof simular>): string[] => r.rechazadas.map((x) => x.motivo)

describe('RF-07 · frenos en la simulación', () => {
  it('C7 · la señal del día previo a FOMC no entra', () => {
    const velas = [vela('2024-03-19', '20', 99, 99.6, 98.6, 99), vela('2024-03-20', '20')]
    const activos = (): Config['activos'] => [
      { instrumento: instr('T', 'indice'), velas, senal: enIndices([senalEn(velas, 0)]) },
    ]
    const eventosMacro = [{ fechaUtc: '2024-03-20', evento: 'fomc' }]
    const con = correr(activos(), { vetoMacro: true, eventosMacro })
    expect(colocadas(con)).toEqual([])
    expect(motivos(con)).toEqual(['veto_macro'])
    for (const extra of [{ vetoMacro: false, eventosMacro }, { vetoMacro: true, eventosMacro: [] }]) {
      const sin = correr(activos(), extra)
      const op = sin.operaciones[0] ?? sin.abiertas[0]
      expect(op?.llenado).toBe('2024-03-20T20:00:00Z')
      expect(op?.precioLlenado).toBeCloseTo(100, 6)
      expect(motivos(sin)).toEqual([])
    }
  })

  it('C9 · sin llenados el viernes en índices y oro', () => {
    const velas = [vela('2024-03-07', '21', 99, 99.6, 98.6, 99), vela('2024-03-08', '21')]
    const por = (clase: Instrumento['clase']) =>
      correr([{ instrumento: instr('T', clase), velas, senal: enIndices([senalEn(velas, 0)]) }])
    const indice = por('indice')
    expect(colocadas(indice)).toEqual([])
    expect(motivos(indice)).toEqual(['viernes'])
    const forex = por('forex')
    const op = forex.operaciones[0] ?? forex.abiertas[0]
    expect(op?.llenado).toBe('2024-03-08T21:00:00Z')
    expect(op?.precioLlenado).toBeCloseTo(100, 6)
  })

  // A (indice) con 1 % abierto desde el jueves 2024-02-29; B (forex) señal el martes; C (indice) y D (cripto) el miércoles
  const FECHAS = ['2024-02-28', '2024-02-29', '2024-03-01', '2024-03-04', '2024-03-05', '2024-03-06', '2024-03-07']
  const plana = (): Vela[] => FECHAS.map((f) => vela(f, '21'))
  function escenarioC10(velasA: Vela[], varianteGestion: Config['varianteGestion']) {
    const a = { instrumento: instr('A', 'indice'), velas: velasA, senal: enIndices([senalEn(velasA, 0, { stop: 90 })]) }
    const b = { instrumento: instr('B', 'forex'), velas: plana(), senal: enIndices([senalEn(plana(), 4)]) }
    const c = { instrumento: instr('C', 'indice'), velas: plana(), senal: enIndices([senalEn(plana(), 5)]) }
    const d = { instrumento: instr('D', 'cripto'), velas: plana(), senal: enIndices([senalEn(plana(), 5)]) }
    return correr([d, c, b, a], varianteGestion === undefined ? {} : { varianteGestion })
  }

  it('C10 · riesgo abierto en CFD hasta 2 %', () => {
    const r = escenarioC10(plana(), undefined)
    // CFD 1 % (A) + 0,9 % (B) = 1,9 %: B entra; con C serían 2,8 % > 2 %: C rechazada; D (cripto) entra
    expect(colocadas(r)).toEqual(['A', 'B', 'D'])
    expect(r.rechazadas.map((x) => `${x.activo}:${x.motivo}`)).toEqual(['C:fin_de_semana_riesgo'])
    expect(r.abiertas.find((x) => x.activo === 'A')?.llenado).toBe('2024-02-29T21:00:00Z')
    expect(r.abiertas.find((x) => x.activo === 'A')?.riesgo_usd).toBeCloseTo(50, 6)

    // con el stop de A en BE (riesgo actual 0), B y C se colocan (0,9 % + 0,9 % = 1,8 %)
    const velasA = plana().map((x, k) => (k === 2 ? vela(FECHAS[2] as string, '21', 101, 111, 100.5, 110) : k >= 3 ? vela(FECHAS[k] as string, '21', 105, 106, 101, 105) : x))
    const be = escenarioC10(velasA, 'be_1r')
    const puestas = colocadas(be)
    expect(puestas).toContain('A')
    expect(puestas).toContain('B')
    expect(puestas).toContain('C')
    expect(be.rechazadas.filter((x) => x.motivo === 'fin_de_semana_riesgo')).toHaveLength(0)
  })

  it('C11 · el viernes al cierre nunca supera 2 %', () => {
    const FECHAS_11 = ['2024-03-04', '2024-03-05', '2024-03-06', '2024-03-07', '2024-03-08', '2024-03-11']
    const clases: [string, Instrumento['clase']][] = [['A', 'indice'], ['B', 'forex'], ['C', 'indice'], ['D', 'cripto']]
    const claseDe = Object.fromEntries(clases)
    const hasta = (n: number) =>
      correr(
        clases.map(([id, clase]) => {
          const velas = FECHAS_11.slice(0, n).map((f) => vela(f, '21'))
          return { instrumento: instr(id, clase), velas, senal: enIndices([0, 1, 2, 3, 4].map((k) => senalEn(FECHAS_11.map((f) => vela(f, '21')), k))) }
        }),
      )
    // tras el cierre de cada vela (en particular la del viernes, la quinta) el riesgo abierto en CFD es ≤ 2 %
    for (let n = 1; n <= FECHAS_11.length; n++) {
      const r = hasta(n)
      const cfd = riesgoAbiertoCfd(r.abiertas.map((x) => ({ clase: claseDe[x.activo] as Instrumento['clase'], riesgoPct: (x.riesgo_usd / 5000) * 100 })))
      expect(cfd, `tras la vela ${n}`).toBeLessThanOrEqual(2 + 1e-9)
    }
    const completa = hasta(FECHAS_11.length)
    expect(motivos(completa)).toContain('fin_de_semana_riesgo')
    expect(motivos(completa)).toContain('viernes')
  })
})

describe('#31 · viernes en índices, oro y plata', () => {
  const primera = (r: ReturnType<typeof simular>) => r.operaciones[0] ?? r.abiertas[0]
  const velaSenal = (fecha: string, hora = '21') => vela(fecha, hora, 99, 99.6, 98.6, 99)
  const unico = (clase: Instrumento['clase'], velas: Vela[], extra: Partial<Config> = {}) =>
    correr([{ instrumento: instr('T', clase), velas, senal: enIndices([senalEn(velas, 0)]) }], extra)

  it('C2 · la señal del viernes se llena el lunes', () => {
    const velas = [velaSenal('2024-03-08'), vela('2024-03-11', '21')]
    for (const clase of ['indice', 'oro', 'plata', 'forex'] as const) {
      const r = unico(clase, velas)
      const op = primera(r)
      expect(r.operaciones.length + r.abiertas.length, clase).toBe(1)
      expect(op?.llenado, clase).toBe('2024-03-11T21:00:00Z')
      expect(op?.precioLlenado, clase).toBeCloseTo(100, 6)
      expect(r.rechazadas, clase).toEqual([])
    }
  })

  it('C3 · la orden del viernes vence al cierre del lunes', () => {
    const velas = [velaSenal('2024-03-08'), vela('2024-03-11', '21', 99.2, 99.8, 99, 99.5), vela('2024-03-12', '21')]
    const r = unico('indice', velas)
    expect(r.operaciones).toEqual([])
    expect(r.abiertas).toEqual([])
    expect(r.rechazadas).toEqual([{ activo: 'T', tiempoCierreUtc: '2024-03-11T21:00:00Z', motivo: 'orden_vencida' }])
  })

  it('C4 · la señal del jueves no se coloca', () => {
    for (const clase of ['indice', 'oro', 'plata'] as const) {
      const velasA = [velaSenal('2024-03-07'), vela('2024-03-08', '21')]
      const velasB = [velaSenal('2024-03-07'), vela('2024-03-08', '21')]
      const r = correr(
        [
          { instrumento: instr('A', clase), velas: velasA, senal: enIndices([senalEn(velasA, 0)]) },
          { instrumento: instr('B', 'forex'), velas: velasB, senal: enIndices([senalEn(velasB, 0)]) },
        ],
        { riesgoMaxFinDeSemanaPct: 1.5 },
      )
      expect(r.rechazadas, clase).toEqual([{ activo: 'A', tiempoCierreUtc: '2024-03-07T21:00:00Z', motivo: 'viernes' }])
      expect(colocadas(r), clase).toEqual(['B'])
      const b = r.operaciones.find((o) => o.activo === 'B') ?? r.abiertas.find((o) => o.activo === 'B')
      expect(b?.llenado, clase).toBe('2024-03-08T21:00:00Z')
      expect(b?.precioLlenado, clase).toBeCloseTo(100, 6)
    }
  })

  it('C5 · el freno mira la vela de llenado', () => {
    // (a) jueves y lunes: el viernes no está entre las velas, la orden se llena el lunes
    const a = unico('indice', [velaSenal('2024-03-28'), vela('2024-04-01', '21')])
    expect(primera(a)?.llenado).toBe('2024-04-01T21:00:00Z')
    expect(primera(a)?.precioLlenado).toBeCloseTo(100, 6)
    expect(a.rechazadas).toEqual([])
    // (b) 4h con la vela de llenado en viernes: no se coloca
    const b = unico('indice', [velaSenal('2024-03-08', '08'), vela('2024-03-08', '12')])
    expect(colocadas(b)).toEqual([])
    expect(b.rechazadas).toEqual([{ activo: 'T', tiempoCierreUtc: '2024-03-08T08:00:00Z', motivo: 'viernes' }])
    // (c) 4h jueves: se llena
    const c = unico('indice', [velaSenal('2024-03-07', '12'), vela('2024-03-07', '16')])
    expect(primera(c)?.llenado).toBe('2024-03-07T16:00:00Z')
    expect(primera(c)?.precioLlenado).toBeCloseTo(100, 6)
    expect(c.rechazadas).toEqual([])
  })

  it('C6 · la orden del viernes cuenta en el 2 % del fin de semana', () => {
    const escenario = (riesgoMaxFinDeSemanaPct: number) => {
      const velasA = [velaSenal('2024-03-08'), vela('2024-03-11', '21')]
      const velasB = [velaSenal('2024-03-08'), vela('2024-03-11', '21')]
      return correr(
        [
          { instrumento: instr('A', 'indice'), velas: velasA, senal: enIndices([senalEn(velasA, 0)]) },
          { instrumento: instr('B', 'oro'), velas: velasB, senal: enIndices([senalEn(velasB, 0)]) },
        ],
        { riesgoMaxFinDeSemanaPct },
      )
    }
    const estrecho = escenario(1.5)
    const a = estrecho.operaciones.find((o) => o.activo === 'A') ?? estrecho.abiertas.find((o) => o.activo === 'A')
    expect(a?.llenado).toBe('2024-03-11T21:00:00Z')
    expect(a?.precioLlenado).toBeCloseTo(100, 6)
    expect(estrecho.rechazadas).toEqual([{ activo: 'B', tiempoCierreUtc: '2024-03-08T21:00:00Z', motivo: 'fin_de_semana_riesgo' }])
    const ancho = escenario(2)
    expect(colocadas(ancho)).toEqual(['A', 'B'])
    for (const o of [...ancho.operaciones, ...ancho.abiertas]) expect(o.llenado).toBe('2024-03-11T21:00:00Z')
    expect(ancho.rechazadas).toEqual([])
  })
})
