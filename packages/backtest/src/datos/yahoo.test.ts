import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { descargar } from './descargar.ts'
import { USER_AGENT } from './http.ts'

// RF-03 · C2.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   descargar(fuente, { raiz, desde?, hasta?, simbolo?, timeframe?, fetch, sleep, ahora: () => Date }): Promise<void>
//   (desde / hasta = AAAA-MM; simbolo y timeframe filtran el catálogo; la raíz del paquete es una carpeta temporal)
// Los datos son inventados y se arman aquí (la respuesta de `yahoo-gspc-2024-01.json` no se puede leer sin conocerla).
function archivos(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)],
  )
}

function respuestaV8(): Response {
  const t0 = 1704067200 // 2024-01-01T00:00:00Z
  const ts = Array.from({ length: 22 }, (_, i) => t0 + i * 86400)
  const close = ts.map((_, i) => (i === 5 ? null : 100.5 + i))
  const cuerpo = {
    chart: {
      result: [
        {
          meta: { symbol: '^GSPC' },
          timestamp: ts,
          indicators: {
            quote: [
              {
                open: ts.map((_, i) => 100 + i),
                high: ts.map((_, i) => 101 + i),
                low: ts.map((_, i) => 99 + i),
                close,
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

describe('yahoo · descarga', () => {
  it('C2 · Yahoo un mes con el endpoint v8', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'yahoo-'))
    const f = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => respuestaV8())
    const sleep = vi.fn(async (_ms: number) => {})
    await descargar('yahoo', {
      raiz,
      desde: '2024-01',
      hasta: '2024-01',
      simbolo: '^GSPC',
      fetch: f as unknown as typeof fetch,
      sleep,
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    })

    expect(f).toHaveBeenCalledTimes(1)
    const url = String(f.mock.calls[0]?.[0])
    expect(url.startsWith('https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?')).toBe(true)
    const q = new URL(url).searchParams
    expect(q.get('interval')).toBe('1d')
    expect(q.get('period1')).toBe('1704067200')
    expect(q.get('period2')).toBe('1706745600')

    const guardados = archivos(join(raiz, 'data', 'raw', 'yahoo'))
    expect(guardados).toHaveLength(1)
    const archivo = guardados[0] as string
    expect(archivo).toContain('2024-01')
    const lineas = readFileSync(archivo, 'utf8').split('\n').filter((l) => l !== '')
    expect(lineas[0]).toBe('ts_utc,open,high,low,close,volume')
    expect(lineas).toHaveLength(1 + 21)
    // la vela con close null (6.º día) no se guarda; su vecina sí
    expect(lineas.some((l) => l.startsWith('2024-01-06T00:00:00Z,'))).toBe(false)
    expect(lineas.some((l) => l.startsWith('2024-01-05T00:00:00Z,'))).toBe(true)
    expect(lineas.some((l) => l.startsWith('2024-01-07T00:00:00Z,'))).toBe(true)

    const manifiesto = JSON.parse(readFileSync(join(raiz, 'data', 'manifest.json'), 'utf8')) as {
      path: string
      rows: number
    }[]
    expect(manifiesto).toHaveLength(1)
    expect(manifiesto[0]?.rows).toBe(21)
    expect(manifiesto[0]?.path).toContain('2024-01')
  })
})

// #46 · un pedido por serie y espera larga ante 429. Datos inventados; nunca la red.
interface EntradaManifiestoPrueba {
  path: string
  source_url: string
  downloaded_at_utc: string
  rows: number
  first_ts: string
  sha256: string
}
const leerManifiestoPrueba = (raiz: string): EntradaManifiestoPrueba[] =>
  JSON.parse(readFileSync(join(raiz, 'data', 'manifest.json'), 'utf8')) as EntradaManifiestoPrueba[]

/** Servidor falso de Yahoo: 3 velas diarias (días 1, 2 y 3 a las 00:00 UTC) al inicio de cada mes de [period1, period2). */
function servidorPorMeses(conVelas: (mes: string) => boolean = () => true) {
  return vi.fn(async (url: string | URL | Request, _init?: RequestInit): Promise<Response> => {
    const u = new URL(String(url))
    const p1 = Number(u.searchParams.get('period1')) * 1000
    const p2 = Number(u.searchParams.get('period2')) * 1000
    const ts: number[] = []
    for (let t = p1; t < p2; t = Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth() + 1, 1)) {
      if (!conVelas(new Date(t).toISOString().slice(0, 7))) continue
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
  })
}

const ORDEN_Q1 = { desde: '2024-01', hasta: '2024-03', simbolo: '^GSPC' }

describe('#46 · Yahoo en un pedido por serie', () => {
  it('C1 · un solo pedido para varios meses', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'yahoo-'))
    const f = servidorPorMeses()
    await descargar('yahoo', {
      raiz,
      ...ORDEN_Q1,
      fetch: f as unknown as typeof fetch,
      sleep: async () => {},
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    })
    expect(f).toHaveBeenCalledTimes(1)
    const url = String(f.mock.calls[0]?.[0])
    const q = new URL(url).searchParams
    expect(q.get('period1')).toBe('1704067200')
    expect(q.get('period2')).toBe('1711929600')
    expect(q.get('interval')).toBe('1d')

    const base = join(raiz, 'data', 'raw', 'yahoo', 'GSPC', '1d')
    expect(archivos(base).map((a) => a.slice(base.length + 1)).sort()).toEqual(['2024-01.csv', '2024-02.csv', '2024-03.csv'])
    const m = leerManifiestoPrueba(raiz)
    expect(m).toHaveLength(3)
    for (const mes of ['2024-01', '2024-02', '2024-03']) {
      const e = m.find((x) => x.path.includes(mes))
      expect(e?.rows).toBe(3)
      expect(e?.first_ts).toBe(`${mes}-01T00:00:00Z`)
      expect(e?.source_url).toBe(url)
    }
  })

  it('C2 · meses ya bajados en medio del rango', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'yahoo-'))
    const f = servidorPorMeses()
    const red = { fetch: f as unknown as typeof fetch, sleep: async () => {} }
    await descargar('yahoo', { raiz, desde: '2024-02', hasta: '2024-02', simbolo: '^GSPC', ...red, ahora: () => new Date('2026-11-26T20:00:00Z') })
    const febrero = leerManifiestoPrueba(raiz).find((e) => e.path.includes('2024-02'))
    expect(febrero?.downloaded_at_utc).toBe('2026-11-26T20:00:00Z')

    f.mockClear()
    await descargar('yahoo', { raiz, ...ORDEN_Q1, ...red, ahora: () => new Date('2026-11-27T08:00:00Z') })
    expect(f).toHaveBeenCalledTimes(1)
    const q = new URL(String(f.mock.calls[0]?.[0])).searchParams
    expect(q.get('period1')).toBe('1704067200')
    expect(q.get('period2')).toBe('1711929600')

    const m = leerManifiestoPrueba(raiz)
    expect(m).toHaveLength(3)
    expect(m.find((e) => e.path.includes('2024-02'))).toEqual(febrero)
    expect(m.find((e) => e.path.includes('2024-01'))?.downloaded_at_utc).toBe('2026-11-27T08:00:00Z')
    expect(m.find((e) => e.path.includes('2024-03'))?.downloaded_at_utc).toBe('2026-11-27T08:00:00Z')
  })

  it('C3 · mes sin velas dentro del rango', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'yahoo-'))
    const f = servidorPorMeses((mes) => mes !== '2024-02')
    const orden = {
      raiz,
      ...ORDEN_Q1,
      fetch: f as unknown as typeof fetch,
      sleep: async () => {},
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    }
    await descargar('yahoo', orden)
    const base = join(raiz, 'data', 'raw', 'yahoo', 'GSPC', '1d')
    expect(archivos(base).map((a) => a.slice(base.length + 1)).sort()).toEqual(['2024-01.csv', '2024-03.csv'])
    expect(JSON.parse(readFileSync(join(raiz, 'data', 'meses-sin-datos.json'), 'utf8'))).toEqual({
      'data/raw/yahoo/GSPC/1d/': ['2024-02'],
    })
    expect(f).toHaveBeenCalledTimes(1)

    f.mockClear()
    await descargar('yahoo', orden)
    expect(f).not.toHaveBeenCalled()
  })

  it('C4 · sin meses pendientes no hay pedido', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'yahoo-'))
    const f = servidorPorMeses()
    const orden = {
      raiz,
      ...ORDEN_Q1,
      fetch: f as unknown as typeof fetch,
      sleep: async () => {},
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    }
    await descargar('yahoo', orden)
    expect(f).toHaveBeenCalledTimes(1) // gemelo de presencia: la primera corrida sí pidió
    const antes = readFileSync(join(raiz, 'data', 'manifest.json'))
    f.mockClear()
    await descargar('yahoo', orden)
    expect(f).not.toHaveBeenCalled()
    expect(readFileSync(join(raiz, 'data', 'manifest.json')).equals(antes)).toBe(true)
  })

  it('C5 · Yahoo usa la espera larga ante 429', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'yahoo-'))
    const f = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(null, { status: 429 }))
    const sleep = vi.fn(async (_ms: number) => {})
    await expect(
      descargar('yahoo', {
        raiz,
        ...ORDEN_Q1,
        fetch: f as unknown as typeof fetch,
        sleep,
        ahora: () => new Date('2026-11-26T20:00:00Z'),
      }),
    ).rejects.toThrow(/HTTP 429 tras 6 intentos/)
    expect(f).toHaveBeenCalledTimes(6)
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([15000, 30000, 60000, 120000, 240000])
    expect(archivos(join(raiz, 'data', 'raw', 'yahoo'))).toHaveLength(0)
    expect(existsSync(join(raiz, 'data', 'meses-sin-datos.json'))).toBe(false)
  })
})

// Yahoo responde 429 si el pedido no lleva el User-Agent de `http.ts` (medido el 15-dic-2026): este test fija que el
// descargador lo mande, para que nadie lo saque sin darse cuenta.
describe('yahoo · User-Agent', () => {
  it('manda el User-Agent de las descargas en el pedido', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'yahoo-ua-'))
    const f = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => respuestaV8())
    const sleep = vi.fn(async (_ms: number) => {})
    await descargar('yahoo', {
      raiz,
      desde: '2024-01',
      hasta: '2024-01',
      simbolo: '^GSPC',
      fetch: f as unknown as typeof fetch,
      sleep,
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    })

    expect(f).toHaveBeenCalledTimes(1)
    const init = f.mock.calls[0]?.[1]
    const cabeceras = (init?.headers ?? {}) as Record<string, string>
    expect(cabeceras['User-Agent']).toBe(USER_AGENT)
  })
})
