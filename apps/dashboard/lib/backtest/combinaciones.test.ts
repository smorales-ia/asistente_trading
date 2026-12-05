import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-16 · C25 y C26. Contrato que fija este test (la spec no nombra la forma):
//   leerCombinaciones(): Promise<{ ok: false } | { ok: true; datos: { estrategias, activos, backtests, combinaciones } }>
//   armarVista(datos): { estrategias: { id, nombre, celdas: { activo_id, timeframe, estado: 'activa' | 'descartada' | null,
//     profit_factor, t_stat, mc_dd_p95, motivo, decidido_por, decidido_en, codigos: string[] }[], ... }[] }
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('../supabase/servidor.ts', () => ({ crearClienteServidor: (...a: unknown[]) => estado.crear(...a), exigirSesion: vi.fn() }))

import { armarVista, leerCombinaciones } from './combinaciones.ts'

const AQUI = dirname(fileURLToPath(import.meta.url))
const MOTIVO = 'criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados'
const bt = (codigo: string, e: string, a: string | null, t: string | null, periodo: string, variante: string, extra: Record<string, unknown> = {}) => ({
  codigo, estrategia_id: e, activo_id: a, timeframe: t, periodo, variante, profit_factor: null, t_stat: null, mc_dd_p95: null, clasificacion: 'aprobada', ...extra,
})
const DATOS = {
  estrategias: [{ id: 'E1', nombre: 'Estrategia Uno' }, { id: 'E2', nombre: 'Estrategia Dos' }],
  activos: ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt'].map((id) => ({ id, nombre: id })),
  backtests: [
    bt('base-e1-spx-1d', 'E1', 'spx', '1d', 'diseno', 'base', { profit_factor: 1.42, t_stat: 2.5, mc_dd_p95: 20.5 }),
    bt('base-e1-ndx-1d', 'E1', 'ndx', '1d', 'diseno', 'base', { clasificacion: 'descartada' }),
    bt('prueba-e1-spx-1d-be_1r', 'E1', 'spx', '1d', 'prueba', 'be_1r'),
    bt('veto-e1-agrupado-agrupado-con', 'E1', null, null, 'veto', 'con'),
    bt('no_vistos-e1-dax-1d-be_1r', 'E1', 'dax', '1d', 'no_visto', 'be_1r'),
  ],
  combinaciones: [
    { estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', decision: 'activa', motivo: MOTIVO, decidido_por: 'criterios pre-registrados', decidido_en: '2026-12-01T15:30:00Z' },
    { estrategia_id: 'E1', activo_id: 'ndx', timeframe: '1d', decision: 'descartada', motivo: 'fuera de muestra: descartada', decidido_por: 'criterios pre-registrados', decidido_en: '2026-12-01T15:30:00Z' },
  ],
}

type Vista = { estrategias: { id: string; nombre: string; celdas: Record<string, unknown>[] }[] }
const celdaDe = (v: Vista, e: string, a: string, t: string): Record<string, unknown> =>
  v.estrategias.find((x) => x.id === e)!.celdas.find((c) => c['activo_id'] === a && c['timeframe'] === t)!

function clienteDoble(opciones: { errorEn?: string } = {}) {
  const from = vi.fn((tabla: string) => {
    const metodos: string[] = []
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'order', 'eq', 'in']) {
      q[m] = (...a: unknown[]) => {
        metodos.push(m)
        void a
        return q
      }
    }
    for (const m of ['rpc', 'insert', 'update', 'upsert', 'delete']) {
      q[m] = () => {
        throw new Error(`escritura prohibida: ${m}`)
      }
    }
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
      Promise.resolve(tabla === opciones.errorEn ? { data: null, error: { message: 'detalle interno', code: 'PGRST301' } } : { data: (DATOS as Record<string, unknown[]>)[tabla] ?? [], error: null }).then(ok, ko)
    ;(q as { metodos?: string[] }).metodos = metodos
    return q
  })
  return { from, rpc: vi.fn() }
}

beforeEach(() => {
  estado.crear.mockReset()
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-16 · lectura y vista de combinaciones', () => {
  it('C25 · solo lee, bajo RLS, sin clave secreta', async () => {
    const c = clienteDoble()
    estado.crear.mockImplementation(() => c)
    const r = await leerCombinaciones()
    expect(r).toMatchObject({ ok: true })
    expect(c.from.mock.calls.map((x) => x[0] as string).sort()).toEqual(['activos', 'backtests', 'combinaciones', 'estrategias'])
    expect(c.rpc).not.toHaveBeenCalled()
    for (const res of c.from.mock.results) expect((res.value as { metodos: string[] }).metodos).toContain('select')

    // un error de lectura (o un cliente que no se puede crear) da { ok: false } sin rechazar
    for (const tabla of ['estrategias', 'activos', 'backtests', 'combinaciones']) {
      estado.crear.mockImplementation(() => clienteDoble({ errorEn: tabla }))
      await expect(leerCombinaciones(), tabla).resolves.toEqual({ ok: false })
    }
    estado.crear.mockImplementation(() => {
      throw new Error('SUPABASE_URL no definida')
    })
    await expect(leerCombinaciones()).resolves.toEqual({ ok: false })

    // grep: ni clave secreta, ni service_role, ni NEXT_PUBLIC_
    const archivos = [
      join(AQUI, 'combinaciones.ts'),
      join(AQUI, '..', '..', 'app', 'backtest', 'combinaciones', 'page.tsx'),
      join(AQUI, '..', '..', 'components', 'backtest', 'vista-combinaciones.tsx'),
    ]
    for (const a of archivos) expect(readFileSync(a, 'utf8'), a).not.toMatch(/SUPABASE_SECRET_KEY|service_role|NEXT_PUBLIC_/)
  })

  it('C26 · el estado sale de combinaciones, no se calcula en la UI', () => {
    const vista = armarVista(DATOS as never) as unknown as Vista
    expect(celdaDe(vista, 'E1', 'spx', '1d')).toMatchObject({ estado: 'activa', profit_factor: 1.42, motivo: MOTIVO })
    expect(celdaDe(vista, 'E1', 'spx', '1d')['codigos']).toEqual(expect.arrayContaining(['base-e1-spx-1d', 'prueba-e1-spx-1d-be_1r']))
    expect(celdaDe(vista, 'E1', 'eurusd', '4h')).toMatchObject({ estado: null })
    expect(celdaDe(vista, 'E1', 'ndx', '1d')).toMatchObject({ estado: 'descartada' })

    // cambiar la clasificación de las corridas no cambia ningún estado
    const invertida = {
      ...DATOS,
      backtests: DATOS.backtests.map((b) => ({ ...b, clasificacion: b.clasificacion === 'aprobada' ? 'descartada' : 'aprobada' })),
    }
    const otra = armarVista(invertida as never) as unknown as Vista
    const estados = (v: Vista): (unknown)[] => v.estrategias.flatMap((e) => e.celdas.map((c) => `${e.id}-${String(c['activo_id'])}-${String(c['timeframe'])}:${String(c['estado'])}`))
    expect(estados(otra)).toEqual(estados(vista))
    expect(estados(vista).length).toBe(20)
  })
})
