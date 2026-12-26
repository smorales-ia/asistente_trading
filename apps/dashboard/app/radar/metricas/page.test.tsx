import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { numero, porcentaje } from '../../../lib/formato.ts'

// RF-34 · C12 a C16. Contrato: `export default async function Page({ searchParams })`; las propuestas van en `<section>`.
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('@supabase/ssr', () => ({ createServerClient: (...a: unknown[]) => estado.crear(...a) }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
}))

import Page from './page.tsx'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const pintar = async (sp: Record<string, unknown> = {}): Promise<string> =>
  renderToStaticMarkup((await (Page as unknown as (p: unknown) => Promise<unknown>)({ searchParams: Promise.resolve(sp) })) as never)

const COMBOS = [
  { id: '…c1', estrategia_id: 'E5', activo_id: 'xauusd', timeframe: '1d' },
  { id: '…c2', estrategia_id: 'E5', activo_id: 'btcusdt', timeframe: '4h' },
]
const nulas = { profit_factor: null, drawdown_max_pct: null, expectativa_r: null, acierto_pct: null, ignoradas_ganadoras: null, salidas_regla_dura_al_objetivo: null, propuesta_pausa: false, motivo_pausa: null }
const M1 = { ...nulas, combinacion_id: '…c1', mes: '2026-11-01', operaciones: 3, profit_factor: 1.8, drawdown_max_pct: 2.4, expectativa_r: 0.35, acierto_pct: 66.7, ignoradas_ganadoras: 1, salidas_regla_dura_al_objetivo: 0 }
const M2 = { ...nulas, combinacion_id: '…c2', mes: '2026-11-01', operaciones: 2 }
const M3 = { ...nulas, combinacion_id: '…c1', mes: '2026-10-01', operaciones: 4, profit_factor: 9.87 }

let ll: unknown[][] = []
function doble(metricas: unknown[] = [M1, M2, M3], opciones: { usuario?: unknown; falla?: string } = {}) {
  ll = []
  const usuario = 'usuario' in opciones ? opciones.usuario : { id: '00000000-0000-4000-8000-0000000000aa' }
  const from = (tabla: string) => {
    ll.push(['from', tabla])
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'order']) {
      q[m] = (...a: unknown[]) => {
        ll.push([m, tabla, ...a])
        return q
      }
    }
    const resp = opciones.falla === tabla ? { data: null, error: { message: 'detalle interno', code: '42P01' } } : { data: tabla === 'combinaciones' ? COMBOS : metricas, error: null }
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(resp).then(ok, ko)
    return q
  }
  estado.crear.mockImplementation(() => ({ from, auth: { getUser: async () => ({ data: { user: usuario }, error: null }) } }))
}
const columnas = (tabla: string): string[] => String(ll.find((l) => l[0] === 'select' && l[1] === tabla)?.[2]).split(',').map((s) => s.trim())
const propuestas = (html: string): string => (html.match(/<section\b[\s\S]*?<\/section>/g) ?? []).find((s) => s.includes('Propuestas de pausa')) ?? ''

beforeEach(() => {
  estado.crear.mockReset()
  doble()
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-34 · pantalla Métricas', () => {
  it('C12 · métricas del mes más reciente por combinación', async () => {
    const html = await pintar()
    expect(columnas('metricas_mensuales')).toEqual(['combinacion_id', 'mes', 'operaciones', 'profit_factor', 'drawdown_max_pct', 'expectativa_r', 'acierto_pct', 'ignoradas_ganadoras', 'salidas_regla_dura_al_objetivo', 'propuesta_pausa', 'motivo_pausa'])
    expect(ll).toContainEqual(['order', 'metricas_mensuales', 'mes', { ascending: false }])
    expect(columnas('combinaciones')).toEqual(['id', 'estrategia_id', 'activo_id', 'timeframe'])
    const t = dec(html)
    for (const x of ['Métricas de noviembre de 2026', 'Combinación', 'Operaciones', 'PF', 'DD máx.', 'Expectativa (R)', 'Acierto', 'Ignoradas que ganaron', 'Salidas por regla dura que habrían llegado al objetivo', 'E5 · xauusd · 1d', 'E5 · btcusdt · 4h', numero(1.8), porcentaje(2.4), numero(0.35), porcentaje(66.7)]) expect(t).toContain(x)
    const select = /<select\b[^>]*name="mes"[^>]*>([\s\S]*?)<\/select>/.exec(html)?.[1] ?? ''
    expect([...select.matchAll(/<option\b[^>]*>([\s\S]*?)<\/option>/g)].map((m) => dec(m[1]!))).toEqual(['noviembre de 2026', 'octubre de 2026'])
    expect(dec((html.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? []).find((a) => a.includes('href="/radar/journal"')) ?? '')).toBe('Ver journal')
    expect(t).not.toContain(numero(9.87))
  })

  it('C13 · selector de mes', async () => {
    const oct = dec(await pintar({ mes: '2026-10' }))
    expect(oct).toContain('Métricas de octubre de 2026')
    expect(oct).toContain(numero(9.87))
    expect(oct).not.toContain('E5 · btcusdt · 4h')
    expect(dec(await pintar({ mes: '2026-13' }))).toContain('Métricas de noviembre de 2026')
    const sep = await pintar({ mes: '2026-09' })
    expect(dec(sep)).toContain('No hay métricas para ese mes.')
    expect(sep).not.toContain('<table')
  })

  it('C14 · propuestas de pausa tal como las deja la base', async () => {
    doble([{ ...M1, profit_factor: 2.1, propuesta_pausa: true, motivo_pausa: 'Texto de prueba del motivo' }, { ...M2, profit_factor: 0.5, operaciones: 10, drawdown_max_pct: 30 }])
    const s = propuestas(await pintar())
    for (const x of ['E5 · xauusd · 1d', 'Propuesta de pausa', 'Texto de prueba del motivo']) expect(dec(s)).toContain(x)
    expect(s).toMatch(/<svg[^>]*class="[^"]*lucide/)
    expect(s).toMatch(/class="[^"]*semaforo-ambar/)
    expect(dec(s)).not.toContain('E5 · btcusdt · 4h')
    doble()
    expect(dec(propuestas(await pintar()))).toContain('Sin propuestas de pausa este mes.')
  })

  it('C15 · sin métricas todavía', async () => {
    doble([])
    const html = await pintar()
    expect(dec(html)).toContain('Métricas del mes')
    expect(dec(html)).toContain('Todavía no hay métricas mensuales.')
    expect(html).not.toContain('<table')
  })

  it('C16 · sin sesión a /entrar y error con el mensaje canónico', async () => {
    doble([], { usuario: null })
    await expect(pintar()).rejects.toThrow('NEXT_REDIRECT:/entrar')
    expect(ll).not.toContainEqual(['from', 'metricas_mensuales'])
    doble()
    delete process.env['SUPABASE_URL']
    const resultados = [await pintar()]
    process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
    for (const falla of ['metricas_mensuales', 'combinaciones']) {
      doble([M1], { falla })
      resultados.push(await pintar())
    }
    for (const h of resultados) {
      expect(h).toContain('role="alert"')
      expect(dec(h)).toContain(CANONICO)
      expect(h).not.toContain('detalle interno')
      expect(h).not.toContain('42P01')
    }
  })
})
