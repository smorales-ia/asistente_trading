import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { numero } from '../../../lib/formato.ts'

// RF-34 · C1 a C6. Contrato: `export default async function Page({ searchParams })`.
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
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const pintar = async (sp: Record<string, unknown> = {}): Promise<string> =>
  renderToStaticMarkup((await (Page as unknown as (p: unknown) => Promise<unknown>)({ searchParams: Promise.resolve(sp) })) as never)

const J1 = { senal_id: '…01', senal_creada_en: '2026-03-02T21:10:00Z', activo_id: 'xauusd', lado: 'largo', estado: 'ejecutada', motivo: null, r_real: -1.45, costo_total_usd: 13.5, notas: ['Nota de la señal', 'Nota de la posición'] }
const J2 = { senal_id: '…02', senal_creada_en: '2026-03-03T21:05:00Z', activo_id: 'xauusd', lado: 'corto', estado: 'ignorada', motivo: 'Llegué tarde a la ventana', r_real: null, costo_total_usd: null, notas: [] }
const J3 = { senal_id: '…03', senal_creada_en: '2026-03-04T21:05:00Z', activo_id: 'btcusdt', lado: 'largo', estado: 'rechazada', motivo: 'cluster_lleno', r_real: null, costo_total_usd: null, notas: [] }

let ll: unknown[][] = []
function doble(resp: { data: unknown; error: unknown }, usuario: unknown = { id: '00000000-0000-4000-8000-0000000000aa' }) {
  ll = []
  const from = (tabla: string) => {
    ll.push(['from', tabla])
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'not', 'order']) {
      q[m] = (...a: unknown[]) => {
        ll.push([m, ...a])
        return q
      }
    }
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(resp).then(ok, ko)
    return q
  }
  estado.crear.mockImplementation(() => ({ from, auth: { getUser: async () => ({ data: { user: usuario }, error: null }) } }))
}
const llamadas = (m: string): unknown[][] => ll.filter((l) => l[0] === m).map((l) => l.slice(1))

beforeEach(() => {
  estado.crear.mockReset()
  doble({ data: [J3, J2, J1], error: null })
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-34 · pantalla Journal', () => {
  it('C1 · tabla del journal con estado, motivo, R y costos', async () => {
    const html = await pintar()
    expect(llamadas('from')).toEqual([['journal']])
    expect(llamadas('select')).toHaveLength(1)
    expect(String(llamadas('select')[0]![0]).split(',').map((s) => s.trim())).toEqual(['senal_id', 'senal_creada_en', 'activo_id', 'lado', 'estado', 'motivo', 'r_real', 'costo_total_usd', 'notas'])
    expect(llamadas('order')).toEqual([['senal_creada_en', { ascending: false }]])
    expect(llamadas('eq')).toEqual([])
    const ths = [...html.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) => dec(m[1]!))
    for (const h of ['Fecha (hora de Chile)', 'Activo', 'Lado', 'Estado', 'Motivo', 'R real', 'Costos (USD)', 'Notas']) expect(ths).toContain(h)
    const t = dec(html)
    for (const x of ['02-03-2026 18:10', 'Ejecutada', 'Ignorada', 'Rechazada', 'Largo', 'Corto', 'Llegué tarde a la ventana', 'cluster_lleno', numero(-1.45), numero(13.5), 'Nota de la señal', 'Nota de la posición']) expect(t).toContain(x)
    const j2 = (html.match(/<tr\b[\s\S]*?<\/tr>/g) ?? []).find((r) => r.includes('Llegué tarde')) ?? ''
    const celdas = [...j2.matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => dec(m[2]!))
    expect(celdas[ths.indexOf('R real')]).toBe('—')
    expect(celdas[ths.indexOf('Costos (USD)')]).toBe('—')
  })

  it('C2 · filtro por los cuatro estados de §8.3', async () => {
    for (const valor of ['ejecutada', 'ignorada', 'rechazada', 'vencida']) {
      doble({ data: [J1], error: null })
      const html = await pintar({ estado: valor })
      expect(llamadas('eq'), valor).toEqual([['estado', valor]])
      const form = /<form\b[^>]*>[\s\S]*?<\/form>/.exec(html)?.[0] ?? ''
      const apertura = /^<form\b[^>]*>/.exec(form)?.[0] ?? ''
      expect(apertura).toMatch(/method="get"/i)
      expect(apertura).toContain('action="/radar/journal"')
      const select = /<select\b[^>]*name="estado"[^>]*>([\s\S]*?)<\/select>/.exec(form)?.[1] ?? ''
      const opciones = [...select.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)]
      expect(opciones.map((m) => [/value="([^"]*)"/.exec(m[1]!)?.[1], dec(m[2]!)])).toEqual([['', 'Todas'], ['ejecutada', 'Ejecutada'], ['ignorada', 'Ignorada'], ['rechazada', 'Rechazada'], ['vencida', 'Vencida']])
      expect(opciones.filter((m) => m[1]!.includes('selected=""')).map((m) => dec(m[2]!).toLowerCase())).toEqual([valor])
    }
  })

  it('C3 · estado fuera de la lista se ignora', async () => {
    for (const valor of ['nueva', 'abc', '']) {
      doble({ data: [J1], error: null })
      await pintar({ estado: valor })
      expect(llamadas('from'), valor).toEqual([['journal']])
      expect(llamadas('eq'), valor).toEqual([])
    }
    doble({ data: [J2], error: null })
    await pintar({ estado: ['ignorada', 'vencida'] })
    expect(llamadas('eq')).toEqual([['estado', 'ignorada']])
  })

  it('C4 · journal vacío', async () => {
    doble({ data: [], error: null })
    const html = await pintar()
    expect(dec(html)).toContain('No hay registros en el journal con ese filtro.')
    expect(html).not.toContain('<table')
  })

  it('C5 · sin sesión a /entrar y error con el mensaje canónico', async () => {
    doble({ data: [], error: null }, null)
    await expect(pintar()).rejects.toThrow('NEXT_REDIRECT:/entrar')
    expect(llamadas('from')).toEqual([])
    delete process.env['SUPABASE_URL']
    const b = await pintar()
    process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
    doble({ data: null, error: { message: 'detalle interno', code: '42501' } })
    const c = await pintar()
    for (const h of [b, c]) {
      expect(h).toContain('role="alert"')
      expect(dec(h)).toContain(CANONICO)
      for (const x of ['detalle interno', '42501', 'SUPABASE']) expect(h).not.toContain(x)
    }
  })

  it('C6 · enlaces a la exportación y a las métricas', async () => {
    const html = await pintar()
    const enlace = (href: string): string => (html.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? []).find((a) => a.includes(`href="${href}"`)) ?? ''
    const csv = enlace('/radar/journal/contador.csv')
    expect(/^<a\b[^>]*>/.exec(csv)?.[0] ?? '').toMatch(/ download(=|>| )/)
    expect(dec(csv)).toBe('Exportar CSV para el contador')
    expect(dec(enlace('/radar/metricas'))).toBe('Ver métricas del mes')
  })
})
