import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ejecutarInforme } from './informe.ts'

// RF-13 · C1, C2 y C14 a C19.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   ejecutarInforme({ argv, raiz, env, fetch, agrupar?, pfPorCombinacion? }): Promise<{ codigo, stdout, stderr }>
//     argv = lo que sigue a `informe` (`[]` o `['--solo-archivo']`); raiz = carpeta del paquete con config/ y results/;
//     agrupar y pfPorCombinacion = dobles de las funciones de matriz/ (por defecto, las reales).
const AQUI = dirname(fileURLToPath(import.meta.url))
const CONFIG = join(AQUI, '..', '..', 'config')
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const ENV = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE }
const PREFIJO = `${URL_BASE}/storage/v1/object/backtests/informes/`

function escribir(results: string, codigo: string, e: string, periodo: string, extra: Record<string, unknown> = {}): void {
  mkdirSync(join(results, codigo), { recursive: true })
  const metrics = {
    codigo, estrategia_id: e, activo_id: 'spx', timeframe: '1d', periodo, variante: 'x', params_hash: 'a'.repeat(64),
    operaciones: 100, profit_factor: 1.3, drawdown_max_pct: 15, ...extra,
  }
  writeFileSync(join(results, codigo, 'metrics.json'), JSON.stringify(metrics))
}

/** Raíz temporal del paquete con config/ y results/ de E1 a E5 (E4 desde RN-42, E5 desde RN-43). */
function crearRaiz(conCorridas = true): string {
  const raiz = mkdtempSync(join(tmpdir(), 'informe-'))
  cpSync(CONFIG, join(raiz, 'config'), { recursive: true })
  mkdirSync(join(raiz, 'results'))
  if (!conCorridas) return raiz
  const results = join(raiz, 'results')
  for (const e of ['E1', 'E2', 'E3', 'E4', 'E5']) {
    const m = e.toLowerCase()
    escribir(results, `veto-${m}-agrupado-agrupado-con`, e, 'veto', { activo_id: 'agrupado', timeframe: 'agrupado', veto_macro: true, profit_factor: 1.3 })
    escribir(results, `veto-${m}-agrupado-agrupado-sin`, e, 'veto', { activo_id: 'agrupado', timeframe: 'agrupado', veto_macro: false, profit_factor: 1.2 })
    for (const r of ['r1', 'r2']) escribir(results, `robustez-${m}-spx-1d-${r}`, e, 'robustez')
    escribir(results, `no_vistos-${m}-dax-1d-be_1r`, e, 'no_visto', { activo_id: 'dax' })
    escribir(results, `portafolio-${m}-agrupado-agrupado-be_1r`, e, 'portafolio', { activo_id: 'agrupado', timeframe: 'agrupado' })
    escribir(results, `prueba-${m}-spx-1d-be_1r`, e, 'prueba')
  }
  writeFileSync(join(results, 'summary.csv'), 'codigo\n')
  return raiz
}

const AGRUPADO = { operaciones: 60, profit_factor: 1.3, drawdown_max_pct: 15, expectativa_r: 0.2, retorno_neto_pct: 8, t_stat: 2.5 }
function dobles() {
  return {
    agrupar: vi.fn((_codigos: readonly string[], _results: string) => ({ ...AGRUPADO })),
    pfPorCombinacion: vi.fn((_carpeta: string) => ({ 'spx-1d': 1.2, 'ndx-1d': 1.1, 'xauusd-1d': 1.3 }) as Record<string, number | null>),
  }
}
function fetchDoble(responder: (url: string) => Response = () => new Response('{}', { status: 200 })) {
  return vi.fn(async (url: string | URL | Request, _init?: RequestInit): Promise<Response> => responder(String(url)))
}
const llamadas = (f: ReturnType<typeof fetchDoble>) =>
  f.mock.calls.map(([u, i]) => ({ url: String(u), metodo: (i?.method ?? 'GET').toUpperCase(), cab: new Headers(i?.headers), cuerpo: i?.body }))
const bytes = (c: unknown): Buffer => (typeof c === 'string' ? Buffer.from(c, 'utf8') : Buffer.from(c as Uint8Array))
const sha = (ruta: string): string => createHash('sha256').update(readFileSync(ruta)).digest('hex')
const todo = (r: { stdout: string; stderr: string }): string => r.stdout + r.stderr
const INFORMES = ['informe-e1.md', 'informe-e2.md', 'informe-e3.md', 'informe-e4.md', 'informe-e5.md']
const archivos = (carpeta: string): string[] => (existsSync(carpeta) ? readdirSync(carpeta).sort() : [])
/** Foto de results/: ruta → sha de cada archivo, recursiva. */
function foto(carpeta: string, base = carpeta, out: Record<string, string> = {}): Record<string, string> {
  for (const n of readdirSync(carpeta)) {
    const r = join(carpeta, n)
    if (statSync(r).isDirectory()) foto(r, base, out)
    else out[r.slice(base.length)] = sha(r)
  }
  return out
}

async function informe(raiz: string, argv: string[], f: ReturnType<typeof fetchDoble>, env: Record<string, string | undefined> = ENV, d = dobles()) {
  return ejecutarInforme({ argv, raiz, env, fetch: f as unknown as typeof fetch, agrupar: d.agrupar as never, pfPorCombinacion: d.pfPorCombinacion as never })
}

beforeEach(() => {
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('informe · orden y datos', () => {
  it('C1 · sin variables de la base no escribe nada', async () => {
    const raiz = crearRaiz()
    const f = fetchDoble()
    const r = await informe(raiz, [], f, {})
    expect(r.codigo).toBe(1)
    expect(todo(r)).toContain('SUPABASE_URL')
    expect(todo(r)).toContain('SUPABASE_SECRET_KEY')
    expect(f).not.toHaveBeenCalled()
    expect(archivos(join(raiz, 'results')).filter((n) => n.startsWith('informe-'))).toEqual([])
  })

  it('C2 · sin corridas no hay informe', async () => {
    const vacia = crearRaiz(false)
    const f = fetchDoble()
    const r = await informe(vacia, ['--solo-archivo'], f)
    expect(r.codigo).toBe(1)
    expect(todo(r)).toContain('no hay corridas en results/')
    expect(archivos(join(vacia, 'results'))).toEqual([])
    expect(f).not.toHaveBeenCalled()

    const sinCarpeta = crearRaiz(false)
    rmSync(join(sinCarpeta, 'results'), { recursive: true })
    const r2 = await informe(sinCarpeta, ['--solo-archivo'], f)
    expect(r2.codigo).toBe(1)
    expect(todo(r2)).toContain('no hay corridas en results/')
    expect(existsSync(join(sinCarpeta, 'results'))).toBe(false)
    expect(f).not.toHaveBeenCalled()
  })
})

describe('informe · archivos y Storage', () => {
  it('C14 · tres informes, mismos bytes, sin subir', async () => {
    const raiz = crearRaiz()
    const results = join(raiz, 'results')
    const antes = foto(results)
    const f = fetchDoble()
    const huellas: Record<string, string>[] = []
    for (let i = 0; i < 2; i++) {
      for (const n of INFORMES) rmSync(join(results, n), { force: true })
      const r = await informe(raiz, ['--solo-archivo'], f)
      expect(r.codigo, r.stderr).toBe(0)
      expect(archivos(results).filter((n) => n.startsWith('informe-'))).toEqual(INFORMES)
      huellas.push(Object.fromEntries(INFORMES.map((n) => [n, sha(join(results, n))])))
    }
    expect(huellas[1]).toEqual(huellas[0])
    expect(f).not.toHaveBeenCalled()
    const despues = foto(results)
    for (const n of INFORMES) delete despues[`/${n}`]
    expect(despues).toEqual(antes)
    // sin reloj
    for (const a of ['datos', 'criterios', 'markdown', 'informe']) expect(readFileSync(join(AQUI, `${a}.ts`), 'utf8')).not.toMatch(/Date\.now|new Date\(/)
  })

  it('C15 · sube los tres informes a Storage', async () => {
    const raiz = crearRaiz()
    const f = fetchDoble()
    const r = await informe(raiz, [], f)
    expect(r.codigo, r.stderr).toBe(0)
    const ll = llamadas(f)
    expect(ll).toHaveLength(5)
    ;['e1', 'e2', 'e3', 'e4', 'e5'].forEach((e, i) => {
      const l = ll[i]
      expect(l?.metodo).toBe('POST')
      expect(l?.url).toBe(`${PREFIJO}informe-${e}.md`)
      expect(l?.cab.get('content-type')).toBe('text/markdown; charset=utf-8')
      expect(l?.cab.get('x-upsert')).toBe('true')
      expect(l?.cab.get('apikey')).toBe(CLAVE)
      expect(l?.cab.get('authorization')).toBe(`Bearer ${CLAVE}`)
      expect(bytes(l?.cuerpo).equals(readFileSync(join(raiz, 'results', `informe-${e}.md`)))).toBe(true)
      expect(r.stdout).toContain(`informe E${i + 1}: ${URL_BASE}/storage/v1/object/authenticated/backtests/informes/informe-${e}.md`)
    })
  })

  it('C16 · re-subir repite el mismo upsert', async () => {
    const raiz = crearRaiz()
    const una = async () => {
      const f = fetchDoble()
      const r = await informe(raiz, [], f)
      expect(r.codigo, r.stderr).toBe(0)
      return llamadas(f).map((l) => ({ url: l.url, metodo: l.metodo, cab: [...l.cab.entries()].sort(), cuerpo: bytes(l.cuerpo).toString('utf8') }))
    }
    const a = await una()
    const b = await una()
    expect(a).toHaveLength(5)
    expect(b).toEqual(a)
  })

  it('C17 · error de Storage sin secretos ni cuerpo', async () => {
    const raiz = crearRaiz()
    const f = fetchDoble((u) => (u.endsWith('informe-e1.md') ? new Response('{"message":"detalle interno"}', { status: 500 }) : new Response('{}', { status: 200 })))
    const r = await informe(raiz, [], f)
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('500')
    expect(r.stderr).toContain('informe-e1.md')
    expect(todo(r)).not.toContain(CLAVE)
    expect(todo(r)).not.toContain('detalle interno')
    const urls = llamadas(f).map((l) => l.url)
    expect(urls.some((u) => u.endsWith('informe-e2.md') || u.endsWith('informe-e3.md') || u.endsWith('informe-e4.md') || u.endsWith('informe-e5.md'))).toBe(false)
  })

  it('C18 · solo Storage, nunca la base', async () => {
    const raiz = crearRaiz()
    const f = fetchDoble()
    const r = await informe(raiz, [], f)
    expect(r.codigo, r.stderr).toBe(0)
    const ll = llamadas(f)
    expect(ll.length).toBeGreaterThan(0)
    for (const l of ll) expect(l.url.startsWith(PREFIJO)).toBe(true)
    for (const a of ['informe', 'datos', 'criterios', 'markdown'])
      expect(readFileSync(join(AQUI, `${a}.ts`), 'utf8'), `${a}.ts`).not.toMatch(/rest\/v1|\/rpc\/|combinaciones|decision\.json/)
  })
})

describe('informe · CLI y cableado', () => {
  it('C19 · informe está registrada en cli.ts y cableada a ../matriz/', () => {
    const cli = readFileSync(join(AQUI, '..', 'cli.ts'), 'utf8')
    expect(cli).toMatch(/import .*from '\.\/informe\/informe(\.ts)?'/)
    expect(cli).toMatch(/case 'informe'/)
    expect(readFileSync(join(AQUI, 'informe.ts'), 'utf8')).toMatch(/from '\.\.\/matriz\//)
  })
})
