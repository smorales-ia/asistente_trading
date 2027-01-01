import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ESPERA_BASE_MS, MAX_INTENTOS, prepararDatos } from './datos-mercado.ts'

// RF-18 · C14 a C17 (paso de datos: bucket `datos-mercado`).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   prepararDatos({ raiz, env, fetch, sleep, ejecutar }): Promise<{ codigo; stdout; stderr }>
//     raiz = carpeta del paquete (data/ y results/); env = SUPABASE_URL y SUPABASE_SECRET_KEY; fetch y sleep = dobles;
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
  const sleep = vi.fn(async (_ms: number) => {})
  const r = await prepararDatos({ raiz, env: opciones.env ?? ENV, fetch: fetchDoble as unknown as typeof fetch, sleep, ejecutar })
  return { r, fetchDoble, ejecutar, sleep }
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

// Tarea 69 · C1 a C5 (la semilla de Yahoo sembrada desde el PC: `data/semilla.json` del bucket).
const S1 = 'data/raw/yahoo/GSPC/1d/2024-01.csv'
const S2 = 'data/raw/dukascopy/XAUUSD/1h/2024-01.csv'
const S3 = 'data/raw/fred/DGS10/1d/2024-01.csv'
const BYTES_S: Record<string, Buffer> = {
  [S1]: Buffer.from([0x74, 0x73, 0x2c, 0xff, 0x00, 0x0d, 0x0a, 0xc3, 0x28]),
  [S2]: Buffer.from('ts_utc,open\n2024-01-02T00:00:00Z,2050.5\n', 'utf8'),
  [S3]: Buffer.from('date_utc,value\n2024-01-02,3.95\n', 'utf8'),
}
const SHA_S: Record<string, string> = { [S1]: 'b'.repeat(64), [S2]: 'c'.repeat(64), [S3]: 'd'.repeat(64) }
const entradaS = (path: string) => ({ ...entrada(path), sha256: SHA_S[path] ?? 'e'.repeat(64) })
const SEMILLA = [entradaS(S1), entradaS(S2)]
const RUTA_SEMILLA = `${OBJETOS}/data/semilla.json`

/** Bucket sin manifiesto y con semilla de dos entradas y sus bytes. */
const bucketConSemilla: Responder = (l) => {
  if (l.metodo !== 'GET') return undefined
  if (l.url === `${OBJETOS}/data/manifest.json`) return json(404, { error: 'not_found' })
  if (l.url === RUTA_SEMILLA) return new Response(JSON.stringify(SEMILLA), { status: 200 })
  for (const p of [S1, S2]) if (l.url === `${OBJETOS}/${p}`) return new Response(BYTES_S[p], { status: 200 })
  return undefined
}

const gets = (): string[] => llamadas.filter((l) => l.metodo === 'GET').map((l) => l.url)
const ORDEN_COMPLETA = [
  ['descargar', 'yahoo'],
  ['descargar', 'fred'],
  ['descargar', 'dukascopy'],
  ['descargar', 'binance'],
  ['descargar', 'bitstamp'],
  ['verificar-datos'],
  ['velas'],
]

describe('paso de datos · semilla', () => {
  it('C1 · siembra antes de descargar', async () => {
    let manifiestoAlDescargarYahoo: { path: string; sha256: string }[] | undefined
    const { r } = await correr(bucketConSemilla, {
      ejecutar: (a) => {
        if (a[0] === 'descargar' && a[1] === 'yahoo')
          manifiestoAlDescargarYahoo = JSON.parse(readFileSync(join(raiz, 'data/manifest.json'), 'utf8'))
        return 0
      },
    })
    expect(r.codigo).toBe(0)
    const pedidos = gets()
    expect(pedidos).toContain(RUTA_SEMILLA)
    for (const p of [S1, S2]) expect(pedidos).toContain(`${OBJETOS}/${p}`)
    const primeraDescarga = ejecutadas.find((e) => e.argv[0] === 'descargar')!
    for (const l of llamadas.filter((x) => x.metodo === 'GET' && x.url !== `${OBJETOS}/data/manifest.json`))
      expect(l.n, l.url).toBeLessThan(primeraDescarga.n)
    for (const p of [S1, S2]) expect(readFileSync(join(raiz, p))).toEqual(BYTES_S[p])
    expect(manifiestoAlDescargarYahoo).toBeDefined()
    const porPath = new Map(manifiestoAlDescargarYahoo!.map((e) => [e.path, e.sha256]))
    expect(porPath.get(S1)).toBe(SHA_S[S1])
    expect(porPath.get(S2)).toBe(SHA_S[S2])
    expect(argvs()).toEqual(ORDEN_COMPLETA)
    expect(r.stdout.split('\n').some((x) => x.includes('data/semilla.json') && /\b2\b/.test(x))).toBe(true)
    expect(globalFetch).not.toHaveBeenCalled()
  })

  it('C2 · el manifiesto subido incluye lo sembrado', async () => {
    const { r } = await correr(bucketConSemilla, {
      ejecutar: (a) => {
        if (a[0] === 'descargar' && a[1] === 'fred') {
          mkdirSync(dirname(join(raiz, S3)), { recursive: true })
          writeFileSync(join(raiz, S3), BYTES_S[S3]!)
          const previo = JSON.parse(readFileSync(join(raiz, 'data/manifest.json'), 'utf8')) as unknown[]
          writeFileSync(join(raiz, 'data/manifest.json'), JSON.stringify([...previo, entradaS(S3)], null, 2) + '\n')
        }
        return 0
      },
    })
    expect(r.codigo).toBe(0)
    const subidas = llamadas.filter((l) => l.metodo === 'POST')
    expect(subidas).toHaveLength(4)
    expect(subidas.map((l) => l.url).sort()).toEqual([`${OBJETOS}/data/manifest.json`, `${OBJETOS}/${S1}`, `${OBJETOS}/${S2}`, `${OBJETOS}/${S3}`].sort())
    for (const s of subidas) {
      expect(s.cab.get('x-upsert'), s.url).toBe('true')
      const ruta = s.url.slice(`${OBJETOS}/`.length)
      expect(s.cuerpo, s.url).toEqual(readFileSync(join(raiz, ruta)))
    }
    for (const p of [S1, S2]) expect(subidas.find((s) => s.url === `${OBJETOS}/${p}`)!.cuerpo).toEqual(BYTES_S[p])
    const ultimo = subidas[subidas.length - 1]!
    expect(ultimo.url).toBe(`${OBJETOS}/data/manifest.json`)
    const subido = JSON.parse(ultimo.cuerpo!.toString('utf8')) as { path: string; sha256: string }[]
    expect(subido.map((e) => e.path).sort()).toEqual([S1, S2, S3].sort())
    expect(subido.find((e) => e.path === S1)!.sha256).toBe(SHA_S[S1])
    expect(subido.find((e) => e.path === S2)!.sha256).toBe(SHA_S[S2])
    expect(llamadas.filter((l) => l.url === RUTA_SEMILLA && l.metodo !== 'GET')).toEqual([])
    // gemelo de presencia: la semilla sí se consultó
    expect(gets()).toContain(RUTA_SEMILLA)
  })

  it.each([400, 404])('C3 · sin semilla, todo como hoy (400 y 404) (%i)', async (estado) => {
    const sinSemilla: Responder = (l) => {
      if (l.metodo !== 'GET') return undefined
      if (l.url === `${OBJETOS}/data/manifest.json`) return json(estado, { error: 'not_found' })
      if (l.url === RUTA_SEMILLA) return json(estado, { error: 'not_found' })
      return undefined
    }
    const { r } = await correr(sinSemilla, {
      ejecutar: (a) => {
        if (a[0] === 'descargar' && a[1] === 'yahoo') {
          mkdirSync(dirname(join(raiz, P1)), { recursive: true })
          writeFileSync(join(raiz, P1), BYTES[P1]!)
          writeFileSync(join(raiz, 'data/manifest.json'), JSON.stringify([entrada(P1)], null, 2) + '\n')
        }
        return 0
      },
    })
    expect(r.codigo).toBe(0)
    expect(gets()).toEqual([`${OBJETOS}/data/manifest.json`, RUTA_SEMILLA])
    expect(argvs()).toEqual(ORDEN_COMPLETA)
    const subidas = llamadas.filter((l) => l.metodo === 'POST')
    expect(subidas.map((l) => l.url)).toEqual([`${OBJETOS}/${P1}`, `${OBJETOS}/data/manifest.json`])
    expect(llamadas.filter((l) => l.url === RUTA_SEMILLA && l.metodo !== 'GET')).toEqual([])
  })

  it.each(['../fuera.csv', 'data/raw/../../fuera.csv', '/tmp/fuera.csv'])('C4 · un path de la semilla no sale de data/raw (%s)', async (path) => {
    const { r } = await correr((l) => {
      if (l.metodo !== 'GET') return undefined
      if (l.url === `${OBJETOS}/data/manifest.json`) return json(404, { error: 'not_found' })
      if (l.url === RUTA_SEMILLA) return new Response(JSON.stringify([entradaS(path)]), { status: 200 })
      return undefined
    })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain(path)
    expect(llamadas.map((l) => l.url)).toEqual([`${OBJETOS}/data/manifest.json`, RUTA_SEMILLA])
    expect(ejecutadas).toEqual([])
    expect(existsSync(join(base, 'fuera.csv'))).toBe(false)
    expect(existsSync(join(raiz, 'fuera.csv'))).toBe(false)
    expect(existsSync(join(raiz, 'data/raw')) ? todos(join(raiz, 'data/raw')) : []).toEqual([])
  })

  describe('C5 · errores de la semilla sin clave ni cuerpo', () => {
    const casos: [string, Responder, string[]][] = [
      [
        'a · la semilla responde 500',
        (l) => {
          if (l.metodo !== 'GET') return undefined
          if (l.url === `${OBJETOS}/data/manifest.json`) return json(404, {})
          if (l.url === RUTA_SEMILLA) return json(500, { message: 'detalle interno' })
          return undefined
        },
        ['500', 'data/semilla.json'],
      ],
      [
        'b · un archivo de la semilla responde 503',
        (l) => {
          if (l.metodo !== 'GET') return undefined
          if (l.url === `${OBJETOS}/data/manifest.json`) return json(404, {})
          if (l.url === RUTA_SEMILLA) return new Response(JSON.stringify([entradaS(S1)]), { status: 200 })
          if (l.url === `${OBJETOS}/${S1}`) return json(503, { message: 'detalle interno' })
          return undefined
        },
        ['503', S1],
      ],
      [
        'c · la semilla no es JSON',
        (l) => {
          if (l.metodo !== 'GET') return undefined
          if (l.url === `${OBJETOS}/data/manifest.json`) return json(404, {})
          if (l.url === RUTA_SEMILLA) return new Response('no es json', { status: 200 })
          return undefined
        },
        ['data/semilla.json'],
      ],
    ]
    it.each(casos)('%s', async (_n, responder, esperados) => {
      const { r } = await correr(responder)
      expect(r.codigo).toBe(1)
      for (const e of esperados) expect(r.stderr).toContain(e)
      for (const t of [r.stdout, r.stderr]) {
        expect(t).not.toContain(CLAVE)
        expect(t).not.toContain('detalle interno')
      }
      expect(argvs().some((a) => a[0] === 'descargar')).toBe(false)
      expect(llamadas.filter((l) => l.metodo === 'POST')).toEqual([])
    })
  })

  // Lo que un test con dobles no veía si nadie lo pedía: una corrida baja (y sube) más de mil archivos de a uno. Sin
  // reintentos, un 500 suelto o un corte de red de Storage tumbaba horas de trabajo. `reanudar.ts` ya reintentaba; el
  // paso de datos, que es el que más pedidos hace, no.
  describe('reintentos al bucket', () => {
    it('un 503 al bajar un archivo se reintenta y la corrida sigue', async () => {
      let veces = 0
      const { r, sleep } = await correr((l) => {
        if (l.metodo === 'GET' && l.url === `${OBJETOS}/${P1}`) {
          return ++veces < MAX_INTENTOS ? json(503, { message: 'detalle interno' }) : new Response(BYTES[P1], { status: 200 })
        }
        return bucketConManifiesto(l)
      })
      expect(veces).toBe(MAX_INTENTOS)
      expect(r.codigo).toBe(0)
      expect(readFileSync(join(raiz, P1)).equals(BYTES[P1] as Buffer)).toBe(true)
      expect(sleep).toHaveBeenCalled()
      // y la espera crece entre intentos, no es un bucle apretado
      expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([ESPERA_BASE_MS, ESPERA_BASE_MS * 2])
    })

    it('un corte de red al bajar un archivo se reintenta y la corrida sigue', async () => {
      let veces = 0
      const { r } = await correr((l) => {
        if (l.metodo === 'GET' && l.url === `${OBJETOS}/${P1}` && ++veces < MAX_INTENTOS) throw new Error('socket hang up')
        return bucketConManifiesto(l)
      })
      expect(veces).toBe(MAX_INTENTOS)
      expect(r.codigo).toBe(0)
    })

    it('un 404 no se reintenta: no mejora esperando', async () => {
      let veces = 0
      const { r } = await correr((l) => {
        if (l.metodo === 'GET' && l.url === `${OBJETOS}/data/manifest.json`) {
          veces++
          return json(404, {})
        }
        if (l.metodo === 'GET' && l.url === `${OBJETOS}/data/semilla.json`) return json(404, {})
        return undefined
      })
      expect(veces).toBe(1)
      expect(r.stdout).toContain('no tiene data/manifest.json')
    })

    it('tras agotar los intentos el error nombra la operación, sin clave ni cuerpo', async () => {
      const { r } = await correr((l) => {
        if (l.metodo === 'GET' && l.url === `${OBJETOS}/${P1}`) return json(503, { message: 'detalle interno' })
        return bucketConManifiesto(l)
      })
      expect(r.codigo).toBe(1)
      expect(r.stderr).toContain('503')
      expect(r.stderr).toContain(P1)
      for (const t of [r.stdout, r.stderr]) {
        expect(t).not.toContain(CLAVE)
        expect(t).not.toContain('detalle interno')
      }
    })
  })
})
