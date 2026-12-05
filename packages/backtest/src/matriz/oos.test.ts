import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { parse, stringify } from 'yaml'
import { hashPrereg } from '../prereg.ts'
import type { OperacionDetallada, ResultadoCorrida } from './corrida.ts'
import { ejecutarCorrer } from './correr.ts'
import type { CorridaPlan } from './plan.ts'

// RF-10 · C18 a C22 (bloque `prueba` y pre-registro, RN-25). Todo por `ejecutarCorrer` (ver correr.test.ts):
// `fetch` y la simulación son dobles del test; la base nunca es real.
const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'config')
type Yaml = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const ENV = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE }
const HASH = 'a'.repeat(64)

const op = (activo: string, timeframe: string, resultado_usd: number): Record<string, unknown> => ({
  activo, timeframe, llenado: '2010-02-20T21:00:00Z', salida: '2010-03-01T21:00:00Z', precioLlenado: 100, precioSalida: 101, exit_reason: 'tp',
  motivo: 'objetivo', pasos: 1, resultado_usd, costos_usd: 1, financiacion_usd: 0, riesgo_usd: 100, r_neto: resultado_usd / 100,
})
function sembrar(r: string, codigo: string, meta: Record<string, unknown>, ops: unknown[] = []): void {
  const d = join(r, 'results', codigo)
  mkdirSync(d, { recursive: true })
  writeFileSync(join(d, 'metrics.json'), JSON.stringify({ codigo, estrategia_id: 'E1', activo_id: 'agrupado', timeframe: 'agrupado', variante_gestion: 'be_1r', veto_macro: true, params_hash: HASH, profit_factor: 1.3, ...meta }))
  writeFileSync(join(d, 'operaciones.json'), JSON.stringify({ operaciones: ops, saltadas: [] }))
}

// Raíz con los bloques requisito (hasta `no_vistos`) y una sola estrategia viva (E1, spx-1d, ndx-1d y xauusd-1d).
function raizConRequisitos(): string {
  const r = mkdtempSync(join(tmpdir(), 'oos-'))
  cpSync(CONFIG, join(r, 'config'), { recursive: true })
  const inst = parse(readFileSync(join(CONFIG, 'instruments.yaml'), 'utf8')) as Yaml
  for (const a of Object.values(inst['activos'] as Record<string, Yaml>)) {
    a['valor_por_paso'] ??= 1
    a['margen_pct'] ??= 5
    if (a['permite_corto']) a['tasa_corto'] ??= -1
  }
  writeFileSync(join(r, 'config', 'instruments.yaml'), stringify(inst))
  mkdirSync(join(r, 'data', 'velas'), { recursive: true })
  mkdirSync(join(r, 'events'))
  mkdirSync(join(r, 'results'))
  for (const e of ['fomc', 'cpi', 'nfp']) writeFileSync(join(r, 'events', `${e}.csv`), `date_utc,event,source_url\n2024-03-20,${e},https://ejemplo.invalid/${e}\n`)
  const velas = 'ts_utc,open,high,low,close,volume\n2010-01-04T00:00:00Z,100,101,99,100,10\n2010-01-05T00:00:00Z,100,101,99,100,10\n'
  for (const a of ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt']) for (const tf of ['1d', '4h']) writeFileSync(join(r, 'data', 'velas', `${a}_${tf}.csv`), velas)
  for (const a of ['dax', 'usdjpy', 'ethusdt', 'xagusd']) writeFileSync(join(r, 'data', 'velas', `${a}_1d.csv`), velas)
  for (const e of ['e1', 'e2', 'e3'])
    for (const v of ['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r'])
      sembrar(r, `gestion-${e}-agrupado-agrupado-${v}`, { estrategia_id: e.toUpperCase(), periodo: 'gestion', variante: v, variante_gestion: v, profit_factor: v === 'be_1r' ? 1.4 : 1.0 })
  for (const e of ['e1', 'e2', 'e3']) {
    const ops = ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt'].flatMap((a) =>
      ['1d', '4h'].flatMap((tf) => [op(a, tf, e === 'e1' && ['spx', 'ndx', 'xauusd'].includes(a) && tf === '1d' ? 150 : 50), op(a, tf, -100)]),
    )
    for (const v of ['con', 'sin']) sembrar(r, `veto-${e}-agrupado-agrupado-${v}`, { estrategia_id: e.toUpperCase(), periodo: 'veto', variante: v, veto_macro: v === 'con', profit_factor: v === 'con' ? 1.3 : 1.2 }, ops)
  }
  for (const a of ['spx', 'ndx', 'xauusd'])
    for (let k = 1; k <= 6; k++) sembrar(r, `robustez-e1-${a}-1d-r${k}`, { activo_id: a, timeframe: '1d', periodo: 'robustez', variante: `r${k}` })
  for (const a of ['dax', 'usdjpy', 'ethusdt', 'xagusd'])
    sembrar(r, `no_vistos-e1-${a}-1d-be_1r`, { activo_id: a, timeframe: '1d', periodo: 'no_visto', variante: 'be_1r' }, [op(a, '1d', 150), op(a, '1d', -100)])
  return r
}

function simFalsa(): ReturnType<typeof vi.fn> {
  return vi.fn(
    (c: CorridaPlan): ResultadoCorrida =>
      ({
        operaciones: [
          {
            activo: c.combinaciones[0]?.activo ?? 'spx', timeframe: '1d', llenado: '2019-03-02T21:00:00Z', salida: '2019-03-09T21:00:00Z',
            precioLlenado: 1107, precioSalida: 1135, exit_reason: 'tp', motivo: 'objetivo', pasos: 2, resultado_usd: 92.5, costos_usd: 5, financiacion_usd: 2.5,
            riesgo_usd: 50, r_neto: 1.85, capitalAntes: 5000,
            senal: { estrategia: 'E1', indice: 3, tiempoCierreUtc: '2019-03-01T21:00:00Z', direccion: 'largo', nivel: 1105, stop: 1090, objetivo: 1135, salidaEma50: true, salidaMaxVelas: null },
            indicadores: { ema20: 1, ema50: 1, ema200: 1, rsi14: 50, atr14: 1 },
          } satisfies OperacionDetallada,
        ],
        saltadas: [],
        metricas: { operaciones: 1, saltadas_por_tamano: 0, profit_factor: 1.5, retorno_neto_pct: 1.85, drawdown_max_pct: 1, acierto_pct: 100, ratio_promedio: null, expectativa_r: 1.85, t_stat: null, peor_anio_pct: 1.85, mayor_ganadora_pct: 100, racha_perdedora: 0, costo_promedio_r: 0.15, costo_promedio_r_spread: 0.1, costo_promedio_r_financiacion: 0.05, dias_promedio: 7, mc_dd_p95: 2, mc_pf_p5: null, retorno_por_anio: { '2019': 1.85 } },
      }) as unknown as ResultadoCorrida,
  )
}
const aprobar = vi.fn(() => ({ clasificacion: 'aprobada', motivo: [] }))
const json = (cuerpo: unknown, status = 200): Response => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
const metodo = (init?: RequestInit): string => (init?.method ?? 'GET').toUpperCase()
const texto = (r: { stdout: string; stderr: string }): string => r.stdout + r.stderr
const prueba = (r: string): string[] => readdirSync(join(r, 'results')).filter((c) => c.startsWith('prueba-'))

async function correrPrueba(r: string, env: Record<string, string | undefined>, respuestas: { get: () => Response | Promise<Response>; patch?: () => Response }) {
  const simular = simFalsa()
  const fetchFalso = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => (metodo(init) === 'GET' ? respuestas.get() : (respuestas.patch?.() ?? json([]))))
  const res = await ejecutarCorrer({ argv: ['--bloque', 'prueba'], raiz: r, env, fetch: fetchFalso as unknown as typeof fetch, simular, clasificar: aprobar as never })
  const patches = fetchFalso.mock.calls.filter(([, init]) => metodo(init) === 'PATCH')
  return { res, simular, fetchFalso, patches }
}
const filaVigente = async (r: string, extra: Record<string, unknown> = {}): Promise<Record<string, unknown>> => ({
  id: 'pre-1', canonical_hash: await hashPrereg(join(r, 'config')), firmado_en: '2026-11-27T00:00:00Z', oos_corrido: false, ...extra,
})

describe('bloque prueba y pre-registro', () => {
  it('C18 · sin variables de la base no corre', async () => {
    const r = raizConRequisitos()
    const { res, simular, fetchFalso } = await correrPrueba(r, {}, { get: () => json([]) })
    expect(res.codigo).not.toBe(0)
    expect(texto(res)).toContain('SUPABASE_URL')
    expect(texto(res)).toContain('SUPABASE_SECRET_KEY')
    expect(fetchFalso).not.toHaveBeenCalled()
    expect(simular).not.toHaveBeenCalled()
    expect(prueba(r)).toEqual([])
  })

  it('C19 · se niega a correr dos veces', async () => {
    const r = raizConRequisitos()
    const fila = await filaVigente(r, { oos_corrido: true })
    const { res, simular, patches } = await correrPrueba(r, ENV, { get: () => json([fila]) })
    expect(res.codigo).not.toBe(0)
    expect(texto(res)).toContain('oos_corrido')
    expect(patches).toHaveLength(0)
    expect(simular).not.toHaveBeenCalled()
    expect(prueba(r)).toEqual([])
  })

  it('C20 · sin vigente, sin firma o con otro hash no corre', async () => {
    const r = raizConRequisitos()
    const hashArchivos = await hashPrereg(join(r, 'config'))
    const otroHash = 'b'.repeat(64)
    const casos: { cuerpo: unknown[]; esperado: string[] }[] = [
      { cuerpo: [], esperado: ['pre-registro vigente'] },
      { cuerpo: [{ id: 'pre-1', canonical_hash: hashArchivos, firmado_en: null, oos_corrido: false }], esperado: ['sin firmar'] },
      { cuerpo: [{ id: 'pre-1', canonical_hash: otroHash, firmado_en: '2026-11-27T00:00:00Z', oos_corrido: false }], esperado: [hashArchivos, otroHash] },
    ]
    for (const c of casos) {
      const { res, simular, patches } = await correrPrueba(r, ENV, { get: () => json(c.cuerpo) })
      expect(res.codigo).not.toBe(0)
      for (const t of c.esperado) expect(texto(res)).toContain(t)
      expect(patches).toHaveLength(0)
      expect(simular).not.toHaveBeenCalled()
      expect(prueba(r)).toEqual([])
    }
  })

  it('C21 · marca oos_corrido antes de simular', async () => {
    const r = raizConRequisitos()
    const fila = await filaVigente(r)
    const { res, simular, fetchFalso, patches } = await correrPrueba(r, ENV, { get: () => json([fila]), patch: () => json([{ ...fila, oos_corrido: true }]) })
    expect(res.codigo, texto(res)).toBe(0)
    expect(fetchFalso).toHaveBeenCalledTimes(2)
    const [get, patch] = fetchFalso.mock.calls as [[string, RequestInit | undefined], [string, RequestInit]]
    expect(metodo(get[1])).toBe('GET')
    const urlGet = new URL(String(get[0]))
    expect(`${urlGet.origin}${urlGet.pathname}`).toBe(`${URL_BASE}/rest/v1/preregistros`)
    expect(urlGet.searchParams.get('vigente')).toBe('eq.true')

    expect(patches).toHaveLength(1)
    const urlPatch = new URL(String(patch[0]))
    expect(`${urlPatch.origin}${urlPatch.pathname}`).toBe(`${URL_BASE}/rest/v1/preregistros`)
    expect(urlPatch.searchParams.get('id')).toBe('eq.pre-1')
    expect(urlPatch.searchParams.get('oos_corrido')).toBe('eq.false')
    const cab = new Headers(patch[1].headers)
    expect(cab.get('Prefer')).toBe('return=representation')
    expect(cab.get('apikey')).toBe(CLAVE)
    expect(cab.get('Authorization')).toBe(`Bearer ${CLAVE}`)
    expect(patch[1].body).toBe('{"oos_corrido":true}')

    expect(simular).toHaveBeenCalled()
    const ordenPatch = fetchFalso.mock.invocationCallOrder[1] as number
    expect(ordenPatch).toBeLessThan(simular.mock.invocationCallOrder[0] as number)
    expect(prueba(r).length).toBeGreaterThan(0)

    // Otra corrida marcó antes: el PATCH devuelve [] y no se simula.
    const r2 = raizConRequisitos()
    const fila2 = await filaVigente(r2)
    const otra = await correrPrueba(r2, ENV, { get: () => json([fila2]), patch: () => json([]) })
    expect(otra.res.codigo).not.toBe(0)
    expect(texto(otra.res)).toContain('oos_corrido')
    expect(otra.simular).not.toHaveBeenCalled()
    expect(prueba(r2)).toEqual([])
  })

  it('C22 · error de la base sin secretos ni cuerpo', async () => {
    const r = raizConRequisitos()
    const { res, simular, patches } = await correrPrueba(r, ENV, { get: () => json({ message: 'detalle interno' }, 500) })
    expect(res.codigo).not.toBe(0)
    expect(texto(res)).toContain('500')
    expect(texto(res)).not.toContain(CLAVE)
    expect(texto(res)).not.toContain('detalle interno')
    expect(patches).toHaveLength(0)
    expect(simular).not.toHaveBeenCalled()
    expect(prueba(r)).toEqual([])
  })
})
