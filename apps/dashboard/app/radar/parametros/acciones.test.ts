import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-36 · C19 y C20. Contrato: `publicarVersion(previo, formData)`.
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

import { publicarVersion } from './acciones.ts'

const publicar = publicarVersion as unknown as (previo: unknown, f: FormData) => Promise<unknown>
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const rpc = vi.fn()
// Sin `from`: cualquier escritura directa en tablas revienta la prueba.
const cliente = { rpc, auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) } }
const llamar = (campos: Record<string, string> = {}) => {
  const f = new FormData()
  for (const [k, v] of Object.entries({ contenido: '{"riesgo": {"base_pct": 0.75}}', motivo: 'Ajuste mensual', ...campos })) f.set(k, v)
  return publicar({ estado: 'inicial' }, f)
}

beforeEach(() => {
  rpc.mockReset()
  rpc.mockResolvedValue({ data: { version: 5 }, error: null })
  estado.crear.mockReset()
  estado.crear.mockResolvedValue(cliente)
  estado.revalidar.mockReset()
})

describe('RF-36 · acción publicarVersion', () => {
  it('C19 · publica por la RPC', async () => {
    const casos: [Record<string, string>, boolean][] = [[{}, false], [{ emergencia: 'on' }, true]]
    for (const [campos, emergencia] of casos) {
      rpc.mockClear()
      estado.revalidar.mockClear()
      expect(await llamar(campos)).toEqual({ estado: 'publicado', version: 5 })
      expect(rpc).toHaveBeenCalledTimes(1)
      expect(rpc).toHaveBeenCalledWith('nueva_version_parametros', { contenido: { riesgo: { base_pct: 0.75 } }, motivo: 'Ajuste mensual', emergencia })
      expect(estado.revalidar).toHaveBeenCalledWith('/radar/parametros')
    }
  })

  it('C20 · camino de error con el mensaje canónico', async () => {
    const esperado = { estado: 'error', mensaje: CANONICO }
    rpc.mockResolvedValue({ data: null, error: { message: 'una_vez_al_mes' } })
    expect(await llamar()).toEqual(esperado)
    rpc.mockRejectedValue(new Error('una_vez_al_mes'))
    expect(await llamar()).toEqual(esperado)
    estado.crear.mockRejectedValue(new Error('sin configuración'))
    expect(await llamar()).toEqual(esperado)
    estado.crear.mockResolvedValue(cliente)
    rpc.mockClear()
    expect(await llamar({ contenido: '{riesgo' })).toEqual(esperado)
    expect(rpc).not.toHaveBeenCalled()
    expect(estado.revalidar).not.toHaveBeenCalled()
  })
})
