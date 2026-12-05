import { describe, expect, it } from 'vitest'
import { evaluarPortafolio } from './portafolio.ts'
import type { Instrumento } from './tipos.ts'

// RF-05 · C19 a C23 (RN-04, RN-14).
// Contrato de la API que fija este test (la spec no nombra la función):
//   evaluarPortafolio({ capital, posiciones, nueva, riesgoMaxFinDeSemanaPct? }): { ok: true } | { ok: false; motivo: string }
//   posiciones y nueva: { instrumento: Instrumento; direccion: 'largo' | 'corto'; riesgoPct: number; nocional: number }
//   riesgoPct en % del capital (1 = 1 %), con el stop actual (BE = 0) en las abiertas y el riesgo real en la nueva.
//   Orden de comprobaciones (S11): sin_corto, max_posiciones, cluster_<nombre>, riesgo_abierto, riesgo_usd, nocional,
//   margen_portafolio. `riesgoMaxFinDeSemanaPct` es opcional: sin él no se comprueba el 2 % de RF-07.
const base = (id: string, extra: Partial<Instrumento> = {}): Instrumento => ({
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
// Clústeres y dirección USD de S9 y S11
const spx = base('spx', { clase: 'indice', clusters: { largo: ['risk_on', 'anti_usd'], corto: ['risk_on'] }, usd: { largo: 'contra', corto: 'favor' } })
const ndx = base('ndx', { clase: 'indice', clusters: { largo: ['risk_on', 'anti_usd'], corto: ['risk_on'] }, usd: { largo: 'contra', corto: 'favor' } })
const eurusd = base('eurusd', { clase: 'forex', clusters: { largo: ['anti_usd'], corto: [] }, usd: { largo: 'contra', corto: 'favor' } })
const oro = base('xauusd', { clase: 'oro', clusters: { largo: ['anti_usd'], corto: [] }, usd: { largo: 'contra', corto: 'favor' } })

const pos = (instrumento: Instrumento, direccion: 'largo' | 'corto', riesgoPct: number, nocional = 100) => ({
  instrumento,
  direccion,
  riesgoPct,
  nocional,
})
const evaluar = (posiciones: ReturnType<typeof pos>[], nueva: ReturnType<typeof pos>) =>
  evaluarPortafolio({ capital: 5000, posiciones, nueva })

describe('RF-05 · portafolio', () => {
  it('C19 · máximo 3 posiciones', () => {
    const abiertas = ['a', 'b', 'c'].map((id) => pos(base(id), 'largo', 0))
    expect(evaluar(abiertas, pos(base('d'), 'largo', 1))).toEqual({ ok: false, motivo: 'max_posiciones' })
    // gemelo de presencia: con 2 abiertas, entra
    expect(evaluar(abiertas.slice(0, 2), pos(base('d'), 'largo', 1))).toEqual({ ok: true })
  })

  it('C20 · un clúster por dirección', () => {
    const abierta = [pos(spx, 'largo', 1)]
    expect(evaluar(abierta, pos(ndx, 'largo', 1))).toEqual({ ok: false, motivo: 'cluster_risk_on' })
    expect(evaluar(abierta, pos(eurusd, 'largo', 1))).toEqual({ ok: false, motivo: 'cluster_anti_usd' })
    expect(evaluar(abierta, pos(ndx, 'corto', 1))).toEqual({ ok: true })
    expect(evaluar(abierta, pos(eurusd, 'corto', 1))).toEqual({ ok: true })
    expect(evaluar([pos(eurusd, 'largo', 1)], pos(oro, 'largo', 1))).toEqual({ ok: false, motivo: 'cluster_anti_usd' })
  })

  it('C21 · riesgo abierto + nueva ≤ 3 %', () => {
    const a = base('a')
    const b = base('b')
    const nueva = pos(base('c'), 'largo', 0.9)
    expect(evaluar([pos(a, 'largo', 1.1), pos(b, 'largo', 1.0)], nueva)).toEqual({ ok: false, motivo: 'riesgo_abierto' })
    // una en BE (riesgo 0) y otra con 1 %: la misma señal entra
    expect(evaluar([pos(a, 'largo', 0), pos(b, 'largo', 1.0)], nueva)).toEqual({ ok: true })
  })

  it('C22 · USD neto, nocional y margen', () => {
    // riesgo neto a favor del USD: 1 % + 1 % + max(1 %, 0,9 %) = 3 % > 2 %
    const favor = [pos(eurusd, 'corto', 1), pos(oro, 'corto', 1)]
    expect(evaluar(favor, pos(ndx, 'corto', 0.9))).toEqual({ ok: false, motivo: 'riesgo_usd' })
    // nocional total 17.500 > 3 × 5.000 (margen usado 1.350 ≤ 1.500)
    const grande = [pos(base('a', { margenPct: 10 }), 'largo', 0, 12500)]
    expect(evaluar(grande, pos(base('b', { margenPct: 2 }), 'largo', 1, 5000))).toEqual({ ok: false, motivo: 'nocional' })
    // margen usado 1.650 > 30 % de 5.000 (nocional 14.500 ≤ 15.000)
    expect(evaluar(grande, pos(base('b', { margenPct: 20 }), 'largo', 1, 2000))).toEqual({
      ok: false,
      motivo: 'margen_portafolio',
    })
    // gemelo de presencia: nocional 2.000 con margen 2 % cabe
    expect(evaluar(grande, pos(base('b', { margenPct: 2 }), 'largo', 1, 2000))).toEqual({ ok: true })
  })

  it('C23 · BTC solo largos', () => {
    const btc = base('btcusdt', { permiteCorto: false })
    expect(evaluar([], pos(btc, 'corto', 1))).toEqual({ ok: false, motivo: 'sin_corto' })
    expect(evaluar([], pos(btc, 'largo', 1))).toEqual({ ok: true })
  })
})
