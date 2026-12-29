import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-35 · C13. Contrato: `reintentarNotificacion(id)` → `{ ok: true }` | `{ ok: false, mensaje }`.
const estado = vi.hoisted(() => ({ crear: vi.fn(), revalidar: vi.fn() }))
vi.mock('../../../lib/supabase/servidor.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  crearClienteServidor: (...a: unknown[]) => estado.crear(...a),
  exigirSesion: async () => ({ id: 'u' }),
}))
vi.mock('next/cache', () => ({ revalidatePath: (...a: unknown[]) => estado.revalidar(...a) }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
}))

import { reintentarNotificacion } from './acciones.ts'

const reintentar = reintentarNotificacion as unknown as (id: string) => Promise<unknown>
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const ID = '33333333-3333-3333-3333-333333333333'
const rpc = vi.fn()
// Sin `from`: cualquier escritura directa revienta la prueba.
const cliente = { rpc, auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) } }

beforeEach(() => {
  rpc.mockReset()
  rpc.mockResolvedValue({ data: 'pendiente', error: null })
  estado.crear.mockReset()
  estado.crear.mockResolvedValue(cliente)
  estado.revalidar.mockReset()
})

describe('RF-35 · acción reintentarNotificacion', () => {
  it('C13 · reintentar por RPC y mensaje canónico', async () => {
    expect(await reintentar(ID)).toEqual({ ok: true })
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('reintentar_notificacion', { p_notificacion_id: ID })
    expect(estado.revalidar).toHaveBeenCalledWith('/radar/sistema')
    estado.revalidar.mockClear()

    const esperado = { ok: false, mensaje: CANONICO }
    rpc.mockResolvedValue({ data: null, error: { message: 'no_autorizado' } })
    expect(await reintentar(ID)).toEqual(esperado)
    rpc.mockRejectedValue(new Error('no_autorizado'))
    expect(await reintentar(ID)).toEqual(esperado)
    estado.crear.mockRejectedValue(new Error('sin configuración'))
    expect(await reintentar(ID)).toEqual(esperado)
    estado.crear.mockResolvedValue(cliente)
    rpc.mockClear()
    for (const id of ['no-es-uuid', '']) expect(await reintentar(id), id).toEqual(esperado)
    expect(rpc).not.toHaveBeenCalled()
    expect(estado.revalidar).not.toHaveBeenCalled()
  })
})
