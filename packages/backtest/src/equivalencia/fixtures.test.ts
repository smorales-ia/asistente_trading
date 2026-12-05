import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { atr, bollinger, ema, rsi } from 'radar-core'
import { ejecutarFixtures } from './fixtures.ts'

// RF-14 · C1 a C10 y C13.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   ejecutarFixtures({ raizBacktest, raizRadarCore, env, fetch }): Promise<{ codigo, stdout, stderr }>
//     raizBacktest = carpeta con data/velas/ y results/ (escribe <raizBacktest>/fixtures/);
//     raizRadarCore = carpeta de radar-core (escribe <raizRadarCore>/fixtures/{series,<e>}/).
const AQUI = dirname(fileURLToPath(import.meta.url))
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const ENV = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE }
const H = 'c'.repeat(64)
const COLUMNAS = 'trade_id,side,signal_ts,tramo_len,tramo_high,tramo_low,ema20,ema50,ema200,rsi14,atr14,entry_level,stop_level,tp_level,fill_ts,fill_price,gap_fill,exit_ts,exit_price,exit_reason,days_held,steps,risk_pct,cost_spread_r,cost_funding_r,r_gross,r_net,params_hash'.split(',')
const ENCABEZADO_SERIE = 'ts_utc,open,high,low,close,volume,ema20,ema50,ema200,rsi14,atr14,bb_mid,bb_up,bb_lo,warmup'
const COMBO_XAU = { estrategia_id: 'E1', activo_id: 'xauusd', timeframe: '1d', params_hash: H, variante_gestion: 'be_1r', veto_macro: true }

const pad = (n: number): string => String(n).padStart(2, '0')
/** Velas sintéticas: cada `paso` minutos desde 2010-01-01. */
function velasCsv(n: number, pasoMin = 1440): string {
  const filas = ['ts_utc,open,high,low,close,volume']
  let prev = 100
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(2010, 0, 1) + i * pasoMin * 60000)
    const close = Number((100 + Math.sin(i / 7) * 5 + i * 0.01).toFixed(4))
    const open = prev
    prev = close
    const high = Number((Math.max(open, close) + 0.5).toFixed(4))
    const low = Number((Math.min(open, close) - 0.5).toFixed(4))
    filas.push(`${d.toISOString().replace('.000Z', 'Z')},${open},${high},${low},${close},${1000 + i}`)
  }
  return `${filas.join('\n')}\n`
}

function celda(col: string, activo: string, tf: string, prefijo: string, i: number, dia: number, anio: number): string {
  const f = `${anio}-01-${pad(dia)}T00:00:00Z`
  switch (col) {
    case 'trade_id': return `${prefijo}-${activo}-${tf}-${i}`
    case 'side': return i % 2 ? 'short' : 'long'
    case 'signal_ts': return f
    case 'tramo_len': return String(3 + (i % 4))
    case 'tp_level': return i % 5 === 0 ? '' : `${1900 + i}.50`
    case 'gap_fill': return i % 3 === 0 ? 'true' : 'false'
    case 'fill_ts': case 'exit_ts': return f
    case 'exit_reason': return 'stop'
    case 'r_net': return `${(i % 7) - 2}.50`
    case 'params_hash': return H
    default: return `${100 + i}.${col.length}`
  }
}
function lineasTrades(activo: string, tf: string, n: number, prefijo: string, anio: number): string[] {
  // en orden descendente de signal_ts para que la selección no dependa del orden del archivo
  return Array.from({ length: n }, (_, k) => n - 1 - k).map((i) =>
    [activo, tf, ...COLUMNAS.map((c) => celda(c, activo, tf, prefijo, i, i + 1, anio))].join(','),
  )
}
function escribirCorrida(results: string, run: string, e: string, veto: boolean, lineas: string[], hash = H): void {
  mkdirSync(join(results, run), { recursive: true })
  writeFileSync(join(results, run, 'metrics.json'), JSON.stringify({ codigo: run, estrategia_id: e, periodo: 'veto', variante_gestion: 'be_1r', veto_macro: veto, params_hash: hash }))
  writeFileSync(join(results, run, 'trades.csv'), `${['activo,timeframe', ...COLUMNAS].join(',')}\n${lineas.join('\n')}\n`)
}

interface Entorno {
  back: string
  core: string
}
/** Dos raíces temporales con `results/` y `data/velas/` de prueba. `velas` = [archivo, texto]. */
function crearEntorno(velas: [string, string][] = [['xauusd_1d.csv', velasCsv(2100)]]): Entorno {
  const base = mkdtempSync(join(tmpdir(), 'fixtures-'))
  const back = join(base, 'backtest')
  const core = join(base, 'radar-core')
  mkdirSync(join(back, 'data', 'velas'), { recursive: true })
  mkdirSync(core)
  for (const [n, t] of velas) writeFileSync(join(back, 'data', 'velas', n), t)
  const res = join(back, 'results')
  mkdirSync(res)
  escribirCorrida(res, 'veto-e1-agrupado-agrupado-con', 'E1', true, [
    ...lineasTrades('xauusd', '1d', 25, 'con', 2020),
    ...lineasTrades('spx', '1d', 10, 'spx', 2022),
    ...lineasTrades('spx', '4h', 25, 'con4h', 2020),
  ])
  escribirCorrida(res, 'veto-e1-agrupado-agrupado-sin', 'E1', false, lineasTrades('xauusd', '1d', 25, 'sin', 2021))
  escribirCorrida(res, 'veto-e2-agrupado-agrupado-con', 'E2', true, lineasTrades('xauusd', '1d', 25, 'e2con', 2020))
  escribirCorrida(res, 'veto-e2-agrupado-agrupado-sin', 'E2', false, lineasTrades('xauusd', '1d', 25, 'e2sin', 2021))
  return { back, core }
}

const json = (c: unknown, status = 200): Response => new Response(JSON.stringify(c), { status, headers: { 'content-type': 'application/json' } })
function doble(combos: unknown[] = [COMBO_XAU], status = 200) {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit): Promise<Response> => (status === 200 ? json(combos) : new Response('{"message":"detalle interno"}', { status })))
}
async function fixtures(e: Entorno, f: ReturnType<typeof doble>, env: Record<string, string | undefined> = ENV) {
  return ejecutarFixtures({ raizBacktest: e.back, raizRadarCore: e.core, env, fetch: f as unknown as typeof fetch })
}
const todo = (r: { stdout: string; stderr: string }): string => r.stdout + r.stderr

/** Todos los archivos bajo las dos carpetas de fixtures, como rutas relativas a su raíz. */
function escritos(e: Entorno): string[] {
  const out: string[] = []
  const recorrer = (carpeta: string, base: string, etiqueta: string) => {
    if (!existsSync(carpeta)) return
    for (const n of readdirSync(carpeta)) {
      const r = join(carpeta, n)
      if (statSync(r).isDirectory()) recorrer(r, base, etiqueta)
      else out.push(`${etiqueta}${r.slice(base.length)}`)
    }
  }
  recorrer(join(e.back, 'fixtures'), e.back, 'backtest')
  recorrer(join(e.core, 'fixtures'), e.core, 'radar-core')
  return out.sort()
}
const sha = (ruta: string): string => createHash('sha256').update(readFileSync(ruta)).digest('hex')

/** Reglas de C6: número si la celda es decimal, null si está vacía, texto en otro caso. */
function aJson(csv: string): Record<string, unknown>[] {
  const [cab, ...filas] = csv.replace(/\n$/, '').split('\n')
  const cols = (cab ?? '').split(',')
  return filas.map((f) => {
    const c = f.split(',')
    return Object.fromEntries(cols.map((k, i) => [k, c[i] === '' ? null : /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(c[i] ?? '') ? Number(c[i]) : (c[i] ?? '')]))
  })
}
const lineas = (ruta: string): string[] => readFileSync(ruta, 'utf8').replace(/\n$/, '').split('\n')

beforeEach(() => {
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('fixtures · entrada y base de datos (solo lectura)', () => {
  it('C1 · sin variables de la base no hace nada', async () => {
    const e = crearEntorno()
    const f = doble()
    const r = await fixtures(e, f, {})
    expect(r.codigo).toBe(1)
    expect(todo(r)).toContain('SUPABASE_URL')
    expect(todo(r)).toContain('SUPABASE_SECRET_KEY')
    expect(f).not.toHaveBeenCalled()
    expect(escritos(e)).toEqual([])
  })

  it('C2 · solo lee combinaciones activas', async () => {
    const e = crearEntorno()
    const f = doble()
    const r = await fixtures(e, f)
    expect(r.codigo, r.stderr).toBe(0)
    expect(f).toHaveBeenCalledTimes(1)
    const [url, init] = f.mock.calls[0] as [string, RequestInit | undefined]
    expect(String(url).startsWith(`${URL_BASE}/rest/v1/combinaciones`)).toBe(true)
    expect(String(url)).toContain('decision=eq.activa')
    expect(String(url)).not.toContain('/rpc/')
    expect((init?.method ?? 'GET').toUpperCase()).toBe('GET')
    const cab = new Headers(init?.headers)
    expect(cab.get('apikey')).toBe(CLAVE)
    expect(cab.get('authorization')).toBe(`Bearer ${CLAVE}`)
    expect(readFileSync(join(AQUI, 'fixtures.ts'), 'utf8')).not.toMatch(/method: *['"](POST|PATCH|PUT|DELETE)|\/rpc\//)
  })

  it('C3 · error de la base sin secretos ni cuerpo', async () => {
    const e = crearEntorno()
    const r = await fixtures(e, doble([], 500))
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('500')
    expect(r.stderr).toContain('combinaciones')
    expect(todo(r)).not.toContain(CLAVE)
    expect(todo(r)).not.toContain('detalle interno')
    expect(escritos(e)).toEqual([])
  })

  it('C4 · sin estrategia aprobada no escribe nada', async () => {
    const e = crearEntorno()
    // sin results/ ni data/velas/: si la orden los lee, falla
    rmSync(join(e.back, 'results'), { recursive: true })
    rmSync(join(e.back, 'data'), { recursive: true })
    const r = await fixtures(e, doble([]))
    expect(r.codigo, r.stderr).toBe(0)
    expect(todo(r)).toContain('ninguna estrategia aprobada')
    expect(escritos(e)).toEqual([])
  })
})

describe('fixtures · operaciones (20 por combinación activa)', () => {
  it('C5 · las 20 operaciones más recientes de la combinación, columnas de §7.5', async () => {
    const e = crearEntorno()
    mkdirSync(join(e.back, 'fixtures'))
    writeFileSync(join(e.back, 'fixtures', 'e3_spx_1d_trades.csv'), 'x')
    const r = await fixtures(e, doble())
    expect(r.codigo, r.stderr).toBe(0)
    const ruta = join(e.back, 'fixtures', 'e1_xauusd_1d_trades.csv')
    const texto = readFileSync(ruta, 'utf8')
    expect(texto.endsWith('\n')).toBe(true)
    expect(texto).not.toContain('\r')
    const l = lineas(ruta)
    expect(l[0]).toBe(COLUMNAS.join(','))
    expect(l).toHaveLength(21)
    const origen = lineas(join(e.back, 'results', 'veto-e1-agrupado-agrupado-con', 'trades.csv')).slice(1).filter((x) => x.startsWith('xauusd,1d,'))
    const esperado = origen
      .map((x) => x.split(',').slice(2).join(','))
      .sort((a, b) => ((a.split(',')[2] ?? '') < (b.split(',')[2] ?? '') ? -1 : 1))
      .slice(-20)
    expect(esperado).toHaveLength(20)
    expect(l.slice(1)).toEqual(esperado)
    expect(l.slice(1).some((x) => x.startsWith('sin-') || x.includes('spx'))).toBe(false)
    expect(readFileSync(join(e.back, 'fixtures', 'e3_spx_1d_trades.csv'), 'utf8')).toBe('x')
  })

  it('C6 · espejo JSON de las operaciones', async () => {
    const e = crearEntorno()
    const r = await fixtures(e, doble())
    expect(r.codigo, r.stderr).toBe(0)
    const espejo = JSON.parse(readFileSync(join(e.core, 'fixtures', 'e1', 'e1_xauusd_1d_trades.json'), 'utf8')) as Record<string, unknown>[]
    expect(espejo).toHaveLength(20)
    for (const o of espejo) expect(Object.keys(o)).toEqual(COLUMNAS)
    expect(espejo).toEqual(aJson(readFileSync(join(e.back, 'fixtures', 'e1_xauusd_1d_trades.csv'), 'utf8')))
    expect(espejo.some((o) => o['tp_level'] === null)).toBe(true)
    expect(espejo.some((o) => typeof o['r_net'] === 'number')).toBe(true)
  })

  it('C7 · corrida, hash, cantidad o combinación incompleta: no escribe nada', async () => {
    const res = (e: Entorno, ...p: string[]) => join(e.back, 'results', ...p)
    type Caso = { nombre: string; preparar: (e: Entorno) => void; combo?: Record<string, unknown>; contiene: string[] }
    const casos: Caso[] = [
      { nombre: '(a) sin corrida veto', preparar: (e) => rmSync(res(e, 'veto-e1-agrupado-agrupado-con'), { recursive: true }), contiene: ['E1', 'veto'] },
      {
        nombre: '(b) dos corridas con la misma identidad',
        preparar: (e) => {
          escribirCorrida(res(e), 'veto-e1-agrupado-agrupado-con-copia', 'E1', true, lineasTrades('xauusd', '1d', 25, 'copia', 2020))
        },
        contiene: ['E1', 'veto'],
      },
      {
        nombre: '(c) params_hash distinto',
        preparar: (e) => escribirCorrida(res(e), 'veto-e1-agrupado-agrupado-con', 'E1', true, lineasTrades('xauusd', '1d', 25, 'con', 2020), 'd'.repeat(64)),
        contiene: ['c'.repeat(64), 'd'.repeat(64)],
      },
      {
        nombre: '(d) solo 19 operaciones',
        preparar: (e) => escribirCorrida(res(e), 'veto-e1-agrupado-agrupado-con', 'E1', true, lineasTrades('xauusd', '1d', 19, 'con', 2020)),
        contiene: ['E1', 'xauusd', '1d', '19'],
      },
      { nombre: '(e) variante_gestion null', preparar: () => undefined, combo: { ...COMBO_XAU, variante_gestion: null }, contiene: ['variante_gestion'] },
      { nombre: '(e) sin params_hash', preparar: () => undefined, combo: { ...COMBO_XAU, params_hash: null }, contiene: ['params_hash'] },
    ]
    for (const c of casos) {
      const e = crearEntorno()
      c.preparar(e)
      const r = await fixtures(e, doble([c.combo ?? COMBO_XAU]))
      expect(r.codigo, c.nombre).toBe(1)
      for (const p of c.contiene) expect(todo(r), c.nombre).toContain(p)
      expect(escritos(e), c.nombre).toEqual([])
    }
  })
})

describe('fixtures · serie de indicadores por activo y timeframe', () => {
  it('C8 · serie completa con radar-core y warmup en las primeras 2.000 velas', async () => {
    const e = crearEntorno()
    const r = await fixtures(e, doble())
    expect(r.codigo, r.stderr).toBe(0)
    const ruta = join(e.back, 'fixtures', 'xauusd_1d_indicadores.csv')
    const l = lineas(ruta)
    expect(l[0]).toBe(ENCABEZADO_SERIE)
    const velas = lineas(join(e.back, 'data', 'velas', 'xauusd_1d.csv')).slice(1).map((x) => x.split(','))
    expect(l).toHaveLength(2101)
    const cierres = velas.map((v) => Number(v[4]))
    const esperado: Record<string, number[]> = {
      ema20: ema(cierres, 20),
      ema50: ema(cierres, 50),
      ema200: ema(cierres, 200),
      rsi14: rsi(cierres, 14),
      atr14: atr(velas.map((v) => Number(v[2])), velas.map((v) => Number(v[3])), cierres, 14),
    }
    const bb = bollinger(cierres, 20, 2)
    esperado['bb_mid'] = bb.media
    esperado['bb_up'] = bb.superior
    esperado['bb_lo'] = bb.inferior
    const cols = ENCABEZADO_SERIE.split(',')
    l.slice(1).forEach((fila, i) => {
      const c = fila.split(',')
      const v = velas[i] as string[]
      expect(c[0]).toBe(v[0])
      for (let k = 1; k <= 5; k++) expect(Number(c[k])).toBe(Number(v[k]))
      for (const [nombre, serie] of Object.entries(esperado)) {
        const dato = c[cols.indexOf(nombre)] as string
        const x = serie[i] as number
        if (Number.isNaN(x)) expect(dato, `${nombre} fila ${i + 1}`).toBe('')
        else expect(Number(dato), `${nombre} fila ${i + 1}`).toBe(x)
      }
      expect(c[14], `warmup fila ${i + 1}`).toBe(i < 2000 ? '1' : '0')
    })
    const espejo = JSON.parse(readFileSync(join(e.core, 'fixtures', 'series', 'xauusd_1d_indicadores.json'), 'utf8')) as unknown
    expect(espejo).toEqual(aJson(readFileSync(ruta, 'utf8')))

    // 300 velas: todas con warmup 1
    const corto = crearEntorno([['xauusd_1d.csv', velasCsv(300)]])
    expect((await fixtures(corto, doble())).codigo).toBe(0)
    const filas = lineas(join(corto.back, 'fixtures', 'xauusd_1d_indicadores.csv')).slice(1)
    expect(filas).toHaveLength(300)
    for (const f of filas) expect(f.split(',')[14]).toBe('1')
  })

  it('C9 · una serie por activo y timeframe de las combinaciones activas', async () => {
    const combos = [COMBO_XAU, { ...COMBO_XAU, estrategia_id: 'E2' }, { ...COMBO_XAU, activo_id: 'spx', timeframe: '4h' }]
    const e = crearEntorno([
      ['xauusd_1d.csv', velasCsv(2100)],
      ['spx_4h.csv', velasCsv(2100, 240)],
    ])
    const r = await fixtures(e, doble(combos))
    expect(r.codigo, r.stderr).toBe(0)
    expect(escritos(e)).toEqual(
      [
        'backtest/fixtures/e1_spx_4h_trades.csv',
        'backtest/fixtures/e1_xauusd_1d_trades.csv',
        'backtest/fixtures/e2_xauusd_1d_trades.csv',
        'backtest/fixtures/spx_4h_indicadores.csv',
        'backtest/fixtures/xauusd_1d_indicadores.csv',
        'radar-core/fixtures/e1/e1_spx_4h_trades.json',
        'radar-core/fixtures/e1/e1_xauusd_1d_trades.json',
        'radar-core/fixtures/e2/e2_xauusd_1d_trades.json',
        'radar-core/fixtures/series/spx_4h_indicadores.json',
        'radar-core/fixtures/series/xauusd_1d_indicadores.json',
      ].sort(),
    )

    const sinSpx = crearEntorno([['xauusd_1d.csv', velasCsv(2100)]])
    const r2 = await fixtures(sinSpx, doble(combos))
    expect(r2.codigo).toBe(1)
    expect(todo(r2)).toContain('spx_4h.csv')
    expect(escritos(sinSpx)).toEqual([])
  })

  it('C10 · misma entrada, mismos bytes', async () => {
    const combos = [COMBO_XAU, { ...COMBO_XAU, estrategia_id: 'E2' }, { ...COMBO_XAU, activo_id: 'spx', timeframe: '4h' }]
    const e = crearEntorno([
      ['xauusd_1d.csv', velasCsv(2100)],
      ['spx_4h.csv', velasCsv(2100, 240)],
    ])
    const huella = (): Record<string, string> => {
      const out: Record<string, string> = {}
      for (const p of escritos(e)) out[p] = sha(join(p.startsWith('backtest') ? e.back : e.core, p.replace(/^[^/]+\//, '')))
      return out
    }
    expect((await fixtures(e, doble(combos))).codigo).toBe(0)
    const a = huella()
    expect(Object.keys(a)).toHaveLength(10)
    rmSync(join(e.back, 'fixtures'), { recursive: true })
    rmSync(join(e.core, 'fixtures'), { recursive: true })
    expect((await fixtures(e, doble(combos))).codigo).toBe(0)
    expect(huella()).toEqual(a)
  })
})

describe('fixtures · composición y CLI', () => {
  it('C13 · usa radar-core y está registrada en cli.ts', () => {
    expect(readFileSync(join(AQUI, 'fixtures.ts'), 'utf8')).toMatch(/from 'radar-core'/)
    const cli = readFileSync(join(AQUI, '..', 'cli.ts'), 'utf8')
    expect(cli).toMatch(/import .*from '\.\/equivalencia\/fixtures(\.ts)?'/)
    expect(cli).toMatch(/case 'fixtures'/)
  })
})
