import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-15 · C2, C12 y C13 (descarga summary.csv). Contrato: `export async function GET(request: Request): Promise<Response>`;
// sin sesión responde 307 con `Location` a /entrar (con `NextResponse.redirect`, no con `redirect()` de next/navigation).
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('@supabase/ssr', () => ({ createServerClient: (...a: unknown[]) => estado.crear(...a) }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

import { GET } from './route.ts'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const USUARIO = { id: '00000000-0000-4000-8000-0000000000aa' }
const COLUMNAS = ['codigo', 'estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante', 'params_hash', 'fecha_inicio', 'fecha_fin', 'operaciones', 'saltadas_por_tamano', 'profit_factor', 'retorno_neto_pct', 'drawdown_max_pct', 'acierto_pct', 'ratio_promedio', 'expectativa_r', 't_stat', 'peor_anio_pct', 'mayor_ganadora_pct', 'racha_perdedora', 'costo_promedio_r', 'dias_promedio', 'mc_dd_p95', 'mc_pf_p5', 'clasificacion', 'motivo', 'criterios_version']
const vacia = Object.fromEntries(COLUMNAS.map((c) => [c, null]))
const R1 = { ...vacia, codigo: 'base-e1-spx-1d-base', estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', periodo: 'diseno', variante: 'base', params_hash: 'a'.repeat(64), operaciones: 412, profit_factor: 1.4237, drawdown_max_pct: 12.3, t_stat: 2.5, clasificacion: 'aprobada', motivo: [], criterios_version: 1 }
const R2 = { ...vacia, codigo: 'base-e2-ndx-4h-base', estrategia_id: 'E2', activo_id: 'ndx', timeframe: '4h', periodo: 'diseno', variante: 'base', params_hash: 'a'.repeat(64), operaciones: 120, profit_factor: 1.1, drawdown_max_pct: 30, t_stat: 1.5, clasificacion: 'descartada', motivo: ['diseno.operaciones_min: valor 120, umbral >= 300', 'diseno.profit_factor_min: valor 1.1, umbral >= 1.3'], criterios_version: 1 }

interface Llamada { m: string; a: unknown[] }
function crearDoble(resp: { data: unknown; error: unknown }, usuario: unknown = USUARIO) {
  const consultas: { tabla: string; ll: Llamada[] }[] = []
  const from = vi.fn((tabla: string) => {
    const c = { tabla, ll: [] as Llamada[] }
    consultas.push(c)
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'order', 'limit', 'range']) {
      q[m] = (...a: unknown[]) => {
        c.ll.push({ m, a })
        return q
      }
    }
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(resp).then(ok, ko)
    return q
  })
  return { cliente: { from, auth: { getUser: vi.fn(async () => ({ data: { user: usuario }, error: null })) } }, from, consultas }
}

beforeEach(() => {
  estado.crear.mockReset()
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-15 · descarga summary.csv', () => {
  it('C2 · summary.csv sin sesión redirige a /entrar', async () => {
    const d = crearDoble({ data: [R1], error: null }, null)
    estado.crear.mockImplementation(() => d.cliente)
    const r = await GET(new Request('https://ejemplo.invalid/backtest/summary.csv'))
    expect(r.status).toBe(307)
    expect(r.headers.get('location') ?? '').toMatch(/\/entrar$/)
    expect(d.from).not.toHaveBeenCalledWith('backtests')
  })

  it('C12 · summary.csv con los filtros de la pantalla', async () => {
    const d = crearDoble({ data: [R1, R2], error: null })
    estado.crear.mockImplementation(() => d.cliente)
    const r = await GET(new Request('https://ejemplo.invalid/backtest/summary.csv?estrategia=E1'))
    const consulta = d.consultas.find((c) => c.tabla === 'backtests')!
    expect(consulta.ll.filter((x) => x.m === 'eq').map((x) => [x.a[0], x.a[1]])).toEqual([['estrategia_id', 'E1']])
    expect(consulta.ll.find((x) => x.m === 'order')!.a[0]).toBe('codigo')
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type') ?? '').toMatch(/^text\/csv/)
    expect(r.headers.get('content-disposition')).toBe('attachment; filename="summary.csv"')
    const lineas = (await r.text()).split(/\r?\n/).filter((l) => l !== '')
    expect(lineas[0]).toBe(COLUMNAS.join(','))
    expect(lineas).toHaveLength(3)
    // R1: nulos vacíos, números como String(n)
    expect(lineas[1]).toBe(`base-e1-spx-1d-base,E1,spx,1d,diseno,base,${'a'.repeat(64)},,,412,,1.4237,,12.3,,,,2.5,,,,,,,,aprobada,,1`)
    // R2: el motivo se une con « | » y va entre comillas por la coma
    expect(lineas[2]!.startsWith('base-e2-ndx-4h-base,E2,ndx,4h,diseno,base,')).toBe(true)
    expect(lineas[2]!.endsWith(',descartada,"diseno.operaciones_min: valor 120, umbral >= 300 | diseno.profit_factor_min: valor 1.1, umbral >= 1.3",1')).toBe(true)
  })

  it('C13 · error al generar summary.csv', async () => {
    const d = crearDoble({ data: null, error: { message: 'detalle interno', code: '42501' } })
    estado.crear.mockImplementation(() => d.cliente)
    const r = await GET(new Request('https://ejemplo.invalid/backtest/summary.csv'))
    expect(r.status).toBe(500)
    const cuerpo = await r.text()
    expect(cuerpo).toBe(CANONICO)
    expect(cuerpo).not.toContain('detalle interno')
    expect(cuerpo).not.toContain('42501')
  })
})
