import { describe, expect, it } from 'vitest'
import { llenarOrdenStop, resolverSalida } from './fills.ts'
import { simular } from './simular.ts'
import type { Instrumento, Senal, Vela } from './tipos.ts'

// RF-05 · C1 a C7 (llenados y recorrido O→H→L→C).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   Tramo = 0 | 1 | 2 | 3   (0 = el open mismo (gap), 1 = O→H, 2 = H→L, 3 = L→C)
//   llenarOrdenStop(direccion, nivel, vela): { precio: number; tramo: Tramo } | null
//       orden stop de entrada (buy-stop en largo, sell-stop en corto) válida solo durante `vela`; al nivel, o al
//       open si el open ya pasó el nivel (tramo 0); sin toque: null
//   resolverSalida(direccion, stop, objetivo, vela, desdeTramo): { precio; motivo: 'stop' | 'objetivo'; tramo } | null
//       primer tramo (desde `desdeTramo`, inclusive) que cruza el stop o el objetivo; con gap al open: stop al open,
//       objetivo al nivel (S3). Tras un llenado en el tramo t se mira desde t + 1 (en un gap, desde 1).
//   simular(config): { operaciones, abiertas, saltadas, rechazadas } con
//       config = { capitalInicial, activos: [{ instrumento, velas, senal: (velasCerradas) => Senal | null, ema50?, atr14? }],
//                  varianteGestion?, vetoMacro, eventosMacro, horasPreviasVeto, riesgoMaxFinDeSemanaPct }
//       operaciones[]: { activo, llenado, salida, precioLlenado, precioSalida, exit_reason, motivo, pasos, resultado_usd,
//                        costos_usd, financiacion_usd, riesgo_usd, r_neto }
//       rechazadas[]:  { activo, tiempoCierreUtc, motivo } (tiempoCierreUtc = la vela donde se decidió: la de la señal,
//                        o la de i+1 si la orden vence)
const vela = (fecha: string, o: number, h: number, l: number, c: number, hora = '21'): Vela => ({
  tiempoCierreUtc: `${fecha}T${hora}:00:00Z`,
  open: o,
  high: h,
  low: l,
  close: c,
  cierreDiario: true,
})
const instr = (): Instrumento => ({
  id: 'T',
  clase: 'cripto',
  permiteCorto: true,
  valorPorPaso: 1,
  costo: { valor: 0, unidad: 'pt' },
  tasaLargo: 0,
  tasaCorto: 0,
  margenPct: 5,
  clusters: { largo: [], corto: [] },
  usd: { largo: null, corto: null },
})
const senalEn = (velas: Vela[], indice: number, o: Partial<Senal>): Senal => ({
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
function correr(velas: Vela[], s: Senal) {
  return simular({
    capitalInicial: 5000,
    activos: [{ instrumento: instr(), velas, senal: (cerradas) => (cerradas.length - 1 === s.indice ? s : null) }],
    vetoMacro: false,
    eventosMacro: [],
    horasPreviasVeto: 24,
    riesgoMaxFinDeSemanaPct: 2,
  })
}

describe('RF-05 · llenados', () => {
  it('C1 · buy-stop tocado se llena al nivel', () => {
    const v = vela('2024-03-05', 99.5, 101, 99, 100.5)
    const r = llenarOrdenStop('largo', 100, v)
    expect(r?.precio).toBeCloseTo(100, 6)
    expect(r?.tramo).toBe(1)
    // extremo a extremo: el llenado lleva el tiempoCierreUtc de la vela i+1
    const velas = [vela('2024-03-04', 99, 99.6, 98.6, 99), v]
    const res = correr(velas, senalEn(velas, 0, {}))
    expect(res.operaciones.length + res.abiertas.length).toBe(1)
    const op = res.operaciones[0] ?? res.abiertas[0]
    expect(op?.llenado).toBe('2024-03-05T21:00:00Z')
    expect(op?.precioLlenado).toBeCloseTo(100, 6)
  })

  it('C2 · gap llena al open', () => {
    const larga = llenarOrdenStop('largo', 100, vela('2024-03-05', 100.8, 102, 100.2, 101.5))
    expect(larga?.precio).toBeCloseTo(100.8, 6)
    expect(larga?.tramo).toBe(0)
    const corta = llenarOrdenStop('corto', 50, vela('2024-03-05', 49.6, 49.9, 48, 48.5))
    expect(corta?.precio).toBeCloseTo(49.6, 6)
    expect(corta?.tramo).toBe(0)
  })

  it('C3 · orden válida una sola vela', () => {
    expect(llenarOrdenStop('largo', 100, vela('2024-03-05', 99, 99.9, 98.5, 99.5))).toBeNull()
    const velas = [
      vela('2024-03-04', 99, 99.6, 98.6, 99),
      vela('2024-03-05', 99, 99.9, 98.5, 99.5),
      vela('2024-03-06', 99.6, 105, 99, 104),
    ]
    const res = correr(velas, senalEn(velas, 0, {}))
    expect(res.operaciones).toHaveLength(0)
    expect(res.abiertas).toHaveLength(0)
    expect(res.rechazadas.map((r) => r.motivo)).toEqual(['orden_vencida'])
    expect(res.rechazadas[0]?.tiempoCierreUtc).toBe('2024-03-05T21:00:00Z')
  })
})

describe('RF-05 · salidas dentro de la vela', () => {
  it('C4 · misma vela larga: O→H→L→C da objetivo', () => {
    const r = resolverSalida('largo', 98, 104, vela('2024-03-05', 101, 104.5, 97.5, 99), 0)
    expect(r?.precio).toBeCloseTo(104, 6)
    expect(r?.motivo).toBe('objetivo')
    expect(r?.tramo).toBe(1)
  })

  it('C5 · misma vela corta: O→H→L→C da stop', () => {
    const r = resolverSalida('corto', 102, 96, vela('2024-03-05', 99, 102.5, 95.5, 97), 0)
    expect(r?.precio).toBeCloseTo(102, 6)
    expect(r?.motivo).toBe('stop')
    expect(r?.tramo).toBe(1)
  })

  it('C6 · gap en la salida', () => {
    const stop = resolverSalida('largo', 98, 104, vela('2024-03-05', 96.5, 97, 95, 96), 0)
    expect(stop?.precio).toBeCloseTo(96.5, 6)
    expect(stop?.motivo).toBe('stop')
    expect(stop?.tramo).toBe(0)
    const tp = resolverSalida('largo', 98, 104, vela('2024-03-05', 105, 106, 104.5, 105.5), 0)
    expect(tp?.precio).toBeCloseTo(104, 6)
    expect(tp?.motivo).toBe('objetivo')
    // extremo a extremo: R real con 96,5 (RN-32) y objetivo al nivel (S3)
    const base = [vela('2024-03-04', 99, 99.6, 98.6, 99), vela('2024-03-05', 99.5, 101, 99, 100.5)]
    const conStop = [...base, vela('2024-03-06', 96.5, 97, 95, 96)]
    const rs = correr(conStop, senalEn(conStop, 0, { stop: 98, objetivo: 104 }))
    const opS = rs.operaciones[0]
    expect(opS?.exit_reason).toBe('stop')
    expect(opS?.precioSalida).toBeCloseTo(96.5, 6)
    expect(opS?.pasos).toBe(25)
    expect(opS?.r_neto).toBeCloseTo(-1.75, 6)
    const conTp = [...base, vela('2024-03-06', 105, 106, 104.5, 105.5)]
    const rt = correr(conTp, senalEn(conTp, 0, { stop: 98, objetivo: 104 }))
    const opT = rt.operaciones[0]
    expect(opT?.exit_reason).toBe('tp')
    expect(opT?.precioSalida).toBeCloseTo(104, 6)
    expect(opT?.r_neto).toBeCloseTo(2, 6)
  })

  it('C7 · salida en la vela del llenado', () => {
    // larga: se llena en O→H y sale en H→L
    const vl = vela('2024-03-05', 99.5, 101, 97.5, 98.5)
    const fl = llenarOrdenStop('largo', 100, vl)
    expect(fl?.precio).toBeCloseTo(100, 6)
    expect(fl?.tramo).toBe(1)
    const sl = resolverSalida('largo', 98, 104, vl, 2)
    expect(sl?.precio).toBeCloseTo(98, 6)
    expect(sl?.motivo).toBe('stop')
    // corta: se llena en H→L y sale en L→C
    const vc = vela('2024-03-05', 50.2, 50.4, 49.5, 51.2)
    const fc = llenarOrdenStop('corto', 50, vc)
    expect(fc?.precio).toBeCloseTo(50, 6)
    expect(fc?.tramo).toBe(2)
    const sc = resolverSalida('corto', 51, 48, vc, 3)
    expect(sc?.precio).toBeCloseTo(51, 6)
    expect(sc?.motivo).toBe('stop')
    expect(sc?.tramo).toBe(3)
    // extremo a extremo: llenado y salida con el mismo tiempoCierreUtc
    const velasL = [vela('2024-03-04', 99, 99.6, 98.6, 99), vl]
    const rl = correr(velasL, senalEn(velasL, 0, { stop: 98, objetivo: 104 }))
    const opL = rl.operaciones[0]
    expect(opL?.llenado).toBe('2024-03-05T21:00:00Z')
    expect(opL?.salida).toBe('2024-03-05T21:00:00Z')
    expect(opL?.precioLlenado).toBeCloseTo(100, 6)
    expect(opL?.precioSalida).toBeCloseTo(98, 6)
    expect(opL?.exit_reason).toBe('stop')
    const velasC = [vela('2024-03-04', 51, 51.5, 50.5, 51), vc]
    const rc = correr(velasC, senalEn(velasC, 0, { direccion: 'corto', nivel: 50, stop: 51, objetivo: 48 }))
    const opC = rc.operaciones[0]
    expect(opC?.llenado).toBe('2024-03-05T21:00:00Z')
    expect(opC?.salida).toBe('2024-03-05T21:00:00Z')
    expect(opC?.precioLlenado).toBeCloseTo(50, 6)
    expect(opC?.precioSalida).toBeCloseTo(51, 6)
    expect(opC?.exit_reason).toBe('stop')
  })
})
