import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bloquesYaCorridos, commitDelEntorno, corridasEnDisco, guardarBloque, leerMarca, rutaMarca, rutaResultado, tipoDe } from './reanudar.ts'
import { ErrorCorrida, type Cliente } from './supabase.ts'

// RF-18 · RN-25 · RO-01 (la corrida se reanuda desde donde quedó).
// Contrato de la API que fija este test:
//   bloquesYaCorridos({ cliente, raiz, preregId, hashPrereg }, bloques) => { hechos: Set<string>; stdout: string }
//     baja del bucket las corridas de cada bloque marcado y las deja en `results/<run>/`.
//   guardarBloque(opciones, bloque, corridas, commit, ahora) => string (línea de log); sube los archivos y, al final,
//     la marca `corridas/<prereg>/bloques/<bloque>.json`.
const URL_BASE = 'https://ejemplo.invalid'
const OBJETOS = `${URL_BASE}/storage/v1/object/datos-mercado`
const PREREG = '00000000-0000-4000-8000-000000000001'
const HASH = 'a'.repeat(64)
const BLOQUES = ['base', 'gestion']

let raiz: string
let llamadas: { url: string; metodo: string; cuerpo?: string }[]

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'reanudar-'))
  mkdirSync(join(raiz, 'results'), { recursive: true })
  llamadas = []
})

/** Crea `results/<run>/` con los archivos que dejaría `escribirCorrida`. */
function crearCorrida(run: string, archivos: Record<string, string> = { 'metrics.json': '{"a":1}', 'trades.csv': 'x\n' }): void {
  mkdirSync(join(raiz, 'results', run), { recursive: true })
  for (const [nombre, texto] of Object.entries(archivos)) writeFileSync(join(raiz, 'results', run, nombre), texto)
}

const marca = (extra: Record<string, unknown> = {}): string =>
  JSON.stringify({
    bloque: 'base',
    hash_prereg: HASH,
    corridas: ['run-a'],
    archivos: { 'run-a': ['metrics.json', 'trades.csv'] },
    commit: 'abc1234',
    terminado_en: '2026-12-18T19:00:00Z',
    ...extra,
  })

/** Cliente con un `fetch` doble: `respuestas` mapea URL → Response. */
function cliente(respuestas: (url: string, metodo: string) => Response): Cliente {
  const f = vi.fn(async (url: string, init?: RequestInit) => {
    const metodo = init?.method ?? 'GET'
    const cuerpo = init?.body === undefined ? undefined : new TextDecoder().decode(init.body as Uint8Array)
    llamadas.push(cuerpo === undefined ? { url: String(url), metodo } : { url: String(url), metodo, cuerpo })
    return respuestas(String(url), metodo)
  })
  return { url: URL_BASE, clave: 'clave-de-prueba', fetch: f as unknown as typeof fetch }
}

const opciones = (c: Cliente) => ({ cliente: c, raiz, preregId: PREREG, hashPrereg: HASH })
const sinMarcas = (): Response => new Response('', { status: 404 })

describe('reanudar · marcas de bloque', () => {
  it('una marca válida se lee entera', () => {
    const m = leerMarca(marca())
    expect(m).not.toBeNull()
    expect(m?.corridas).toEqual(['run-a'])
    expect(m?.archivos['run-a']).toEqual(['metrics.json', 'trades.csv'])
    expect(m?.commit).toBe('abc1234')
  })

  it.each([
    ['no es JSON', 'esto no es json'],
    ['no es un objeto', '[]'],
    ['sin hash', marca({ hash_prereg: '' })],
    ['una corrida con ruta', marca({ corridas: ['../fuera'], archivos: { '../fuera': ['metrics.json'] } })],
    ['una corrida con barra', marca({ corridas: ['a/b'], archivos: { 'a/b': ['metrics.json'] } })],
    ['un archivo con ruta', marca({ archivos: { 'run-a': ['../../clave.txt'] } })],
    ['una corrida sin archivos', marca({ archivos: { 'run-a': [] } })],
    ['archivos que no es objeto', marca({ archivos: 'metrics.json' })],
  ])('una marca que %s no se usa', (_n, texto) => {
    expect(leerMarca(texto)).toBeNull()
  })

  it('el tipo sale de la extensión', () => {
    expect(tipoDe('metrics.json')).toBe('application/json')
    expect(tipoDe('trades.csv')).toBe('text/csv')
    expect(tipoDe('equity.svg')).toBe('image/svg+xml')
    expect(tipoDe('params_hash.txt')).toBe('text/plain')
  })

  it('el commit sale del entorno solo si parece un sha', () => {
    expect(commitDelEntorno({ GITHUB_SHA: 'abc1234' })).toBe('abc1234')
    expect(commitDelEntorno({ GITHUB_SHA: 'no-es-un-sha' })).toBeNull()
    expect(commitDelEntorno({})).toBeNull()
  })
})

describe('reanudar · qué bloques ya están corridos', () => {
  it('sin marcas no hay nada que saltarse y no se baja nada', async () => {
    const c = cliente(sinMarcas)
    const r = await bloquesYaCorridos(opciones(c), BLOQUES)
    expect(r.hechos.size).toBe(0)
    expect(r.stdout).toBe('')
    expect(llamadas.map((l) => l.url)).toEqual([`${OBJETOS}/${rutaMarca(PREREG, 'base')}`, `${OBJETOS}/${rutaMarca(PREREG, 'gestion')}`])
  })

  it('un bloque marcado se salta y sus corridas vuelven a results/', async () => {
    const c = cliente((url) => {
      if (url === `${OBJETOS}/${rutaMarca(PREREG, 'base')}`) return new Response(marca(), { status: 200 })
      if (url === `${OBJETOS}/${rutaResultado(PREREG, 'run-a', 'metrics.json')}`) return new Response('{"a":1}', { status: 200 })
      if (url === `${OBJETOS}/${rutaResultado(PREREG, 'run-a', 'trades.csv')}`) return new Response('x\n', { status: 200 })
      return sinMarcas()
    })
    const r = await bloquesYaCorridos(opciones(c), BLOQUES)
    expect([...r.hechos]).toEqual(['base'])
    expect(r.stdout).toContain('el bloque base ya estaba corrido (commit abc1234)')
    expect(readFileSync(join(raiz, 'results', 'run-a', 'metrics.json'), 'utf8')).toBe('{"a":1}')
    expect(readFileSync(join(raiz, 'results', 'run-a', 'trades.csv'), 'utf8')).toBe('x\n')
    expect(corridasEnDisco(raiz)).toEqual(['run-a'])
  })

  it('una marca de otros parámetros pre-registrados no sirve: el bloque se corre de nuevo', async () => {
    const c = cliente((url) => (url === `${OBJETOS}/${rutaMarca(PREREG, 'base')}` ? new Response(marca({ hash_prereg: 'b'.repeat(64) }), { status: 200 }) : sinMarcas()))
    const r = await bloquesYaCorridos(opciones(c), BLOQUES)
    expect(r.hechos.size).toBe(0)
    expect(r.stdout).toContain('se corrió con otros parámetros pre-registrados')
    // gemelo de presencia: no bajó ningún resultado de esa marca
    expect(llamadas.some((l) => l.url.includes('/results/'))).toBe(false)
  })

  it('una marca rota no sirve y lo dice', async () => {
    const c = cliente((url) => (url === `${OBJETOS}/${rutaMarca(PREREG, 'base')}` ? new Response('{', { status: 200 }) : sinMarcas()))
    const r = await bloquesYaCorridos(opciones(c), BLOQUES)
    expect(r.hechos.size).toBe(0)
    expect(r.stdout).toContain('no tiene el formato esperado')
  })

  it('un error de Storage que no es 404 corta, sin el cuerpo de la respuesta', async () => {
    const c = cliente(() => new Response('secreto', { status: 500 }))
    await expect(bloquesYaCorridos(opciones(c), BLOQUES)).rejects.toBeInstanceOf(ErrorCorrida)
    await expect(bloquesYaCorridos(opciones(c), BLOQUES)).rejects.toThrow(/Storage respondió 500/)
    await expect(bloquesYaCorridos(opciones(c), BLOQUES)).rejects.not.toThrow(/secreto/)
  })
})

describe('reanudar · guardar un bloque recién corrido', () => {
  it('sube cada archivo y deja la marca al final', async () => {
    crearCorrida('run-a')
    const c = cliente(() => new Response('', { status: 200 }))
    const linea = await guardarBloque(opciones(c), 'base', ['run-a'], 'abc1234', () => new Date('2026-12-18T19:00:00Z'))
    expect(linea).toContain('el bloque base quedó guardado')
    const subidas = llamadas.filter((l) => l.metodo === 'POST').map((l) => l.url)
    expect(subidas).toEqual([
      `${OBJETOS}/${rutaResultado(PREREG, 'run-a', 'metrics.json')}`,
      `${OBJETOS}/${rutaResultado(PREREG, 'run-a', 'trades.csv')}`,
      `${OBJETOS}/${rutaMarca(PREREG, 'base')}`,
    ])
    const cuerpo = JSON.parse(String(llamadas[llamadas.length - 1]?.cuerpo))
    expect(cuerpo).toMatchObject({ bloque: 'base', hash_prereg: HASH, corridas: ['run-a'], commit: 'abc1234', terminado_en: '2026-12-18T19:00:00.000Z' })
    expect(cuerpo.archivos['run-a']).toEqual(['metrics.json', 'trades.csv'])
  })

  it('si falla la subida de un archivo no queda marca: el bloque se vuelve a correr entero', async () => {
    crearCorrida('run-a')
    const c = cliente((url) => new Response('', { status: url.includes('/results/') ? 500 : 200 }))
    await expect(guardarBloque(opciones(c), 'base', ['run-a'], null, () => new Date())).rejects.toThrow(/Storage respondió 500/)
    expect(llamadas.some((l) => l.url.includes('/bloques/'))).toBe(false)
  })

  it('un bloque que no dejó corridas igual queda marcado, con la lista vacía', async () => {
    const c = cliente(() => new Response('', { status: 200 }))
    await guardarBloque(opciones(c), 'sesgo', [], null, () => new Date('2026-12-18T19:00:00Z'))
    const cuerpo = JSON.parse(String(llamadas[llamadas.length - 1]?.cuerpo))
    expect(cuerpo).toMatchObject({ bloque: 'sesgo', corridas: [] })
    expect(existsSync(join(raiz, 'results', 'sesgo'))).toBe(false)
  })
})
