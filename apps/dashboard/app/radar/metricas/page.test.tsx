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
function doble(metricas: unknown[] = [M1, M2, M3], opciones: { usuario?: unknown; falla?: string; combos?: unknown[] } = {}) {
  ll = []
  const usuario = 'usuario' in opciones ? opciones.usuario : { id: '00000000-0000-4000-8000-0000000000aa' }
  const from = (tabla: string) => {
    ll.push(['from', tabla])
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'order', 'insert', 'update', 'upsert', 'delete', 'rpc']) {
      q[m] = (...a: unknown[]) => {
        ll.push([m, tabla, ...a])
        return q
      }
    }
    const resp = opciones.falla === tabla ? { data: null, error: { message: 'detalle interno', code: '42P01' } } : { data: tabla === 'combinaciones' ? (opciones.combos ?? COMBOS) : metricas, error: null }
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
    expect(columnas('metricas_mensuales')).toEqual(['combinacion_id', 'mes', 'operaciones', 'profit_factor', 'drawdown_max_pct', 'expectativa_r', 'acierto_pct', 'ignoradas_ganadoras', 'salidas_regla_dura_al_objetivo', 'propuesta_pausa', 'motivo_pausa', 'operaciones_cerradas_total', 'estado_caida', 'drawdown_diseno_pct', 'umbral_caida_pct', 'empates_sin_resolver'])
    expect(ll).toContainEqual(['order', 'metricas_mensuales', 'mes', { ascending: false }])
    expect(columnas('combinaciones')).toEqual(['id', 'estrategia_id', 'activo_id', 'timeframe'])
    const t = dec(html)
    for (const x of ['Métricas de noviembre de 2026', 'Combinación', 'Operaciones', 'PF', 'Caída acumulada', 'Umbral de caída', 'Empates sin resolver', 'Propuesta de pausa', 'Expectativa (R)', 'Acierto', 'Ignoradas que ganaron', 'Salidas por regla dura que habrían llegado al objetivo', 'E5 · xauusd · 1d', 'E5 · btcusdt · 4h', numero(1.8), porcentaje(2.4), numero(0.35), porcentaje(66.7)]) expect(t).toContain(x)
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

// Tanda 152 · RF-34 · C5 y C6 (Spec §4.6 RF-34 P1 · RN-46).
describe('Tanda 152 · RF-34 · una fila por combinación', () => {
  const combos = [
    { id: '…c1', estrategia_id: 'E5', activo_id: 'xauusd', timeframe: '1d' },
    { id: '…c2', estrategia_id: 'E5', activo_id: 'btcusdt', timeframe: '4h' },
    { id: '…c3', estrategia_id: 'E5', activo_id: 'eurusd', timeframe: '1d' },
    { id: '…c4', estrategia_id: 'E5', activo_id: 'xauusd', timeframe: '4h' },
    { id: '…c5', estrategia_id: 'E5', activo_id: 'eurusd', timeframe: '4h' },
  ]
  const vacia = {
    ...nulas, mes: '2026-11-01', operaciones: null, operaciones_cerradas_total: null, estado_caida: null,
    drawdown_diseno_pct: null, umbral_caida_pct: null, empates_sin_resolver: null,
  }
  const filas = [
    { ...vacia, combinacion_id: '…c1', operaciones: 5, operaciones_cerradas_total: 5, estado_caida: 'medida', drawdown_max_pct: 7, drawdown_diseno_pct: 4.5, umbral_caida_pct: 6.75, ignoradas_ganadoras: 1, salidas_regla_dura_al_objetivo: 0, empates_sin_resolver: 2, propuesta_pausa: true, motivo_pausa: 'Caída 7,0 % sobre el umbral de 6,8 %' },
    { ...vacia, combinacion_id: '…c2', operaciones: 0, operaciones_cerradas_total: 0, estado_caida: 'sin_datos' },
    { ...vacia, combinacion_id: '…c3', operaciones: 3, operaciones_cerradas_total: 3, estado_caida: 'insuficiente', drawdown_max_pct: 0, drawdown_diseno_pct: 4, umbral_caida_pct: 6 },
    { ...vacia, combinacion_id: '…c4', operaciones_cerradas_total: 5, estado_caida: 'medida', drawdown_max_pct: 20 },
    { ...vacia, combinacion_id: '…c5', operaciones_cerradas_total: 6, estado_caida: 'medida', drawdown_max_pct: 2.4, drawdown_diseno_pct: 6, umbral_caida_pct: 8 },
  ]
  const trs = (html: string): string[] => (html.match(/<tr\b[\s\S]*?<\/tr>/g) ?? []).filter((r) => r.includes('<td'))
  const filaDe = (html: string, etiqueta: string): string => trs(html).find((r) => dec(r).includes(etiqueta)) ?? ''
  const celdas = (tr: string): string[] => tr.match(/<td\b[^>]*>[\s\S]*?<\/td>/g) ?? []

  it('RF-34 · C5 · una fila por combinación con su propuesta y el estado de la caída', async () => {
    doble(filas, { combos })
    const html = await pintar()
    const ths = [...html.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) => dec(m[1]!))
    expect(ths).toEqual(['Combinación', 'Operaciones', 'PF', 'Caída acumulada', 'Umbral de caída', 'Expectativa (R)', 'Acierto', 'Ignoradas que ganaron', 'Salidas por regla dura que habrían llegado al objetivo', 'Empates sin resolver', 'Propuesta de pausa'])
    expect(dec(html)).not.toContain('DD máx.')
    expect(columnas('metricas_mensuales')).toHaveLength(16)
    expect(trs(html)).toHaveLength(5)

    const f1 = filaDe(html, 'E5 · xauusd · 1d')
    for (const x of [porcentaje(7), porcentaje(6.75), 'al menos 1', 'al menos 0', 'Pausa propuesta: Caída 7,0 % sobre el umbral de 6,8 %']) expect(dec(f1)).toContain(x)
    expect(dec(celdas(f1)[9] ?? '')).toBe('2')
    const propuesta1 = celdas(f1)[10] ?? ''
    expect(propuesta1).toMatch(/<svg[^>]*aria-hidden="true"/)
    expect(propuesta1).toContain('text-semaforo-ambar')

    const f2 = dec(filaDe(html, 'E5 · btcusdt · 4h'))
    expect(f2).toContain('sin datos')
    expect(f2).toContain('Sin propuesta de pausa: caída sin datos')
    expect(f2).not.toContain('%')
    const f3 = dec(filaDe(html, 'E5 · eurusd · 1d'))
    expect(f3).toContain('insuficiente')
    expect(f3).toContain('Sin propuesta de pausa: caída insuficiente (3 operaciones cerradas)')
    expect(f3).not.toMatch(/(^|\s)0(,0)? %/)
    const f4 = dec(filaDe(html, 'E5 · xauusd · 4h'))
    expect(f4).toContain(porcentaje(20))
    expect(f4).toContain('Sin propuesta de pausa: falta la corrida de diseño de referencia')
    const f5 = filaDe(html, 'E5 · eurusd · 4h')
    expect(dec(f5)).toContain(porcentaje(2.4))
    expect(dec(f5)).toContain(porcentaje(8))
    expect(dec(celdas(f5)[10] ?? '')).toBe('Sin propuesta de pausa')
    expect(celdas(f5)[10]).not.toContain('<svg')
  })

  it('RF-34 · C6 · la sección de propuestas sigue y la pantalla no calcula ni escribe', async () => {
    doble(filas, { combos })
    const s = dec(propuestas(await pintar()))
    expect(s).toContain('Propuesta de pausa · E5 · xauusd · 1d · Caída 7,0 % sobre el umbral de 6,8 %')
    for (const x of ['E5 · btcusdt · 4h', 'E5 · eurusd · 1d', 'E5 · xauusd · 4h', 'E5 · eurusd · 4h']) expect(s).not.toContain(x)
    expect(ll.filter((l) => ['insert', 'update', 'upsert', 'delete', 'rpc'].includes(l[0] as string))).toEqual([])
    expect(ll).not.toContainEqual(['from', 'backtests'])
    expect(ll).toContainEqual(['from', 'metricas_mensuales'])
  })
})
