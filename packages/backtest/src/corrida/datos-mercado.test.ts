import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { prepararDatos } from './datos-mercado.ts'

// RF-18 · C14 a C17 (paso de datos: bucket `datos-mercado`).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   prepararDatos({ raiz, env, fetch, ejecutar }): Promise<{ codigo; stdout; stderr }>
//     raiz = carpeta del paquete (data/ y results/); env = SUPABASE_URL y SUPABASE_SECRET_KEY; fetch = doble;
//     ejecutar(argv) corre otra orden de la misma CLI y devuelve su código de salida.
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const OBJETOS = `${URL_BASE}/storage/v1/object/datos-mercado`
const ENV = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE }

const P1 = 'data/raw/yahoo/GSPC_1d_2024-01.csv'
const P2 = 'data/raw/fred/DGS10_2024-01.csv'
const BYTES: Record<string, Buffer> = {
  [P1]: Buffer.from([0x64, 0x61, 0x74, 0x65, 0x2c, 0xff, 0x00, 0x0d, 0x0a, 0xc3, 0x28, 0x31]),
  [P2]: Buffer.from('fecha,valor\n2024-01-02,3.95\n', 'utf8'),
}
const entrada = (path: string) => ({
  path,
  source_url: 'https://ejemplo.invalid/origen',
  downloaded_at_utc: '2026-11-01T00:00:00Z',
  rows: 2,
  first_ts: '2024-01-02T00:00:00Z',
  last_ts: '2024-01-03T00:00:00Z',
  sha256: 'a'.repeat(64),
})
const MANIFIESTO = JSON.stringify([entrada(P2), entrada(P1)], null, 2) + '\n'

interface Llamada {
  n: number
  url: string
  metodo: string
  cab: Headers
  cuerpo: Buffer | undefined
}
let base: string
let raiz: string
let seq: number
let llamadas: Llamada[]
let ejecutadas: { n: number; argv: string[] }[]
let globalFetch: ReturnType<typeof vi.fn>

beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'datos-'))
  raiz = join(base, 'paquete')
  mkdirSync(join(raiz, 'data'), { recursive: true })
  mkdirSync(join(raiz, 'results'), { recursive: true })
  seq = 0
  llamadas = []
  ejecutadas = []
  globalFetch = vi.fn(() => {
    throw new Error('red prohibida en tests')
  })
  vi.stubGlobal('fetch', globalFetch)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

type Responder = (l: Llamada) => Response | undefined
const json = (estado: number, cuerpo: unknown): Response => new Response(JSON.stringify(cuerpo), { status: estado })

/** Bucket con manifiesto y sus dos objetos (doble de C14). */
const bucketConManifiesto: Responder = (l) => {
  if (l.metodo !== 'GET') return undefined
  if (l.url === `${OBJETOS}/data/manifest.json`) return new Response(MANIFIESTO, { status: 200 })
  for (const p of [P1, P2]) if (l.url === `${OBJETOS}/${p}`) return new Response(BYTES[p], { status: 200 })
  return undefined
}

async function correr(responder: Responder, opciones: { env?: Record<string, string>; ejecutar?: (a: string[]) => number | Promise<number> } = {}) {
  const fetchDoble = vi.fn(async (url: string, init?: RequestInit) => {
    const b = init?.body
    const l: Llamada = {
      n: ++seq,
      url: String(url),
      metodo: init?.method ?? 'GET',
      cab: new Headers(init?.headers),
      cuerpo: b === undefined || b === null ? undefined : Buffer.from(b as string | Uint8Array),
    }
    llamadas.push(l)
    return responder(l) ?? new Response('{}', { status: 200 })
  })
  const ejecutar = vi.fn(async (a: readonly string[]) => {
    ejecutadas.push({ n: ++seq, argv: [...a] })
    return (await opciones.ejecutar?.([...a])) ?? 0
  })
  const r = await prepararDatos({ raiz, env: opciones.env ?? ENV, fetch: fetchDoble as unknown as typeof fetch, ejecutar })
  return { r, fetchDoble, ejecutar }
}

const argvs = (): string[][] => ejecutadas.map((e) => e.argv)
const todos = (carpeta: string): string[] =>
  readdirSync(carpeta, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? todos(join(carpeta, d.name)) : [join(carpeta, d.name)]))

describe('paso de datos', () => {
  it('C14 · baja los datos del bucket', async () => {
    const { r } = await correr(bucketConManifiesto)
    expect(r.codigo).toBe(0)
    expect(readFileSync(join(raiz, 'data/manifest.json'))).toEqual(Buffer.from(MANIFIESTO))
    expect(readFileSync(join(raiz, P1))).toEqual(BYTES[P1])
    expect(readFileSync(join(raiz, P2))).toEqual(BYTES[P2])
    expect(argvs()).toEqual([['verificar-datos'], ['velas']])
    expect(argvs().some((a) => a[0] === 'descargar')).toBe(false)
    expect(llamadas.filter((l) => l.url.includes('/storage/v1/') && l.metodo !== 'GET')).toEqual([])
    // gemelo de presencia: se pidieron el manifiesto y los dos objetos
    expect(llamadas.map((l) => l.url).sort()).toEqual([`${OBJETOS}/data/manifest.json`, `${OBJETOS}/${P1}`, `${OBJETOS}/${P2}`].sort())
    for (const l of llamadas) {
      expect(l.cab.get('apikey'), l.url).toBe(CLAVE)
      expect(l.cab.get('authorization'), l.url).toBe(`Bearer ${CLAVE}`)
    }
    expect(globalFetch).not.toHaveBeenCalled()
  })

  it('C15 · descarga y deja los datos en el bucket', async () => {
    const sinManifiesto: Responder = (l) => (l.metodo === 'GET' ? json(400, { error: 'not_found' }) : undefined)
    const { r } = await correr(sinManifiesto, {
      ejecutar: (a) => {
        if (a[0] === 'descargar' && a[1] === 'yahoo') {
          mkdirSync(dirname(join(raiz, P1)), { recursive: true })
          mkdirSync(dirname(join(raiz, P2)), { recursive: true })
          writeFileSync(join(raiz, P1), BYTES[P1]!)
          writeFileSync(join(raiz, P2), BYTES[P2]!)
          writeFileSync(join(raiz, 'data/manifest.json'), MANIFIESTO)
        }
        return 0
      },
    })
    expect(r.codigo).toBe(0)
    expect(argvs()).toEqual([
      ['descargar', 'yahoo'],
      ['descargar', 'fred'],
      ['descargar', 'dukascopy'],
      ['descargar', 'binance'],
      ['descargar', 'bitstamp'],
      ['verificar-datos'],
      ['velas'],
    ])
    const subidas = llamadas.filter((l) => l.metodo === 'POST')
    expect(subidas.map((l) => l.url).sort()).toEqual([`${OBJETOS}/data/manifest.json`, `${OBJETOS}/${P1}`, `${OBJETOS}/${P2}`].sort())
    expect(subidas).toHaveLength(3)
    expect(subidas[subidas.length - 1]!.url).toBe(`${OBJETOS}/data/manifest.json`)
    for (const s of subidas) {
      expect(s.cab.get('x-upsert'), s.url).toBe('true')
      expect(s.cab.get('authorization'), s.url).toBe(`Bearer ${CLAVE}`)
      const ruta = s.url.slice(`${OBJETOS}/`.length)
      expect(s.cuerpo, s.url).toEqual(readFileSync(join(raiz, ruta)))
    }
    // las subidas van después de verificar y antes de velas
    const verificar = ejecutadas.find((e) => e.argv[0] === 'verificar-datos')!
    const velas = ejecutadas.find((e) => e.argv[0] === 'velas')!
    for (const s of subidas) {
      expect(s.n).toBeGreaterThan(verificar.n)
      expect(s.n).toBeLessThan(velas.n)
    }
  })

  it('C16 · error de Storage sin secretos ni cuerpo', async () => {
    const { r } = await correr((l) => {
      if (l.url === `${OBJETOS}/${P2}`) return json(500, { message: 'detalle interno' })
      return bucketConManifiesto(l)
    })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('500')
    expect(r.stderr).toContain(P2)
    for (const t of [r.stdout, r.stderr]) {
      expect(t).not.toContain(CLAVE)
      expect(t).not.toContain('detalle interno')
    }
    expect(argvs().some((a) => a[0] === 'velas' || a[0] === 'correr')).toBe(false)
  })

  it.each(['../fuera.csv', 'data/raw/../../fuera.csv', '/tmp/fuera.csv'])('C17 · un path del manifiesto no sale de data/raw (%s)', async (path) => {
    const { r } = await correr((l) => (l.url === `${OBJETOS}/data/manifest.json` ? new Response(JSON.stringify([entrada(path)]), { status: 200 }) : undefined))
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain(path)
    // no pide el objeto: solo el manifiesto
    expect(llamadas.map((l) => l.url)).toEqual([`${OBJETOS}/data/manifest.json`])
    expect(argvs().some((a) => a[0] === 'velas' || a[0] === 'correr')).toBe(false)
    // nada fuera de data/ (ni al lado de la raíz ni en la raíz)
    expect(existsSync(join(base, 'fuera.csv'))).toBe(false)
    expect(existsSync(join(raiz, 'fuera.csv'))).toBe(false)
    for (const f of todos(raiz)) {
      expect(statSync(f).isFile()).toBe(true)
      expect(f.startsWith(join(raiz, 'data')), f).toBe(true)
    }
    expect(todos(raiz).filter((f) => f.startsWith(join(raiz, 'data/raw')))).toEqual([])
  })
})
