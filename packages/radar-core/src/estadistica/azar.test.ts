import { describe, expect, it } from 'vitest'
import { crearAzar } from './azar.ts'
import hoja from '../../fixtures/estadistica/hoja.json'

// RF-08 · C6 (S1): mulberry32 con semilla fija, igual en Node y en Deno (RNF-02).
function referencia(semilla: number): () => number {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const tomar = (f: () => number, n: number): number[] => Array.from({ length: n }, () => f())

describe('RF-08 · azar con semilla', () => {
  it('C6 · mulberry32 con semilla fija', () => {
    const a = tomar(crearAzar(20261113), 1000)
    const b = tomar(crearAzar(20261113), 1000)
    for (let i = 0; i < 1000; i++) expect(a[i] === b[i]).toBe(true)
    for (const v of a) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
    expect(crearAzar(20261114)()).not.toBe(crearAzar(20261113)())

    // mulberry32 de la spec (S1), escrito aparte
    const ref = tomar(referencia(20261113), 1000)
    for (let i = 0; i < 1000; i++) expect(a[i]).toBe(ref[i])

    const primeros = (hoja as unknown as { azar_primeros: number[] }).azar_primeros
    expect(primeros).toHaveLength(5)
    for (let i = 0; i < 5; i++) expect(Math.abs((a[i] as number) - (primeros[i] as number))).toBeLessThanOrEqual(1e-9)
  })
})
