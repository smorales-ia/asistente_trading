import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { descargar } from './descargar.ts'

// RF-03 · C3. Contrato de la API: ver yahoo.test.ts (descargar). Datos inventados armados aquí.
function archivos(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)],
  )
}

const CSV = ['observation_date,DGS10', '2024-01-02,3.95', '2024-01-03,', '2024-01-04,4.02', '2024-02-01,4.10', ''].join('\n')

describe('fred · descarga', () => {
  it('C3 · FRED sin clave y siguiendo redirecciones', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'fred-'))
    const f = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(CSV, { status: 200 }))
    await descargar('fred', {
      raiz,
      simbolo: 'DGS10',
      fetch: f as unknown as typeof fetch,
      sleep: async () => {},
      ahora: () => new Date('2026-11-26T20:00:00Z'),
    })

    expect(f).toHaveBeenCalled()
    for (const llamada of f.mock.calls) {
      const url = String(llamada[0])
      expect(url.startsWith('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10')).toBe(true)
      expect(new URL(url).searchParams.has('api_key')).toBe(false)
      const redirect = (llamada[1] as RequestInit | undefined)?.redirect
      expect(redirect).not.toBe('manual')
      expect(redirect).not.toBe('error')
    }

    const guardados = archivos(join(raiz, 'data', 'raw', 'fred'))
    expect(guardados.length).toBeGreaterThanOrEqual(1)
    const manifiesto = JSON.parse(readFileSync(join(raiz, 'data', 'manifest.json'), 'utf8')) as { path: string }[]
    expect(manifiesto.length).toBe(guardados.length)
    for (const e of manifiesto) expect(e.path.startsWith('data/raw/fred/')).toBe(true)

    const enero = guardados.find((g) => g.includes('2024-01'))
    expect(enero).toBeDefined()
    const lineas = readFileSync(enero as string, 'utf8').split('\n').filter((l) => l !== '')
    expect(lineas[0]).toBe('date_utc,value')
    expect(lineas).toContain('2024-01-02,3.95')
    expect(lineas).toContain('2024-01-03,') // el día sin dato queda con value vacío
  })
})
