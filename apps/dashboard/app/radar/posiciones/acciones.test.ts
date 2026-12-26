import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-33 · C14 a C16. Contrato: `cerrarPosicion(previo, formData)` → `{ estado: 'ok' }` | `{ estado: 'error', mensaje }`.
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

import { cerrarPosicion } from './acciones.ts'

const cerrar = cerrarPosicion as unknown as (previo: unknown, f: FormData) => Promise<unknown>
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const ID = '11111111-1111-4111-8111-111111111111'
const BASE = { posicion_id: ID, precio: '1960', motivo: 'gap', swap_usd: '2,5', captura_url: 'https://ejemplo.invalid/captura.png', dolar_observado: '950' }
const rpc = vi.fn()
const cliente = { rpc, auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) } }
const llamar = (cambios: Record<string, string> = {}) => {
  const f = new FormData()
  for (const [k, v] of Object.entries({ ...BASE, ...cambios })) f.set(k, v)
  return cerrar({ estado: 'inicial' }, f)
}

beforeEach(() => {
  rpc.mockReset()
  rpc.mockResolvedValue({ data: null, error: null })
  estado.crear.mockReset()
  estado.crear.mockResolvedValue(cliente)
  estado.revalidar.mockReset()
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-33 · acción cerrarPosicion', () => {
  it('C14 · Cerré llama a cerrar_posicion con los seis argumentos', async () => {
    const r = await llamar()
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('cerrar_posicion', { posicion_id: ID, precio: 1960, motivo: 'gap', swap_usd: 2.5, captura_url: 'https://ejemplo.invalid/captura.png', dolar_observado: 950 })
    expect(estado.revalidar).toHaveBeenCalledWith('/radar/posiciones')
    expect(r).toEqual({ estado: 'ok' })
    rpc.mockClear()
    await llamar({ captura_url: '', dolar_observado: '' })
    expect(rpc).toHaveBeenCalledWith('cerrar_posicion', { posicion_id: ID, precio: 1960, motivo: 'gap', swap_usd: 2.5, captura_url: null, dolar_observado: null })
  })

  it('C15 · un fallo de la RPC da el mensaje canónico', async () => {
    const esperado = { estado: 'error', mensaje: CANONICO }
    rpc.mockResolvedValue({ data: null, error: { message: 'permission denied: no_es_dueno' } })
    expect(await llamar()).toEqual(esperado)
    expect(rpc).toHaveBeenCalledTimes(1)
    rpc.mockRejectedValue(new Error('permission denied'))
    expect(await llamar()).toEqual(esperado)
    estado.crear.mockRejectedValue(new Error('sin configuración'))
    expect(await llamar()).toEqual(esperado)
    expect(estado.revalidar).not.toHaveBeenCalled()
  })

  it('C16 · datos que no son números no llegan a la RPC', async () => {
    for (const cambios of [{ precio: 'abc' }, { precio: '' }, { swap_usd: '' }, { posicion_id: 'no-es-uuid' }] as Record<string, string>[]) {
      expect(await llamar(cambios), JSON.stringify(cambios)).toEqual({ estado: 'error', mensaje: CANONICO })
    }
    expect(rpc).not.toHaveBeenCalled()
    expect(estado.revalidar).not.toHaveBeenCalled()
  })
})
