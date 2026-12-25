// Tests de `excepciones.ts` (RN-44 · RN-25): la puerta abierta como lista (v1.2.8) y la forma vieja de un solo valor.
import { describe, expect, it } from 'vitest'
import { puertaAbierta, puertasAbiertas, refirmaDeclarada } from './excepciones.ts'

describe('excepciones · puerta abierta (RN-44)', () => {
  it('C1 · lista declarada: varias estrategias, sin repetidas', () => {
    const c = { excepciones: { puerta_abierta: { estrategias: ['E5', 'E2', 'E5'] } } }
    expect(puertasAbiertas(c)).toEqual(['E5', 'E2'])
    expect(puertaAbierta(c, 'E2')).toBe(true)
    expect(puertaAbierta(c, 'E1')).toBe(false)
  })
  it('C2 · forma vieja (v1.2.6): un solo valor, y se suma a la lista si vienen las dos', () => {
    expect(puertasAbiertas({ excepciones: { puerta_abierta: { estrategia: 'E5' } } })).toEqual(['E5'])
    expect(puertasAbiertas({ excepciones: { puerta_abierta: { estrategia: 'E5', estrategias: ['E2'] } } })).toEqual(['E5', 'E2'])
  })
  it('C3 · sin declaración, o mal formada, no hay puerta', () => {
    expect(puertasAbiertas({})).toEqual([])
    expect(puertasAbiertas({ excepciones: { puerta_abierta: { estrategias: 'E2' } } })).toEqual([])
    expect(puertasAbiertas({ excepciones: { puerta_abierta: { estrategia: '', estrategias: [3, ''] } } })).toEqual([])
    expect(puertaAbierta({ excepciones: null }, 'E5')).toBe(false)
  })
  it('C4 · la re-firma declarada exige hash y motivo', () => {
    expect(refirmaDeclarada({ excepciones: { refirma: { reemplaza_hash: 'a'.repeat(64), motivo: 'x', rejuzga_fuera_de_muestra: true } } })).toEqual({
      reemplazaHash: 'a'.repeat(64),
      motivo: 'x',
      rejuzgaFueraDeMuestra: true,
    })
    expect(refirmaDeclarada({ excepciones: { refirma: { reemplaza_hash: 'zz', motivo: 'x' } } })).toBeNull()
  })
})
