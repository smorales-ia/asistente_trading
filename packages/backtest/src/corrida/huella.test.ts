import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { archivosDeCodigo, huellaCodigo, huellaDatos } from './huella.ts'

// RF-18 · RN-25 · RO-01 · ADR-005: las huellas que deciden si un bloque guardado se puede reusar.
// Contrato: huellaCodigo(raiz) y huellaDatos(raiz) devuelven un sha256 estable del código que decide números y del
// manifiesto de datos; cualquier cambio en ellos cambia la huella.
let raiz: string

/** Árbol mínimo con las dos carpetas de código que mira la huella y un archivo de datos. */
function arbol(): void {
  mkdirSync(join(raiz, 'src', 'motor'), { recursive: true })
  mkdirSync(join(raiz, 'src', '__fixtures__'), { recursive: true })
  mkdirSync(join(raiz, '..', 'radar-core', 'src'), { recursive: true })
  writeFileSync(join(raiz, 'src', 'motor', 'simular.ts'), 'export const a = 1\n')
  writeFileSync(join(raiz, 'src', 'motor', 'simular.test.ts'), 'test que no decide nada\n')
  writeFileSync(join(raiz, 'src', '__fixtures__', 'velas.json'), '[]\n')
  writeFileSync(join(raiz, '..', 'radar-core', 'src', 'mod.ts'), 'export const b = 2\n')
  mkdirSync(join(raiz, 'data'), { recursive: true })
  writeFileSync(join(raiz, 'data', 'manifest.json'), '[{"path":"data/raw/a.csv"}]')
}

beforeEach(() => {
  raiz = join(mkdtempSync(join(tmpdir(), 'huella-')), 'backtest')
  mkdirSync(raiz, { recursive: true })
  arbol()
})

describe('huella del código y de los datos', () => {
  it('la misma raíz da la misma huella dos veces', () => {
    expect(huellaCodigo(raiz)).toBe(huellaCodigo(raiz))
    expect(huellaCodigo(raiz)).toMatch(/^[0-9a-f]{64}$/)
  })

  it('cambiar el código que decide números cambia la huella', () => {
    const antes = huellaCodigo(raiz)
    writeFileSync(join(raiz, 'src', 'motor', 'simular.ts'), 'export const a = 2\n')
    expect(huellaCodigo(raiz)).not.toBe(antes)
  })

  it('cambiar el núcleo compartido también la cambia', () => {
    const antes = huellaCodigo(raiz)
    writeFileSync(join(raiz, '..', 'radar-core', 'src', 'mod.ts'), 'export const b = 3\n')
    expect(huellaCodigo(raiz)).not.toBe(antes)
  })

  it('los tests y los fixtures no entran: no deciden ningún número', () => {
    const antes = huellaCodigo(raiz)
    writeFileSync(join(raiz, 'src', 'motor', 'simular.test.ts'), 'otro test\n')
    writeFileSync(join(raiz, 'src', '__fixtures__', 'velas.json'), '[1]\n')
    writeFileSync(join(raiz, 'src', 'motor', 'nuevo.test.ts'), 'uno más\n')
    expect(huellaCodigo(raiz)).toBe(antes)
    expect(archivosDeCodigo(join(raiz, 'src')).some((a) => a.includes('.test.ts') || a.includes('__fixtures__'))).toBe(false)
  })

  it('una carpeta que no está no rompe la huella, y su ausencia se nota', () => {
    const conNucleo = huellaCodigo(raiz)
    rmSync(join(raiz, '..', 'radar-core'), { recursive: true, force: true })
    const sinNucleo = huellaCodigo(raiz)
    expect(sinNucleo).toMatch(/^[0-9a-f]{64}$/)
    expect(sinNucleo).not.toBe(conNucleo)
    expect(huellaCodigo(raiz)).toBe(sinNucleo)
    expect(archivosDeCodigo(join(raiz, 'no-existe'))).toEqual([])
  })

  it('la huella de datos es la del manifiesto, y sin manifiesto es vacía', () => {
    const antes = huellaDatos(raiz)
    expect(antes).toMatch(/^[0-9a-f]{64}$/)
    writeFileSync(join(raiz, 'data', 'manifest.json'), '[{"path":"data/raw/b.csv"}]')
    expect(huellaDatos(raiz)).not.toBe(antes)
    rmSync(join(raiz, 'data', 'manifest.json'))
    expect(huellaDatos(raiz)).toBe('')
  })
})
