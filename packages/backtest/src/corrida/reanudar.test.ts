import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sha256 } from '../datos/manifiesto.ts'
import { ARCHIVOS_CORRIDA } from '../matriz/salida.ts'
import {
  archivosDe,
  bloquesYaCorridos,
  commitDelEntorno,
  corridasEnDisco,
  destinoSeguro,
  guardarBloque,
  huellaQueNoCalza,
  leerMarca,
  MAX_INTENTOS,
  rutaMarca,
  rutaResultado,
  tipoDe,
  type Huellas,
} from './reanudar.ts'
import { ErrorCorrida, type Cliente } from './supabase.ts'

// RF-18 · RN-25 · RN-26 · RO-01 · ADR-005 (la corrida se reanuda desde donde quedó).
// Contrato de la API que fija este test:
//   bloquesYaCorridos({ cliente, raiz, preregId, huellas, sleep }, bloques) => { hechos: Set<string>; stdout: string }
//     baja del bucket las corridas de cada bloque marcado, verifica su sha256 y las deja en `results/<run>/`.
//   guardarBloque(opciones, bloque, corridas, siguientes, commit, ahora) => string (línea de log): sube los archivos,
//     borra las marcas de `siguientes` y, al final, escribe `corridas/<prereg>/bloques/<bloque>.json`.
//   leerMarca(texto, raiz, bloque) => MarcaBloque | null · huellaQueNoCalza(marca, huellas) => string | null
const URL_BASE = 'https://ejemplo.invalid'
const OBJETOS = `${URL_BASE}/storage/v1/object/datos-mercado`
const PREREG = '00000000-0000-4000-8000-000000000001'
const HUELLAS: Huellas = { prereg: 'a'.repeat(64), codigo: 'c'.repeat(64), datos: 'd'.repeat(64) }
const BLOQUES = ['base', 'gestion']
const METRICS = '{"a":1}'
const TRADES = 'x\n'

let raiz: string
let llamadas: { url: string; metodo: string; cuerpo?: string }[]
let dormidas: number[]

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'reanudar-'))
  mkdirSync(join(raiz, 'results'), { recursive: true })
  llamadas = []
  dormidas = []
})

/** Crea `results/<run>/` con dos de los archivos que deja `escribirCorrida`. */
function crearCorrida(run: string, archivos: Record<string, string> = { 'metrics.json': METRICS, 'trades.csv': TRADES }): void {
  mkdirSync(join(raiz, 'results', run), { recursive: true })
  for (const [nombre, texto] of Object.entries(archivos)) writeFileSync(join(raiz, 'results', run, nombre), texto)
}

const marca = (extra: Record<string, unknown> = {}): string =>
  JSON.stringify({
    bloque: 'base',
    hash_prereg: HUELLAS.prereg,
    huella_codigo: HUELLAS.codigo,
    huella_datos: HUELLAS.datos,
    corridas: ['run-a'],
    archivos: { 'run-a': { 'metrics.json': sha256(METRICS), 'trades.csv': sha256(TRADES) } },
    commit: 'abc1234',
    terminado_en: '2026-12-18T19:00:00Z',
    ...extra,
  })

/** Cliente con un `fetch` doble: `respuestas` mapea URL y método → Response. */
function cliente(respuestas: (url: string, metodo: string) => Response): Cliente {
  const f = vi.fn(async (url: string, init?: RequestInit) => {
    const metodo = init?.method ?? 'GET'
    const cuerpo = init?.body === undefined ? undefined : new TextDecoder().decode(init.body as Uint8Array)
    llamadas.push(cuerpo === undefined ? { url: String(url), metodo } : { url: String(url), metodo, cuerpo })
    return respuestas(String(url), metodo)
  })
  return { url: URL_BASE, clave: 'clave-de-prueba', fetch: f as unknown as typeof fetch }
}

const opciones = (c: Cliente) => ({
  cliente: c,
  raiz,
  preregId: PREREG,
  huellas: HUELLAS,
  sleep: async (ms: number) => {
    dormidas.push(ms)
  },
})
const sinMarcas = (): Response => new Response('', { status: 404 })
const ok = (): Response => new Response('', { status: 200 })
const ultimoCuerpo = () => JSON.parse(String(llamadas[llamadas.length - 1]?.cuerpo))

describe('reanudar · marcas de bloque', () => {
  it('una marca válida se lee entera', () => {
    const m = leerMarca(marca(), raiz, 'base')
    expect(m).not.toBeNull()
    expect(m?.corridas).toEqual(['run-a'])
    expect(Object.keys(m?.archivos['run-a'] ?? {})).toEqual(['metrics.json', 'trades.csv'])
    expect(m?.commit).toBe('abc1234')
  })

  it.each([
    ['no es JSON', 'esto no es json'],
    ['no es un objeto', '[]'],
    ['sin hash del pre-registro', marca({ hash_prereg: '' })],
    ['sin huella de código', marca({ huella_codigo: 7 })],
    ['sin huella de datos', marca({ huella_datos: null })],
    ['una corrida con ruta', marca({ corridas: ['../fuera'], archivos: { '../fuera': { 'metrics.json': sha256(METRICS) } } })],
    ['una corrida con barra', marca({ corridas: ['a/b'], archivos: { 'a/b': { 'metrics.json': sha256(METRICS) } } })],
    ['una corrida con contrabarra', marca({ corridas: ['a\\b'], archivos: { 'a\\b': { 'metrics.json': sha256(METRICS) } } })],
    ['una corrida absoluta', marca({ corridas: ['/etc'], archivos: { '/etc': { 'metrics.json': sha256(METRICS) } } })],
    ['una corrida vacía', marca({ corridas: [''], archivos: { '': { 'metrics.json': sha256(METRICS) } } })],
    ['una corrida oculta', marca({ corridas: ['.ssh'], archivos: { '.ssh': { 'metrics.json': sha256(METRICS) } } })],
    ['una corrida __proto__', marca({ corridas: ['__proto__'], archivos: { __proto__: { 'metrics.json': sha256(METRICS) } } })],
    ['una corrida constructor', marca({ corridas: ['constructor'], archivos: {} })],
    ['un archivo con ruta', marca({ archivos: { 'run-a': { '../../clave.txt': sha256(METRICS) } } })],
    ['un archivo que no es de una corrida', marca({ archivos: { 'run-a': { 'volcado.log': sha256(METRICS) } } })],
    ['una corrida sin archivos', marca({ archivos: { 'run-a': {} } })],
    ['archivos que no es objeto', marca({ archivos: 'metrics.json' })],
    ['un sha256 que no es sha256', marca({ archivos: { 'run-a': { 'metrics.json': 'no-es-un-hash' } } })],
    ['la marca de otro bloque', marca({ bloque: 'gestion' })],
  ])('una marca que %s no se usa', (_n, texto) => {
    expect(leerMarca(texto, raiz, 'base')).toBeNull()
  })

  // El `commit` es el único campo de la marca que termina impreso en el log del runner, y el runner interpreta sus
  // propias órdenes `::…::`: si no tiene forma de sha, no se imprime nada.
  it.each([['x\n::add-mask::algo'], ['\n::error::falso'], ['no-es-un-sha'], ['']])('un commit con forma rara queda en null (%j)', (commit) => {
    expect(leerMarca(marca({ commit }), raiz, 'base')?.commit).toBeNull()
  })

  it('cada huella que no calza se nombra en su idioma', () => {
    const m = leerMarca(marca(), raiz, 'base')!
    expect(huellaQueNoCalza(m, HUELLAS)).toBeNull()
    expect(huellaQueNoCalza(m, { ...HUELLAS, prereg: 'z'.repeat(64) })).toContain('parámetros pre-registrados')
    expect(huellaQueNoCalza(m, { ...HUELLAS, codigo: 'z'.repeat(64) })).toContain('código')
    expect(huellaQueNoCalza(m, { ...HUELLAS, datos: 'z'.repeat(64) })).toContain('datos descargados')
  })

  it('el destino de un archivo restaurado nunca sale de results/', () => {
    expect(destinoSeguro(raiz, 'run-a', 'metrics.json')).toBe(join(raiz, 'results', 'run-a', 'metrics.json'))
    for (const [run, archivo] of [
      ['..', 'metrics.json'],
      ['run-a', '..'],
      ['run-a', 'secreto.txt'],
      ['', 'metrics.json'],
    ] as const) {
      expect(destinoSeguro(raiz, run, archivo), `${run}/${archivo}`).toBeNull()
    }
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

  it('solo se guardan los archivos que deja escribirCorrida', () => {
    crearCorrida('run-a', { 'metrics.json': METRICS, 'volcado.log': 'basura', 'equity.svg': '<svg/>' })
    expect(archivosDe(raiz, 'run-a')).toEqual(['equity.svg', 'metrics.json'])
    expect(archivosDe(raiz, 'no-existe')).toEqual([])
    // y la lista cerrada es la del escritor, no una copia que se pueda desincronizar
    expect([...ARCHIVOS_CORRIDA]).toContain('metrics.json')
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
      if (url === `${OBJETOS}/${rutaResultado(PREREG, 'run-a', 'metrics.json')}`) return new Response(METRICS, { status: 200 })
      if (url === `${OBJETOS}/${rutaResultado(PREREG, 'run-a', 'trades.csv')}`) return new Response(TRADES, { status: 200 })
      return sinMarcas()
    })
    const r = await bloquesYaCorridos(opciones(c), BLOQUES)
    expect([...r.hechos]).toEqual(['base'])
    expect(r.stdout).toContain('el bloque base ya estaba corrido (commit abc1234)')
    expect(readFileSync(join(raiz, 'results', 'run-a', 'metrics.json'), 'utf8')).toBe(METRICS)
    expect(readFileSync(join(raiz, 'results', 'run-a', 'trades.csv'), 'utf8')).toBe(TRADES)
    expect(corridasEnDisco(raiz)).toEqual(['run-a'])
  })

  it.each([
    ['otros parámetros pre-registrados', { hash_prereg: 'z'.repeat(64) }, 'parámetros pre-registrados'],
    ['otro código', { huella_codigo: 'z'.repeat(64) }, 'código'],
    ['otros datos', { huella_datos: 'z'.repeat(64) }, 'datos descargados'],
  ])('una marca con %s no sirve: el bloque se corre de nuevo', async (_n, extra, dice) => {
    const c = cliente((url) => (url === `${OBJETOS}/${rutaMarca(PREREG, 'base')}` ? new Response(marca(extra), { status: 200 }) : sinMarcas()))
    const r = await bloquesYaCorridos(opciones(c), BLOQUES)
    expect(r.hechos.size).toBe(0)
    expect(r.stdout).toContain(dice)
    // gemelo de presencia: no bajó ningún resultado de esa marca
    expect(llamadas.some((l) => l.url.includes('/results/'))).toBe(false)
  })

  it('una marca rota no sirve y lo dice', async () => {
    const c = cliente((url) => (url === `${OBJETOS}/${rutaMarca(PREREG, 'base')}` ? new Response('{', { status: 200 }) : sinMarcas()))
    const r = await bloquesYaCorridos(opciones(c), BLOQUES)
    expect(r.hechos.size).toBe(0)
    expect(r.stdout).toContain('no tiene el formato esperado')
  })

  it('un archivo que no calza con su sha256 no se escribe y corta la corrida', async () => {
    const c = cliente((url) => {
      if (url === `${OBJETOS}/${rutaMarca(PREREG, 'base')}`) return new Response(marca(), { status: 200 })
      if (url.includes('/results/')) return new Response('contenido cambiado', { status: 200 })
      return sinMarcas()
    })
    await expect(bloquesYaCorridos(opciones(c), BLOQUES)).rejects.toThrow(/no calza con el sha256/)
    expect(existsSync(join(raiz, 'results', 'run-a', 'metrics.json'))).toBe(false)
  })

  it('un error de Storage que no es 404 corta, sin el cuerpo de la respuesta', async () => {
    const c = cliente(() => new Response('secreto', { status: 500 }))
    await expect(bloquesYaCorridos(opciones(c), BLOQUES)).rejects.toBeInstanceOf(ErrorCorrida)
    await expect(bloquesYaCorridos(opciones(c), BLOQUES)).rejects.toThrow(/Storage respondió 500/)
    await expect(bloquesYaCorridos(opciones(c), BLOQUES)).rejects.not.toThrow(/secreto/)
  })

  it('un 500 suelto se reintenta y la corrida sigue', async () => {
    let veces = 0
    const c = cliente((url) => {
      if (url === `${OBJETOS}/${rutaMarca(PREREG, 'base')}`) return ++veces < MAX_INTENTOS ? new Response('', { status: 503 }) : new Response(marca(), { status: 200 })
      if (url.includes('/results/')) return new Response(url.endsWith('metrics.json') ? METRICS : TRADES, { status: 200 })
      return sinMarcas()
    })
    const r = await bloquesYaCorridos(opciones(c), BLOQUES)
    expect([...r.hechos]).toEqual(['base'])
    expect(veces).toBe(MAX_INTENTOS)
    expect(dormidas).toEqual([1000, 2000])
  })
})

describe('reanudar · guardar un bloque recién corrido', () => {
  it('sube cada archivo con su sha256 y deja la marca al final', async () => {
    crearCorrida('run-a')
    const c = cliente(ok)
    const linea = await guardarBloque(opciones(c), 'base', ['run-a'], [], 'abc1234', () => new Date('2026-12-18T19:00:00Z'))
    expect(linea).toContain('el bloque base quedó guardado')
    expect(llamadas.filter((l) => l.metodo === 'POST').map((l) => l.url)).toEqual([
      `${OBJETOS}/${rutaResultado(PREREG, 'run-a', 'trades.csv')}`,
      `${OBJETOS}/${rutaResultado(PREREG, 'run-a', 'metrics.json')}`,
      `${OBJETOS}/${rutaMarca(PREREG, 'base')}`,
    ])
    const cuerpo = ultimoCuerpo()
    expect(cuerpo).toMatchObject({
      bloque: 'base',
      hash_prereg: HUELLAS.prereg,
      huella_codigo: HUELLAS.codigo,
      huella_datos: HUELLAS.datos,
      corridas: ['run-a'],
      commit: 'abc1234',
      terminado_en: '2026-12-18T19:00:00.000Z',
    })
    expect(cuerpo.archivos['run-a']).toEqual({ 'trades.csv': sha256(TRADES), 'metrics.json': sha256(METRICS) })
  })

  it('al guardar un bloque se borran las marcas de los que vienen después', async () => {
    crearCorrida('run-a')
    const c = cliente((url, metodo) => (metodo === 'DELETE' && url.endsWith('veto.json') ? ok() : metodo === 'DELETE' ? sinMarcas() : ok()))
    const linea = await guardarBloque(opciones(c), 'gestion', ['run-a'], ['veto', 'robustez'], null, () => new Date('2026-12-18T19:00:00Z'))
    expect(llamadas.filter((l) => l.metodo === 'DELETE').map((l) => l.url)).toEqual([
      `${OBJETOS}/${rutaMarca(PREREG, 'veto')}`,
      `${OBJETOS}/${rutaMarca(PREREG, 'robustez')}`,
    ])
    // la que no estaba no se nombra: solo se avisa de lo que de verdad se invalidó
    expect(linea).toContain('se invalidaron las marcas de veto')
    expect(linea).not.toContain('robustez')
  })

  it('un commit con forma rara no llega a la marca', async () => {
    crearCorrida('run-a')
    const c = cliente(ok)
    await guardarBloque(opciones(c), 'base', ['run-a'], [], 'x\n::add-mask::algo', () => new Date('2026-12-18T19:00:00Z'))
    expect(ultimoCuerpo().commit).toBeNull()
  })

  it('si falla la subida de un archivo no queda marca: el bloque se vuelve a correr entero', async () => {
    crearCorrida('run-a')
    const c = cliente((url) => new Response('', { status: url.includes('/results/') ? 500 : 200 }))
    await expect(guardarBloque(opciones(c), 'base', ['run-a'], [], null, () => new Date())).rejects.toThrow(/Storage respondió 500/)
    expect(llamadas.some((l) => l.url.includes('/bloques/'))).toBe(false)
  })

  it('un bloque que no dejó corridas igual queda marcado, con la lista vacía', async () => {
    const c = cliente(ok)
    await guardarBloque(opciones(c), 'sesgo', [], [], null, () => new Date('2026-12-18T19:00:00Z'))
    expect(ultimoCuerpo()).toMatchObject({ bloque: 'sesgo', corridas: [] })
    expect(existsSync(join(raiz, 'results', 'sesgo'))).toBe(false)
  })
})
