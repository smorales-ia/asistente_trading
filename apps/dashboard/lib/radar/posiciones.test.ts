import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-33 · C7 y C8. Contrato: `leerPosiciones()` → `{ ok: true, datos: { posiciones, total } }` | `{ ok: false }`.
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('../supabase/servidor.ts', () => ({ crearClienteServidor: (...a: unknown[]) => estado.crear(...a) }))

import { leerPosiciones } from './posiciones.ts'

const FILAS = [{ posicion_id: 'a' }, { posicion_id: 'b' }]
const TOTAL = { posiciones_abiertas: 2, riesgo_abierto_pct: 0.5 }

function doble(falla?: string) {
  const ll: unknown[][] = []
  const escrituras = { rpc: vi.fn(), insert: vi.fn(), update: vi.fn(), upsert: vi.fn(), delete: vi.fn() }
  const from = (tabla: string) => {
    ll.push(['from', tabla])
    const resp = (una: boolean) =>
      falla === tabla
        ? { data: null, error: { message: 'relation "x" does not exist' } }
        : { data: tabla === 'riesgo_abierto' ? FILAS : una ? TOTAL : [TOTAL], error: null }
    const q: Record<string, unknown> = { ...escrituras }
    q['select'] = () => q
    q['order'] = (...a: unknown[]) => {
      ll.push(['order', tabla, ...a])
      return q
    }
    q['single'] = q['maybeSingle'] = () => Promise.resolve(resp(true))
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(resp(false)).then(ok, ko)
    return q
  }
  return { cliente: { from, ...escrituras }, ll, escrituras }
}

beforeEach(() => {
  estado.crear.mockReset()
})

describe('RF-33 · lectura de posiciones', () => {
  it('C7 · lee las dos vistas y no escribe', async () => {
    const d = doble()
    estado.crear.mockResolvedValue(d.cliente)
    const r = await leerPosiciones()
    expect(d.ll).toContainEqual(['from', 'riesgo_abierto'])
    expect(d.ll).toContainEqual(['from', 'riesgo_abierto_total'])
    expect(d.ll).toContainEqual(['order', 'riesgo_abierto', 'abierta_en', { ascending: true }])
    expect(r).toEqual({ ok: true, datos: { posiciones: FILAS, total: TOTAL } })
    for (const f of Object.values(d.escrituras)) expect(f).not.toHaveBeenCalled()
  })

  it('C8 · un error de lectura da ok false sin detalle', async () => {
    for (const tabla of ['riesgo_abierto', 'riesgo_abierto_total']) {
      estado.crear.mockResolvedValue(doble(tabla).cliente)
      expect(await leerPosiciones(), tabla).toEqual({ ok: false })
    }
    estado.crear.mockRejectedValue(new Error('sin configuración'))
    expect(await leerPosiciones()).toEqual({ ok: false })
  })
})
