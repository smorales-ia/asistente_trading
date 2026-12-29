import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// INT-1 · C1, C2, C4, C6 y C9 (integración de la consola IF-01: navegación, permisos y la curva de `subir`). Los
// tests de integración pintan cada página DENTRO del layout de `/backtest`:
//   renderToStaticMarkup(await Layout({ children: await Page(props) }))
// Simulados: `@supabase/ssr` (un solo doble para las cinco pantallas), `next/headers` y `next/navigation`
// (`redirect(r)` lanza `Error("NEXT_REDIRECT:" + r)`). `fetch` lanza «red prohibida en tests». Datos inventados.
// Contrato que fija este test: `export default async function Layout({ children })` en `./layout.tsx`.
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

import Layout from './layout.tsx'
import CorridasPage from './page.tsx'
import CombinacionesPage from './combinaciones/page.tsx'
import DetallePage from './corridas/[codigo]/page.tsx'
import DatosPage from './datos/page.tsx'
import PreregistroPage from './preregistro/page.tsx'
import { renderToStaticMarkup } from 'react-dom/server'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ_APP = join(AQUI, '..', '..')
const USUARIO = { id: '00000000-0000-4000-8000-0000000000aa' }
const HASH = 'a'.repeat(64)
const ACTIVOS = ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt']
const MOTIVO_ACTIVA = 'criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados'
const FIRMADA = (ruta: string): string => `https://ejemplo.invalid/firmada/${ruta}`

const bt = (codigo: string, e: string, a: string | null, t: string | null, periodo: string, variante: string, extra: Record<string, unknown> = {}) => ({
  codigo, estrategia_id: e, activo_id: a, timeframe: t, periodo, variante, profit_factor: null, t_stat: null, mc_dd_p95: null, clasificacion: 'aprobada', ...extra,
})
// «datos de ejemplo» de RF-16 §5
const LISTA_BACKTESTS = [
  bt('base-e1-spx-1d', 'E1', 'spx', '1d', 'diseno', 'base', { profit_factor: 1.42, t_stat: 2.5, mc_dd_p95: 20.5 }),
  bt('base-e1-ndx-1d', 'E1', 'ndx', '1d', 'diseno', 'base', { clasificacion: 'descartada' }),
  bt('prueba-e1-spx-1d-be_1r', 'E1', 'spx', '1d', 'prueba', 'be_1r'),
  bt('veto-e1-agrupado-agrupado-con', 'E1', null, null, 'veto', 'con'),
  bt('no_vistos-e1-dax-1d-be_1r', 'E1', 'dax', '1d', 'no_visto', 'be_1r'),
]
const ESTRATEGIAS = [{ id: 'E1', nombre: 'Estrategia Uno' }, { id: 'E2', nombre: 'Estrategia Dos' }]
const COMBINACIONES = [
  { estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', decision: 'activa', motivo: MOTIVO_ACTIVA, decidido_por: 'criterios pre-registrados', decidido_en: '2026-12-01T15:30:00Z' },
  { estrategia_id: 'E1', activo_id: 'ndx', timeframe: '1d', decision: 'descartada', motivo: 'fuera de muestra: descartada', decidido_por: 'criterios pre-registrados', decidido_en: '2026-12-01T15:30:00Z' },
]
// RF-17: pre-registro y manifiesto de ejemplo
const PREREGISTRO = {
  canonical_hash: 'f'.repeat(64), tag_git: 'prereg-2026-11-27', contenido_md: 'Texto de prueba del pre-registro',
  firmado_en: '2026-11-27T15:30:00Z', firmado_por: 'usuario-de-prueba', oos_corrido: false,
}
const MANIFIESTO = [
  { path: 'data/raw/yahoo/GSPC/1d/2024-01.json', source_url: 'https://ejemplo.invalid/a', downloaded_at_utc: '2026-11-26T20:00:00Z', rows: 21, first_ts: '2024-01-02T00:00:00Z', last_ts: '2024-01-31T00:00:00Z', sha256: 'c'.repeat(64) },
  { path: 'data/raw/yahoo/GSPC/1d/2024-02.json', source_url: 'https://ejemplo.invalid/b', downloaded_at_utc: '2026-11-26T20:01:00Z', rows: 1234, first_ts: '2024-02-01T00:00:00Z', last_ts: '2024-02-29T00:00:00Z', sha256: 'c'.repeat(64) },
]

const detalle = (codigo: string, extra: Record<string, unknown> = {}) => ({
  id: '00000000-0000-4000-8000-0000000000b2', codigo, estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', periodo: 'prueba', variante: 'be_1r',
  params_hash: HASH, preregistro_id: '00000000-0000-4000-8000-000000000001',
  fecha_inicio: null, fecha_fin: null, operaciones: 120, saltadas_por_tamano: null, profit_factor: 1.4, retorno_neto_pct: null, drawdown_max_pct: 20,
  acierto_pct: null, ratio_promedio: null, expectativa_r: null, t_stat: 2.5, peor_anio_pct: null, mayor_ganadora_pct: null, racha_perdedora: null,
  costo_promedio_r: null, dias_promedio: null, mc_dd_p95: null, mc_pf_p5: null,
  clasificacion: 'aprobada', motivo: [] as string[], criterios_version: 1,
  csv_url: `https://ejemplo.invalid/storage/v1/object/authenticated/backtests/${codigo}/trades.csv`,
  curva_url: `https://ejemplo.invalid/storage/v1/object/authenticated/backtests/${codigo}/equity.svg`,
  metrics: null, ...extra,
})

interface Opciones {
  usuario?: unknown
  detalles?: ReturnType<typeof detalle>[]
}
/** Un único cliente de Supabase doble para las cinco pantallas: cada tabla responde su dato y anota cada llamada. */
function crearDoble(o: Opciones = {}) {
  const tablas: string[] = []
  const from = vi.fn((tabla: string) => {
    tablas.push(tabla)
    const ll: { m: string; a: unknown[] }[] = []
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'order', 'limit', 'single', 'maybeSingle']) {
      q[m] = (...a: unknown[]) => {
        ll.push({ m, a })
        return q
      }
    }
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => {
      const unica = ll.some((x) => x.m === 'single' || x.m === 'maybeSingle')
      let data: unknown = []
      if (tabla === 'estrategias') data = ESTRATEGIAS
      else if (tabla === 'activos') data = ACTIVOS.map((id) => ({ id, nombre: id }))
      else if (tabla === 'combinaciones') data = COMBINACIONES
      else if (tabla === 'preregistros') data = PREREGISTRO
      else if (tabla === 'backtests') {
        if (unica) {
          const codigo = ll.find((x) => x.m === 'eq' && x.a[0] === 'codigo')?.a[1]
          data = (o.detalles ?? []).find((d) => d.codigo === codigo) ?? null
        } else data = LISTA_BACKTESTS
      }
      return Promise.resolve({ data, error: null }).then(ok, ko)
    }
    return q
  })
  const download = vi.fn(async (ruta: string) => ({
    data: ruta === 'data/manifest.json' ? new Blob([JSON.stringify(MANIFIESTO)]) : new Blob(['trade_id,activo,entrada\n1,spx,100.5\n']),
    error: null,
  }))
  const createSignedUrl = vi.fn(async (ruta: string, _seg: number, _op?: unknown) => ({ data: { signedUrl: FIRMADA(ruta) }, error: null }))
  const storage = { from: vi.fn((_bucket: string) => ({ download, createSignedUrl })) }
  const usuario = 'usuario' in o ? o.usuario : USUARIO
  return { cliente: { from, storage, auth: { getUser: vi.fn(async () => ({ data: { user: usuario }, error: null })) } }, from, tablas, storage, download, createSignedUrl }
}
const conDoble = (d: ReturnType<typeof crearDoble>): void => {
  estado.crear.mockImplementation(() => d.cliente)
}

const dec = (s: string): string =>
  s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const prom = <T extends object>(o: T): Promise<T> & T => Object.assign(Promise.resolve(o), o)
const enLayout = async (pagina: Promise<unknown>): Promise<string> => renderToStaticMarkup((await Layout({ children: (await pagina) as never })) as never)
const enlaces = (html: string) => [...html.matchAll(/<a([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ href: (/href="([^"]*)"/.exec(m[1]!)?.[1] ?? '').replace(/&amp;/g, '&'), texto: dec(m[2]!) }))
const cuenta = (html: string, t: string): number => html.split(t).length - 1

beforeEach(() => {
  estado.crear.mockReset()
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('INT-1 · integración de la consola IF-01 (pantallas)', () => {
  it('C1 · menú con las cuatro pantallas de la consola', async () => {
    conDoble(crearDoble())
    const html = renderToStaticMarkup((await Layout({ children: <p>contenido</p> })) as never)
    const nav = /<nav[^>]*aria-label="Consola de Backtest"[^>]*>([\s\S]*?)<\/nav>/.exec(html)
    expect(nav, 'nav aria-label «Consola de Backtest»').not.toBeNull()
    const links = enlaces(nav![1]!)
    expect(links).toEqual([
      { href: '/backtest', texto: 'Corridas' },
      { href: '/backtest/combinaciones', texto: 'Estrategias y combinaciones' },
      { href: '/backtest/preregistro', texto: 'Pre-registro' },
      { href: '/backtest/datos', texto: 'Datos' },
    ])
    expect(cuenta(html, '<nav')).toBe(1)
    const finNav = html.indexOf('</nav>')
    expect(html.indexOf('<p>contenido</p>')).toBeGreaterThan(finNav)
  })

  it('C2 · de combinaciones al detalle de una corrida', async () => {
    const CODIGO = 'prueba-e1-spx-1d-be_1r'
    const d = crearDoble({ detalles: [detalle(CODIGO)] })
    conDoble(d)
    const comb = await enLayout(CombinacionesPage())
    const hrefs = enlaces(comb).map((e) => e.href).filter((h) => h.startsWith('/backtest/corridas/'))
    const href = hrefs.find((h) => decodeURIComponent(h.slice('/backtest/corridas/'.length)) === CODIGO)
    expect(href, `enlace a ${CODIGO}`).toBeDefined()
    const codigo = decodeURIComponent(href!.slice('/backtest/corridas/'.length))
    const html = await enLayout(DetallePage({ params: prom({ codigo }) } as never))
    expect(dec(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)![1]!)).toBe(CODIGO)
    const volver = enlaces(html).find((e) => e.texto.includes('Volver a Corridas'))
    expect(volver?.href).toBe('/backtest')
  })

  it('C4 · sin sesión, toda la consola redirige a /entrar', async () => {
    const paginas: [string, () => Promise<unknown>][] = [
      ['Estrategias y combinaciones', () => CombinacionesPage()],
      ['Pre-registro', () => PreregistroPage()],
      ['Datos', () => DatosPage()],
    ]
    for (const [nombre, pagina] of paginas) {
      const d = crearDoble({ usuario: null })
      conDoble(d)
      await expect(enLayout(pagina()), nombre).rejects.toThrow('NEXT_REDIRECT:/entrar')
      expect(d.cliente.auth.getUser, nombre).toHaveBeenCalled()
    }
  })

  it('C6 · la consola entera es de solo lectura', async () => {
    // (1) los dos grep: ninguna escritura ni rama por rol; layout y menú sin «use client»
    // IF-02 (`app/radar`, `components/radar`, `lib/radar`) queda fuera: no es la consola y escribe por RPC (RF-32 a RF-36).
    const DE_IF02 = ['app', 'components', 'lib'].map((d) => join(RAIZ_APP, d, 'radar'))
    const sinPruebas = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => {
        const ruta = join(dir, n)
        if (n === 'node_modules' || n === '.next' || DE_IF02.includes(ruta)) return []
        if (statSync(ruta).isDirectory()) return sinPruebas(ruta)
        return /\.test\./.test(n) ? [] : [ruta]
      })
    const escritura = /\.(rpc|insert|update|upsert|delete|upload|remove)\(|es_dueno|['"]dueno['"]/
    const revisados = ['app', 'components', 'lib'].flatMap((dir) => sinPruebas(join(RAIZ_APP, dir)))
    // el recorrido sigue cubriendo la consola y lo compartido
    expect(revisados).toEqual(
      expect.arrayContaining([
        join(RAIZ_APP, 'app', 'backtest', 'page.tsx'),
        join(RAIZ_APP, 'components', 'backtest', 'navegacion-backtest.tsx'),
        join(RAIZ_APP, 'lib', 'supabase', 'servidor.ts'),
      ]),
    )
    for (const a of revisados) expect(readFileSync(a, 'utf8'), a).not.toMatch(escritura)
    for (const a of [join(RAIZ_APP, 'app', 'backtest', 'layout.tsx'), join(RAIZ_APP, 'components', 'backtest', 'navegacion-backtest.tsx')])
      expect(readFileSync(a, 'utf8'), a).not.toMatch(/"use client"|'use client'/)

    // (2) botones: Combinaciones, Pre-registro y Datos ninguno; Corridas exactamente el «Filtrar»
    conDoble(crearDoble())
    for (const [nombre, pagina] of [
      ['Combinaciones', () => CombinacionesPage()],
      ['Pre-registro', () => PreregistroPage()],
      ['Datos', () => DatosPage()],
    ] as const) {
      const html = await enLayout(pagina())
      expect(html, nombre).not.toContain('<button')
    }
    const corridas = await enLayout(CorridasPage({ searchParams: prom({}) } as never))
    expect(cuenta(corridas, '<button')).toBe(1)
    expect(dec(/<button[^>]*>([\s\S]*?)<\/button>/.exec(corridas)![1]!)).toBe('Filtrar')
  })

  it('C9 · el detalle muestra la curva que sube subir', async () => {
    const CODIGO = 'gestion-e1-agrupado-agrupado-be_1r'
    const RUTA = `${CODIGO}/equity.svg`
    const urlSubir = `https://ejemplo.invalid/storage/v1/object/authenticated/backtests/${RUTA}`
    const d = crearDoble({ detalles: [detalle(CODIGO, { activo_id: null, timeframe: null, curva_url: urlSubir })] })
    conDoble(d)
    const html = await enLayout(DetallePage({ params: prom({ codigo: CODIGO }) } as never))
    expect(d.storage.from).toHaveBeenCalledWith('backtests')
    expect(d.createSignedUrl.mock.calls.some((c) => c[0] === RUTA && c[1] === 300)).toBe(true)
    const img = /<img[^>]*>/.exec(html)
    expect(img, '<img> de la curva').not.toBeNull()
    expect(img![0]).toContain(`src="${FIRMADA(RUTA)}"`)
    const texto = dec(html)
    expect(texto).toContain('Activo —')
    expect(texto).toContain('Timeframe —')
  })
})
