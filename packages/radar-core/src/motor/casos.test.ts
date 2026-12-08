import { describe, expect, it, vi } from 'vitest'
import e1Json from '../../fixtures/casos/e1.json'
import e2Json from '../../fixtures/casos/e2.json'
import e3Json from '../../fixtures/casos/e3.json'
import { simular } from './simular.ts'
import type { Instrumento, Senal, Vela } from './tipos.ts'

// RF-05 · C29 y C30 (casos construidos con resultado conocido, sin mirar el futuro) con los frenos de RF-07 (C12 de RF-07).
// Contrato del fixture `fixtures/casos/e1.json|e2.json|e3.json` (la spec no fija los nombres de los campos):
//   { "estrategia": "E1" | "E2" | "E3", "casos": Caso[] }   (también se acepta el arreglo de casos a secas)
//   Caso = { nombre: string; tipo: 'gap' | 'misma_vela' | 'financiacion_triple' | 'saltado_por_tamano' | 'salida_por_tiempo';
//            instrumento: Instrumento (los campos de tipos.ts); capitalInicial: number; velas: Vela[]; senal: Senal;
//            esperado: { saltada: <motivo> } | { llenado; precioLlenado; salida; precioSalida; exit_reason; r_neto } }
//   `llenado` y `salida` son tiempoCierreUtc de las velas; la gestión es `sin_be` y no hay serie ema50.
interface Caso {
  nombre: string
  tipo: string
  instrumento: Instrumento
  capitalInicial: number
  velas: Vela[]
  senal: Senal
  esperado: { saltada: string } | { llenado: string; precioLlenado: number; salida: string; precioSalida: number; exit_reason: string; r_neto: number }
}
interface Archivo {
  estrategia: string
  casos: Caso[]
}
const casosDe = (json: unknown, estrategia: string): Archivo => {
  const j = json as Caso[] | Archivo
  return Array.isArray(j) ? { estrategia, casos: j } : j
}
const ARCHIVOS: [string, Archivo][] = [
  ['e1', casosDe(e1Json, 'E1')],
  ['e2', casosDe(e2Json, 'E2')],
  ['e3', casosDe(e3Json, 'E3')],
]
const TIPOS = ['gap', 'misma_vela', 'financiacion_triple', 'saltado_por_tamano', 'salida_por_tiempo']
const esViernes = (iso: string): boolean => new Date(iso).getUTCDay() === 5

type Config = Parameters<typeof simular>[0]
function correr(c: Caso, velas: Vela[], senal: (cerradas: readonly Vela[]) => Senal | null) {
  const cfg: Config = {
    capitalInicial: c.capitalInicial,
    activos: [{ instrumento: c.instrumento, velas, senal }],
    // los frenos de RF-07 enganchados no cambian ningún caso (RF-07 C12)
    vetoMacro: true,
    eventosMacro: [],
    horasPreviasVeto: 24,
    riesgoMaxFinDeSemanaPct: 2,
  }
  return simular(cfg)
}
const enIndice = (s: Senal) => (cerradas: readonly Vela[]): Senal | null => (cerradas.length - 1 === s.indice ? s : null)

describe('RF-05 · casos construidos', () => {
  it('C29 · casos construidos con resultado conocido', () => {
    for (const [nombre, archivo] of ARCHIVOS) {
      const { casos } = archivo
      expect(casos.length, `${nombre}: al menos 5 casos`).toBeGreaterThanOrEqual(5)
      const tipos = new Set(casos.map((c) => c.tipo))
      for (const tipo of TIPOS) expect(tipos.has(tipo), `${nombre}: falta el tipo ${tipo}`).toBe(true)
      for (const c of casos) {
        const id = `${nombre} · ${c.nombre}`
        // forma de la señal de RF-09
        expect(c.senal.salidaEma50, `${id}: salidaEma50`).toBe(archivo.estrategia !== 'E3')
        if (archivo.estrategia === 'E3') expect(c.senal.salidaMaxVelas, `${id}: salidaMaxVelas`).toBe(15)
        // ninguna vela de señal ni de llenado de índice u oro cae en viernes UTC
        if (c.instrumento.clase === 'indice' || c.instrumento.clase === 'oro') {
          const senal = c.velas[c.senal.indice] as Vela
          const llenado = c.velas[c.senal.indice + 1] as Vela
          expect(esViernes(senal.tiempoCierreUtc), `${id}: señal en viernes`).toBe(false)
          expect(esViernes(llenado.tiempoCierreUtc), `${id}: llenado en viernes`).toBe(false)
        }
        // el resultado coincide con lo escrito a mano
        const r = correr(c, c.velas, enIndice(c.senal))
        const e = c.esperado
        if ('saltada' in e) {
          expect(r.operaciones, `${id}: sin operación`).toHaveLength(0)
          expect(r.abiertas, `${id}: sin abierta`).toHaveLength(0)
          expect([...r.saltadas, ...r.rechazadas].map((x) => x.motivo), `${id}: motivo`).toContain(e.saltada)
        } else {
          expect(r.operaciones, `${id}: una operación`).toHaveLength(1)
          const op = r.operaciones[0]
          expect(op?.llenado, `${id}: llenado`).toBe(e.llenado)
          expect(op?.salida, `${id}: salida`).toBe(e.salida)
          expect(op?.precioLlenado, `${id}: precioLlenado`).toBeCloseTo(e.precioLlenado, 6)
          expect(op?.precioSalida, `${id}: precioSalida`).toBeCloseTo(e.precioSalida, 6)
          expect(op?.exit_reason, `${id}: exit_reason`).toBe(e.exit_reason)
          expect(op?.r_neto, `${id}: r_neto`).toBeCloseTo(e.r_neto, 6)
        }
      }
    }
  })

  it('C30 · sin mirar el futuro', () => {
    let corridos = 0
    for (const [nombre, archivo] of ARCHIVOS) {
      for (const c of archivo.casos) {
        if ('saltada' in c.esperado) continue
        const id = `${nombre} · ${c.nombre}`
        const f = c.senal.indice + 1 // vela del llenado
        const doble = (c.velas[f] as Vela).close * 2

        const espiaOriginal = vi.fn(enIndice(c.senal))
        const original = correr(c, c.velas, espiaOriginal)
        const futuroCambiado = c.velas.map((v, k) => (k > f ? { ...v, open: doble, high: doble, low: doble, close: doble } : v))
        const espiaCambiado = vi.fn(enIndice(c.senal))
        const cambiado = correr(c, futuroCambiado, espiaCambiado)

        const llenadoOriginal = original.operaciones[0] ?? original.abiertas[0]
        const llenadoCambiado = cambiado.operaciones[0] ?? cambiado.abiertas[0]
        expect(llenadoCambiado?.llenado, `${id}: fecha de llenado`).toBe(llenadoOriginal?.llenado)
        expect(llenadoCambiado?.precioLlenado, `${id}: precio de llenado`).toBe(llenadoOriginal?.precioLlenado)
        const senales = (e: typeof espiaOriginal) => e.mock.results.map((x) => x.value as Senal | null).filter((x) => x !== null)
        expect(senales(espiaCambiado), `${id}: señal`).toEqual(senales(espiaOriginal))
        expect(senales(espiaOriginal)).toHaveLength(1)

        // la función de señal solo recibió velas cerradas hasta la que se decide: de a una más por llamada
        for (const espia of [espiaOriginal, espiaCambiado]) {
          const llamadas = espia.mock.calls.map((x) => x[0] as readonly Vela[])
          expect(llamadas.length, `${id}: llamadas`).toBeGreaterThan(c.senal.indice)
          llamadas.forEach((velas, k) => {
            const ultima = velas[velas.length - 1] as Vela
            expect(velas.every((v) => v.tiempoCierreUtc <= ultima.tiempoCierreUtc), `${id}: vela futura en la llamada ${k}`).toBe(true)
            if (k > 0) expect(velas.length, `${id}: llamada ${k}`).toBe((llamadas[k - 1] as readonly Vela[]).length + 1)
          })
          // la llamada que decide la señal termina en la vela de la señal
          const decide = espia.mock.results.findIndex((x) => x.value !== null)
          expect((espia.mock.calls[decide]?.[0] as readonly Vela[]).length, `${id}: vela decidida`).toBe(c.senal.indice + 1)
        }
        corridos++
      }
    }
    expect(corridos).toBeGreaterThan(0)
  })
})
