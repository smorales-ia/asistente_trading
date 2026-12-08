import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { descargar } from './descargar.ts'

// RF-03 · C13 a C15, C20 y C23.
// Contrato de la API: ver yahoo.test.ts (descargar). Un solo servidor falso sirve las 5 fuentes con datos inventados
// (3 velas por mes y símbolo); `dukascopy-node` se simula entero.
const simulado = vi.hoisted(() => {
  const getHistoricalRates = vi.fn()
  return { getHistoricalRates, default: { getHistoricalRates } }
})
vi.mock('dukascopy-node', () => simulado)

const TABLA = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(b: Buffer): number {
  let c = 0xffffffff
  for (const x of b) c = (TABLA[(c ^ x) & 0xff] as number) ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function armarZip(nombre: string, contenido: string): Buffer {
  const datos = Buffer.from(contenido, 'utf8')
  const comp = deflateRawSync(datos)
  const n = Buffer.from(nombre, 'utf8')
  const crc = crc32(datos)
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt16LE(8, 8)
  local.writeUInt16LE(0x21, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(comp.length, 18)
  local.writeUInt32LE(datos.length, 22)
  local.writeUInt16LE(n.length, 26)
  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(20, 4)
  central.writeUInt16LE(20, 6)
  central.writeUInt16LE(8, 10)
  central.writeUInt16LE(0x21, 14)
  central.writeUInt32LE(crc, 16)
  central.writeUInt32LE(comp.length, 20)
  central.writeUInt32LE(datos.length, 24)
  central.writeUInt16LE(n.length, 28)
  const cuerpoLocal = Buffer.concat([local, n, comp])
  const dirCentral = Buffer.concat([central, n])
  const fin = Buffer.alloc(22)
  fin.writeUInt32LE(0x06054b50, 0)
  fin.writeUInt16LE(1, 8)
  fin.writeUInt16LE(1, 10)
  fin.writeUInt32LE(dirCentral.length, 12)
  fin.writeUInt32LE(cuerpoLocal.length, 16)
  return Buffer.concat([cuerpoLocal, dirCentral, fin])
}

function archivos(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)],
  )
}

const PASO_BINANCE: Record<string, number> = { '4h': 14400000, '1d': 86400000 }

/** Servidor falso de las fuentes por HTTP. `fallaNdx` = Yahoo responde siempre 503 a `^NDX` (ruta `%5ENDX`). */
function servidor(fallaNdx = false) {
  return vi.fn(async (url: string | URL | Request, _init?: RequestInit): Promise<Response> => {
    const u = new URL(String(url))
    if (u.host === 'query1.finance.yahoo.com') {
      if (fallaNdx && u.pathname.includes('%5ENDX')) return new Response(null, { status: 503 })
      // un pedido por serie: 3 velas al inicio de cada mes de [period1, period2)
      const p1 = Number(u.searchParams.get('period1'))
      const p2 = Number(u.searchParams.get('period2'))
      const ts: number[] = []
      for (let t = p1 * 1000; t < p2 * 1000; t = Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth() + 1, 1)) {
        for (const d of [0, 1, 2]) ts.push(t / 1000 + d * 86400)
      }
      const q = {
        open: ts.map((_, i) => 100 + i),
        high: ts.map((_, i) => 101 + i),
        low: ts.map((_, i) => 99 + i),
        close: ts.map((_, i) => 100.5 + i),
        volume: ts.map((_, i) => 1000 + i),
      }
      return new Response(JSON.stringify({ chart: { result: [{ timestamp: ts, indicators: { quote: [q] } }], error: null } }))
    }
    if (u.host === 'fred.stlouisfed.org') {
      const serie = u.searchParams.get('id') ?? 'X'
      return new Response(`observation_date,${serie}\n2024-01-02,3.95\n2024-01-03,\n2024-02-01,4.1\n2024-02-02,4.2\n`)
    }
    if (u.host === 'data.binance.vision') {
      const m = /\/klines\/([A-Z]+)\/(\w+)\/([A-Z]+-\w+-(\d{4})-(\d{2}))\.zip(\.CHECKSUM)?$/.exec(u.pathname)
      if (!m) return new Response(null, { status: 404 })
      const [, , tf, nombre, anio, mes, checksum] = m as unknown as string[]
      const primera = Date.UTC(Number(anio), Number(mes) - 1, 1)
      const paso = PASO_BINANCE[tf as string] as number
      const csv =
        [0, 1, 2]
          .map((i) => [primera + i * paso, 100 + i, 110 + i, 90 + i, 105 + i, 12.5 + i, primera + (i + 1) * paso - 1, 1000, 50, 6, 600, 0].join(','))
          .join('\n') + '\n'
      const zip = armarZip(`${nombre}.csv`, csv)
      if (checksum) return new Response(`${createHash('sha256').update(zip).digest('hex')}  ${nombre}.zip\n`)
      return new Response(new Uint8Array(zip))
    }
    if (u.host === 'www.bitstamp.net') {
      const start = Number(u.searchParams.get('start'))
      const ohlc = [0, 1, 2].map((i) => ({
        timestamp: String(start + i * 14400),
        open: '250.5',
        high: '251.5',
        low: '249.5',
        close: '250.75',
        volume: '10.25',
      }))
      return new Response(JSON.stringify({ data: { pair: 'BTC/USD', ohlc } }))
    }
    return new Response(null, { status: 404 })
  })
}

function preparaDukascopy(): void {
  simulado.getHistoricalRates.mockReset()
  simulado.getHistoricalRates.mockImplementation(async (arg: { dates: { from: Date | string | number } }) => {
    const t0 = new Date(arg.dates.from).getTime()
    return [0, 1, 2].map((i) => ({
      timestamp: t0 + i * 3600_000,
      open: 2050 + i,
      high: 2055 + i,
      low: 2045 + i,
      close: 2052 + i,
      volume: 10 + i,
    }))
  })
}

const FUENTES = ['yahoo', 'fred', 'dukascopy', 'binance', 'bitstamp'] as const
const RANGO = { desde: '2024-01', hasta: '2024-02' }

async function bajarTodo(raiz: string, f: ReturnType<typeof servidor>, ahora: string): Promise<void> {
  for (const fuente of FUENTES) {
    await descargar(fuente, {
      raiz,
      ...RANGO,
      fetch: f as unknown as typeof fetch,
      sleep: async () => {},
      ahora: () => new Date(ahora),
    })
  }
}
const manifiesto = (raiz: string): Buffer => readFileSync(join(raiz, 'data', 'manifest.json'))

beforeEach(preparaDukascopy)
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('descargar · orden completa', () => {
  it('C13 · correr dos veces no vuelve a bajar', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'descargar-'))
    const f = servidor()
    await bajarTodo(raiz, f, '2026-11-26T20:00:00Z')
    expect(f.mock.calls.length).toBeGreaterThan(0)
    expect(simulado.getHistoricalRates.mock.calls.length).toBeGreaterThan(0)
    const primero = manifiesto(raiz)

    f.mockClear()
    simulado.getHistoricalRates.mockClear()
    await bajarTodo(raiz, f, '2026-11-27T08:00:00Z')
    expect(f).not.toHaveBeenCalled()
    expect(simulado.getHistoricalRates).not.toHaveBeenCalled()
    expect(manifiesto(raiz).equals(primero)).toBe(true)
  })

  it('C14 · una serie que falla no borra lo ya bajado', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'descargar-'))
    const f = servidor(true) // ^NDX siempre 503
    await expect(
      descargar('yahoo', {
        raiz,
        desde: '2024-01',
        hasta: '2024-03',
        fetch: f as unknown as typeof fetch,
        sleep: async () => {},
        ahora: () => new Date('2026-11-26T20:00:00Z'),
      }),
    ).rejects.toThrow()

    const base = join(raiz, 'data', 'raw', 'yahoo', 'GSPC', '1d')
    expect(archivos(base).map((a) => a.slice(base.length + 1)).sort()).toEqual(['2024-01.csv', '2024-02.csv', '2024-03.csv'])
    const m = JSON.parse(manifiesto(raiz).toString('utf8')) as { path: string }[]
    expect(m).toHaveLength(3)
    expect(m.every((e) => e.path.includes('GSPC'))).toBe(true)
    expect(archivos(join(raiz, 'data', 'raw')).some((g) => g.includes('NDX') || g.includes('GDAXI'))).toBe(false)
    expect(m.some((e) => e.path.includes('NDX') || e.path.includes('GDAXI'))).toBe(false)
    const pedidosNdx = f.mock.calls.filter((c) => String(c[0]).includes('%5ENDX'))
    expect(pedidosNdx).toHaveLength(6)
  })

  it('#46 · C12 · Yahoo, un pedido por serie en la orden completa', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'descargar-'))
    const f = servidor()
    await descargar('yahoo', {
      raiz,
      ...RANGO,
      fetch: f as unknown as typeof fetch,
      sleep: async () => {},
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    })
    const pedidos = f.mock.calls.filter((c) => new URL(String(c[0])).host === 'query1.finance.yahoo.com')
    expect(pedidos).toHaveLength(3)
    expect(new Set(pedidos.map((c) => new URL(String(c[0])).pathname)).size).toBe(3)
    expect(archivos(join(raiz, 'data', 'raw', 'yahoo'))).toHaveLength(6)
  })

  it('C15 · fuente desconocida', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'descargar-'))
    const f = servidor()
    const intento = (async () =>
      descargar('desconocida', {
        raiz,
        fetch: f as unknown as typeof fetch,
        sleep: async () => {},
        ahora: () => new Date('2026-11-26T20:00:00Z'),
      }))()
    const error = await intento.then(
      () => null,
      (e: unknown) => e as Error,
    )
    expect(error).not.toBeNull()
    for (const nombre of FUENTES) expect(String(error?.message)).toContain(nombre)
    expect(f).not.toHaveBeenCalled()
    expect(simulado.getHistoricalRates).not.toHaveBeenCalled()
    expect(existsSync(join(raiz, 'data'))).toBe(false)
  })

  it('C20 · los tests no usan la red', async () => {
    const bomba = vi.fn(() => {
      throw new Error('red prohibida en tests')
    })
    vi.stubGlobal('fetch', bomba)
    const raiz = mkdtempSync(join(tmpdir(), 'descargar-'))
    const f = servidor()
    await bajarTodo(raiz, f, '2026-11-26T20:00:00Z') // las 5 terminan sin error
    expect(f.mock.calls.length).toBeGreaterThan(0) // gemelo de presencia: sí usaron el fetch inyectado
    expect(bomba).not.toHaveBeenCalled()
  })

  it('C23 · formato canónico de data/raw', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'descargar-'))
    await bajarTodo(raiz, servidor(), '2026-11-26T20:00:00Z')
    const todos = archivos(join(raiz, 'data', 'raw'))
    expect(todos.length).toBeGreaterThan(0)
    const vistas = new Set<string>()
    for (const archivo of todos) {
      expect(archivo.endsWith('.csv')).toBe(true)
      const fuente = archivo.slice(join(raiz, 'data', 'raw').length + 1).split(/[\\/]/)[0] as string
      vistas.add(fuente)
      const lineas = readFileSync(archivo, 'utf8').split('\n').filter((l) => l !== '')
      const esFred = fuente === 'fred'
      expect(lineas[0]).toBe(esFred ? 'date_utc,value' : 'ts_utc,open,high,low,close,volume')
      const filas = lineas.slice(1).map((l) => l.split(','))
      expect(filas.length).toBeGreaterThan(0)
      for (const celdas of filas) {
        expect(celdas).toHaveLength(esFred ? 2 : 6)
        if (esFred) {
          expect(celdas[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/)
          expect(celdas[1]).toMatch(/^(-?\d+(\.\d+)?)?$/)
        } else {
          expect(celdas[0]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/)
          for (const c of celdas.slice(1)) expect(c).toMatch(/^-?\d+(\.\d+)?$/)
        }
      }
      const claves = filas.map((c) => c[0] as string)
      expect(new Set(claves).size).toBe(claves.length)
      expect(claves).toEqual([...claves].sort())
    }
    expect([...vistas].sort()).toEqual(['binance', 'bitstamp', 'dukascopy', 'fred', 'yahoo'])
  })
})
