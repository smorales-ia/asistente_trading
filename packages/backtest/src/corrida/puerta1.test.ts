import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ejecutarCorrida } from './orquestar.ts'
import { escribirPuerta1 } from './puerta1.ts'

// RF-18 · C18 y C19 (resumen «Puerta 1»).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   escribirPuerta1({ raiz, env, fetch, mencion }): Promise<{ codigo; stdout; stderr }>  (escribe <raiz>/results/puerta1.md)
//   ejecutarCorrida({ argv, raiz, env, fetch, sleep, ahora, ejecutar }): Promise<{ codigo; stdout; stderr }>
//     = el despachador de `corrida <firmar|automatica|manual>` (argv = lo que sigue a `corrida`).
const AQUI = dirname(fileURLToPath(import.meta.url))
const CONFIG = join(AQUI, '..', '..', 'config')
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const OBJETOS = `${URL_BASE}/storage/v1/object/datos-mercado`
const COMBINACIONES = `${URL_BASE}/rest/v1/combinaciones?select=estrategia_id,activo_id,timeframe,decision,motivo&order=estrategia_id,activo_id,timeframe`
const ENV_GH = { GITHUB_SERVER_URL: 'https://github.example', GITHUB_REPOSITORY: 'org/repo', GITHUB_RUN_ID: '123' }
const FILA_FIRMADA = { id: '00000000-0000-4000-8000-000000000001', firmado_en: '2026-11-27T02:00:00Z' }

const FILAS = [
  { estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', decision: 'activa', motivo: 'cumple los criterios de diseño' },
  { estrategia_id: 'E1', activo_id: 'ndx', timeframe: '4h', decision: 'activa', motivo: 'cumple los criterios del 4h' },
  { estrategia_id: 'E1', activo_id: 'ndx', timeframe: '1d', decision: 'activa', motivo: 'cumple los criterios en ndx' },
  { estrategia_id: 'E1', activo_id: 'xauusd', timeframe: '1d', decision: 'activa', motivo: 'cumple los criterios en oro' },
  { estrategia_id: 'E1', activo_id: 'eurusd', timeframe: '1d', decision: 'descartada', motivo: 'PF 0,92 < 1,0' },
  { estrategia_id: 'E2', activo_id: 'spx', timeframe: '1d', decision: 'descartada', motivo: 'menos de 300 operaciones' },
]

let raiz: string
let globalFetch: ReturnType<typeof vi.fn>

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'puerta1-'))
  cpSync(CONFIG, join(raiz, 'config'), { recursive: true })
  mkdirSync(join(raiz, 'data'), { recursive: true })
  mkdirSync(join(raiz, 'results'), { recursive: true })
  globalFetch = vi.fn(() => {
    throw new Error('red prohibida en tests')
  })
  vi.stubGlobal('fetch', globalFetch)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const json = (estado: number, cuerpo: unknown): Response => new Response(JSON.stringify(cuerpo), { status: estado })

describe('resumen Puerta 1', () => {
  it('C18 · resumen por estrategia con mención', async () => {
    writeFileSync(join(raiz, 'results', 'informe-e1.md'), '# Informe E1\n')
    const urls: string[] = []
    const fetchDoble = vi.fn(async (url: string, init?: RequestInit) => {
      urls.push(`${init?.method ?? 'GET'} ${url}`)
      return url === COMBINACIONES ? json(200, FILAS) : json(500, {})
    })
    const r = await escribirPuerta1({
      raiz,
      env: { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE, ...ENV_GH },
      fetch: fetchDoble as unknown as typeof fetch,
      mencion: 'usuario-de-prueba',
    })
    expect(r.codigo).toBe(0)
    expect(urls).toEqual([`GET ${COMBINACIONES}`])
    const md = readFileSync(join(raiz, 'results', 'puerta1.md'), 'utf8')

    expect(md).toContain('@usuario-de-prueba')
    const i1 = md.indexOf('### E1')
    const i2 = md.indexOf('### E2')
    const i3 = md.indexOf('### E3')
    expect(i1).toBeGreaterThanOrEqual(0)
    expect(i2).toBeGreaterThan(i1)
    expect(i3).toBeGreaterThan(i2)
    expect(md.slice(i1, i2)).toContain('Activos con al menos una combinación activa: 3 de 5')
    expect(md.slice(i2, i3)).toContain('Activos con al menos una combinación activa: 0 de 5')
    expect(md.slice(i3)).toContain('Activos con al menos una combinación activa: 0 de 5')
    expect(md).toContain('Umbral de la Puerta 1 (RN-30): 3 activos')

    const lineas = md.split('\n')
    for (const f of FILAS) {
      const hay = lineas.some((l) => [f.estrategia_id, f.activo_id, f.timeframe, f.decision, f.motivo].every((t) => l.includes(t)))
      expect(hay, `${f.estrategia_id} ${f.activo_id} ${f.timeframe}`).toBe(true)
    }
    expect(md).toContain('https://github.example/org/repo/actions/runs/123')
    expect(md).toContain('informe-e1.md')

    expect(md).not.toContain(URL_BASE)
    expect(md).not.toContain(CLAVE)
    expect(md).not.toContain('!')
    expect(md).not.toMatch(/\b(compra|compres|vende|vendas|opera|operes)\b/i)
  })

  it('C19 · sin combinaciones no hay resumen', async () => {
    const entorno = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE, ...ENV_GH }
    const manifiesto = JSON.stringify([
      { path: 'data/raw/yahoo/GSPC_1d_2024-01.csv', source_url: 'x', downloaded_at_utc: 'x', rows: 1, first_ts: 'x', last_ts: 'x', sha256: 'a'.repeat(64) },
    ])
    const fetchDoble = vi.fn(async (url: string, init?: RequestInit) => {
      const metodo = init?.method ?? 'GET'
      if (metodo === 'GET' && url === COMBINACIONES) return json(500, { message: 'detalle interno' })
      if (metodo === 'GET' && url.includes('/rest/v1/preregistros') && url.includes('vigente=eq.true')) return json(200, [FILA_FIRMADA])
      if (metodo === 'GET' && url === `${OBJETOS}/data/manifest.json`) return new Response(manifiesto, { status: 200 })
      if (metodo === 'GET' && url.startsWith(`${OBJETOS}/data/raw/`)) return new Response('a,b\n', { status: 200 })
      return json(200, [])
    })
    const ejecutar = vi.fn(async () => 0)
    const r = await ejecutarCorrida({
      argv: ['automatica', '--mencion', 'usuario-de-prueba'],
      raiz,
      env: entorno,
      fetch: fetchDoble as unknown as typeof fetch,
      sleep: vi.fn(async () => {}),
      ahora: () => new Date('2026-11-27T03:00:00Z'),
      ejecutar,
    })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('combinaciones')
    expect(r.stderr).toContain('500')
    for (const t of [r.stdout, r.stderr]) {
      expect(t).not.toContain(CLAVE)
      expect(t).not.toContain('detalle interno')
    }
    expect(existsSync(join(raiz, 'results', 'puerta1.md'))).toBe(false)
    // gemelo de presencia: sí se pidió la tabla
    expect(fetchDoble.mock.calls.some((c) => String(c[0]) === COMBINACIONES)).toBe(true)
    expect(globalFetch).not.toHaveBeenCalled()
  })
})
