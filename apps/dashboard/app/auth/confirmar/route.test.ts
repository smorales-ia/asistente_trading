import { createElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-15 · C24. Contrato: `export async function GET(request: Request): Promise<Response>`; canjea `code` con
// `auth.exchangeCodeForSession(code)` y responde 307 a /radar (Spec §4.6 INT-1 P5; ignora `next`) o a /entrar?error=1.
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('@supabase/ssr', () => ({ createServerClient: (...a: unknown[]) => estado.crear(...a) }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

import { GET } from './route.ts'
import EntrarPage from '../../entrar/page.tsx'
import { renderToStaticMarkup } from 'react-dom/server'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const canje = vi.fn()

beforeEach(() => {
  canje.mockReset()
  estado.crear.mockReset()
  estado.crear.mockImplementation(() => ({ auth: { exchangeCodeForSession: canje, getUser: async () => ({ data: { user: null } }) } }))
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-15 · /auth/confirmar', () => {
  it('RF-32 · C11 · el enlace del correo lleva a /radar', async () => {
    // (a) código válido
    canje.mockResolvedValue({ data: {}, error: null })
    const a = await GET(new Request('https://ejemplo.invalid/auth/confirmar?code=abc'))
    expect(canje).toHaveBeenCalledWith('abc')
    expect(a.status).toBe(307)
    expect(a.headers.get('location') ?? '').toMatch(/\/radar$/)
    // (d) el parámetro next se ignora
    canje.mockClear()
    const d = await GET(new Request('https://ejemplo.invalid/auth/confirmar?code=abc&next=https://otro.invalid'))
    expect(canje).toHaveBeenCalledWith('abc')
    expect(d.status).toBe(307)
    expect(d.headers.get('location') ?? '').toMatch(/\/radar$/)
    expect(d.headers.get('location') ?? '').not.toContain('otro.invalid')
    // (b) el canje falla
    canje.mockClear()
    canje.mockResolvedValue({ data: null, error: { message: 'detalle interno' } })
    const b = await GET(new Request('https://ejemplo.invalid/auth/confirmar?code=abc'))
    expect(b.status).toBe(307)
    expect(b.headers.get('location') ?? '').toMatch(/\/entrar\?error=1$/)
    // (c) sin code: no se llama el canje
    canje.mockClear()
    const c = await GET(new Request('https://ejemplo.invalid/auth/confirmar'))
    expect(canje).not.toHaveBeenCalled()
    expect(c.status).toBe(307)
    expect(c.headers.get('location') ?? '').toMatch(/\/entrar\?error=1$/)
  })

  it('C24 · /entrar con error=1 muestra el mensaje canónico', async () => {
    const searchParams = Object.assign(Promise.resolve({ error: '1' }), { error: '1' })
    const html = renderToStaticMarkup(createElement('div', null, (await EntrarPage({ searchParams } as never)) as never))
    expect(html).toContain('role="alert"')
    expect(html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).toContain(CANONICO)
  })
})
