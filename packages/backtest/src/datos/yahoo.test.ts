import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { descargar } from './descargar.ts'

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
