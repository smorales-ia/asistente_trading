import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-17 · C19. `servidor.ts` de RF-15 se simula con `vi.mock` (ver preregistro/page.test.tsx).
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('../../../lib/supabase/servidor.ts', () => ({
  crearClienteServidor: (...a: unknown[]) => estado.crear(...a),
  exigirSesion: vi.fn(async () => ({ id: '00000000-0000-4000-8000-0000000000aa' })),
}))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))

import DatosPage from './page.tsx'
import { renderToStaticMarkup } from 'react-dom/server'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const ENTRADAS = [
  { path: 'data/raw/yahoo/GSPC/1d/2024-01.json', source_url: 'https://ejemplo.invalid/a', downloaded_at_utc: '2026-11-26T20:00:00Z', rows: 21, first_ts: '2024-01-02T00:00:00Z', last_ts: '2024-01-31T00:00:00Z', sha256: 'c'.repeat(64) },
  { path: 'data/raw/yahoo/GSPC/1d/2024-02.json', source_url: 'https://ejemplo.invalid/b', downloaded_at_utc: '2026-11-26T20:01:00Z', rows: 1234, first_ts: '2024-02-01T00:00:00Z', last_ts: '2024-02-29T00:00:00Z', sha256: 'c'.repeat(64) },
]
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

beforeEach(() => {
  estado.crear.mockReset()
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-17 · página Datos', () => {
  it('C19 · la página Datos baja el manifiesto con el cliente de la sesión', async () => {
    const download = vi.fn(async (_ruta: string) => ({ data: new Blob([JSON.stringify(ENTRADAS)]), error: null }))
    const buckets: string[] = []
    estado.crear.mockImplementation(() => ({ storage: { from: (b: string) => (buckets.push(b), { download }) } }))
    const html = renderToStaticMarkup((await DatosPage()) as never)
    expect(dec(html)).toContain('Datos')
    expect(html).toContain('<table')
    expect(html).toContain('data/raw/yahoo/GSPC/1d/2024-01.json')
    expect(buckets).toEqual(['datos-mercado'])
    expect(download).toHaveBeenCalledWith('data/manifest.json')

    // el cliente no se puede crear
    estado.crear.mockImplementation(() => {
      throw new Error('SUPABASE_URL no definida')
    })
    const malo = renderToStaticMarkup((await DatosPage()) as never)
    expect(malo).toContain('role="alert"')
    expect(dec(malo)).toContain(CANONICO)
    expect(malo).not.toContain('SUPABASE')
    expect(malo).not.toContain('<table')
  })
})
