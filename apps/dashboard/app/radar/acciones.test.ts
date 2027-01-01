import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-32 · C17 y C18. Contrato: `decidirSenal(previo, formData)` → `{ estado: 'ok', decision }` |
// `{ estado: 'error', mensaje }`.
const estado = vi.hoisted(() => ({ crear: vi.fn(), revalidar: vi.fn() }))
vi.mock('../../lib/supabase/servidor.ts', async (original) => ({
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

import { decidirSenal } from './acciones.ts'

const decidir = decidirSenal as unknown as (previo: unknown, f: FormData) => Promise<unknown>
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const ID = '00000000-0000-4000-8000-000000000001'
const rpc = vi.fn()
const cliente = { rpc, auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) } }
const formulario = (campos: Record<string, string>): FormData => {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.set(k, v)
  return f
}
const llamar = (campos: Record<string, string>) => decidir({ estado: 'inicial' }, formulario(campos))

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

describe('RF-32 · acción decidirSenal', () => {
  it('C17 · Ejecuté e Ignoré llaman a decidir_senal', async () => {
    const a = await llamar({ senal_id: ID, decision: 'ejecutada', precio_real: '4090.25' })
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('decidir_senal', { senal_id: ID, decision: 'ejecutada', precio_real: 4090.25, motivo: null })
    expect(estado.revalidar).toHaveBeenCalledWith('/radar')
    expect(a).toEqual({ estado: 'ok', decision: 'ejecutada' })

    rpc.mockClear()
    const b = await llamar({ senal_id: ID, decision: 'ignorada', motivo: '  Llegué tarde a la ventana  ' })
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('decidir_senal', { senal_id: ID, decision: 'ignorada', precio_real: null, motivo: 'Llegué tarde a la ventana' })
    expect(b).toEqual({ estado: 'ok', decision: 'ignorada' })
  })

  it('C18 · cualquier fallo da el mensaje canónico', async () => {
    const esperado = { estado: 'error', mensaje: CANONICO }
    const bueno = { senal_id: ID, decision: 'ejecutada', precio_real: '4090.25' }
    for (const message of ['senal_vencida', 'limite_posiciones']) {
      rpc.mockClear()
      rpc.mockResolvedValue({ data: null, error: { message } })
      expect(await llamar(bueno), message).toEqual(esperado)
      expect(rpc).toHaveBeenCalledTimes(1)
    }
    rpc.mockRejectedValue(new Error('detalle de Postgres'))
    expect(await llamar(bueno)).toEqual(esperado)
    estado.crear.mockRejectedValue(new Error('sin configuración'))
    expect(await llamar(bueno)).toEqual(esperado)
    estado.crear.mockResolvedValue(cliente)

    rpc.mockClear()
    const malos: Record<string, string>[] = [
      { senal_id: ID, decision: 'ejecutada', precio_real: '' },
      { senal_id: ID, decision: 'ejecutada', precio_real: 'abc' },
      { senal_id: ID, decision: 'ejecutada', precio_real: '0' },
      { senal_id: ID, decision: 'ignorada', motivo: '' },
      { senal_id: ID, decision: 'ignorada', motivo: '   ' },
      { senal_id: ID, decision: 'cerrada', precio_real: '1', motivo: 'x' },
      { senal_id: 'no-es-uuid', decision: 'ejecutada', precio_real: '1' },
    ]
    for (const m of malos) expect(await llamar(m), JSON.stringify(m)).toEqual(esperado)
    expect(rpc).not.toHaveBeenCalled()
    expect(estado.revalidar).not.toHaveBeenCalled()
  })
})
