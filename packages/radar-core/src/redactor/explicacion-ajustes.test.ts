// RF-27 · C1 y C2 (tarea 152): lo que la Spec §4.6 respondió sobre el prompt v1. Datos inventados; sin red.
// Verde de entrada: la premisa se midió en la spec §2 (el código ya lo cumple); estos casos lo fijan.
import { describe, expect, it } from 'vitest'
import { PROMPT_EXPLICACION_V1, peticionClaude, validarExplicacion, type EntradaRedactor } from './explicacion.ts'

const ENTRADA: EntradaRedactor ={ entrada: 2002, stop: 1972, objetivo: 2062, pasos: 16, riesgo_real_pct: 0.96, margen_pct: 3.2032, direccion: 1 }
const SALIDA = {
  linea_1: 'Señal de compra con entrada en 2.002 (orden buy-stop).',
  linea_2: 'Stop en 1.972 y objetivo en 2.062.',
  linea_3: 'Tamaño de 16 pasos.',
  linea_4: 'Riesgo real de 0,96 % del capital.',
  linea_5: 'Margen usado de 3,2 % del capital.',
  incoherencias: [] as string[],
}

const claves = (v: unknown): string[] =>
  typeof v === 'object' && v !== null ? Object.entries(v).flatMap(([k, h]) => [k, ...claves(h)]) : []

describe('RF-27 · ajustes de la Tanda 3', () => {
  it('RF-27 · C1 · el prompt v1 dice las 5 líneas de §4.6 P1, sin fechas', () => {
    expect(PROMPT_EXPLICACION_V1.version).toBe(1)
    const system = PROMPT_EXPLICACION_V1.system
    const partes: [string, string[]][] = [
      ['linea_1:', ['compra', 'venta', 'precio de entrada', 'orden stop']],
      ['linea_2:', ['stop', 'objetivo']],
      ['linea_3:', ['pasos']],
      ['linea_4:', ['riesgo real', 'porcentaje del capital']],
      ['linea_5:', ['margen usado', 'porcentaje del capital']],
    ]
    let anterior = -1
    for (const [prefijo, textos] of partes) {
      const linea = system.split('\n').find((l) => l.startsWith(prefijo)) ?? ''
      expect(linea, prefijo).not.toBe('')
      const i = system.indexOf(`\n${linea}`)
      expect(i, prefijo).toBeGreaterThan(anterior)
      anterior = i
      for (const x of textos) expect(linea, prefijo).toContain(x)
    }
    expect(system).toContain('ni fechas, ni horas')
  })

  it('RF-27 · C2 · una fecha o una hora citadas se rechazan; sin caché', () => {
    expect(validarExplicacion(SALIDA, ENTRADA)).toEqual({ ok: true })
    expect(validarExplicacion({ ...SALIDA, linea_5: 'Vence el 04-03-2026.' }, ENTRADA)).toEqual({ ok: false, motivo: 'cifra_fuera_del_input', cifra: 4 })
    expect(validarExplicacion({ ...SALIDA, linea_5: 'Vence a las 21:40.' }, ENTRADA)).toEqual({ ok: false, motivo: 'cifra_fuera_del_input', cifra: 21 })
    const peticion = peticionClaude(PROMPT_EXPLICACION_V1, ENTRADA)
    expect(claves(peticion)).toContain('model')
    expect(claves(peticion)).not.toContain('cache_control')
    expect(typeof peticion.system).toBe('string')
  })
})
