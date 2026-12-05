import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-16 · C20 a C24 (pantalla /backtest/combinaciones, solo lectura). `leerCombinaciones()` se simula con
// `vi.mock` (`armarVista()` es la real). Contrato que fija este test (la spec no nombra la forma):
//   leerCombinaciones(): Promise<{ ok: false } | { ok: true; datos: Datos }>
//   Datos = { estrategias: {id, nombre}[]; activos: {id, nombre}[]; backtests: {codigo, estrategia_id, activo_id | null,
//             timeframe | null, periodo, variante, profit_factor, t_stat, mc_dd_p95, clasificacion}[];
//             combinaciones: {estrategia_id, activo_id, timeframe, decision, motivo, decidido_por, decidido_en}[] }
//   La página es `export default async function Page()` (sin props).
const estado = vi.hoisted(() => ({ leer: vi.fn() }))
vi.mock('../../../lib/backtest/combinaciones.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  leerCombinaciones: (...a: unknown[]) => estado.leer(...a),
}))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

import Page from './page.tsx'
import { renderToStaticMarkup } from 'react-dom/server'

const PROHIBIDOS_UI = new RegExp([['@radix', '-ui'].join(''), ['as', 'Child'].join(''), '#[0-9A-Fa-f]{6}\\b'].join('|'))
const AQUI = dirname(fileURLToPath(import.meta.url))
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const MOTIVO_ACTIVA = 'criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados'
const MOTIVO_DESCARTADA = 'fuera de muestra: descartada'
const ACTIVOS = ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt']

const bt = (codigo: string, e: string, a: string | null, t: string | null, periodo: string, variante: string, extra: Record<string, unknown> = {}) => ({
  codigo, estrategia_id: e, activo_id: a, timeframe: t, periodo, variante, profit_factor: null, t_stat: null, mc_dd_p95: null, clasificacion: 'aprobada', ...extra,
})
const DATOS = {
  estrategias: [{ id: 'E1', nombre: 'Estrategia Uno' }, { id: 'E2', nombre: 'Estrategia Dos' }],
  activos: ACTIVOS.map((id) => ({ id, nombre: id })),
  backtests: [
    bt('base-e1-spx-1d', 'E1', 'spx', '1d', 'diseno', 'base', { profit_factor: 1.42, t_stat: 2.5, mc_dd_p95: 20.5 }),
    bt('base-e1-ndx-1d', 'E1', 'ndx', '1d', 'diseno', 'base', { clasificacion: 'descartada' }),
    bt('prueba-e1-spx-1d-be_1r', 'E1', 'spx', '1d', 'prueba', 'be_1r'),
    bt('veto-e1-agrupado-agrupado-con', 'E1', null, null, 'veto', 'con'),
    bt('no_vistos-e1-dax-1d-be_1r', 'E1', 'dax', '1d', 'no_visto', 'be_1r'),
  ],
  combinaciones: [
    { estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', decision: 'activa', motivo: MOTIVO_ACTIVA, decidido_por: 'criterios pre-registrados', decidido_en: '2026-12-01T15:30:00Z' },
    { estrategia_id: 'E1', activo_id: 'ndx', timeframe: '1d', decision: 'descartada', motivo: MOTIVO_DESCARTADA, decidido_por: 'criterios pre-registrados', decidido_en: '2026-12-01T15:30:00Z' },
  ],
}

const dec = (s: string): string =>
  s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const pintar = async (): Promise<string> => renderToStaticMarkup((await Page()) as never)
const sirve = (datos: unknown): void => {
  estado.leer.mockResolvedValue({ ok: true, datos })
}
/** HTML de una celda de la matriz: desde su `data-celda` hasta lo que venga primero (otra celda o una sección). */
function celda(html: string, key: string, nEstrategia = 0): string {
  let desde = -1
  for (let i = 0; i <= nEstrategia; i++) desde = html.indexOf(`data-celda="${key}"`, desde + 1)
  expect(desde, `celda ${key}`).toBeGreaterThanOrEqual(0)
  const topes = ['data-celda="', 'Agregado por estrategia', 'No vistos', 'Fuera de muestra', 'E2 · Estrategia Dos']
    .map((t) => html.indexOf(t, desde + 20))
    .filter((i) => i >= 0)
  return html.slice(desde, Math.min(...topes, html.length))
}
const celdasDe = (html: string): string[] => [...html.matchAll(/data-celda="([^"]*)"/g)].map((m) => m[1]!)

beforeEach(() => {
  estado.leer.mockReset()
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-16 · pantalla Estrategias y combinaciones', () => {
  it('C20 · matriz 5 × 2 por estrategia con estado en texto', async () => {
    sirve(DATOS)
    const html = await pintar()
    const texto = dec(html)
    expect(texto).toContain('Estrategias y combinaciones')
    expect(texto).toContain('E1 · Estrategia Uno')
    expect(texto).toContain('E2 · Estrategia Dos')
    const todas = celdasDe(html)
    expect(todas).toHaveLength(20)
    const esperadas = ACTIVOS.flatMap((a) => ['1d', '4h'].map((t) => `${a}-${t}`))
    expect([...todas.slice(0, 10)].sort()).toEqual([...esperadas].sort())
    expect([...todas.slice(10)].sort()).toEqual([...esperadas].sort())
    // los activos van en el orden pedido
    const orden = (xs: string[]): string[] => [...new Set(xs.map((x) => x.split('-')[0]!))]
    expect(orden(todas.slice(0, 10))).toEqual(ACTIVOS)

    const spx = celda(html, 'spx-1d')
    const ndx = celda(html, 'ndx-1d')
    expect(dec(spx)).toContain('Activa')
    expect(spx).toContain('semaforo-verde')
    expect(dec(ndx)).toContain('Descartada')
    expect(ndx).toContain('semaforo-rojo')
    for (const c of ['1,42', '2,50', '20,50 %']) expect(dec(spx)).toContain(c)
    expect(dec(ndx)).toContain('—')
    // el resto: «Sin decisión», sin color de semáforo
    for (const k of esperadas.filter((k) => k !== 'spx-1d' && k !== 'ndx-1d')) {
      const c = celda(html, k)
      expect(dec(c), `E1 ${k}`).toContain('Sin decisión')
      expect(c).not.toMatch(/semaforo-(verde|rojo|ambar)/)
    }
    for (const k of esperadas) {
      const c = celda(html, k, 1)
      expect(dec(c), `E2 ${k}`).toContain('Sin decisión')
      expect(c).not.toMatch(/semaforo-(verde|rojo|ambar)/)
    }
    expect(html).toContain('href="/backtest/corridas/base-e1-spx-1d"')
    expect(html).toContain('href="/backtest/corridas/prueba-e1-spx-1d-be_1r"')
  })

  it('C21 · motivo, quién y cuándo, y las tres secciones', async () => {
    sirve(DATOS)
    const html = await pintar()
    const texto = dec(html)
    expect(texto).toContain(MOTIVO_ACTIVA)
    expect(texto).toContain(MOTIVO_DESCARTADA)
    expect(texto).toContain('criterios pre-registrados')
    expect(texto).toContain('01-12-2026')
    expect(texto).toContain('12:30')
    expect(texto).toContain('hora de Chile')
    const a = html.indexOf('Agregado por estrategia')
    const n = html.indexOf('No vistos', a)
    const f = html.indexOf('Fuera de muestra', n)
    expect(a).toBeGreaterThanOrEqual(0)
    expect(n).toBeGreaterThan(a)
    expect(f).toBeGreaterThan(n)
    expect(html.slice(a, n)).toContain('/backtest/corridas/veto-e1-agrupado-agrupado-con')
    expect(html.slice(n, f)).toContain('/backtest/corridas/no_vistos-e1-dax-1d-be_1r')
    expect(html.slice(f)).toContain('/backtest/corridas/prueba-e1-spx-1d-be_1r')
    expect(html.slice(a, n)).toMatch(/Aprobada|Descartada/)
    expect(html.slice(n, f)).toMatch(/Aprobada|Descartada/)
    expect(html.slice(f)).toMatch(/Aprobada|Descartada/)
  })

  it('C22 · sin botones ni formularios', async () => {
    sirve(DATOS)
    const html = await pintar()
    for (const t of ['<button', '<form', '<input']) expect(html).not.toContain(t)
    const archivos = [join(AQUI, 'page.tsx'), join(AQUI, '..', '..', '..', 'components', 'backtest', 'vista-combinaciones.tsx'), join(AQUI, '..', '..', '..', 'lib', 'backtest', 'combinaciones.ts')]
    for (const a of archivos) expect(readFileSync(a, 'utf8'), a).not.toMatch(/use client|decidir_combinacion|\.(rpc|insert|update|upsert|delete)\(|<Button|<form|onClick/)
    // C27 · sin primitivos Radix, prop de render antigua ni colores sueltos
    for (const a of archivos) expect(readFileSync(a, 'utf8'), a).not.toMatch(PROHIBIDOS_UI)
  })

  it('C23 · error de lectura con el mensaje canónico', async () => {
    estado.leer.mockResolvedValue({ ok: false })
    const html = await pintar()
    expect(/role="alert"[\s\S]*No pudimos completar la acción\. Intenta nuevamente en unos segundos\./.test(html)).toBe(true)
    expect(dec(html)).toContain(CANONICO)
    for (const x of ['data-celda=', 'Supabase', 'PGRST']) expect(html).not.toContain(x)
  })

  it('C24 · sin datos no inventa estado', async () => {
    sirve({ ...DATOS, backtests: [], combinaciones: [] })
    const html = await pintar()
    const todas = celdasDe(html)
    expect(todas).toHaveLength(20)
    todas.forEach((k, i) => {
      const c = celda(html, k, i < 10 ? 0 : 1)
      expect(dec(c)).toContain('Sin decisión')
      expect(dec(c)).toContain('—')
    })
    expect(html).not.toContain('Activa')
  })
})
