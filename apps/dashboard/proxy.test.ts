import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-15 · C28. `proxy.ts` solo refresca la sesión: nunca redirige (la redirección es de exigirSesion()).
// Contrato: `export async function proxy(request: NextRequest): Promise<Response>` y `export const config = { matcher }`.
const estado = vi.hoisted(() => ({ crear: vi.fn(), getUser: vi.fn() }))
vi.mock('@supabase/ssr', () => ({ createServerClient: (...a: unknown[]) => estado.crear(...a) }))

import { NextRequest } from 'next/server'
import { config, proxy } from './proxy.ts'

beforeEach(() => {
  estado.crear.mockReset()
  estado.getUser.mockReset()
  estado.getUser.mockResolvedValue({ data: { user: null }, error: null })
  estado.crear.mockImplementation(() => ({ auth: { getUser: estado.getUser } }))
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-15 · proxy', () => {
  it('C28 · proxy solo refresca la sesión', async () => {
    const r = await proxy(new NextRequest('https://ejemplo.invalid/backtest'))
    expect(estado.crear).toHaveBeenCalledTimes(1)
    expect(estado.crear.mock.calls[0]![0]).toBe('https://ejemplo.invalid')
    expect(estado.crear.mock.calls[0]![1]).toBe('clave-publica-de-prueba')
    expect(estado.getUser).toHaveBeenCalledTimes(1)
    expect(r.headers.get('location')).toBeNull()

    // sin variables: respuesta sin Location y sin crear el cliente
    delete process.env['SUPABASE_URL']
    delete process.env['SUPABASE_PUBLISHABLE_KEY']
    estado.crear.mockClear()
    const sinVars = await proxy(new NextRequest('https://ejemplo.invalid/backtest'))
    expect(sinVars.headers.get('location')).toBeNull()
    expect(estado.crear).not.toHaveBeenCalled()

    // el matcher excluye lo estático
    const matcher = ([] as string[]).concat(config.matcher as string | string[]).join('|')
    for (const excluido of ['_next/static', '_next/image', 'favicon.ico']) expect(matcher).toContain(excluido)
  })
})
