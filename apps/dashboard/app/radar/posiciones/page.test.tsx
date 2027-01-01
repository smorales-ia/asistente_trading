import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-33 · C9 a C13 y C21. Contrato: `export default async function Page()`; `leerPosiciones()` de lib/radar/posiciones.
const estado = vi.hoisted(() => ({ leer: vi.fn(), usuario: null as unknown }))
vi.mock('../../../lib/radar/posiciones.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  leerPosiciones: (...a: unknown[]) => estado.leer(...a),
}))
vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: estado.usuario }, error: null }) } }),
  createBrowserClient: () => ({}),
}))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
}))

import { TEXTO_REGLA } from '../../../lib/radar/posiciones.ts'
import Page from './page.tsx'

const AQUI = dirname(fileURLToPath(import.meta.url))
const APP = join(AQUI, '..', '..', '..')
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const pintar = async (): Promise<string> => renderToStaticMarkup((await (Page as unknown as () => Promise<unknown>)()) as never)

const fila = (extra: Record<string, unknown>) => ({
  timeframe: '1d', estado: 'abierta', riesgo_usd: 0, riesgo_pct: 0, nocional_usd: 0, margen_usd: 0, ultima_regla: null,
  ultima_accion: null, ultimo_dia: null, r_flotante: null, abierta_en: '2026-03-02T22:00:00Z', ...extra,
})
const A = fila({ posicion_id: '11111111-1111-4111-8111-111111111111', activo_id: 'pruebaa', activo_nombre: 'Prueba A', instrumento_vivo: 'XAUUSD', broker: 'OANDA', lado: 'largo', entrada_real: 2000, stop_actual: 1970, objetivo: 2060, pasos: 10, dias: 15, riesgo_usd: 30, riesgo_pct: 0.5, ultima_regla: 't15', ultima_accion: 'cerrar', ultimo_dia: '2026-03-17', r_flotante: 0.2 })
const B = fila({ posicion_id: '22222222-2222-4222-8222-222222222222', activo_id: 'pruebab', activo_nombre: 'Prueba B', instrumento_vivo: 'EURUSD', broker: 'OANDA', lado: 'corto', entrada_real: 100, stop_actual: 100, objetivo: 80, pasos: 5, dias: 3, estado: 'breakeven' })
const C = fila({ posicion_id: '33333333-3333-4333-8333-333333333333', activo_id: 'pruebac', activo_nombre: 'Prueba C', instrumento_vivo: 'BTCUSD', broker: 'BINANCE', lado: 'largo', entrada_real: 5000, stop_actual: 5050, objetivo: 5300, pasos: 100, dias: 20, timeframe: '4h', estado: 'reducida' })
const TOTAL = { posiciones_abiertas: 3, riesgo_abierto_usd: 30, capital_usd: 6000, riesgo_abierto_pct: 0.5, limite_pct: 3, nocional_usd: 7500, apalancamiento_x: 1.25, margen_usado_usd: 400, margen_libre_usd: 5600, margen_libre_pct: 93.333333 }
const ENCABEZADOS = ['Activo', 'Lado', 'Entrada', 'Stop actual', 'Objetivo', 'Pasos', 'Días', 'R flotante', 'Financiación estimada (R)', 'Última regla del guardián']
const sirve = (posiciones: unknown[], total: unknown = TOTAL): void => {
  estado.leer.mockResolvedValue({ ok: true, datos: { posiciones, total } })
}
const celdas = (tr: string): string[] => [...tr.matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => dec(m[2]!))
const filaDe = (html: string, nombre: string): string[] =>
  (html.match(/<tr\b[\s\S]*?<\/tr>/g) ?? []).map(celdas).find((c) => c[0]?.includes(nombre)) ?? []

beforeEach(() => {
  estado.leer.mockReset()
  estado.usuario = { id: 'u' }
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-33 · pantalla Posiciones', () => {
  it('C9 · barra de riesgo, apalancamiento, margen y encabezados', async () => {
    sirve([A, B, C])
    const html = await pintar()
    const t = dec(html)
    expect(t).toContain('Riesgo abierto: 0,5 % de 3 %')
    expect(t).toContain('Apalancamiento efectivo: 1,25×')
    expect(t).toContain('Margen libre: 5.600 USD (93,33 %)')
    const barra = /<[a-z]+\b[^>]*role="progressbar"[^>]*>/.exec(html)?.[0] ?? ''
    expect(barra).toContain('aria-valuenow="0.5"')
    expect(barra).toContain('aria-valuemax="3"')
    const ths = [...html.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) => dec(m[1]!)).filter((x) => ENCABEZADOS.includes(x))
    expect(ths).toEqual(ENCABEZADOS)
  })

  it('C10 · filas con formato es-CL y la regla del guardián en texto', async () => {
    sirve([A, B, C])
    const html = await pintar()
    const a = filaDe(html, 'Prueba A')
    for (const x of ['largo', '2.000', '1.970', '2.060', '10', '15', '+0,2R', '—', '15 días sin tocar +1R · 17-03-2026']) expect(a).toContain(x)
    const b = filaDe(html, 'Prueba B')
    expect(b).toContain('corto')
    expect(b[ENCABEZADOS.indexOf('R flotante')]).toBe('—')
    expect(b[ENCABEZADOS.indexOf('Última regla del guardián')]).toBe('—')
    sirve([A, B, C], { ...TOTAL, riesgo_abierto_pct: 2.5 })
    expect(dec(await pintar())).toContain('Riesgo abierto: 2,5 % de 3 %')
  })

  it('C11 · sin posiciones abiertas', async () => {
    sirve([], { ...TOTAL, posiciones_abiertas: 0, riesgo_abierto_usd: 0, riesgo_abierto_pct: 0, nocional_usd: 0, apalancamiento_x: 0, margen_usado_usd: 0, capital_usd: 5000, margen_libre_usd: 5000, margen_libre_pct: 100 })
    const html = await pintar()
    expect(dec(html)).toContain('No tienes posiciones abiertas.')
    expect(dec(html)).toContain('Riesgo abierto: 0 % de 3 %')
    expect(html).not.toContain('<summary')
    expect(html).not.toContain('tradingview-widget-container')
  })

  it('C12 · error de lectura con el mensaje canónico', async () => {
    estado.leer.mockResolvedValue({ ok: false })
    const html = await pintar()
    expect(html).toContain('role="alert"')
    expect(dec(html)).toContain(CANONICO)
    expect(html).not.toContain('<table')
    expect(html).not.toContain('role="progressbar"')
  })

  it('C13 · sin sesión va a /entrar', async () => {
    estado.usuario = null
    sirve([A])
    await expect(pintar()).rejects.toThrow('NEXT_REDIRECT:/entrar')
    expect(estado.leer).not.toHaveBeenCalled()
  })

  it('C21 · un Cerré y un gráfico por fila; sin escrituras ni Radix', async () => {
    sirve([A, B, C])
    const html = await pintar()
    const resumenes = [...html.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/g)].map((m) => dec(m[1]!))
    expect(resumenes).toEqual(['Mover stop', 'Cerré', 'Mover stop', 'Cerré', 'Mover stop', 'Cerré'])
    expect(html.match(/class="[^"]*tradingview-widget-container(?![-\w_])/g)).toHaveLength(3)
    const archivos = ['lib/radar/posiciones.ts', 'app/radar/posiciones/page.tsx', 'app/radar/posiciones/acciones.ts', 'components/radar/tabla-posiciones.tsx', 'components/radar/formulario-cierre.tsx', 'components/radar/formulario-mover-stop.tsx', 'components/radar/grafico-tradingview.tsx']
    const prohibido = new RegExp([['@radix', '-ui'].join(''), ['as', 'Child'].join(''), '#[0-9A-Fa-f]{6}', "\\.from\\(['\"]posiciones['\"]\\)", '\\.(update|insert|upsert|delete)\\(', 'es_dueno'].join('|'))
    for (const a of archivos) {
      expect(existsSync(join(APP, a)), a).toBe(true)
      const f = readFileSync(join(APP, a), 'utf8')
      expect(f, a).not.toMatch(prohibido)
      if (a.endsWith('acciones.ts')) expect(f, a).toContain('.rpc(')
      else expect(f, a).not.toContain('.rpc(')
    }
    for (const a of ['app/radar/posiciones/page.tsx', 'components/radar/tabla-posiciones.tsx']) {
      expect(readFileSync(join(APP, a), 'utf8'), a).not.toMatch(/['"]use client['"]/)
    }
  })
})

describe('Tanda 3 · RF-33 · pantalla Posiciones', () => {
  const COLUMNA = 'Financiación estimada (R)'

  it('Tanda 3 · RF-33 · C3 · financiación estimada en R, o — sin dato', async () => {
    sirve([{ ...A, financiacion_r: 0.17 }, { ...B, financiacion_r: null }, { ...C, financiacion_r: -0.05 }])
    const html = await pintar()
    const ths = [...html.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) => dec(m[1]!))
    expect(ths).toEqual(ENCABEZADOS)
    expect(ths).not.toContain('Financiación (R)')
    const i = ENCABEZADOS.indexOf(COLUMNA)
    expect(['Prueba A', 'Prueba B', 'Prueba C'].map((n) => filaDe(html, n)[i])).toEqual(['0,17R', '—', '-0,05R'])
  })

  it('Tanda 3 · RF-33 · C4 · la regla BE dice Mover el stop a breakeven (BE)', async () => {
    sirve([{ ...A, ultima_regla: 'be', ultima_accion: 'mover_stop_be', ultimo_dia: '2026-03-17' }])
    const html = await pintar()
    expect(filaDe(html, 'Prueba A')).toContain('Mover el stop a breakeven (BE) · 17-03-2026')
    expect(TEXTO_REGLA['be']).toBe('Mover el stop a breakeven (BE)')
  })

  it('Tanda 3 · RF-33 · C5 · Mover stop y Cerré en cada fila', async () => {
    sirve([A, B, C])
    const html = await pintar()
    const resumenes = [...html.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/g)].map((m) => dec(m[1]!))
    expect(resumenes).toEqual(['Mover stop', 'Cerré', 'Mover stop', 'Cerré', 'Mover stop', 'Cerré'])
    const mover = (html.match(/<details\b[\s\S]*?<\/details>/g) ?? []).filter((d) => dec(/<summary\b[\s\S]*?<\/summary>/.exec(d)?.[0] ?? '') === 'Mover stop')
    expect(mover).toHaveLength(3)
    for (const [i, fila] of [A, B, C].entries()) {
      const oculto = (mover[i]!.match(/<input\b[^>]*>/g) ?? []).find((t) => t.includes('name="posicion_id"')) ?? ''
      expect(oculto).toContain('type="hidden"')
      expect(oculto).toContain(`value="${(fila as Record<string, unknown>)['posicion_id'] as string}"`)
      expect(mover[i]).toMatch(/<input\b[^>]*name="nuevo_stop"/)
    }
  })
})
