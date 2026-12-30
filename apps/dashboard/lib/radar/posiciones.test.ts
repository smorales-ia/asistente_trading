import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-33 · C7 y C8. Contrato: `leerPosiciones()` → `{ ok: true, datos: { posiciones, total } }` | `{ ok: false }`.
// Tanda 152: cada fila trae además `broker` (RF-32 · C10) y `financiacion_r` (RF-33 · C1 y C2).
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('../supabase/servidor.ts', () => ({ crearClienteServidor: (...a: unknown[]) => estado.crear(...a) }))

import { leerPosiciones } from './posiciones.ts'

const FILAS = [{ posicion_id: 'a', activo_id: 'xauusd' }, { posicion_id: 'b', activo_id: 'btcusdt' }]
const TOTAL = { posiciones_abiertas: 2, riesgo_abierto_pct: 0.5 }
const ACTIVOS = [{ id: 'xauusd', broker: 'OANDA' }, { id: 'btcusdt', broker: 'BINANCE' }]

interface Opciones {
  falla?: string
  filas?: unknown[]
  evaluaciones?: unknown[]
}

function doble({ falla, filas = FILAS, evaluaciones = [] }: Opciones = {}) {
  const ll: unknown[][] = []
  const escrituras = { rpc: vi.fn(), insert: vi.fn(), update: vi.fn(), upsert: vi.fn(), delete: vi.fn() }
  const datos: Record<string, unknown[]> = { riesgo_abierto: filas, riesgo_abierto_total: [TOTAL], activos: ACTIVOS, evaluaciones_guardian: evaluaciones }
  const from = (tabla: string) => {
    ll.push(['from', tabla])
    const resp = (una: boolean) =>
      falla === tabla
        ? { data: null, error: { message: 'relation "x" does not exist' } }
        : { data: una ? TOTAL : (datos[tabla] ?? []), error: null }
    const q: Record<string, unknown> = { ...escrituras }
    for (const m of ['select', 'order', 'in', 'eq', 'not']) {
      q[m] = (...a: unknown[]) => {
        ll.push([m, tabla, ...a])
        return q
      }
    }
    q['single'] = q['maybeSingle'] = () => Promise.resolve(resp(true))
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(resp(false)).then(ok, ko)
    return q
  }
  return { cliente: { from, ...escrituras }, ll, escrituras }
}

const leer = async (d: ReturnType<typeof doble>) => {
  estado.crear.mockResolvedValue(d.cliente)
  return (await leerPosiciones()) as unknown as { ok: boolean; datos: { posiciones: Record<string, unknown>[]; total: unknown } }
}

beforeEach(() => {
  estado.crear.mockReset()
})

describe('RF-33 · lectura de posiciones', () => {
  it('C7 · lee las dos vistas y no escribe', async () => {
    const d = doble()
    const r = await leer(d)
    expect(d.ll).toContainEqual(['from', 'riesgo_abierto'])
    expect(d.ll).toContainEqual(['from', 'riesgo_abierto_total'])
    expect(d.ll).toContainEqual(['order', 'riesgo_abierto', 'abierta_en', { ascending: true }])
    expect(r).toEqual({
      ok: true,
      datos: {
        posiciones: [
          { ...FILAS[0], broker: 'OANDA', financiacion_r: null },
          { ...FILAS[1], broker: 'BINANCE', financiacion_r: null },
        ],
        total: TOTAL,
      },
    })
    for (const f of Object.values(d.escrituras)) expect(f).not.toHaveBeenCalled()
  })

  it('C8 · un error de lectura da ok false sin detalle', async () => {
    for (const tabla of ['riesgo_abierto', 'riesgo_abierto_total']) {
      estado.crear.mockResolvedValue(doble({ falla: tabla }).cliente)
      expect(await leerPosiciones(), tabla).toEqual({ ok: false })
    }
    estado.crear.mockRejectedValue(new Error('sin configuración'))
    expect(await leerPosiciones()).toEqual({ ok: false })
  })
})

describe('Tanda 152 · broker y financiación estimada', () => {
  it('RF-32 · C10 · cada posición trae el broker de su activo', async () => {
    const d = doble()
    const r = await leer(d)
    expect(r.ok).toBe(true)
    expect(r.datos.posiciones.map((p) => p['broker'])).toEqual(['OANDA', 'BINANCE'])
    expect(d.ll).toContainEqual(['select', 'activos', 'id, broker'])
    for (const f of Object.values(d.escrituras)) expect(f).not.toHaveBeenCalled()
    estado.crear.mockResolvedValue(doble({ falla: 'activos' }).cliente)
    expect(await leerPosiciones()).toEqual({ ok: false })
  })

  it('Tanda 3 · RF-33 · C1 · cada fila trae la financiación estimada de su última evaluación', async () => {
    const d = doble({
      filas: [
        { posicion_id: 'a', ultimo_dia: '2026-03-17' },
        { posicion_id: 'b', ultimo_dia: null },
        { posicion_id: 'c', ultimo_dia: '2026-03-17' },
      ],
      evaluaciones: [
        { posicion_id: 'a', dia: '2026-03-16', datos: { financiacion_r: 0.1 } },
        { posicion_id: 'a', dia: '2026-03-17', datos: { financiacion_r: 0.17 } },
        { posicion_id: 'c', dia: '2026-03-17', datos: { financiacion_r: '0.2' } },
      ],
    })
    const r = await leer(d)
    expect(r.ok).toBe(true)
    expect(r.datos.posiciones.map((p) => p['financiacion_r'])).toEqual([0.17, null, null])
    expect(r.datos.posiciones.map((p) => p['posicion_id'])).toEqual(['a', 'b', 'c'])
    expect(d.ll).toContainEqual(['from', 'evaluaciones_guardian'])
    const select = String(d.ll.find((l) => l[0] === 'select' && l[1] === 'evaluaciones_guardian')?.[2])
    for (const x of ['posicion_id', 'dia', 'datos']) expect(select).toContain(x)
    expect(d.ll).toContainEqual(['in', 'evaluaciones_guardian', 'posicion_id', ['a', 'b', 'c']])
    for (const f of Object.values(d.escrituras)) expect(f).not.toHaveBeenCalled()
  })

  it('Tanda 3 · RF-33 · C2 · sin posiciones no lee evaluaciones; un error da ok false', async () => {
    const vacio = doble({ filas: [] })
    const r = await leer(vacio)
    expect(r).toMatchObject({ ok: true, datos: { posiciones: [] } })
    expect(vacio.ll).not.toContainEqual(['from', 'evaluaciones_guardian'])
    estado.crear.mockResolvedValue(doble({ falla: 'evaluaciones_guardian' }).cliente)
    expect(await leerPosiciones()).toEqual({ ok: false })
  })
})
