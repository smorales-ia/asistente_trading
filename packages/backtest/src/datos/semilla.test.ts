import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FUENTES } from '../corrida/datos-mercado.ts'
import { descargar } from './descargar.ts'
import { urlFred } from './fred.ts'
import { ejecutarSemilla, fuentesPedidas } from './semilla.ts'

// Tarea 69 · C7 a C15 (comando `semilla.ts <fuente...> [--subir]`, las fuentes y Storage con dobles; nunca la red) y
// C16 a C20 (varias fuentes, `todas`, el orden y el fallo de una fuente).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   ejecutarSemilla({ argv, raiz, env, fetch, sleep, ahora }): Promise<{ codigo; stdout; stderr }>
//     argv = argumentos tras el nombre del comando; raiz = carpeta del paquete; ahora: () => Date.
//   fuentesPedidas(argv): { fuentes; subir } | null — null = argumentos no válidos (código 2).
// Al correrse como programa pone `process.exitCode` con ese código; al importarse no hace nada.
// `dukascopy-node` se simula entero (como en dukascopy.test.ts): la librería no usa el `fetch` inyectado.
const dukascopy = vi.hoisted(() => {
  const getHistoricalRates = vi.fn(async () => {
    throw new Error('dukascopy simulado: sin librería')
  })
  return { getHistoricalRates, default: { getHistoricalRates } }
})
vi.mock('dukascopy-node', () => dukascopy)
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const OBJETOS = `${URL_BASE}/storage/v1/object/datos-mercado`
const ENV = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE }
const YAHOO = 'https://query1.finance.yahoo.com/v8/finance/chart/'
const AHORA = new Date('2026-12-15T12:00:00Z')
const CLAVES_RF03 = ['path', 'source_url', 'downloaded_at_utc', 'rows', 'first_ts', 'last_ts', 'sha256']

function respuestaV8(): Response {
  const t0 = 1704067200 // 2024-01-01T00:00:00Z
  const ts = Array.from({ length: 60 }, (_, i) => t0 + i * 86400) // enero y febrero de 2024
  const cuerpo = {
    chart: {
      result: [
        {
          meta: { symbol: 'X' },
          timestamp: ts,
          indicators: {
            quote: [
              {
                open: ts.map((_, i) => 100 + i),
                high: ts.map((_, i) => 101 + i),
                low: ts.map((_, i) => 99 + i),
                close: ts.map((_, i) => 100.5 + i),
                volume: ts.map((_, i) => 1000 + i),
              },
            ],
          },
        },
      ],
      error: null,
    },
  }
  return new Response(JSON.stringify(cuerpo), { status: 200, headers: { 'content-type': 'application/json' } })
}

interface Llamada {
  n: number
  url: string
  metodo: string
  cab: Headers
  cuerpo: Buffer | undefined
}
let raiz: string
let seq: number
let llamadas: Llamada[]
let globalFetch: ReturnType<typeof vi.fn>
const sleep = async (_ms: number): Promise<void> => {}

beforeEach(() => {
  raiz = join(mkdtempSync(join(tmpdir(), 'semilla-')), 'paquete')
  mkdirSync(raiz, { recursive: true })
  seq = 0
  llamadas = []
  globalFetch = vi.fn(() => {
    throw new Error('red prohibida en tests')
  })
  vi.stubGlobal('fetch', globalFetch)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

type Responder = (l: Llamada) => Response
const yahooOk: Responder = (l) => (l.url.startsWith(YAHOO) ? respuestaV8() : new Response('{}', { status: 200 }))

const CSV_FRED = 'observation_date,DGS10\n2024-01-02,3.95\n2024-01-03,3.91\n2024-02-01,4.07\n'
const esFred = (url: string): boolean => url.startsWith('https://fred.stlouisfed.org/')
/** Sirve Storage, Yahoo y FRED; cualquier otra fuente responde 500 (así falla sin red). */
const yahooYFred: Responder = (l) =>
  esFred(l.url)
    ? new Response(CSV_FRED, { status: 200, headers: { 'content-type': 'text/csv' } })
    : l.url.startsWith(YAHOO)
      ? respuestaV8()
      : l.url.startsWith(URL_BASE)
        ? new Response('{}', { status: 200 })
        : new Response(JSON.stringify({ message: 'detalle interno' }), { status: 500 })

function doble(responder: Responder): typeof fetch {
  return vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const b = init?.body
    const l: Llamada = {
      n: ++seq,
      url: String(url),
      metodo: init?.method ?? 'GET',
      cab: new Headers(init?.headers),
      cuerpo: b === undefined || b === null ? undefined : Buffer.from(b as string | Uint8Array),
    }
    llamadas.push(l)
    return responder(l)
  }) as unknown as typeof fetch
}

const correr = (argv: string[], responder: Responder, env: Record<string, string> = {}, dir: string = raiz) =>
  ejecutarSemilla({ argv, raiz: dir, env, fetch: doble(responder), sleep, ahora: () => AHORA })

const archivos = (dir: string): string[] =>
  existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? archivos(join(dir, d.name)) : [join(dir, d.name)])) : []
const leerJson = (ruta: string): Record<string, unknown>[] => JSON.parse(readFileSync(ruta, 'utf8'))
const semillaLocal = () => leerJson(join(raiz, 'data/semilla.json')) as unknown as { path: string }[]

describe('semilla · comando de fuentes', () => {
  it('C7 · siembra Yahoo igual que descargar', async () => {
    const r = await correr(['yahoo'], yahooOk)
    expect(r.codigo).toBe(0)

    // referencia: lo que deja `descargar('yahoo')` con el mismo doble y el mismo `ahora`
    const otra = join(mkdtempSync(join(tmpdir(), 'semilla-ref-')), 'paquete')
    mkdirSync(otra, { recursive: true })
    await descargar('yahoo', { raiz: otra, fetch: doble(yahooOk), sleep, ahora: () => AHORA })

    const crudos = archivos(join(raiz, 'data/raw/yahoo'))
    expect(crudos.length).toBeGreaterThan(0)
    expect(crudos.map((f) => f.slice(raiz.length))).toEqual(archivos(join(otra, 'data/raw/yahoo')).map((f) => f.slice(otra.length)))
    for (const f of crudos) expect(readFileSync(f), f).toEqual(readFileSync(join(otra, f.slice(raiz.length))))
    for (const s of ['GSPC', 'NDX', 'GDAXI']) expect(crudos.some((f) => f.includes(`/yahoo/${s}/1d/`)), s).toBe(true)
    expect(readFileSync(join(raiz, 'data/manifest.json'))).toEqual(readFileSync(join(otra, 'data/manifest.json')))

    const manifiesto = leerJson(join(raiz, 'data/manifest.json'))
    const esperada = manifiesto.filter((e) => String(e['path']).startsWith('data/raw/yahoo/'))
    const semilla = leerJson(join(raiz, 'data/semilla.json'))
    expect(semilla.length).toBeGreaterThan(0)
    expect(semilla).toEqual(esperada)
    for (const e of semilla) expect(Object.keys(e)).toEqual(CLAVES_RF03)

    expect(llamadas.length).toBeGreaterThan(0)
    for (const l of llamadas) expect(l.url.startsWith(YAHOO), l.url).toBe(true)
    expect(llamadas.some((l) => l.url.startsWith(URL_BASE))).toBe(false)
    expect(globalFetch).not.toHaveBeenCalled()
  })

  it('C8 · la semilla solo trae Yahoo', async () => {
    const fred = 'data/raw/fred/DGS10/1d/2024-01.csv'
    mkdirSync(dirname(join(raiz, fred)), { recursive: true })
    writeFileSync(join(raiz, fred), 'date_utc,value\n2024-01-02,3.95\n')
    const previa = {
      path: fred,
      source_url: 'https://ejemplo.invalid/fred',
      downloaded_at_utc: '2026-11-01T00:00:00Z',
      rows: 1,
      first_ts: '2024-01-02T00:00:00Z',
      last_ts: '2024-01-02T00:00:00Z',
      sha256: 'f'.repeat(64),
    }
    writeFileSync(join(raiz, 'data/manifest.json'), JSON.stringify([previa], null, 2) + '\n')
    const r = await correr(['yahoo'], yahooOk)
    expect(r.codigo).toBe(0)
    const semilla = semillaLocal()
    expect(semilla.length).toBeGreaterThan(0)
    expect(semilla.filter((e) => !e.path.startsWith('data/raw/yahoo/'))).toEqual([])
    // gemelo de presencia: el manifiesto conserva FRED y suma Yahoo
    const paths = leerJson(join(raiz, 'data/manifest.json')).map((e) => e['path'])
    expect(paths).toContain(fred)
    expect(paths.some((p) => String(p).startsWith('data/raw/yahoo/'))).toBe(true)
  })

  it('C9 · --subir sube los archivos y al final la semilla', async () => {
    const r = await correr(['yahoo', '--subir'], yahooOk, ENV)
    expect(r.codigo).toBe(0)
    const semilla = semillaLocal()
    const subidas = llamadas.filter((l) => l.metodo === 'POST')
    expect(subidas).toHaveLength(semilla.length + 1)
    expect(subidas.slice(0, -1).map((l) => l.url).sort()).toEqual(semilla.map((e) => `${OBJETOS}/${e.path}`).sort())
    for (const s of subidas.slice(0, -1)) {
      expect(s.cab.get('x-upsert'), s.url).toBe('true')
      expect(s.cab.get('content-type'), s.url).toBe('text/csv')
      expect(s.cab.get('apikey'), s.url).toBe(CLAVE)
      expect(s.cab.get('authorization'), s.url).toBe(`Bearer ${CLAVE}`)
      expect(s.cuerpo, s.url).toEqual(readFileSync(join(raiz, s.url.slice(`${OBJETOS}/`.length))))
    }
    const ultima = subidas[subidas.length - 1]!
    expect(ultima.url).toBe(`${OBJETOS}/data/semilla.json`)
    expect(ultima.cab.get('content-type')).toBe('application/json')
    expect(ultima.cab.get('x-upsert')).toBe('true')
    expect(ultima.cab.get('apikey')).toBe(CLAVE)
    expect(ultima.cab.get('authorization')).toBe(`Bearer ${CLAVE}`)
    expect(ultima.cuerpo).toEqual(readFileSync(join(raiz, 'data/semilla.json')))
    const ultimoGetYahoo = Math.max(...llamadas.filter((l) => l.url.startsWith(YAHOO)).map((l) => l.n))
    for (const s of subidas) expect(s.n, s.url).toBeGreaterThan(ultimoGetYahoo)
    for (const t of [r.stdout, r.stderr]) expect(t).not.toContain(CLAVE)
  })

  it.each([['SUPABASE_URL'], ['SUPABASE_SECRET_KEY']])('C10 · --subir sin variables no hace nada (falta %s)', async (falta) => {
    const env: Record<string, string> = { ...ENV }
    delete env[falta]
    const r = await correr(['yahoo', '--subir'], yahooOk, env)
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain(falta)
    expect(llamadas).toEqual([])
    expect(globalFetch).not.toHaveBeenCalled()
    expect(existsSync(join(raiz, 'data'))).toBe(false)
  })

  it('C11 · un error de Storage no deja la semilla en el bucket', async () => {
    const r = await correr(
      ['yahoo', '--subir'],
      (l) => (l.metodo === 'POST' ? new Response(JSON.stringify({ message: 'detalle interno' }), { status: 500 }) : yahooOk(l)),
      ENV,
    )
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('500')
    const primera = llamadas.find((l) => l.metodo === 'POST')!
    expect(r.stderr).toContain(primera.url.slice(`${OBJETOS}/`.length))
    expect(llamadas.filter((l) => l.url === `${OBJETOS}/data/semilla.json`)).toEqual([])
    for (const t of [r.stdout, r.stderr]) {
      expect(t).not.toContain(CLAVE)
      expect(t).not.toContain('detalle interno')
    }
  })

  it('C12 · Yahoo falla y no se escribe la semilla', async () => {
    const r = await correr(['yahoo', '--subir'], () => new Response('{}', { status: 429 }), ENV)
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('HTTP 429')
    expect(existsSync(join(raiz, 'data/semilla.json'))).toBe(false)
    expect(llamadas.some((l) => l.url.startsWith(URL_BASE))).toBe(false)
  })

  it.each([
    [[]],
    [['oanda']],
    [['yahoo', 'oanda']],
    [['yahoo', 'yahoo']],
    [['todas', 'fred']],
    [['yahoo', '--otra']],
    [['yahoo', '--subir', '--subir']],
    [['--subir']],
  ])('C13 · argumentos no válidos (%j)', async (argv) => {
    const r = await correr(argv, yahooOk, ENV)
    expect(r.codigo).toBe(2)
    expect(r.stderr).toContain('yahoo')
    expect(r.stderr).toContain('--subir')
    expect(llamadas).toEqual([])
    expect(globalFetch).not.toHaveBeenCalled()
    expect(existsSync(join(raiz, 'data'))).toBe(false)
  })

  it('C14 · corre con Node solo, sin node_modules', () => {
    const copia = mkdtempSync(join(tmpdir(), 'semilla-nm-'))
    const paquete = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
    cpSync(join(paquete, 'src'), join(copia, 'src'), { recursive: true })
    cpSync(join(paquete, 'package.json'), join(copia, 'package.json'))
    expect(existsSync(join(copia, 'node_modules'))).toBe(false)
    const p = spawnSync(process.execPath, [join(copia, 'src/datos/semilla.ts'), 'yahoo', '--subir'], {
      env: { PATH: process.env['PATH'] ?? '' },
      encoding: 'utf8',
      timeout: 60000,
    })
    expect(p.status, p.stderr).toBe(1)
    expect(p.stderr).toContain('SUPABASE_URL')
    expect(p.stderr).not.toContain('ERR_MODULE_NOT_FOUND')
    expect(p.stderr).not.toContain('Cannot find package')
    expect(existsSync(join(copia, 'data'))).toBe(false)
  })

  it('C15 · importar no corre el comando', async () => {
    vi.resetModules()
    const antes = process.exitCode
    process.exitCode = undefined
    try {
      await import('./semilla.ts')
      expect(globalFetch).not.toHaveBeenCalled()
      expect(process.exitCode).toBeUndefined()
    } finally {
      process.exitCode = antes
    }
  })

  it('C16 · varias fuentes quedan juntas en la semilla', async () => {
    const r = await correr(['yahoo', 'fred'], yahooYFred)
    expect(r.codigo).toBe(0)
    expect(r.stderr).toBe('')
    const semilla = semillaLocal()
    expect(semilla.some((e) => e.path.startsWith('data/raw/yahoo/'))).toBe(true)
    expect(semilla.some((e) => e.path.startsWith('data/raw/fred/'))).toBe(true)
    expect(semilla.filter((e) => !/^data\/raw\/(yahoo|fred)\//.test(e.path))).toEqual([])
    // la semilla es exactamente el manifiesto filtrado por las dos fuentes pedidas
    const manifiesto = leerJson(join(raiz, 'data/manifest.json'))
    expect(semilla).toEqual(manifiesto.filter((e) => /^data\/raw\/(yahoo|fred)\//.test(String(e['path']))))
    for (const e of semilla) expect(Object.keys(e)).toEqual(CLAVES_RF03)
    expect(globalFetch).not.toHaveBeenCalled()
  })

  it('C17 · el orden lo pone el argumento y no cambia la semilla', async () => {
    const r1 = await correr(['yahoo', 'fred'], yahooYFred)
    expect(r1.codigo).toBe(0)
    const primera = readFileSync(join(raiz, 'data/semilla.json'), 'utf8')
    const orden1 = llamadas.map((l) => (esFred(l.url) ? 'fred' : 'yahoo'))

    const otra = join(mkdtempSync(join(tmpdir(), 'semilla-orden-')), 'paquete')
    mkdirSync(otra, { recursive: true })
    llamadas = []
    const r2 = await correr(['fred', 'yahoo'], yahooYFred, {}, otra)
    expect(r2.codigo).toBe(0)
    const orden2 = llamadas.map((l) => (esFred(l.url) ? 'fred' : 'yahoo'))

    expect(orden1[0]).toBe('yahoo')
    expect(orden1[orden1.length - 1]).toBe('fred')
    expect(orden2[0]).toBe('fred')
    expect(orden2[orden2.length - 1]).toBe('yahoo')
    // el archivo es el mismo: `textoManifiesto` ordena por `path`
    expect(readFileSync(join(otra, 'data/semilla.json'), 'utf8')).toBe(primera)
  })

  it('C18 · `todas` es atajo por las cinco fuentes, en el orden de FUENTES', () => {
    expect(fuentesPedidas(['todas'])).toEqual({ fuentes: [...FUENTES], subir: false })
    expect(fuentesPedidas(['todas', '--subir'])).toEqual({ fuentes: [...FUENTES], subir: true })
    expect(fuentesPedidas(['--subir', 'todas'])).toEqual({ fuentes: [...FUENTES], subir: true })
    expect(fuentesPedidas(['fred', 'yahoo'])).toEqual({ fuentes: ['fred', 'yahoo'], subir: false })
    for (const argv of [[], ['todas', 'fred'], ['yahoo', 'yahoo'], ['oanda'], ['yahoo', '--otra'], ['--subir']])
      expect(fuentesPedidas(argv), JSON.stringify(argv)).toBeNull()
  })

  it('C19 · una fuente que falla no bota lo que sí bajó', async () => {
    const r = await correr(['todas', '--subir'], yahooYFred, ENV)
    expect(r.codigo).toBe(1)
    // las tres que fallaron se nombran; las dos que bajaron quedan en la semilla
    for (const f of ['dukascopy', 'binance', 'bitstamp']) expect(r.stderr, f).toContain(f)
    const semilla = semillaLocal()
    expect(semilla.some((e) => e.path.startsWith('data/raw/yahoo/'))).toBe(true)
    expect(semilla.some((e) => e.path.startsWith('data/raw/fred/'))).toBe(true)
    expect(semilla.filter((e) => !/^data\/raw\/(yahoo|fred)\//.test(e.path))).toEqual([])
    // y se subieron igual: los archivos de la semilla y al final la semilla
    const subidas = llamadas.filter((l) => l.metodo === 'POST' && l.url.startsWith(OBJETOS))
    expect(subidas).toHaveLength(semilla.length + 1)
    expect(subidas[subidas.length - 1]!.url).toBe(`${OBJETOS}/data/semilla.json`)
    for (const t of [r.stdout, r.stderr]) {
      expect(t).not.toContain(CLAVE)
      expect(t).not.toContain('detalle interno')
    }
  })

  it('C20 · si fallan todas las fuentes pedidas no se escribe ni se sube nada', async () => {
    const r = await correr(['yahoo', 'fred', '--subir'], () => new Response('{}', { status: 429 }), ENV)
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('HTTP 429')
    expect(r.stderr).toContain('data/semilla.json')
    expect(existsSync(join(raiz, 'data/semilla.json'))).toBe(false)
    expect(llamadas.some((l) => l.url.startsWith(URL_BASE))).toBe(false)
  })
})
