import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { parse, stringify } from 'yaml'
import { ejecutarPrereg, hashPrereg } from './prereg.ts'

// RF-02 · C11 a C17.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   hashPrereg(carpeta): Promise<string>
//   ejecutarPrereg({ argv, carpeta, env, fetch }): Promise<{ codigo: number; stdout: string; stderr: string }>
const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', 'config')
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const ENV = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE }

function copia(): string {
  const d = mkdtempSync(join(tmpdir(), 'prereg-'))
  cpSync(CONFIG, d, { recursive: true })
  return d
}
const md = (d: string): string => readFileSync(join(d, 'prereg.md'), 'utf8')
const lineaHash = (texto: string): string => texto.split('\n').find((l) => /^canonical_hash: /.test(l)) ?? ''

function fetchSimulado(respuesta: () => Response) {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => respuesta())
}
const json = (cuerpo: unknown, status = 200): Response =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
const metodo = (init?: RequestInit): string => (init?.method ?? 'GET').toUpperCase()
const todo = (r: { stdout: string; stderr: string }): string => r.stdout + r.stderr

describe('prereg · hash', () => {
  it('C11 · el hash escrito coincide con los archivos', async () => {
    const h = await hashPrereg(CONFIG)
    expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(lineaHash(md(CONFIG))).toBe(`canonical_hash: ${h}`)

    const d = copia()
    const antes = md(d)
    const f = fetchSimulado(() => json([]))
    const r = await ejecutarPrereg({ argv: ['--solo-archivo'], carpeta: d, env: {}, fetch: f as unknown as typeof fetch })
    expect(r.codigo).toBe(0)
    expect(todo(r)).toContain(h)
    expect(md(d)).toBe(antes)
    expect(f).not.toHaveBeenCalled()
  })

  it('C12 · el hash sigue a los valores y no al orden', async () => {
    const d = copia()
    const original = md(d)
    const h0 = await hashPrereg(d)

    // (2) reordenar claves hermanas de criteria.yaml: no cambia
    const criteria = parse(readFileSync(join(d, 'criteria.yaml'), 'utf8')) as Record<string, unknown>
    const invertido = Object.fromEntries(Object.entries(criteria).reverse())
    expect(Object.keys(invertido)).not.toEqual(Object.keys(criteria))
    const criteriaOriginal = readFileSync(join(d, 'criteria.yaml'), 'utf8')
    writeFileSync(join(d, 'criteria.yaml'), stringify(invertido))
    expect(await hashPrereg(d)).toBe(h0)
    writeFileSync(join(d, 'criteria.yaml'), criteriaOriginal)

    // (4) cambiar solo la línea canonical_hash: no cambia
    writeFileSync(join(d, 'prereg.md'), original.replace(/^canonical_hash: .*$/m, `canonical_hash: ${'0'.repeat(64)}`))
    expect(await hashPrereg(d)).toBe(h0)
    writeFileSync(join(d, 'prereg.md'), original)

    // (3) una palabra de prereg.md fuera de la línea del hash: cambia
    writeFileSync(join(d, 'prereg.md'), `${original}\npalabra-nueva\n`)
    const h3 = await hashPrereg(d)
    expect(h3).not.toBe(h0)
    writeFileSync(join(d, 'prereg.md'), original)

    // (1) por_operacion_pct 1 -> 0.9: cambia
    const params = readFileSync(join(d, 'params.yaml'), 'utf8')
    const nuevo = params.replace(/(por_operacion_pct:\s*)1(?=\s|$)/, '$10.9')
    expect(nuevo).not.toBe(params)
    writeFileSync(join(d, 'params.yaml'), nuevo)
    const h1 = await hashPrereg(d)
    expect(h1).not.toBe(h0)
    expect(h1).not.toBe(h3)

    // --solo-archivo reescribe solo la línea del hash
    const r = await ejecutarPrereg({ argv: ['--solo-archivo'], carpeta: d, env: {}, fetch: vi.fn() as unknown as typeof fetch })
    expect(r.codigo).toBe(0)
    expect(md(d)).toBe(original.replace(/^canonical_hash: .*$/m, `canonical_hash: ${h1}`))
  })
})

describe('prereg · registro en la base (fetch simulado)', () => {
  it('C13 · sin variables de la base no escribe nada', async () => {
    const d = copia()
    const antes = md(d)
    const f = fetchSimulado(() => json([]))
    const r = await ejecutarPrereg({ argv: [], carpeta: d, env: {}, fetch: f as unknown as typeof fetch })
    expect(r.codigo).toBe(1)
    expect(todo(r)).toContain('SUPABASE_URL')
    expect(todo(r)).toContain('SUPABASE_SECRET_KEY')
    expect(f).not.toHaveBeenCalled()
    expect(md(d)).toBe(antes)
  })

  it('C14 · registra la fila vigente en preregistros', async () => {
    const d = copia()
    const h = await hashPrereg(d)
    const f = fetchSimulado(() => json([]))
    const r = await ejecutarPrereg({ argv: [], carpeta: d, env: ENV, fetch: f as unknown as typeof fetch })
    expect(r.codigo).toBe(0)
    expect(f).toHaveBeenCalledTimes(2)
    const [get, post] = f.mock.calls as [[string | URL | Request, RequestInit | undefined], [string | URL | Request, RequestInit | undefined]]
    expect(metodo(get[1])).toBe('GET')
    expect(String(get[0]).startsWith(`${URL_BASE}/rest/v1/preregistros`)).toBe(true)
    expect(String(get[0])).toContain('vigente=eq.true')
    expect(metodo(post[1])).toBe('POST')
    expect(String(post[0])).toBe(`${URL_BASE}/rest/v1/preregistros`)
    for (const [, init] of [get, post]) {
      const cab = new Headers(init?.headers)
      expect(cab.get('apikey')).toBe(CLAVE)
      expect(cab.get('authorization')).toBe(`Bearer ${CLAVE}`)
    }
    const parsed = JSON.parse(String(post[1]?.body)) as Record<string, unknown> | Record<string, unknown>[]
    const cuerpo = Array.isArray(parsed) ? (parsed[0] as Record<string, unknown>) : parsed
    expect(cuerpo['canonical_hash']).toBe(h)
    expect(cuerpo['contenido_md']).toBe(md(d))
    expect(cuerpo['vigente']).toBe(true)
    for (const k of ['firmado_en', 'firmado_por', 'tag_git', 'oos_corrido']) expect(k in cuerpo, k).toBe(false)
  })

  it('C15 · misma fila vigente: no escribe', async () => {
    const d = copia()
    const h = await hashPrereg(d)
    const f = fetchSimulado(() => json([{ id: 'fila-de-prueba', canonical_hash: h, vigente: true }]))
    const r = await ejecutarPrereg({ argv: [], carpeta: d, env: ENV, fetch: f as unknown as typeof fetch })
    expect(r.codigo).toBe(0)
    expect(f.mock.calls.filter(([, init]) => metodo(init) === 'POST')).toHaveLength(0)
    expect(f.mock.calls.filter(([, init]) => metodo(init) === 'GET').length).toBeGreaterThanOrEqual(1)
  })

  it('C16 · los yaml difieren de la fila vigente', async () => {
    const d = copia()
    const h = await hashPrereg(d)
    const otro = 'a'.repeat(64)
    const f = fetchSimulado(() => json([{ id: 'fila-de-prueba', canonical_hash: otro, vigente: true }]))
    const r = await ejecutarPrereg({ argv: [], carpeta: d, env: ENV, fetch: f as unknown as typeof fetch })
    expect(r.codigo).toBe(1)
    expect(f.mock.calls.filter(([, init]) => metodo(init) === 'POST')).toHaveLength(0)
    expect(todo(r)).toContain(h)
    expect(todo(r)).toContain(otro)
  })

  it('C17 · error de la base sin secretos ni cuerpo', async () => {
    const d = copia()
    const f = fetchSimulado(() => json({ message: 'detalle interno' }, 500))
    const r = await ejecutarPrereg({ argv: [], carpeta: d, env: ENV, fetch: f as unknown as typeof fetch })
    expect(r.codigo).toBe(1)
    expect(todo(r)).toContain('500')
    expect(todo(r)).not.toContain(CLAVE)
    expect(todo(r)).not.toContain('detalle interno')
    expect(f.mock.calls.filter(([, init]) => metodo(init) === 'POST')).toHaveLength(0)
  })
})
