import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { calcularMetricas } from 'radar-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CARPETA_CONFIG, leerConfiguracion } from './config.ts'
import { escribirPuerta1 } from './corrida/puerta1.ts'
import { FUENTES } from './datos/fuentes.ts'
import { ejecutarDecidir } from './decision/aplicar.ts'
import { escribirCorrida } from './matriz/salida.ts'
import type { OperacionDetallada, ResultadoCorrida } from './matriz/corrida.ts'
import type { CorridaPlan } from './matriz/plan.ts'
import { ejecutarSubir } from './subir.ts'
import { cierreSesionUtc } from './velas/horario.ts'

// INT-1 · C8, C10, C11, C14, C15 y C16 (la cadena de la CLI de `packages/backtest` con las funciones reales de los
// bloques y `fetch` simulado). Datos inventados; ninguna llamada a red ni a servicios reales (RT-08, DE-12).
// El despachador de la CLI (`src/cli.ts`) es un módulo que corre `main(process.argv)` al importarlo y deja el código
// en `process.exitCode`: aquí se importa con `process.argv` fijado y su raíz (la carpeta del paquete, que sale de
// `fileURLToPath(import.meta.url)`) se redirige a una carpeta temporal con `config/`, `data/` y `results/`.
const estado = vi.hoisted(() => ({ raiz: '' }))
vi.mock('node:url', async (original) => {
  const real = await original<typeof import('node:url')>()
  return {
    ...real,
    fileURLToPath: (u: string | URL) => (String(u).endsWith('/src/cli.ts') && estado.raiz ? `${estado.raiz}/src/cli.ts` : real.fileURLToPath(u)),
  }
})

const AQUI = dirname(fileURLToPath(import.meta.url))
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const ENV = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE }
const PREREG_ID = '00000000-0000-4000-8000-000000000001'
const MOTIVO_ACTIVA = 'criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados'
const ORDENES_CORRIDA = ['prereg', 'descargar', 'verificar-datos', 'velas', 'correr', 'subir', 'informe', 'decidir', 'corrida']

const PARAMS = leerConfiguracion(CARPETA_CONFIG).params as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const OPCIONES = { capital_inicial: PARAMS['capital']['base_usd'], semilla: PARAMS['estadistica']['semilla'], remuestreos: PARAMS['estadistica']['remuestreos'] }

let raiz: string
let fetchGlobal: ReturnType<typeof vi.fn>

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'int1-'))
  cpSync(CARPETA_CONFIG, join(raiz, 'config'), { recursive: true })
  fetchGlobal = vi.fn(() => {
    throw new Error('red prohibida en tests')
  })
  vi.stubGlobal('fetch', fetchGlobal)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  estado.raiz = ''
  rmSync(raiz, { recursive: true, force: true })
})

// ── Salida real de la matriz (RF-10) ────────────────────────────────────────────────────────────────────────────────
const plan = (codigo: string, extra: Partial<CorridaPlan> = {}): CorridaPlan => ({
  codigo, estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', periodo: 'diseno', variante: 'base', variante_gestion: 'sin_be', veto_macro: true,
  fecha_inicio: '2005-01-01', fecha_fin: '2018-12-31', combinaciones: [{ activo: 'spx', timeframe: '1d', fecha_inicio: '2005-01-01', fecha_fin: '2018-12-31' }], ...extra,
})
function opDet(extra: Partial<OperacionDetallada> = {}): OperacionDetallada {
  return {
    activo: 'spx', timeframe: '1d', llenado: '2010-03-02T21:00:00Z', salida: '2010-03-09T21:00:00Z', precioLlenado: 1107, precioSalida: 1135,
    exit_reason: 'tp', motivo: 'objetivo', pasos: 2, resultado_usd: 92.5, costos_usd: 5, financiacion_usd: 2.5, riesgo_usd: 50, r_neto: 1.85,
    senal: { estrategia: 'E1', indice: 1500, tiempoCierreUtc: '2010-03-01T21:00:00Z', direccion: 'largo', nivel: 1105, stop: 1090, objetivo: 1135, salidaEma50: true, salidaMaxVelas: null },
    capitalAntes: 5000, indicadores: { ema20: 1100.5, ema50: 1090.25, ema200: 1050.125, rsi14: 55.5, atr14: 10.75 }, ...extra,
  }
}
function resultado(ops: OperacionDetallada[]): ResultadoCorrida {
  const saltadas = [{ activo: 'spx', tiempoCierreUtc: '2010-05-01T21:00:00Z', motivo: 'margen' as const }]
  return { operaciones: ops, saltadas, metricas: calcularMetricas(ops, saltadas, OPCIONES) } as ResultadoCorrida
}
const escribir = async (p: CorridaPlan): Promise<void> => {
  mkdirSync(join(raiz, 'results'), { recursive: true })
  await escribirCorrida(raiz, p, resultado([opDet()]), PARAMS)
}

const json = (cuerpo: unknown, status = 200): Response => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
interface Llamada {
  url: string
  metodo: string
  cab: Headers
  cuerpo: unknown
}
const llamadas = (f: ReturnType<typeof vi.fn>): Llamada[] =>
  (f.mock.calls as unknown as [unknown, RequestInit | undefined][]).map(([u, i]) => ({
    url: String(u),
    metodo: (i?.method ?? 'GET').toUpperCase(),
    cab: new Headers(i?.headers),
    cuerpo: i?.body,
  }))
const texto = (c: unknown): string => (typeof c === 'string' ? c : Buffer.from(c as Uint8Array).toString('utf8'))

/** Importa `src/cli.ts` con estos argumentos, recoge lo que escribe en stdout y stderr y su código de salida. */
async function despachar(args: string[]): Promise<{ codigo: number; stdout: string; stderr: string }> {
  vi.resetModules()
  estado.raiz = raiz
  let stdout = ''
  let stderr = ''
  const argvPrevio = process.argv
  const exitPrevio = process.exitCode
  vi.spyOn(process.stdout, 'write').mockImplementation(((c: string | Uint8Array) => ((stdout += String(c)), true)) as never)
  vi.spyOn(process.stderr, 'write').mockImplementation(((c: string | Uint8Array) => ((stderr += String(c)), true)) as never)
  process.argv = ['node', join(raiz, 'src', 'cli.ts'), ...args]
  process.exitCode = undefined
  try {
    await import('./cli.ts')
    return { codigo: Number(process.exitCode ?? 0), stdout, stderr }
  } finally {
    process.argv = argvPrevio
    process.exitCode = exitPrevio
    vi.mocked(process.stdout.write).mockRestore()
    vi.mocked(process.stderr.write).mockRestore()
  }
}

describe('INT-1 · integración de la CLI del backtest', () => {
  it('C8 · subir acepta la salida real de la matriz', async () => {
    const CORRIDA_SPX = 'base-e1-spx-1d-base'
    const CORRIDA_AGR = 'gestion-e1-agrupado-agrupado-be_1r'
    await escribir(plan(CORRIDA_SPX))
    await escribir(plan(CORRIDA_AGR, { activo_id: 'agrupado', timeframe: 'agrupado', periodo: 'robustez', variante: 'be_1r', variante_gestion: 'be_1r' }))
    expect(existsSync(join(raiz, 'results', CORRIDA_AGR, 'equity.svg'))).toBe(true)

    for (const run of [CORRIDA_SPX, CORRIDA_AGR]) {
      const f = vi.fn(async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
        const u = String(url)
        const m = (init?.method ?? 'GET').toUpperCase()
        if (u.includes('/rest/v1/preregistros')) return json([{ id: PREREG_ID }])
        if (m === 'PATCH') return json([{ id: /\?id=eq\.([^&]+)/.exec(u)?.[1] ?? '' }])
        if (u.includes('/storage/v1/')) return new Response('{}', { status: 200 })
        if (u.includes('/rest/v1/backtests')) return new Response('', { status: 201 })
        return new Response('{}', { status: 404 })
      })
      const r = await ejecutarSubir({ argv: [run], results: join(raiz, 'results'), config: join(raiz, 'config'), env: ENV, fetch: f as unknown as typeof fetch })
      expect(r.codigo, `${run}: ${r.stderr}`).toBe(0)
      const ll = llamadas(f)
      const curva = ll.filter((c) => c.metodo === 'POST' && c.url === `${URL_BASE}/storage/v1/object/backtests/${run}/equity.svg`)
      expect(curva).toHaveLength(1)
      expect(curva[0]!.cab.get('content-type')).toBe('image/svg+xml')
      expect(ll.filter((c) => c.metodo === 'POST' && c.url === `${URL_BASE}/storage/v1/object/backtests/${run}/trades.csv`)).toHaveLength(1)
      const filas = ll.filter((c) => c.metodo === 'POST' && c.url.startsWith(`${URL_BASE}/rest/v1/backtests`))
      expect(filas).toHaveLength(1)
      const cuerpo = JSON.parse(texto(filas[0]!.cuerpo)) as Record<string, unknown>
      expect(cuerpo['codigo']).toBe(run)
      if (run === CORRIDA_AGR) {
        expect(cuerpo['activo_id']).toBeNull()
        expect(cuerpo['timeframe']).toBeNull()
        expect(String(cuerpo['curva_url']).endsWith(`/backtests/${CORRIDA_AGR}/equity.svg`)).toBe(true)
      } else {
        expect(cuerpo['activo_id']).toBe('spx')
        expect(cuerpo['timeframe']).toBe('1d')
      }
    }
    expect(fetchGlobal).not.toHaveBeenCalled()
  })

  it('C10 · decisión y resumen Puerta 1 dicen lo mismo', async () => {
    let n = 0
    const fila = (a: string | null, t: string | null, periodo: string, variante: string, pf: number, cl = 'aprobada', metrics: Record<string, unknown> = {}) => {
      n += 1
      return {
        id: `00000000-0000-4000-8000-${String(1000 + n).padStart(12, '0')}`, codigo: `${periodo}-e1-${a ?? 'agrupado'}-${t ?? 'agrupado'}-${variante}`,
        estrategia_id: 'E1', activo_id: a, timeframe: t, periodo, variante, profit_factor: pf, clasificacion: cl, metrics,
      }
    }
    // «caso activa» de RF-16 §5: spx-1d pasa R1–R6
    const caso = [] as ReturnType<typeof fila>[]
    for (const [a, pf] of [['spx', 1.4], ['ndx', 1.2], ['xauusd', 1.1], ['eurusd', 0.8], ['btcusdt', 0.9]] as const) caso.push(fila(a, '1d', 'diseno', 'base', pf))
    caso.push(fila(null, null, 'veto', 'con', 1.5, 'aprobada', { veto_macro: true }))
    caso.push(fila(null, null, 'veto', 'sin', 1.3, 'descartada', { veto_macro: false }))
    for (let i = 1; i <= 6; i++) caso.push(fila('spx', '1d', 'robustez', `r${i}`, 1.3))
    caso.push(fila('dax', '1d', 'no_visto', 'be_1r', 1.2))
    caso.push(fila('spx', '1d', 'prueba', 'be_1r', 1.3, 'aprobada', { variante_gestion: 'be_1r', veto_macro: true }))
    // RN-29 (v1.2.7): la que juzga el fuera de muestra es la agrupada por estrategia
    caso.push(fila(null, null, 'prueba', 'be_1r', 1.3, 'aprobada', { variante_gestion: 'be_1r', veto_macro: true }))

    // base mínima: guarda lo que recibe `decidir_combinacion` y lo devuelve como fila de `combinaciones`
    const guardadas: Record<string, unknown>[] = []
    const f = vi.fn(async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const u = String(url)
      const m = (init?.method ?? 'GET').toUpperCase()
      if (m === 'GET' && u.includes('/rest/v1/preregistros')) return json([{ id: PREREG_ID, oos_corrido: true }])
      if (m === 'GET' && u.includes('/rest/v1/backtests')) return json(caso)
      if (m === 'POST' && u.endsWith('/rest/v1/rpc/decidir_combinacion')) {
        const b = JSON.parse(String(init?.body)) as Record<string, unknown>
        guardadas.push({ estrategia_id: b['estrategia'], activo_id: b['activo'], timeframe: b['timeframe'], decision: b['decision'], motivo: b['motivo'] })
        return new Response('', { status: 200 })
      }
      if (m === 'GET' && u.includes('/rest/v1/combinaciones')) return json(guardadas)
      return json({ message: 'ruta inesperada' }, 500)
    })
    mkdirSync(join(raiz, 'results'), { recursive: true })
    const informe = join(raiz, 'results', 'informe-e1.md')
    cpSync(join(raiz, 'config', 'prereg.md'), informe)
    const env = { ...ENV, GITHUB_SERVER_URL: 'https://github.example', GITHUB_REPOSITORY: 'org/repo', GITHUB_RUN_ID: '123' }

    const d = await ejecutarDecidir({ results: join(raiz, 'results'), config: join(raiz, 'config'), env, fetch: f as unknown as typeof fetch })
    expect(d.codigo, d.stderr).toBe(0)
    const decision = JSON.parse(readFileSync(join(raiz, 'results', 'decision.json'), 'utf8')) as Record<string, unknown>
    expect(decision['puerta1']).toBe(false)
    expect(decision['estrategias']).toEqual([{ estrategia_id: 'E1', activos_activos: ['spx'] }])
    expect(guardadas).toEqual([{ estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', decision: 'activa', motivo: MOTIVO_ACTIVA }])

    const p = await escribirPuerta1({ raiz, env, fetch: f as unknown as typeof fetch, mencion: 'usuario-de-prueba' })
    expect(p.codigo, p.stderr).toBe(0)
    const md = readFileSync(join(raiz, 'results', 'puerta1.md'), 'utf8')
    expect(md).toContain('@usuario-de-prueba')
    const i1 = md.indexOf('### E1')
    const i2 = md.indexOf('### E2')
    expect(i1).toBeGreaterThanOrEqual(0)
    expect(i2).toBeGreaterThan(i1)
    const activos = (decision['estrategias'] as { activos_activos: string[] }[])[0]!.activos_activos
    expect(md.slice(i1, i2)).toContain(`Activos con al menos una combinación activa: ${activos.length} de 5`)
    expect(md.split('\n').some((l) => ['E1', 'spx', '1d', 'activa', MOTIVO_ACTIVA].every((t) => l.includes(t)))).toBe(true)
    expect(md).toContain('informe-e1.md')

    for (const t of [md, d.stdout, d.stderr, p.stdout, p.stderr]) {
      expect(t).not.toContain(CLAVE)
      expect(t).not.toContain(URL_BASE)
    }
    expect(llamadas(f).filter((c) => c.metodo === 'POST')).toHaveLength(1)
    expect(fetchGlobal).not.toHaveBeenCalled()
  })

  it('C11 · la CLI conoce todas las órdenes de la corrida', async () => {
    vi.stubEnv('SUPABASE_URL', undefined)
    vi.stubEnv('SUPABASE_SECRET_KEY', undefined)
    const mala = await despachar(['orden-inexistente'])
    expect(mala.codigo).toBe(1)
    expect(mala.stderr + mala.stdout).toContain('orden desconocida')
    for (const o of ORDENES_CORRIDA) expect(mala.stderr + mala.stdout, `la lista nombra ${o}`).toContain(o)

    for (const o of ORDENES_CORRIDA) {
      const r = await despachar([o])
      expect(r.stderr + r.stdout, `«${o}» no es una orden desconocida`).not.toContain('orden desconocida')
    }
    expect(fetchGlobal).not.toHaveBeenCalled()
  })

  it('C14 · instruments.yaml real y horario de velas calzan', () => {
    const activos = leerConfiguracion(CARPETA_CONFIG).instruments['activos'] as Record<string, Record<string, unknown>>
    const sesion = activos['xauusd']!['session_close_utc'] as { invierno: string; verano: string }
    expect(cierreSesionUtc(sesion, '2026-01-15')).toBe('2026-01-15T22:00:00Z')
    expect(cierreSesionUtc(sesion, '2026-07-15')).toBe('2026-07-15T21:00:00Z')
  })

  it('C15 · fuente_datos de instruments.yaml existe en el catálogo de RF-03', () => {
    const activos = leerConfiguracion(CARPETA_CONFIG).instruments['activos'] as Record<string, { fuente_datos?: { fuente: string; simbolo: string; timeframe: string }[] }>
    const ids = Object.keys(activos)
    expect(ids).toHaveLength(9)
    let revisadas = 0
    for (const id of ids)
      for (const e of activos[id]!.fuente_datos ?? []) {
        revisadas += 1
        expect(e.fuente, `${id}: fuente`).not.toBe('stooq')
        const hay = (FUENTES[e.fuente] ?? []).some((c) => c.simbolo === e.simbolo && c.timeframe === String(e.timeframe))
        expect(hay, `${id}: ${e.fuente} ${e.simbolo} ${String(e.timeframe)} está en el catálogo`).toBe(true)
      }
    expect(revisadas).toBeGreaterThanOrEqual(9)
  })

  it('C16 · el informe se arma con la salida real de la matriz', async () => {
    for (const e of ['e1', 'e2', 'e3']) await escribir(plan(`base-${e}-spx-1d-base`, { estrategia_id: e.toUpperCase() as CorridaPlan['estrategia_id'] }))
    const r = await despachar(['informe', '--solo-archivo'])
    expect(r.codigo, r.stderr).toBe(0)
    for (const e of ['e1', 'e2', 'e3']) {
      const ruta = join(raiz, 'results', `informe-${e}.md`)
      expect(existsSync(ruta), ruta).toBe(true)
      expect(readFileSync(ruta, 'utf8').trim().length).toBeGreaterThan(0)
    }
    expect(fetchGlobal).not.toHaveBeenCalled()
    expect(AQUI.endsWith('src')).toBe(true)
  })
})
