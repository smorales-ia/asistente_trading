import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-15 · C3 (y la base de C1: exigirSesion). Contrato: `crearClienteServidor()` (puede ser async; los dobles
// de cookies de `next/headers` son asíncronos como en Next 16) y `exigirSesion()` (redirige a /entrar sin usuario).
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

import { configuracionPublica, crearClienteServidor } from './servidor.ts'

const AQUI = dirname(fileURLToPath(import.meta.url))

beforeEach(() => {
  estado.crear.mockReset()
  estado.crear.mockImplementation(() => ({ auth: { getUser: async () => ({ data: { user: null } }) } }))
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-15 · cliente de servidor', () => {
  it('C3 · cliente con la URL y la clave publishable del entorno', async () => {
    await Promise.resolve(crearClienteServidor())
    expect(estado.crear).toHaveBeenCalledTimes(1)
    expect(estado.crear.mock.calls[0]![0]).toBe('https://ejemplo.invalid')
    expect(estado.crear.mock.calls[0]![1]).toBe('clave-publica-de-prueba')

    for (const variable of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']) {
      estado.crear.mockClear()
      const guardado = process.env[variable]
      delete process.env[variable]
      await expect(Promise.resolve().then(() => crearClienteServidor())).rejects.toThrow()
      expect(estado.crear).not.toHaveBeenCalled()
      process.env[variable] = guardado
    }

    // grep: ni la clave secreta, ni service_role, ni NEXT_PUBLIC_
    const fuente = readFileSync(join(AQUI, 'servidor.ts'), 'utf8')
    expect(fuente).not.toMatch(/SUPABASE_SECRET_KEY|service_role|NEXT_PUBLIC_/)
  })
})

describe('RF-32 · configuración pública para el navegador', () => {
  it('C20 · configuracionPublica', () => {
    const publica = configuracionPublica as unknown as () => unknown
    expect(publica()).toEqual({ url: 'https://ejemplo.invalid', clave: 'clave-publica-de-prueba' })
    for (const variable of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']) {
      const guardado = process.env[variable]
      delete process.env[variable]
      expect(() => publica(), variable).toThrow()
      process.env[variable] = guardado
    }
  })
})
