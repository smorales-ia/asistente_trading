import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-35 · C6 y C7. Contrato: `leerSistema(ahora?: Date)` → `{ ok: true, datos: { alertas, jobs, fallidas, eventos,
// parametros } }` | `{ ok: false }`.
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('../supabase/servidor.ts', () => ({ crearClienteServidor: (...a: unknown[]) => estado.crear(...a) }))

import { leerSistema } from './sistema.ts'

const leer = leerSistema as unknown as (ahora: Date) => Promise<unknown>
const AHORA = new Date('2026-12-23T15:00:00Z')
const FILAS: Record<string, unknown[]> = {
  semaforo_alertas_tv: [{ activo_id: 'xauusd' }], jobs_runs: [{ job: 'detectar' }], notificaciones: [{ id: 'n' }],
  eventos_macro: [{ evento: 'IPC' }], parametros: [{ version: 3 }],
}

let ll: unknown[][] = []
function doble(falla?: { quien: string; como: 'error' | 'lanza' }) {
  ll = []
  const consulta = (quien: string) => {
    const resolver = (una: boolean): Promise<unknown> => {
      if (falla?.quien === quien && falla.como === 'lanza') return Promise.reject(new Error('detalle-interno'))
      if (falla?.quien === quien) return Promise.resolve({ data: null, error: { message: 'detalle-interno' } })
      return Promise.resolve({ data: una ? (FILAS[quien]![0] ?? null) : FILAS[quien], error: null })
    }
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'gte', 'lt', 'order', 'limit', 'insert', 'update', 'upsert', 'delete']) {
      q[m] = (...a: unknown[]) => {
        ll.push([quien, m, ...a])
        return q
      }
    }
    q['single'] = q['maybeSingle'] = () => resolver(true)
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => resolver(false).then(ok, ko)
    return q
  }
  const rpc = vi.fn((nombre: string) => consulta(nombre))
  return { from: (t: string) => consulta(t), rpc }
}
const cols = (t: string): string => String(ll.find((l) => l[0] === t && l[1] === 'select')?.[2]).replace(/\s/g, '')

beforeEach(() => {
  estado.crear.mockReset()
})

describe('RF-35 · lectura de Sistema', () => {
  it('C6 · cinco lecturas con los rangos del día en hora de Chile', async () => {
    const c = doble()
    estado.crear.mockResolvedValue(c)
    const r = await leer(AHORA)
    expect(c.rpc.mock.calls).toEqual([['semaforo_alertas_tv']])
    expect(cols('jobs_runs')).toBe('job,inicio,fin,estado')
    expect(cols('notificaciones')).toBe('id,tipo,prioridad,canal,intentos')
    expect(cols('eventos_macro')).toBe('fecha_utc,pais,evento,impacto')
    expect(cols('parametros')).toBe('version,contenido,motivo,creado_en')
    for (const l of [
      ['jobs_runs', 'gte', 'inicio', '2026-12-23T03:00:00.000Z'], ['jobs_runs', 'lt', 'inicio', '2026-12-24T03:00:00.000Z'],
      ['jobs_runs', 'order', 'inicio', { ascending: false }], ['jobs_runs', 'limit', 200],
      ['notificaciones', 'eq', 'estado', 'fallida'], ['notificaciones', 'order', 'proximo_intento', { ascending: false }], ['notificaciones', 'limit', 50],
      ['eventos_macro', 'gte', 'fecha_utc', '2026-12-23T03:00:00.000Z'], ['eventos_macro', 'lt', 'fecha_utc', '2026-12-30T03:00:00.000Z'],
      ['eventos_macro', 'order', 'fecha_utc', { ascending: true }],
      ['parametros', 'eq', 'vigente', true], ['parametros', 'order', 'version', { ascending: false }], ['parametros', 'limit', 1],
    ]) expect(ll).toContainEqual(l)
    expect(ll.filter((l) => ['insert', 'update', 'upsert', 'delete'].includes(l[1] as string))).toEqual([])
    expect(r).toEqual({
      ok: true,
      datos: { alertas: FILAS['semaforo_alertas_tv'], jobs: FILAS['jobs_runs'], fallidas: FILAS['notificaciones'], eventos: FILAS['eventos_macro'], parametros: FILAS['parametros']![0] },
    })
  })

  it('C7 · cualquier falla de lectura da { ok: false }', async () => {
    for (const quien of Object.keys(FILAS)) {
      for (const como of ['error', 'lanza'] as const) {
        estado.crear.mockResolvedValue(doble({ quien, como }))
        expect(await leer(AHORA), `${quien} ${como}`).toEqual({ ok: false })
      }
    }
    estado.crear.mockRejectedValue(new Error('sin configuración'))
    expect(await leer(AHORA)).toEqual({ ok: false })
  })
})
