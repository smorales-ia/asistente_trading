import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parse } from 'yaml'
import { ejecutarSubir } from './subir.ts'

// RF-12 · C1 a C15 (C16, C17 y C18 son de pgTAP y de la migración: ver 02-pruebas.md).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   ejecutarSubir({ argv, results, config, env, fetch }): Promise<{ codigo: number; stdout: string; stderr: string }>
//     argv = lo que sigue a `subir` (`['run-prueba-001']`); results = carpeta que contiene `<run_id>/` (results/);
//     config = carpeta con params.yaml e instruments.yaml; env = variables; fetch = doble inyectado.
const AQUI = dirname(fileURLToPath(import.meta.url))
const CONFIG = join(AQUI, '..', 'config')
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const ENV = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE }
const PREREG_ID = '00000000-0000-4000-8000-000000000001'
const RUN = 'run-prueba-001'
const HASH = 'a'.repeat(64)
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><path d="M0 0 L10 10"/></svg>\n'
const CSV = [
  'activo,timeframe,trade_id,side,signal_ts,r_net,params_hash',
  `spx,1d,t1,long,2010-01-04T00:00:00Z,1.5,${HASH}`,
  `spx,1d,t2,long,2010-02-04T00:00:00Z,-1,${HASH}`,
  `spx,1d,t3,short,2010-03-04T00:00:00Z,0.25,${HASH}`,
  '',
].join('\n')

const METRICS: Record<string, unknown> = {
  codigo: RUN,
  estrategia_id: 'E1',
  activo_id: 'spx',
  timeframe: '1d',
  periodo: 'diseno',
  variante: 'base',
  variante_gestion: 'sin_be',
  veto_macro: true,
  params_hash: HASH,
  fecha_inicio: '2005-01-01',
  fecha_fin: '2018-12-31',
  operaciones: 120,
  saltadas_por_tamano: 2,
  profit_factor: 1.42,
  retorno_neto_pct: 35.5,
  drawdown_max_pct: 12.25,
  acierto_pct: 48.5,
  ratio_promedio: 1.6,
  expectativa_r: 0.31,
  t_stat: 2.4,
  peor_anio_pct: -4.5,
  mayor_ganadora_pct: 11.5,
  racha_perdedora: 6,
  costo_promedio_r: 0.05,
  dias_promedio: 7.5,
  mc_dd_p95: 19.5,
  mc_pf_p5: 1.15,
  retorno_por_anio: { '2005': 3.1 },
}
const CLAVES_FILA = [
  'codigo', 'estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante', 'fecha_inicio', 'fecha_fin', 'operaciones',
  'saltadas_por_tamano', 'profit_factor', 'retorno_neto_pct', 'drawdown_max_pct', 'acierto_pct', 'ratio_promedio',
  'expectativa_r', 't_stat', 'peor_anio_pct', 'mayor_ganadora_pct', 'racha_perdedora', 'costo_promedio_r', 'dias_promedio',
  'mc_dd_p95', 'mc_pf_p5', 'params_hash', 'preregistro_id', 'metrics', 'csv_url', 'curva_url',
]

/** Carpeta `results/` temporal con una corrida completa (datos inventados). */
function crearResults(run: string = RUN, metricas: Record<string, unknown> = METRICS): string {
  const results = join(mkdtempSync(join(tmpdir(), 'subir-')), 'results')
  const carpeta = join(results, run)
  mkdirSync(carpeta, { recursive: true })
  writeFileSync(join(carpeta, 'metrics.json'), JSON.stringify(metricas))
  writeFileSync(join(carpeta, 'trades.csv'), CSV)
  writeFileSync(join(carpeta, 'params_hash.txt'), `${HASH}\n`)
  writeFileSync(join(carpeta, 'equity.svg'), SVG)
  return results
}

interface Llamada {
  url: string
  metodo: string
  cab: Headers
  cuerpo: unknown
}
interface Opciones {
  /** Estado de la subida a Storage por nombre de archivo (por defecto 200). */
  storage?: (url: string) => Response
  /** Respuesta del POST de backtests (por defecto 201). */
  fila?: () => Response
  /** Respuesta del PATCH a activos?id=eq.<id> (por defecto una fila). */
  activo?: (id: string) => Response
  preregistro?: () => Response
}
const json = (cuerpo: unknown, status = 200): Response =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })

function doble(o: Opciones = {}) {
  return vi.fn(async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const u = String(url)
    const m = (init?.method ?? 'GET').toUpperCase()
    if (u.includes('/rest/v1/preregistros')) return o.preregistro ? o.preregistro() : json([{ id: PREREG_ID }])
    if (m === 'PATCH') {
      const id = /\?id=eq\.([^&]+)/.exec(u)?.[1] ?? ''
      if (u.includes('/rest/v1/activos') && o.activo) return o.activo(id)
      return json([{ id }])
    }
    if (u.includes('/storage/v1/')) return o.storage ? o.storage(u) : new Response('{}', { status: 200 })
    if (u.includes('/rest/v1/backtests')) return o.fila ? o.fila() : new Response('', { status: 201 })
    return new Response('{}', { status: 404 })
  })
}
type Doble = ReturnType<typeof doble>

function llamadas(f: Doble): Llamada[] {
  return f.mock.calls.map(([u, i]) => ({
    url: String(u),
    metodo: (i?.method ?? 'GET').toUpperCase(),
    cab: new Headers(i?.headers),
    cuerpo: i?.body,
  }))
}
const bytes = (c: unknown): Buffer => (typeof c === 'string' ? Buffer.from(c, 'utf8') : Buffer.from(c as Uint8Array))
const texto = (c: unknown): string => bytes(c).toString('utf8')
const todo = (r: { stdout: string; stderr: string }): string => r.stdout + r.stderr
const BASE_STORAGE = `${URL_BASE}/storage/v1/object/backtests`
const BASE_REST = `${URL_BASE}/rest/v1`

async function subir(f: Doble, results: string, run: string = RUN, env: Record<string, string | undefined> = ENV) {
  return ejecutarSubir({ argv: [run], results, config: CONFIG, env, fetch: f as unknown as typeof fetch })
}

beforeEach(() => {
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('subir · validación antes de escribir', () => {
  it('C1 · sin variables de la base no escribe nada', async () => {
    const f = doble()
    const r = await subir(f, crearResults(), RUN, {})
    expect(r.codigo).toBe(1)
    expect(todo(r)).toContain('SUPABASE_URL')
    expect(todo(r)).toContain('SUPABASE_SECRET_KEY')
    expect(f).not.toHaveBeenCalled()
  })

  it('C2 · carpeta de la corrida incompleta', async () => {
    type Caso = { nombre: string; preparar: (carpeta: string) => void; contiene: string[] }
    const quitar = (archivo: string) => (c: string) => rmSync(join(c, archivo))
    const editarMetricas = (cambio: (m: Record<string, unknown>) => void) => (c: string) => {
      const m = JSON.parse(readFileSync(join(c, 'metrics.json'), 'utf8')) as Record<string, unknown>
      cambio(m)
      writeFileSync(join(c, 'metrics.json'), JSON.stringify(m))
    }
    const casos: Caso[] = [
      { nombre: '(a) sin metrics.json', preparar: quitar('metrics.json'), contiene: ['metrics.json'] },
      { nombre: '(b) sin trades.csv', preparar: quitar('trades.csv'), contiene: ['trades.csv'] },
      { nombre: '(c) sin curva', preparar: quitar('equity.svg'), contiene: ['equity.svg'] },
      { nombre: '(d) params_hash corto', preparar: (c) => writeFileSync(join(c, 'params_hash.txt'), 'abc\n'), contiene: ['params_hash'] },
      ...['estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante'].map((clave) => ({
        nombre: `(e) sin ${clave}`,
        preparar: editarMetricas((m) => {
          delete m[clave]
        }),
        contiene: [clave],
      })),
      { nombre: '(f) timeframe 1h', preparar: editarMetricas((m) => (m['timeframe'] = '1h')), contiene: ['timeframe'] },
    ]
    for (const caso of casos) {
      const results = crearResults()
      caso.preparar(join(results, RUN))
      const f = doble()
      const r = await subir(f, results)
      expect(r.codigo, caso.nombre).toBe(1)
      for (const palabra of caso.contiene) expect(todo(r), caso.nombre).toContain(palabra)
      expect(f, caso.nombre).not.toHaveBeenCalled()
    }
  })

  it('C3 · run_id inválido', async () => {
    const results = crearResults()
    // una corrida válida al lado de results/: `../otro` no debe leerse
    cpSync(join(results, RUN), join(results, '..', 'otro'), { recursive: true })
    for (const run of ['', '../otro', 'a/b', '..']) {
      const f = doble()
      const r = await subir(f, results, run)
      expect(r.codigo, `run_id «${run}»`).toBe(1)
      expect(todo(r), `run_id «${run}»`).toContain('pnpm backtest subir <run_id>')
      expect(f, `run_id «${run}»`).not.toHaveBeenCalled()
    }
  })

  it('C4 · sin pre-registro vigente no sube', async () => {
    const f = doble({ preregistro: () => json([]) })
    const r = await subir(f, crearResults())
    expect(r.codigo).toBe(1)
    expect(todo(r)).toContain('pre-registro vigente')
    const ll = llamadas(f)
    expect(ll).toHaveLength(1)
    expect(ll[0]?.metodo).toBe('GET')
    expect(ll[0]?.url.startsWith(`${BASE_REST}/preregistros`)).toBe(true)
    expect(ll[0]?.url).toContain('vigente=eq.true')
  })
})

describe('subir · sincronización de catálogos (§6.2)', () => {
  it('C5 · activos espejo de instruments.yaml', async () => {
    const f = doble()
    const r = await subir(f, crearResults())
    expect(r.codigo).toBe(0)
    const inst = parse(readFileSync(join(CONFIG, 'instruments.yaml'), 'utf8')) as { activos: Record<string, Record<string, unknown>> }
    const params = parse(readFileSync(join(CONFIG, 'params.yaml'), 'utf8')) as { portafolio: { clusters: Record<string, string[]> } }
    const ids = Object.keys(inst.activos)
    expect(ids).toHaveLength(9)
    const patches = llamadas(f).filter((l) => l.metodo === 'PATCH' && l.url.includes('/rest/v1/activos'))
    expect(patches).toHaveLength(9)
    const espejo = ['paso', 'valor_por_paso', 'minimo_nocional', 'margen_pct', 'permite_corto', 'session_close_utc', 'tasa_largo', 'tasa_corto', 'tasa_revisada_el', 'tasa_fuente', 'no_visto']
    for (const id of ids) {
      const p = patches.find((l) => l.url === `${BASE_REST}/activos?id=eq.${id}`)
      expect(p, `PATCH de ${id}`).toBeDefined()
      expect(p?.cab.get('prefer') ?? '').toContain('return=representation')
      const esperado: Record<string, unknown> = {}
      for (const k of espejo) esperado[k] = inst.activos[id]?.[k] ?? null
      // RF-20 de la tanda #152 (Spec §4.6 «Activos») cambia lo que pedía RF-12: estas cinco columnas ahora viajan
      for (const k of ['clase', 'stop_tope_pct', 'paso_unidad']) esperado[k] = inst.activos[id]?.[k] ?? null
      const costo = inst.activos[id]?.['costo_por_operacion'] as { valor?: unknown; unidad?: unknown } | undefined
      esperado['spread_costo'] = costo?.valor ?? null
      esperado['spread_costo_unidad'] = costo?.unidad ?? null
      for (const [cluster, lista] of Object.entries(params.portafolio.clusters)) if (lista.includes(id)) esperado['cluster'] = cluster
      const cuerpo = JSON.parse(texto(p?.cuerpo)) as Record<string, unknown>
      expect(Object.keys(cuerpo).sort(), `claves de ${id}`).toEqual(Object.keys(esperado).sort())
      expect(cuerpo, `cuerpo de ${id}`).toEqual(esperado)
      for (const k of ['instrumento_vivo', 'broker', 'id', 'nombre', 'fuente_datos', 'costo_por_operacion'])
        expect(cuerpo, `${id} no manda ${k}`).not.toHaveProperty(k)
    }
    const spx = JSON.parse(texto(patches.find((l) => l.url.endsWith('id=eq.spx'))?.cuerpo)) as Record<string, unknown>
    expect(spx).toMatchObject({
      paso: 0.01,
      permite_corto: true,
      tasa_largo: 6.39,
      tasa_corto: -1.39,
      no_visto: false,
      session_close_utc: { invierno: '21:00', verano: '20:00' },
      cluster: 'risk_on',
    })
  })

  it('RF-20 · C8 · subir copia clase, tope, unidad del paso y costo', async () => {
    const f = doble()
    const r = await subir(f, crearResults())
    expect(r.codigo).toBe(0)
    const patches = llamadas(f).filter((l) => l.metodo === 'PATCH' && l.url.includes('/rest/v1/activos'))
    expect(patches).toHaveLength(9)
    const cuerpoDe = (id: string): Record<string, unknown> => {
      const p = patches.find((l) => l.url === `${BASE_REST}/activos?id=eq.${id}`)
      expect(p, `PATCH de ${id}`).toBeDefined()
      return JSON.parse(texto(p?.cuerpo)) as Record<string, unknown>
    }
    expect(cuerpoDe('spx')).toMatchObject({
      clase: 'indice', stop_tope_pct: 2.5, paso_unidad: 'USD/pt', spread_costo: 1, spread_costo_unidad: 'pt',
    })
    expect(cuerpoDe('xauusd')).toMatchObject({
      clase: 'oro', stop_tope_pct: 2.5, paso_unidad: 'oz', spread_costo: 0.5, spread_costo_unidad: 'usd',
    })
    expect(cuerpoDe('btcusdt')).toMatchObject({
      clase: 'cripto', stop_tope_pct: null, paso_unidad: 'BTC', spread_costo: 0.15, spread_costo_unidad: 'pct',
    })
    // el invariante, barrido en los 9 activos
    const inst = parse(readFileSync(join(CONFIG, 'instruments.yaml'), 'utf8')) as {
      activos: Record<string, Record<string, unknown> & { costo_por_operacion: { valor: number; unidad: string } }>
    }
    const entradas = Object.entries(inst.activos)
    expect(entradas).toHaveLength(9)
    for (const [id, a] of entradas) {
      const c = cuerpoDe(id)
      expect(
        [c['clase'], c['stop_tope_pct'], c['paso_unidad'], c['spread_costo'], c['spread_costo_unidad']],
        `cinco columnas de ${id}`,
      ).toEqual([a['clase'], a['stop_tope_pct'], a['paso_unidad'], a.costo_por_operacion.valor, a.costo_por_operacion.unidad])
    }
  })

  it('RF-20 · C10 · sin costo en el yaml manda null', async () => {
    const config = mkdtempSync(join(tmpdir(), 'subir-config-'))
    cpSync(CONFIG, config, { recursive: true })
    const ruta = join(config, 'instruments.yaml')
    const inst = parse(readFileSync(ruta, 'utf8')) as { activos: Record<string, Record<string, unknown>> }
    delete inst.activos['xauusd']?.['costo_por_operacion']
    delete inst.activos['xauusd']?.['paso_unidad']
    // JSON es YAML válido
    writeFileSync(ruta, JSON.stringify(inst))
    const f = doble()
    const r = await ejecutarSubir({ argv: [RUN], results: crearResults(), config, env: ENV, fetch: f as unknown as typeof fetch })
    expect(r.codigo).toBe(0)
    const patches = llamadas(f).filter((l) => l.metodo === 'PATCH' && l.url.includes('/rest/v1/activos'))
    expect(patches).toHaveLength(9)
    const cuerpoDe = (id: string): unknown => JSON.parse(texto(patches.find((l) => l.url === `${BASE_REST}/activos?id=eq.${id}`)?.cuerpo))
    expect(cuerpoDe('xauusd')).toMatchObject({ spread_costo: null, spread_costo_unidad: null, paso_unidad: null })
    // gemelo de presencia: en la misma corrida, el activo que sí trae el dato lo manda
    expect(cuerpoDe('spx')).toMatchObject({ spread_costo: 1, spread_costo_unidad: 'pt', paso_unidad: 'USD/pt' })
  })

  it('C6 · estrategias.params_base desde params.yaml', async () => {
    const f = doble()
    const r = await subir(f, crearResults())
    expect(r.codigo).toBe(0)
    const params = parse(readFileSync(join(CONFIG, 'params.yaml'), 'utf8')) as Record<string, unknown>
    const patches = llamadas(f).filter((l) => l.metodo === 'PATCH' && l.url.includes('/rest/v1/estrategias'))
    expect(patches.map((p) => p.url).sort()).toEqual(['E1', 'E2', 'E3', 'E4', 'E5'].map((e) => `${BASE_REST}/estrategias?id=eq.${e}`))
    for (const e of ['E1', 'E2', 'E3', 'E4', 'E5']) {
      const p = patches.find((l) => l.url.endsWith(`id=eq.${e}`))
      expect(JSON.parse(texto(p?.cuerpo))).toEqual({ params_base: params[e.toLowerCase()] })
    }
  })

  it('C7 · falta un activo en la base', async () => {
    const f = doble({ activo: (id) => (id === 'xagusd' ? json([]) : json([{ id }])) })
    const r = await subir(f, crearResults())
    expect(r.codigo).toBe(1)
    expect(todo(r)).toContain('xagusd')
    const ll = llamadas(f)
    expect(ll.some((l) => l.url.includes('/storage/v1/'))).toBe(false)
    expect(ll.some((l) => l.metodo === 'POST' && l.url.includes('/rest/v1/backtests'))).toBe(false)
  })
})

describe('subir · Storage y fila de la corrida', () => {
  it('C8 · sube CSV y curva y escribe la fila con enlaces', async () => {
    const results = crearResults()
    const f = doble()
    const r = await subir(f, results)
    expect(r.codigo).toBe(0)
    const ll = llamadas(f)
    const csv = ll.findIndex((l) => l.url === `${BASE_STORAGE}/${RUN}/trades.csv`)
    const svg = ll.findIndex((l) => l.url === `${BASE_STORAGE}/${RUN}/equity.svg`)
    const fila = ll.findIndex((l) => l.metodo === 'POST' && l.url.includes('/rest/v1/backtests'))
    expect(csv).toBeGreaterThanOrEqual(0)
    expect(svg).toBeGreaterThanOrEqual(0)
    // (a)
    expect(ll[csv]?.metodo).toBe('POST')
    expect(ll[csv]?.cab.get('content-type')).toBe('text/csv')
    expect(ll[csv]?.cab.get('x-upsert')).toBe('true')
    expect(texto(ll[csv]?.cuerpo)).toBe(CSV)
    expect(ll[svg]?.metodo).toBe('POST')
    expect(ll[svg]?.cab.get('content-type')).toBe('image/svg+xml')
    expect(ll[svg]?.cab.get('x-upsert')).toBe('true')
    expect(texto(ll[svg]?.cuerpo)).toBe(SVG)
    // (b) un solo POST a backtests, después de los dos
    const posts = ll.filter((l) => l.metodo === 'POST' && l.url.includes('/rest/v1/backtests'))
    expect(posts).toHaveLength(1)
    // Por `codigo`, no por las seis columnas (ADR-011): `codigo` es la otra regla única de la tabla, y resolver por
    // el índice de seis dejaba el INSERT chocando con ella cuando cambian los parámetros (409 de la 51413661040).
    expect(posts[0]?.url).toBe(`${BASE_REST}/backtests?on_conflict=codigo`)
    expect(posts[0]?.cab.get('prefer') ?? '').toContain('resolution=merge-duplicates')
    expect(fila).toBeGreaterThan(Math.max(csv, svg))
    // (c)
    const cuerpo = JSON.parse(texto(posts[0]?.cuerpo)) as Record<string, unknown>
    expect(Object.keys(cuerpo).sort()).toEqual([...CLAVES_FILA].sort())
    for (const k of CLAVES_FILA.filter((x) => !['params_hash', 'preregistro_id', 'metrics', 'csv_url', 'curva_url'].includes(x)))
      expect(cuerpo[k], k).toEqual(METRICS[k])
    expect(cuerpo['codigo']).toBe(RUN)
    expect(cuerpo['params_hash']).toBe(HASH)
    expect(cuerpo['preregistro_id']).toBe(PREREG_ID)
    expect(cuerpo['metrics']).toEqual(METRICS)
    expect(cuerpo['csv_url']).toBe(`${URL_BASE}/storage/v1/object/authenticated/backtests/${RUN}/trades.csv`)
    expect(cuerpo['curva_url']).toBe(`${URL_BASE}/storage/v1/object/authenticated/backtests/${RUN}/equity.svg`)
    for (const k of ['retorno_por_anio', 'variante_gestion', 'veto_macro', 'clasificacion', 'motivo', 'criterios_version', 'id', 'creado_en'])
      expect(cuerpo).not.toHaveProperty(k)
    // (d)
    for (const l of ll) {
      expect(l.cab.get('apikey')).toBe(CLAVE)
      expect(l.cab.get('authorization')).toBe(`Bearer ${CLAVE}`)
    }

    // una métrica que falta va como null
    const sinT = { ...METRICS }
    delete sinT['t_stat']
    const f2 = doble()
    const r2 = await subir(f2, crearResults(RUN, sinT))
    expect(r2.codigo).toBe(0)
    const fila2 = llamadas(f2).find((l) => l.metodo === 'POST' && l.url.includes('/rest/v1/backtests'))
    expect(JSON.parse(texto(fila2?.cuerpo))).toHaveProperty('t_stat', null)
  })

  it('C9 · corrida agrupada con activo y timeframe nulos', async () => {
    const run = 'gestion-e1-agrupado-agrupado-be_1r'
    const m = { ...METRICS, codigo: run, activo_id: 'agrupado', timeframe: 'agrupado', periodo: 'gestion', variante: 'be_1r' }
    const f = doble()
    const r = await subir(f, crearResults(run, m), run)
    expect(r.codigo).toBe(0)
    const fila = llamadas(f).find((l) => l.metodo === 'POST' && l.url.includes('/rest/v1/backtests'))
    const c = JSON.parse(texto(fila?.cuerpo)) as Record<string, unknown>
    expect(c).toMatchObject({ activo_id: null, timeframe: null, periodo: 'gestion', variante: 'be_1r', codigo: run })
    expect(String(c['curva_url'])).toMatch(/\/backtests\/gestion-e1-agrupado-agrupado-be_1r\/equity\.svg$/)
    expect((c['metrics'] as Record<string, unknown>)['activo_id']).toBe('agrupado')
  })

  it('C10 · curva en PNG', async () => {
    const results = crearResults()
    rmSync(join(results, RUN, 'equity.svg'))
    const png = Buffer.from([137, 80, 78, 71, 1, 2, 3, 4])
    writeFileSync(join(results, RUN, 'curva.png'), png)
    const f = doble()
    const r = await subir(f, results)
    expect(r.codigo).toBe(0)
    const ll = llamadas(f)
    const p = ll.find((l) => l.url === `${BASE_STORAGE}/${RUN}/curva.png`)
    expect(p?.metodo).toBe('POST')
    expect(p?.cab.get('content-type')).toBe('image/png')
    expect(bytes(p?.cuerpo).equals(png)).toBe(true)
    const fila = ll.find((l) => l.metodo === 'POST' && l.url.includes('/rest/v1/backtests'))
    expect(String((JSON.parse(texto(fila?.cuerpo)) as Record<string, unknown>)['curva_url'])).toMatch(/\/backtests\/run-prueba-001\/curva\.png$/)

    // con curva.svg y curva.png a la vez manda curva.svg (orden: equity.svg, curva.svg, curva.png)
    writeFileSync(join(results, RUN, 'curva.svg'), SVG)
    const f2 = doble()
    expect((await subir(f2, results)).codigo).toBe(0)
    const urls = llamadas(f2).map((l) => l.url)
    expect(urls).toContain(`${BASE_STORAGE}/${RUN}/curva.svg`)
    expect(urls).not.toContain(`${BASE_STORAGE}/${RUN}/curva.png`)
  })

  it('C11 · re-subir repite el mismo upsert', async () => {
    const results = crearResults()
    const corrida = async () => {
      const f = doble()
      const r = await subir(f, results)
      expect(r.codigo).toBe(0)
      return llamadas(f).map((l) => ({ url: l.url, metodo: l.metodo, cab: [...l.cab.entries()].sort(), cuerpo: texto(l.cuerpo ?? '') }))
    }
    const a = await corrida()
    const b = await corrida()
    expect(a.length).toBeGreaterThan(0)
    expect(b).toEqual(a)
    const trades = a.find((l) => l.url.endsWith('/trades.csv'))
    expect(trades?.cab).toContainEqual(['x-upsert', 'true'])
    expect(a.find((l) => l.url.includes('/rest/v1/backtests'))?.cab.some(([k, v]) => k === 'prefer' && v.includes('resolution=merge-duplicates'))).toBe(true)
  })

  it('C12 · error de Storage sin secretos ni cuerpo', async () => {
    const f = doble({ storage: (u) => (u.endsWith('/trades.csv') ? new Response('{"message":"detalle interno"}', { status: 500 }) : new Response('{}', { status: 200 })) })
    const r = await subir(f, crearResults())
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('500')
    expect(r.stderr).toContain('trades.csv')
    expect(todo(r)).not.toContain(CLAVE)
    expect(todo(r)).not.toContain('detalle interno')
    expect(llamadas(f).some((l) => l.metodo === 'POST' && l.url.includes('/rest/v1/backtests'))).toBe(false)
  })

  it('C13 · error al escribir la fila sin secretos ni cuerpo', async () => {
    const f = doble({ fila: () => new Response('{"message":"detalle interno"}', { status: 409 }) })
    const r = await subir(f, crearResults())
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('409')
    expect(r.stderr).toContain('backtests')
    expect(todo(r)).not.toContain(CLAVE)
    expect(todo(r)).not.toContain('detalle interno')
  })

  it('C14 · no escribe combinaciones, criterios, pre-registro ni clasificación', async () => {
    const f = doble()
    const r = await subir(f, crearResults())
    expect(r.codigo).toBe(0)
    const ll = llamadas(f)
    expect(ll.length).toBeGreaterThan(0)
    for (const l of ll) {
      expect(l.url).not.toContain('/rest/v1/combinaciones')
      expect(l.url).not.toContain('/rest/v1/criterios')
      expect(l.url).not.toContain('/rpc/')
    }
    const pre = ll.filter((l) => l.url.includes('/rest/v1/preregistros'))
    expect(pre).toHaveLength(1)
    expect(pre[0]?.metodo).toBe('GET')
    expect(pre[0]?.url).toContain('vigente=eq.true')
    const codigo = readFileSync(join(AQUI, 'subir.ts'), 'utf8')
    expect(codigo).not.toMatch(/combinaciones|oos_corrido|clasificacion/)
  })
})

describe('subir · CLI', () => {
  it('C15 · cli.ts registra la orden y la importa de ./subir', () => {
    const cli = readFileSync(join(AQUI, 'cli.ts'), 'utf8')
    expect(cli).toMatch(/import .*from '\.\/subir(\.ts)?'/)
    expect(cli).toMatch(/case 'subir'/)
  })
})

// Lección de la corrida 51413661040 (23-dic-2026): `backtests` tiene DOS reglas de unicidad —`codigo` y el índice
// `backtests_corrida_unica` de seis columnas, que incluye `params_hash`—. Un upsert resuelve UNA sola; la otra sigue
// siendo una restricción que el INSERT puede violar. Resolviendo por el índice de seis, cualquier cambio de
// parámetros (una vez al mes, por diseño) hacía chocar el INSERT con `codigo` y PostgREST respondía 409, con la
// corrida muerta al guardar tras simular todo. Estos tests fijan el target y dejan la trampa escrita (ADR-011).
describe('el target del upsert de backtests', () => {
  const migraciones = (): string => {
    const carpeta = join(AQUI, '..', '..', '..', 'supabase', 'migrations')
    return readdirSync(carpeta)
      .filter((f) => f.endsWith('.sql'))
      .map((f) => readFileSync(join(carpeta, f), 'utf8'))
      .join('\n')
  }

  it('apunta a `codigo`, que es la regla única con la que choca el INSERT', () => {
    const src = readFileSync(join(AQUI, 'subir.ts'), 'utf8')
    expect(src).toMatch(/const UNICIDAD = 'codigo'/)
  })

  it('`codigo` está declarada única en una migración, o el on_conflict no se puede inferir', () => {
    expect(migraciones()).toMatch(/codigo\s+text\s+not null\s+unique/)
  })

  it('el índice de seis columnas sigue existiendo: la idempotencia de la Spec §6.2 no se tocó', () => {
    expect(migraciones()).toMatch(/backtests_corrida_unica/)
  })
})
