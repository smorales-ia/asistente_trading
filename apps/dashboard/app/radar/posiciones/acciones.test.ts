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

import * as acciones from './acciones.ts'
import { cerrarPosicion } from './acciones.ts'

const cerrar = cerrarPosicion as unknown as (previo: unknown, f: FormData) => Promise<unknown>
const mover = (acciones as unknown as Record<string, (previo: unknown, f: FormData) => Promise<unknown>>)['moverStop']!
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

const formulario = (campos: Record<string, string>): FormData => {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.set(k, v)
  return f
}
const RECHAZO = 'El stop solo se mueve a favor. No lo movimos y quedó registrada la desviación.'

describe('Tanda 3 · RF-33 · acción moverStop', () => {
  const enviar = (campos: Record<string, string> = {}) =>
    mover({ estado: 'inicial' }, formulario({ posicion_id: ID, nuevo_stop: '1985', ...campos }))

  it('Tanda 3 · RF-33 · C8 · Mover stop a favor llama a mover_stop', async () => {
    rpc.mockResolvedValue({ data: { id: ID, stop_actual: 1985, desviacion: false }, error: null })
    expect(await enviar()).toEqual({ estado: 'ok' })
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('mover_stop', { posicion_id: ID, nuevo_stop: 1985 })
    expect(estado.revalidar).toHaveBeenCalledWith('/radar/posiciones')
    rpc.mockClear()
    rpc.mockResolvedValue({ data: { stop_actual: 1.5 }, error: null })
    expect(await enviar({ nuevo_stop: '1,5' })).toEqual({ estado: 'ok' })
    expect(rpc).toHaveBeenCalledWith('mover_stop', { posicion_id: ID, nuevo_stop: 1.5 })
  })

  it('Tanda 3 · RF-33 · C9 · en contra avisa que no se movió', async () => {
    rpc.mockResolvedValue({ data: { id: ID, stop_actual: 1970, desviacion: true, motivo_desviacion: 'stop_en_contra' }, error: null })
    const r = await enviar({ nuevo_stop: '1960' })
    expect(r).toEqual({ estado: 'rechazado', mensaje: RECHAZO })
    expect(JSON.stringify(r)).not.toContain('stop_en_contra')
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(estado.revalidar).toHaveBeenCalledWith('/radar/posiciones')
  })

  it('Tanda 3 · RF-33 · C10 · Mover stop con error da el mensaje canónico', async () => {
    const esperado = { estado: 'error', mensaje: CANONICO }
    for (const resp of [
      { data: null, error: { message: 'permission denied: no_es_dueno' } },
      { data: null, error: { code: '22023', message: 'nuevo_stop inválido' } },
      { data: null, error: null },
    ]) {
      rpc.mockResolvedValue(resp)
      const r = await enviar()
      expect(r).toEqual(esperado)
      expect(JSON.stringify(r)).not.toMatch(/permission|no_es_dueno|22023/)
    }
    rpc.mockRejectedValue(new Error('permission denied'))
    expect(await enviar()).toEqual(esperado)
    estado.crear.mockRejectedValue(new Error('sin configuración'))
    expect(await enviar()).toEqual(esperado)
    estado.crear.mockResolvedValue(cliente)
    rpc.mockClear()
    const malos: Record<string, string>[] = [{ nuevo_stop: '' }, { nuevo_stop: 'abc' }, { posicion_id: 'no-es-uuid' }]
    for (const campos of malos) expect(await enviar(campos), JSON.stringify(campos)).toEqual(esperado)
    expect(rpc).not.toHaveBeenCalled()
    expect(estado.revalidar).not.toHaveBeenCalled()
  })
})

describe('Tanda 3 · RF-33 · Cerré con No se llenó', () => {
  it('Tanda 3 · RF-33 · C13 · No se llenó cierra sin precio ni swap', async () => {
    const esperado = { posicion_id: ID, precio: null, motivo: 'no_llenada', swap_usd: null, captura_url: null, dolar_observado: null }
    const casos: Record<string, string>[] = [
      { posicion_id: ID, motivo: 'no_llenada', precio: '', swap_usd: '', captura_url: '', dolar_observado: '' },
      { posicion_id: ID, motivo: 'no_llenada' },
    ]
    for (const campos of casos) {
      rpc.mockClear()
      estado.revalidar.mockClear()
      expect(await cerrar({ estado: 'inicial' }, formulario(campos)), JSON.stringify(campos)).toEqual({ estado: 'ok' })
      expect(rpc).toHaveBeenCalledTimes(1)
      expect(rpc).toHaveBeenCalledWith('cerrar_posicion', esperado)
      expect(estado.revalidar).toHaveBeenCalledWith('/radar/posiciones')
    }
    rpc.mockClear()
    for (const cambios of [{ motivo: 'no_llenada', precio: 'abc' }, { motivo: 'gap', precio: '' }]) {
      expect(await llamar(cambios), JSON.stringify(cambios)).toEqual({ estado: 'error', mensaje: CANONICO })
    }
    expect(rpc).not.toHaveBeenCalled()
  })
})
