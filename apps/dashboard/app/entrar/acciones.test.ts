import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-15 · C21 y C22. Contrato: `export async function enviarEnlace(estadoPrevio, formData)` devuelve
// `{ estado: 'enviado' }` o `{ estado: 'error', mensaje }` (Server Action; el origen sale de la cabecera `origin`).
const estado = vi.hoisted(() => ({ crear: vi.fn(), cabeceras: new Headers() }))
vi.mock('@supabase/ssr', () => ({ createServerClient: (...a: unknown[]) => estado.crear(...a) }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => estado.cabeceras }))
vi.mock('next/navigation', () => ({
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

import { enviarEnlace } from './acciones.ts'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const signInWithOtp = vi.fn()
const formulario = (correo?: string): FormData => {
  const f = new FormData()
  if (correo !== undefined) f.set('correo', correo)
  return f
}

beforeEach(() => {
  signInWithOtp.mockReset()
  signInWithOtp.mockResolvedValue({ data: {}, error: null })
  estado.crear.mockReset()
  estado.crear.mockImplementation(() => ({ auth: { signInWithOtp, getUser: async () => ({ data: { user: null } }) } }))
  estado.cabeceras = new Headers({ origin: 'https://radar.ejemplo.invalid' })
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-15 · acción enviarEnlace', () => {
  it('C21 · envía el magic link sin crear usuarios', async () => {
    const r = await enviarEnlace({ estado: 'inicial' } as never, formulario('persona@ejemplo.invalid'))
    expect(signInWithOtp).toHaveBeenCalledTimes(1)
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: 'persona@ejemplo.invalid',
      options: { emailRedirectTo: 'https://radar.ejemplo.invalid/auth/confirmar', shouldCreateUser: false },
    })
    expect(r).toEqual({ estado: 'enviado' })
  })

  it('C22 · errores del envío con el mensaje canónico', async () => {
    const esperado = { estado: 'error', mensaje: CANONICO }
    // (a) el servicio responde con error
    signInWithOtp.mockResolvedValue({ data: null, error: { message: 'detalle interno', status: 500 } })
    const a = await enviarEnlace({ estado: 'inicial' } as never, formulario('persona@ejemplo.invalid'))
    expect(a).toEqual(esperado)
    expect(JSON.stringify(a)).not.toContain('detalle interno')
    expect(signInWithOtp).toHaveBeenCalledTimes(1)
    signInWithOtp.mockClear()
    // (b) sin arroba, (c) vacío
    expect(await enviarEnlace({ estado: 'inicial' } as never, formulario('sin-arroba'))).toEqual(esperado)
    expect(await enviarEnlace({ estado: 'inicial' } as never, formulario(''))).toEqual(esperado)
    expect(signInWithOtp).not.toHaveBeenCalled()
    // (d) sin cabecera origin
    estado.cabeceras = new Headers()
    expect(await enviarEnlace({ estado: 'inicial' } as never, formulario('persona@ejemplo.invalid'))).toEqual(esperado)
    expect(signInWithOtp).not.toHaveBeenCalled()
  })
})
