import { describe, expect, it } from 'vitest'
import { canonicalHash } from './canonical.ts'

// RF-02 · C1 a C3 (C4 son comandos: grep sin salida, sin dependencias y pnpm deno:check).
describe('canonicalHash', () => {
  it('C1 · no cambia con el orden de claves', async () => {
    const a = { b: 1, a: { d: 2, c: [3, 4] } }
    const b = { a: { c: [3, 4], d: 2 }, b: 1 }
    const ha = await canonicalHash(a)
    const hb = await canonicalHash(b)
    expect(ha).toMatch(/^[0-9a-f]{64}$/)
    expect(hb).toBe(ha)
  })

  it('C2 · cambia si cambia cualquier valor', async () => {
    const base = { n: 2, s: 'x', t: true, z: null, l: [1, 2], o: { k: 1 } }
    const variantes = [
      base,
      { ...base, n: 2.0001 },
      { ...base, s: 'y' },
      { ...base, t: false },
      { ...base, z: 0 },
      { ...base, l: [2, 1] },
      { ...base, o: { k: 2 } },
      { ...base, w: 1 },
    ]
    const hashes = await Promise.all(variantes.map((v) => canonicalHash(v)))
    expect(hashes).toHaveLength(8)
    expect(new Set(hashes).size).toBe(8)
  })

  it('C3 · vector conocido de JSON canónico', async () => {
    // sha256 de los bytes UTF-8 de {"a":[2,1],"b":1}, calculado fuera de radar-core con sha256sum
    expect(await canonicalHash({ b: 1, a: [2, 1] })).toBe(
      '96cdeb5c78442219cb2cce1e0c5803b330d6a126f5e3eb79b1c9f3eb7e00e911',
    )
  })
})
