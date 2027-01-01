import { beforeEach, describe, expect, it, vi } from 'vitest'
import { csvContador } from '../../../../lib/radar/journal.ts'

// RF-34 · C9 y C10. Contrato: `GET(request)`.
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('@supabase/ssr', () => ({ createServerClient: (...a: unknown[]) => estado.crear(...a) }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
}))

import { GET } from './route.ts'

const get = GET as unknown as (r: Request) => Promise<Response>
const csv = csvContador as unknown as (filas: unknown[]) => string
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const URL_CSV = 'https://ejemplo.invalid/radar/journal/contador.csv'
const FILAS = [
  { cerrada_en: '2026-03-09T02:00:00Z', activo_id: 'xauusd', resultado_usd: -43.5, dolar_observado: 950, resultado_clp: -41325, swap_usd: 2.5 },
  { cerrada_en: '2026-07-15T21:30:00Z', activo_id: 'eurusd', resultado_usd: 1234.5, dolar_observado: null, resultado_clp: null, swap_usd: -1.2 },
]

let ll: unknown[][] = []
function doble(resp: { data: unknown; error: unknown }, usuario: unknown = { id: '00000000-0000-4000-8000-0000000000aa' }) {
  ll = []
  const from = (tabla: string) => {
    ll.push(['from', tabla])
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'neq', 'not', 'order', 'gte', 'lte', 'limit', 'range', 'insert', 'update', 'upsert', 'delete']) {
      q[m] = (...a: unknown[]) => {
        ll.push([m, ...a])
        return q
      }
    }
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(resp).then(ok, ko)
    return q
  }
  estado.crear.mockImplementation(() => ({ from, auth: { getUser: async () => ({ data: { user: usuario }, error: null }) } }))
}

beforeEach(() => {
  estado.crear.mockReset()
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-34 · descarga del CSV', () => {
  it('C9 · descarga del CSV del contador', async () => {
    doble({ data: FILAS, error: null })
    const r = await get(new Request(URL_CSV))
    expect(ll[0]).toEqual(['from', 'journal'])
    const sel = ll.find((l) => l[0] === 'select')!
    expect(String(sel[1]).replace(/\s/g, '')).toBe('cerrada_en,activo_id,resultado_usd,dolar_observado,resultado_clp,swap_usd')
    expect(ll).toContainEqual(['not', 'cerrada_en', 'is', null])
    expect(ll).toContainEqual(['order', 'cerrada_en', { ascending: true }])
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toBe('text/csv; charset=utf-8')
    expect(r.headers.get('content-disposition')).toBe('attachment; filename="journal-contador.csv"')
    expect(r.headers.get('cache-control')).toBe('no-store')
    const bytes = await r.arrayBuffer()
    expect([...new Uint8Array(bytes).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)).toBe(csv(FILAS))
  })

  it('RF-34 · C2 · el CSV deja fuera las órdenes no llenadas', async () => {
    doble({ data: FILAS, error: null })
    const r = await get(new Request(URL_CSV))
    expect(ll).toContainEqual(['neq', 'motivo_cierre', 'no_llenada'])
    expect(ll).toContainEqual(['not', 'cerrada_en', 'is', null])
    expect(ll).toContainEqual(['order', 'cerrada_en', { ascending: true }])
    expect(ll[0]).toEqual(['from', 'journal'])
    expect(String(ll.find((l) => l[0] === 'select')![1]).replace(/\s/g, '')).toBe('cerrada_en,activo_id,resultado_usd,dolar_observado,resultado_clp,swap_usd')
    expect(ll.map((l) => l[0]).filter((m) => !['from', 'select', 'not', 'neq', 'order'].includes(m as string))).toEqual([])
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toBe('text/csv; charset=utf-8')
    expect(r.headers.get('content-disposition')).toBe('attachment; filename="journal-contador.csv"')
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(await r.arrayBuffer())).toBe(csv(FILAS))
  })

  it('C10 · CSV sin sesión o con error', async () => {
    doble({ data: FILAS, error: null }, null)
    const a = await get(new Request(URL_CSV))
    expect(a.status).toBe(307)
    expect(a.headers.get('location') ?? '').toMatch(/\/entrar$/)
    expect(ll).toEqual([])
    doble({ data: FILAS, error: null })
    delete process.env['SUPABASE_PUBLISHABLE_KEY']
    const b = await get(new Request(URL_CSV))
    process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
    doble({ data: null, error: { message: 'detalle interno', code: '42501' } })
    const c = await get(new Request(URL_CSV))
    for (const r of [b, c]) {
      expect(r.status).toBe(500)
      expect(await r.text()).toBe(CANONICO)
    }
  })
})
