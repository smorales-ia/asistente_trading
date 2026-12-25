import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CARPETA_CONFIG } from '../config.ts'
import { ejecutarDecidir } from './aplicar.ts'

// RF-16 · C9 a C13.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   ejecutarDecidir({ results, config, env, fetch }): Promise<{ codigo: number; stdout: string; stderr: string }>
//     results = carpeta donde se escribe `decision.json`; config = carpeta con criteria.yaml (la del pre-registro);
//     env = variables; fetch = doble inyectado. Debe haber `case 'decidir'` e import de './decision/aplicar' en cli.ts.
const AQUI = dirname(fileURLToPath(import.meta.url))
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const ENV = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE }
const PREREG_ID = '00000000-0000-4000-8000-000000000001'
const MOTIVO_ACTIVA = 'criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados'

let n = 0
function fila(a: string | null, t: string | null, periodo: string, variante: string, pf: number, cl = 'aprobada', metrics: Record<string, unknown> = {}) {
  n += 1
  return {
    id: `00000000-0000-4000-8000-${String(1000 + n).padStart(12, '0')}`,
    codigo: `${periodo}-e1-${a ?? 'agrupado'}-${t ?? 'agrupado'}-${variante}`,
    estrategia_id: 'E1', activo_id: a, timeframe: t, periodo, variante, profit_factor: pf, clasificacion: cl, metrics,
  }
}
/** Corridas de E1 del caso activa de la spec (spx-1d pasa R1–R6). */
function casoActiva() {
  const f = [] as ReturnType<typeof fila>[]
  for (const [a, pf] of [['spx', 1.4], ['ndx', 1.2], ['xauusd', 1.1], ['eurusd', 0.8], ['btcusdt', 0.9]] as const) f.push(fila(a, '1d', 'diseno', 'base', pf))
  f.push(fila(null, null, 'veto', 'con', 1.5, 'aprobada', { veto_macro: true }))
  f.push(fila(null, null, 'veto', 'sin', 1.3, 'descartada', { veto_macro: false }))
  for (let i = 1; i <= 6; i++) f.push(fila('spx', '1d', 'robustez', `r${i}`, 1.3))
  f.push(fila('dax', '1d', 'no_visto', 'be_1r', 1.2))
  f.push(fila('spx', '1d', 'prueba', 'be_1r', 1.3, 'aprobada', { variante_gestion: 'be_1r', veto_macro: true }))
  f.push(fila(null, null, 'prueba', 'be_1r', 1.3, 'aprobada', { variante_gestion: 'be_1r', veto_macro: true }))
  return f
}

const json = (x: unknown, status = 200): Response => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } })
type Respuestas = { prereg?: unknown; backtests?: unknown; rpc?: () => Response }
function fetchDoble(r: Respuestas = {}) {
  return vi.fn(async (url: string | URL | Request, _init?: RequestInit): Promise<Response> => {
    const u = String(url)
    if (u.includes('/rest/v1/preregistros')) return json(r.prereg ?? [{ id: PREREG_ID, oos_corrido: true }])
    if (u.includes('/rest/v1/backtests')) return json(r.backtests ?? casoActiva())
    if (u.includes('/rest/v1/rpc/')) return r.rpc ? r.rpc() : new Response('', { status: 200 })
    return json({ message: 'ruta inesperada' }, 500)
  })
}
const llamadas = (f: ReturnType<typeof fetchDoble>) =>
  f.mock.calls.map(([u, i]) => ({ url: String(u), metodo: (i?.method ?? 'GET').toUpperCase(), cab: new Headers(i?.headers), cuerpo: i?.body }))
const todo = (r: { stdout: string; stderr: string }): string => r.stdout + r.stderr

let results: string
let fetchGlobal: ReturnType<typeof vi.fn>
beforeEach(() => {
  results = mkdtempSync(join(tmpdir(), 'decidir-'))
  fetchGlobal = vi.fn(() => {
    throw new Error('red prohibida en tests')
  })
  vi.stubGlobal('fetch', fetchGlobal)
})
afterEach(() => {
  vi.unstubAllGlobals()
  rmSync(results, { recursive: true, force: true })
})
const correr = (f: ReturnType<typeof fetchDoble>, env: Record<string, string | undefined> = ENV) =>
  ejecutarDecidir({ results, config: CARPETA_CONFIG, env, fetch: f as unknown as typeof fetch })
const decisionJson = () => JSON.parse(readFileSync(join(results, 'decision.json'), 'utf8')) as Record<string, unknown>

describe('RF-16 · pnpm backtest decidir', () => {
  it('C9 · sin variables no decide', async () => {
    const f = fetchDoble()
    const r = await correr(f, {})
    expect(r.codigo).toBe(1)
    expect(todo(r)).toContain('SUPABASE_URL')
    expect(todo(r)).toContain('SUPABASE_SECRET_KEY')
    expect(f).not.toHaveBeenCalled()
    expect(existsSync(join(results, 'decision.json'))).toBe(false)
  })

  it('C10 · sin pre-registro vigente o sin fuera de muestra no decide', async () => {
    const a = fetchDoble({ prereg: [] })
    const ra = await correr(a)
    expect(ra.codigo).toBe(1)
    expect(todo(ra)).toContain('no hay pre-registro vigente')
    const b = fetchDoble({ prereg: [{ id: PREREG_ID, oos_corrido: false }] })
    const rb = await correr(b)
    expect(rb.codigo).toBe(1)
    expect(todo(rb)).toContain('el fuera de muestra no se ha corrido')
    for (const f of [a, b]) {
      const ll = llamadas(f)
      expect(ll).toHaveLength(1)
      expect(ll[0]!.metodo).toBe('GET')
      expect(ll[0]!.url.startsWith(`${URL_BASE}/rest/v1/preregistros`)).toBe(true)
      expect(ll[0]!.url).toContain('vigente=eq.true')
      expect(ll.some((c) => c.url.includes('/rest/v1/rpc/'))).toBe(false)
    }
  })

  it('C11 · llama la RPC por combinación y deja decision.json', async () => {
    const f = fetchDoble()
    const r = await correr(f)
    const ll = llamadas(f)
    // (a)
    const gets = ll.filter((c) => c.metodo === 'GET' && c.url.startsWith(`${URL_BASE}/rest/v1/backtests`))
    expect(gets).toHaveLength(1)
    expect(gets[0]!.url).toContain(`preregistro_id=eq.${PREREG_ID}`)
    // (b)
    const posts = ll.filter((c) => c.metodo === 'POST')
    expect(posts).toHaveLength(1)
    expect(posts[0]!.url).toBe(`${URL_BASE}/rest/v1/rpc/decidir_combinacion`)
    expect(JSON.parse(String(posts[0]!.cuerpo))).toEqual({ estrategia: 'E1', activo: 'spx', timeframe: '1d', decision: 'activa', motivo: MOTIVO_ACTIVA })
    // (c)
    for (const c of ll) {
      expect(c.cab.get('apikey')).toBe(CLAVE)
      expect(c.cab.get('authorization')).toBe(`Bearer ${CLAVE}`)
    }
    // (d)
    const d = decisionJson()
    expect(Object.keys(d).sort()).toEqual(['decisiones', 'preregistro_id', 'puerta1', 'estrategias'].sort())
    expect(d['preregistro_id']).toBe(PREREG_ID)
    expect(d['puerta1']).toBe(false)
    expect(d['estrategias']).toEqual([{ estrategia_id: 'E1', activos_activos: ['spx'] }])
    expect(d['decisiones']).toEqual([{ estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', decision: 'activa', motivo: MOTIVO_ACTIVA }])
    // (e)
    expect(r.codigo).toBe(0)
    expect(todo(r)).toContain('Puerta 1: no')
    // (f) combinaciones solo por RPC
    expect(ll.some((c) => c.url.includes('/rest/v1/combinaciones'))).toBe(false)
  })

  it('C12 · sin corridas prueba no llama la RPC', async () => {
    const f = fetchDoble({ backtests: [] })
    const r = await correr(f)
    expect(r.codigo).toBe(0)
    expect(llamadas(f).some((c) => c.url.includes('/rest/v1/rpc/'))).toBe(false)
    expect(todo(r)).toContain('ninguna combinación con fuera de muestra')
    expect(todo(r)).toContain('Puerta 1: no')
    const d = decisionJson()
    expect(d['decisiones']).toEqual([])
    expect(d['puerta1']).toBe(false)
  })

  it('C13 · error de la RPC sin secretos ni cuerpo', async () => {
    const f = fetchDoble({ rpc: () => new Response('{"message":"detalle interno"}', { status: 400 }) })
    const r = await correr(f)
    expect(r.codigo).toBe(1)
    expect(todo(r)).toContain('400')
    expect(todo(r)).toContain('E1 spx 1d')
    expect(todo(r)).not.toContain(CLAVE)
    expect(todo(r)).not.toContain('detalle interno')
    expect(existsSync(join(results, 'decision.json'))).toBe(false)
    expect(readdirSync(results)).toEqual([])
  })

  it('§4 · cli.ts registra la orden decidir y la importa de ./decision/aplicar', () => {
    const cli = readFileSync(join(AQUI, '..', 'cli.ts'), 'utf8')
    expect(cli).toMatch(/case 'decidir'/)
    expect(cli).toMatch(/from '\.\/decision\/aplicar(\.ts)?'/)
    expect(fetchGlobal).not.toHaveBeenCalled()
  })
})
