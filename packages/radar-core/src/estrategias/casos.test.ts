import { describe, expect, it } from 'vitest'
import { e1 } from './e1.ts'
import { e2 } from './e2.ts'
import { e3 } from './e3.ts'
import e1Json from '../../fixtures/casos/e1.json'
import e2Json from '../../fixtures/casos/e2.json'
import e3Json from '../../fixtures/casos/e3.json'
import spxJson from '../../fixtures/indicadores/spx.json'

// RF-09 · C18 y C19: las velas de los casos construidos de RF-05 disparan la señal escrita a mano, y la señal no mira el futuro.
// Campos opcionales del caso que agrega RF-09: `timeframe` ('1d' por defecto), `velasDiarias` y `stopTopePct`
// (en el caso o dentro de `instrumento`; si no está, sin tope).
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

interface Caso {
  nombre: string
  tipo: string
  instrumento: { id: string; stopTopePct?: number | null }
  velas: { tiempoCierreUtc: string; open: number; high: number; low: number; close: number; cierreDiario: boolean }[]
  senal: { indice: number; tiempoCierreUtc: string; direccion: string; nivel: number; stop: number; objetivo: number }
  timeframe?: '1d' | '4h'
  velasDiarias?: unknown[]
  stopTopePct?: number | null
}
interface Archivo {
  estrategia: string
  casos: Caso[]
}
const casosDe = (json: unknown, estrategia: string): Archivo => {
  const j = json as Caso[] | Archivo
  return Array.isArray(j) ? { estrategia, casos: j } : j
}
const ESTRATEGIAS: [string, Archivo, (...a: any[]) => any[]][] = [
  ['E1', casosDe(e1Json, 'E1'), e1 as any],
  ['E2', casosDe(e2Json, 'E2'), e2 as any],
  ['E3', casosDe(e3Json, 'E3'), e3 as any],
]

const llamar = (f: (...a: any[]) => any[], c: Caso, velas = c.velas): any[] => {
  const tope = c.stopTopePct ?? c.instrumento.stopTopePct ?? null
  return f(velas, P, { id: c.instrumento.id, stopTopePct: tope }, c.timeframe ?? '1d', c.velasDiarias)
}
const cerca = (a: number, b: number, tol: number): void => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol)

describe('RF-09 · casos construidos', () => {
  for (const [nombre, archivo, f] of ESTRATEGIAS) {
    it(`C18 · ${nombre} reproduce los casos construidos de RF-05`, () => {
      expect(archivo.casos.length).toBeGreaterThanOrEqual(5)
      for (const c of archivo.casos) {
        expect(c.senal.indice, `${c.nombre}: ≥ 200 velas antes de la señal`).toBeGreaterThanOrEqual(200)
        const s = llamar(f, c)
        expect(s.length, `${c.nombre}: devuelve señal`).toBeGreaterThan(0)
        const primera = s[0]
        expect(primera.indice, c.nombre).toBe(c.senal.indice)
        expect(primera.tiempoCierreUtc, c.nombre).toBe(c.senal.tiempoCierreUtc)
        expect(primera.direccion, c.nombre).toBe(c.senal.direccion)
        cerca(primera.nivel, c.senal.nivel, 1e-6)
        cerca(primera.stop, c.senal.stop, 1e-6)
        cerca(primera.objetivo, c.senal.objetivo, 1e-6)
      }
    })
  }

  it('C19 · sin mirar el futuro', () => {
    const spx = (spxJson as unknown as { velas: { t: string; open: number; high: number; low: number; close: number }[] }).velas.map((x) => ({
      tiempoCierreUtc: x.t,
      open: x.open,
      high: x.high,
      low: x.low,
      close: x.close,
      cierreDiario: true,
    }))
    const series: { nombre: string; f: (...a: any[]) => any[]; caso: Caso }[] = []
    for (const [nombre, archivo, f] of ESTRATEGIAS) {
      series.push({
        nombre: `${nombre} · spx`,
        f,
        caso: { nombre: 'spx', tipo: '', instrumento: { id: 'spx', stopTopePct: 2.5 }, velas: spx, senal: null as never },
      })
      for (const c of archivo.casos) series.push({ nombre: `${nombre} · ${c.nombre}`, f, caso: c })
    }
    expect(series.length).toBeGreaterThanOrEqual(3)
    for (const { nombre, f, caso } of series) {
      const velas = caso.velas
      const completa = llamar(f, caso)
      for (let k = 0; k < velas.length; k++) {
        const esperado = completa.filter((s) => s.indice <= k)
        expect(llamar(f, caso, velas.slice(0, k + 1)), `${nombre}: corte en ${k}`).toEqual(esperado)
        const futuroPlano = velas.map((v, i) =>
          i <= k ? v : { ...v, open: 50, high: 50, low: 50, close: 50 },
        )
        expect(llamar(f, caso, futuroPlano).filter((s) => s.indice <= k), `${nombre}: futuro cambiado tras ${k}`).toEqual(esperado)
      }
    }
  })
})
