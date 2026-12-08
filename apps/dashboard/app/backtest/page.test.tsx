import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-15 · C1, C4 a C11 y C26 (pantalla Corridas). Convenciones de la spec §5: `@supabase/ssr`, `next/headers` y
// `next/navigation` simulados; `fetch` lanza «red prohibida en tests»; la página se pinta con
// `renderToStaticMarkup(await Page(props))`. Contrato: `export default async function Page({ searchParams })`
// (`searchParams` es una promesa, como en Next 16). Sin JSX en el test: se llama a la página como función.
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

import Page from './page.tsx'
import { renderToStaticMarkup } from 'react-dom/server'

const AQUI = dirname(fileURLToPath(import.meta.url))
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const USUARIO = { id: '00000000-0000-4000-8000-0000000000aa' }
const PREREG = '00000000-0000-4000-8000-000000000001'
const HASH = 'a'.repeat(64)
const PERIODOS = ['diseno', 'gestion', 'veto', 'sesgo', 'robustez', 'no_visto', 'prueba', 'portafolio', 'guardian']

const base = { id: null, preregistro_id: PREREG, params_hash: HASH, criterios_version: 1, csv_url: null, curva_url: null, metrics: {} }
const R1 = { ...base, codigo: 'base-e1-spx-1d-base', estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', periodo: 'diseno', variante: 'base', operaciones: 412, profit_factor: 1.4237, t_stat: 2.5, drawdown_max_pct: 12.3, clasificacion: 'aprobada', motivo: [] as string[] }
const R2 = { ...base, codigo: 'base-e2-ndx-4h-base', estrategia_id: 'E2', activo_id: 'ndx', timeframe: '4h', periodo: 'diseno', variante: 'base', operaciones: 120, profit_factor: 1.1, t_stat: 1.5, drawdown_max_pct: 30, clasificacion: 'descartada', motivo: ['diseno.operaciones_min: valor 120, umbral >= 300', 'diseno.profit_factor_min: valor 1.1, umbral >= 1.3'] }
const R3 = { ...base, codigo: 'gestion-e1-agrupado-agrupado-be_1r', estrategia_id: 'E1', activo_id: null, timeframe: null, periodo: 'gestion', variante: 'be_1r', operaciones: 300, profit_factor: 1.3, t_stat: 2, drawdown_max_pct: 18, clasificacion: 'aprobada', motivo: [] as string[] }

interface Llamada { m: string; a: unknown[] }
interface Consulta { tabla: string; ll: Llamada[] }
interface Resp { filas?: unknown[] | null; error?: unknown }

/** Cliente doble: consultas encadenables que anotan cada llamada y se resuelven con `responder`. */
function crearDoble(responder: (c: Consulta) => Resp, usuario: unknown = USUARIO) {
  const consultas: Consulta[] = []
  const from = vi.fn((tabla: string) => {
    const c: Consulta = { tabla, ll: [] }
    consultas.push(c)
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'neq', 'in', 'order', 'limit', 'range', 'single', 'maybeSingle']) {
      q[m] = (...a: unknown[]) => {
        c.ll.push({ m, a })
        return q
      }
    }
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => {
      const r = responder(c)
      const unica = c.ll.some((x) => x.m === 'single' || x.m === 'maybeSingle')
      const filas = r.filas ?? null
      return Promise.resolve({ data: unica ? (filas?.[0] ?? null) : filas, error: r.error ?? null }).then(ok, ko)
    }
    return q
  })
  return { cliente: { from, auth: { getUser: vi.fn(async () => ({ data: { user: usuario }, error: null })) } }, from, consultas }
}
const esPie = (c: Consulta): boolean => c.ll.some((x) => x.m === 'eq' && x.a[0] === 'preregistro_id')
const lista = (d: ReturnType<typeof crearDoble>): Consulta | undefined => d.consultas.find((c) => c.tabla === 'backtests' && !esPie(c))
const eqs = (c: Consulta): string[] => c.ll.filter((x) => x.m === 'eq').map((x) => `${String(x.a[0])}=${String(x.a[1])}`).sort()

function responder(over: { lista?: unknown[] | null; error?: unknown; prereg?: unknown[]; pie?: unknown[] } = {}) {
  return (c: Consulta): Resp => {
    if (c.tabla === 'backtests') return esPie(c) ? { filas: over.pie ?? [{ params_hash: HASH }] } : { filas: over.lista === undefined ? [R1, R2, R3] : over.lista, error: over.error }
    if (c.tabla === 'preregistros') return { filas: over.prereg ?? [{ id: PREREG }] }
    if (c.tabla === 'estrategias') return { filas: [{ id: 'E1', nombre: 'Estrategia Uno' }, { id: 'E2', nombre: 'Estrategia Dos' }] }
    if (c.tabla === 'activos') return { filas: ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt', 'dax', 'usdjpy', 'ethusdt', 'xagusd'].map((id) => ({ id, nombre: id })) }
    return { filas: [] }
  }
}

const dec = (s: string): string =>
  s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const celdas = (tr: string): string[] => [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((m) => dec(m[1]!))
const trs = (html: string): string[] => [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]!)
const enPagina = (html: string): string => html.replace(/&amp;/g, '&')
const prom = <T extends object>(o: T): Promise<T> & T => Object.assign(Promise.resolve(o), o)
const props = (sp: Record<string, string> = {}) => ({ searchParams: prom(sp) })
const pintar = async (sp: Record<string, string> = {}): Promise<string> => renderToStaticMarkup((await Page(props(sp) as never)) as never)
const conDoble = (d: ReturnType<typeof crearDoble>): void => {
  estado.crear.mockImplementation(() => d.cliente)
}
const selectDe = (html: string, nombre: string): string => new RegExp(`<select[^>]*name="${nombre}"[^>]*>([\\s\\S]*?)</select>`).exec(html)?.[1] ?? ''
const opciones = (sel: string) => [...sel.matchAll(/<option([^>]*)>([\s\S]*?)<\/option>/g)].map((m) => ({ valor: /value="([^"]*)"/.exec(m[1]!)?.[1] ?? '', texto: dec(m[2]!), selected: /selected/.test(m[1]!) }))

beforeEach(() => {
  estado.crear.mockReset()
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-15 · pantalla Corridas', () => {
  it('C1 · sin sesión redirige a /entrar', async () => {
    const d = crearDoble(responder(), null)
    conDoble(d)
    await expect(pintar()).rejects.toThrow('NEXT_REDIRECT:/entrar')
    expect(d.from).not.toHaveBeenCalledWith('backtests')
  })

  it('C4 · sin configuración muestra el mensaje canónico', async () => {
    estado.crear.mockImplementation(() => {
      throw new Error('SUPABASE_URL no definida')
    })
    const html = await pintar()
    expect(html).toContain('role="alert"')
    expect(dec(html)).toContain(CANONICO)
    expect(html).not.toContain('SUPABASE')
    expect(html).not.toContain('<table')
  })

  it('C5 · la tabla muestra las 3 corridas', async () => {
    const d = crearDoble(responder())
    conDoble(d)
    const html = await pintar()
    const consulta = lista(d)!
    expect(consulta).toBeDefined()
    const select = consulta.ll.find((x) => x.m === 'select')!.a.join(',')
    for (const col of ['codigo', 'estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante', 'operaciones', 'profit_factor', 't_stat', 'drawdown_max_pct', 'clasificacion']) expect(select).toContain(col)
    const orden = consulta.ll.find((x) => x.m === 'order')!
    expect(orden.a[0]).toBe('codigo')
    expect(JSON.stringify(orden.a[1] ?? { ascending: true })).not.toContain('false')
    expect(eqs(consulta)).toEqual([])

    const filas = trs(html).map(celdas)
    const encabezado = ['Código', 'Estrategia', 'Activo', 'Timeframe', 'Periodo', 'Variante', 'Operaciones', 'PF neto', 't-stat', 'DD máx.', 'Clasificación']
    expect(filas[0]).toEqual(encabezado)
    const datos = filas.slice(1)
    expect(datos).toHaveLength(3)
    expect(datos.map((f) => f[0])).toEqual([R1.codigo, R2.codigo, R3.codigo])
    expect(datos[0]!.slice(0, 10)).toEqual(['base-e1-spx-1d-base', 'E1', 'spx', '1d', 'diseno', 'base', '412', '1,42', '2,5', '12,3 %'])
    expect(datos[2]![2]).toBe('—')
    expect(datos[2]![3]).toBe('—')
  })

  it('C6 · semáforo con texto e icono', async () => {
    conDoble(crearDoble(responder()))
    const html = await pintar()
    const fila = (codigo: string): string => trs(html).find((t) => t.includes(codigo))!
    const r1 = fila(R1.codigo)
    const r2 = fila(R2.codigo)
    expect(dec(r1)).toContain('Aprobada')
    expect(r1).toContain('<svg')
    expect(r1).toContain('semaforo-verde')
    expect(dec(r2)).toContain('Descartada')
    expect(r2).toContain('<svg')
    expect(r2).toContain('semaforo-rojo')
    for (const t of trs(html).slice(1)) expect(celdas(t)[10]).toMatch(/^(Aprobada|Descartada)$/)
  })

  it('C7 · cada código abre su detalle', async () => {
    conDoble(crearDoble(responder()))
    const html = await pintar()
    for (const r of [R1, R2, R3]) expect(html).toContain(`href="/backtest/corridas/${encodeURIComponent(r.codigo)}"`)
  })

  it('C8 · filtros por la URL', async () => {
    const d = crearDoble(responder())
    conDoble(d)
    const html = await pintar({ estrategia: 'E1', activo: 'spx', timeframe: '1d', periodo: 'diseno', variante: 'base', clasificacion: 'aprobada' })
    expect(eqs(lista(d)!)).toEqual(['activo_id=spx', 'clasificacion=aprobada', 'estrategia_id=E1', 'periodo=diseno', 'timeframe=1d', 'variante=base'])
    expect(html).toMatch(/<form[^>]*method="get"/)
    const sel = (n: string) => opciones(selectDe(html, n))
    expect(sel('estrategia').map((o) => o.valor)).toEqual(['', 'E1', 'E2'])
    expect(sel('activo').map((o) => o.valor)).toEqual(['', 'spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt', 'dax', 'usdjpy', 'ethusdt', 'xagusd'])
    expect(sel('timeframe').map((o) => o.valor)).toEqual(['', '1d', '4h'])
    expect(sel('periodo').map((o) => o.valor)).toEqual(['', ...PERIODOS])
    expect(sel('clasificacion').map((o) => o.valor)).toEqual(['', 'aprobada', 'descartada'])
    for (const n of ['estrategia', 'activo', 'timeframe', 'periodo', 'clasificacion']) {
      expect(sel(n)[0]).toMatchObject({ valor: '', texto: 'Cualquiera' })
    }
    expect(sel('estrategia').find((o) => o.selected)?.valor).toBe('E1')
    expect(sel('activo').find((o) => o.selected)?.valor).toBe('spx')
    expect(sel('timeframe').find((o) => o.selected)?.valor).toBe('1d')
    expect(sel('periodo').find((o) => o.selected)?.valor).toBe('diseno')
    expect(sel('clasificacion').find((o) => o.selected)?.valor).toBe('aprobada')
    const variante = /<input[^>]*name="variante"[^>]*>/.exec(html)?.[0] ?? ''
    expect(variante).toContain('value="base"')
    expect(dec(html)).toContain('Filtrar')

    // valores fuera del dominio o vacíos se ignoran
    const d2 = crearDoble(responder())
    conDoble(d2)
    await pintar({ timeframe: '2h', periodo: 'otro', clasificacion: 'observacion', estrategia: '' })
    expect(eqs(lista(d2)!)).toEqual([])
  })

  it('C9 · sin corridas', async () => {
    conDoble(crearDoble(responder({ lista: [] })))
    const html = await pintar()
    expect(dec(html)).toContain('No hay corridas que coincidan con los filtros.')
    expect(trs(html).slice(1).filter((t) => celdas(t).length >= 11)).toHaveLength(0)
  })

  it('C10 · error de la base con el mensaje canónico', async () => {
    conDoble(crearDoble(responder({ lista: null, error: { message: 'detalle interno', code: '42501' } })))
    const html = await pintar()
    expect(html).toContain('role="alert"')
    expect(dec(html)).toContain(CANONICO)
    for (const x of ['detalle interno', '42501', '<table']) expect(html).not.toContain(x)
  })

  it('C11 · pie con params_hash vigente y enlace a summary.csv', async () => {
    const d = crearDoble(responder())
    conDoble(d)
    const html = await pintar()
    const pre = d.consultas.find((c) => c.tabla === 'preregistros')!
    expect(pre.ll.some((x) => x.m === 'eq' && x.a[0] === 'vigente' && x.a[1] === true)).toBe(true)
    const pie = d.consultas.find((c) => c.tabla === 'backtests' && esPie(c))!
    expect(pie.ll.some((x) => x.m === 'eq' && x.a[0] === 'preregistro_id' && x.a[1] === PREREG)).toBe(true)
    const orden = pie.ll.find((x) => x.m === 'order')!
    expect(orden.a[0]).toBe('creado_en')
    expect(JSON.stringify(orden.a[1])).toContain('"ascending":false')
    expect(pie.ll.some((x) => x.m === 'limit' && x.a[0] === 1)).toBe(true)
    expect(dec(html)).toContain(`params_hash vigente: ${HASH}`)
    expect(enPagina(html)).toMatch(/<a[^>]*href="\/backtest\/summary\.csv"[^>]*>[\s\S]*?Descargar summary\.csv/)

    // sin pre-registro vigente
    conDoble(crearDoble(responder({ prereg: [] })))
    expect(dec(await pintar())).toContain('params_hash vigente: sin corridas del pre-registro vigente')
    // pie sin filas
    conDoble(crearDoble(responder({ pie: [] })))
    expect(dec(await pintar())).toContain('params_hash vigente: sin corridas del pre-registro vigente')

    // el enlace conserva los filtros
    conDoble(crearDoble(responder()))
    const filtrado = enPagina(await pintar({ estrategia: 'E1', periodo: 'diseno' }))
    expect(filtrado).toContain('href="/backtest/summary.csv?estrategia=E1&periodo=diseno"')
  })

  it('C26 · Corridas sin botones de escritura', async () => {
    conDoble(crearDoble(responder()))
    const html = await pintar()
    expect(html.match(/<button/g) ?? []).toHaveLength(1)
    expect(dec(/<button[\s\S]*?<\/button>/.exec(html)![0])).toContain('Filtrar')
    // grep: ninguna escritura en app/backtest ni lib/backtest (sin tests)
    const fuentes = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => {
        const r = join(dir, n)
        if (statSync(r).isDirectory()) return fuentes(r)
        return /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [r] : []
      })
    const archivos = [...fuentes(AQUI), ...fuentes(join(AQUI, '..', '..', 'lib', 'backtest'))]
    expect(archivos.length).toBeGreaterThan(0)
    for (const a of archivos) expect(readFileSync(a, 'utf8'), a).not.toMatch(/\.(insert|update|upsert|delete|rpc)\(/)
  })
})
