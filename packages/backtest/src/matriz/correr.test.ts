import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { parse, stringify } from 'yaml'
import { hashPrereg } from '../prereg.ts'
import type { OperacionDetallada, ResultadoCorrida } from './corrida.ts'
import { diagnosticoEmbudo, diagnosticoPorEstrategia, diagnosticoTope, ejecutarCorrer } from './correr.ts'
import type { CorridaPlan } from './plan.ts'

// RF-10 · C1, C6, C11, C13, C14 y C17 (y el rechazo de C9 al correr `robustez`).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   ejecutarCorrer({ argv, raiz, env, fetch, simular?, clasificar? }): Promise<{ codigo, stdout, stderr }>
//     argv = lo que sigue a `correr` (`['--bloque', 'base']`); raiz = carpeta con config/, data/velas/, events/ y results/.
//     simular(corrida: CorridaPlan) => ResultadoCorrida | Promise<ResultadoCorrida>   (una llamada por corrida del plan)
//     clasificar(fila, criterios, contexto) => { clasificacion, motivo }                (la de RF-11)
const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'config')
type Yaml = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const BLOQUES = ['base', 'gestion', 'veto', 'sesgo', 'robustez', 'no_vistos', 'portafolio', 'prueba']
const HASH = 'a'.repeat(64)
const URL_BASE = 'https://ejemplo.invalid'
const ENV = { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: 'clave-de-prueba-123' }

function crearRaiz(): string {
  const r = mkdtempSync(join(tmpdir(), 'correr-'))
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
  // Índices solo en diario (SC-04): sin spx_4h.csv ni ndx_4h.csv.
  for (const a of ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt'])
    for (const tf of ['1d', '4h']) {
      if (tf === '4h' && (a === 'spx' || a === 'ndx')) continue
      writeFileSync(join(r, 'data', 'velas', `${a}_${tf}.csv`), velas)
    }
  for (const a of ['dax', 'usdjpy', 'ethusdt', 'xagusd']) writeFileSync(join(r, 'data', 'velas', `${a}_1d.csv`), velas)
  return r
}
const results = (r: string): string => join(r, 'results')
const carpetas = (r: string): string[] => readdirSync(results(r)).sort()

const METRICAS = {
  operaciones: 1, saltadas_por_tamano: 0, profit_factor: 1.5, retorno_neto_pct: 1.85, drawdown_max_pct: 1, acierto_pct: 100, ratio_promedio: null,
  expectativa_r: 1.85, t_stat: null, peor_anio_pct: 1.85, mayor_ganadora_pct: 100, racha_perdedora: 0, costo_promedio_r: 0.15,
  costo_promedio_r_spread: 0.1, costo_promedio_r_financiacion: 0.05, dias_promedio: 7, mc_dd_p95: 2, mc_pf_p5: null, retorno_por_anio: { '2010': 1.85 },
}
function simFalsa(): ReturnType<typeof vi.fn> {
  return vi.fn(
    (c: CorridaPlan): ResultadoCorrida =>
      ({
        operaciones: [
          {
            activo: c.combinaciones[0]?.activo ?? 'spx', timeframe: c.combinaciones[0]?.timeframe ?? '1d', llenado: '2010-03-02T21:00:00Z', salida: '2010-03-09T21:00:00Z',
            precioLlenado: 1107, precioSalida: 1135, exit_reason: 'tp', motivo: 'objetivo', pasos: 2, resultado_usd: 92.5, costos_usd: 5, financiacion_usd: 2.5,
            riesgo_usd: 50, r_neto: 1.85, capitalAntes: 5000,
            senal: { estrategia: c.estrategia_id, indice: 3, tiempoCierreUtc: '2010-03-01T21:00:00Z', direccion: 'largo', nivel: 1105, stop: 1090, objetivo: 1135, salidaEma50: true, salidaMaxVelas: null },
            indicadores: { ema20: 1, ema50: 1, ema200: 1, rsi14: 50, atr14: 1 },
          } satisfies OperacionDetallada,
        ],
        saltadas: [],
        metricas: METRICAS,
      }) as unknown as ResultadoCorrida,
  )
}
const fetchNunca = (): ReturnType<typeof vi.fn> => vi.fn(async () => new Response('[]', { status: 200 }))
const texto = (r: { stdout: string; stderr: string }): string => r.stdout + r.stderr
const aprobar = (): ReturnType<typeof vi.fn> => vi.fn(() => ({ clasificacion: 'aprobada', motivo: [] }))
const descartar = (): ReturnType<typeof vi.fn> => vi.fn(() => ({ clasificacion: 'descartada', motivo: ['x: valor 1, umbral >= 2'] }))

// results/ con los bloques previos de E1 (3 combinaciones con PF ≥ 1,0 en el diseño) y E2/E3 sin ninguna.
const op = (activo: string, timeframe: string, resultado_usd: number): Record<string, unknown> => ({
  activo, timeframe, llenado: '2010-02-20T21:00:00Z', salida: '2010-03-01T21:00:00Z', precioLlenado: 100, precioSalida: 101, exit_reason: 'tp',
  motivo: 'objetivo', pasos: 1, resultado_usd, costos_usd: 1, financiacion_usd: 0, riesgo_usd: 100, r_neto: resultado_usd / 100,
})
function sembrar(r: string, codigo: string, meta: Record<string, unknown>, ops: unknown[] = []): void {
  const d = join(results(r), codigo)
  mkdirSync(d, { recursive: true })
  writeFileSync(join(d, 'metrics.json'), JSON.stringify({ codigo, estrategia_id: 'E1', activo_id: 'agrupado', timeframe: 'agrupado', variante_gestion: 'be_1r', veto_macro: true, params_hash: HASH, profit_factor: 1.3, ...meta }))
  writeFileSync(join(d, 'operaciones.json'), JSON.stringify({ operaciones: ops, saltadas: [] }))
}
const ESTR = ['e1', 'e2', 'e3']
const COMBOS_VIVAS = ['spx', 'ndx', 'xauusd']
function opsDiseno(e: string): unknown[] {
  const pf = e === 'e1' ? 1.5 : 0.5
  return ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt'].flatMap((a) =>
    ['1d', '4h'].flatMap((tf) => {
      const alto = e === 'e1' && COMBOS_VIVAS.includes(a) && tf === '1d'
      return [op(a, tf, (alto ? pf : 0.5) * 100), op(a, tf, -100)]
    }),
  )
}
function sembrarHasta(r: string, hasta: 'gestion' | 'veto' | 'robustez' | 'no_vistos'): void {
  const orden = ['gestion', 'veto', 'robustez', 'no_vistos']
  const llega = (b: string): boolean => orden.indexOf(b) <= orden.indexOf(hasta)
  if (llega('gestion'))
    for (const e of ESTR)
      for (const v of ['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r'])
        sembrar(r, `gestion-${e}-agrupado-agrupado-${v}`, { estrategia_id: e.toUpperCase(), periodo: 'gestion', variante: v, variante_gestion: v, profit_factor: v === 'be_1r' ? 1.4 : 1.0 })
  if (llega('veto'))
    for (const e of ESTR)
      for (const v of ['con', 'sin'])
        sembrar(r, `veto-${e}-agrupado-agrupado-${v}`, { estrategia_id: e.toUpperCase(), periodo: 'veto', variante: v, veto_macro: v === 'con', profit_factor: v === 'con' ? 1.3 : 1.2 }, opsDiseno(e))
  if (llega('robustez'))
    for (const a of COMBOS_VIVAS)
      for (let k = 1; k <= 6; k++) sembrar(r, `robustez-e1-${a}-1d-r${k}`, { activo_id: a, timeframe: '1d', periodo: 'robustez', variante: `r${k}` })
  if (llega('no_vistos'))
    for (const a of ['dax', 'usdjpy', 'ethusdt', 'xagusd'])
      sembrar(r, `no_vistos-e1-${a}-1d-be_1r`, { activo_id: a, timeframe: '1d', periodo: 'no_visto', variante: 'be_1r' }, [op(a, '1d', 150), op(a, '1d', -100)])
}

function sha(r: string): Record<string, string> {
  const out: Record<string, string> = {}
  const recorrer = (d: string): void => {
    for (const n of readdirSync(d)) {
      const p = join(d, n)
      if (statSync(p).isDirectory()) recorrer(p)
      else out[p.slice(results(r).length)] = createHash('sha256').update(readFileSync(p)).digest('hex')
    }
  }
  recorrer(results(r))
  return out
}

async function vigente(r: string): Promise<Response> {
  const hash = await hashPrereg(join(r, 'config'))
  return new Response(JSON.stringify([{ id: 'pre-1', canonical_hash: hash, firmado_en: '2026-11-27T00:00:00Z', oos_corrido: false }]), { status: 200 })
}

describe('orden correr', () => {
  it('C1 · bloque desconocido no corre nada', async () => {
    for (const argv of [['--bloque', 'guardian'], ['--bloque', 'otro'], []]) {
      const r = crearRaiz()
      const simular = simFalsa()
      const fetchFalso = fetchNunca()
      const res = await ejecutarCorrer({ argv, raiz: r, env: ENV, fetch: fetchFalso as unknown as typeof fetch, simular })
      expect(res.codigo).not.toBe(0)
      for (const b of BLOQUES) expect(texto(res)).toContain(b)
      expect(carpetas(r)).toEqual([])
      expect(fetchFalso).not.toHaveBeenCalled()
      expect(simular).not.toHaveBeenCalled()
    }
  })

  it('C6 · sesgo no se adopta sin regla', async () => {
    const r = crearRaiz()
    const simular = simFalsa()
    const fetchFalso = fetchNunca()
    const res = await ejecutarCorrer({ argv: ['--bloque', 'sesgo'], raiz: r, env: ENV, fetch: fetchFalso as unknown as typeof fetch, simular })
    expect(res.codigo).toBe(0)
    expect(texto(res)).toContain('sesgo')
    expect(texto(res)).toContain('sin regla de filtro en la Spec')
    expect(carpetas(r)).toEqual([])
    expect(simular).not.toHaveBeenCalled()
    expect(fetchFalso).not.toHaveBeenCalled()
  })

  it('C9 · robustez sin las 6 variantes declaradas no crea carpetas', async () => {
    for (const variantes of [undefined, null, [{ ruta: 'e1.ema.0', valor: 17 }]]) {
      const r = crearRaiz()
      sembrarHasta(r, 'veto')
      const antes = carpetas(r)
      const p = parse(readFileSync(join(r, 'config', 'params.yaml'), 'utf8')) as Yaml
      // params.yaml ya trae las 6 variantes del panel: «undefined» = se borran del pre-registro de la prueba.
      if (variantes === undefined) delete p['robustez']
      else p['robustez'] = { variantes }
      writeFileSync(join(r, 'config', 'params.yaml'), stringify(p))
      const simular = simFalsa()
      const res = await ejecutarCorrer({ argv: ['--bloque', 'robustez'], raiz: r, env: ENV, fetch: fetchNunca() as unknown as typeof fetch, simular, clasificar: aprobar() as never })
      expect(res.codigo).not.toBe(0)
      expect(texto(res)).toContain('params.robustez.variantes')
      expect(carpetas(r)).toEqual(antes)
      expect(carpetas(r).some((c) => c.startsWith('robustez-'))).toBe(false)
      expect(simular).not.toHaveBeenCalled()
    }
  })

  it('C11 · sin vivas no corre ni marca el fuera de muestra', async () => {
    const r = crearRaiz()
    sembrarHasta(r, 'veto')
    const antes = carpetas(r)
    const simular = simFalsa()
    const fetchFalso = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => ((init?.method ?? 'GET') === 'GET' ? vigente(r) : new Response('[]')))
    for (const bloque of ['robustez', 'no_vistos', 'portafolio', 'prueba']) {
      const res = await ejecutarCorrer({ argv: ['--bloque', bloque], raiz: r, env: ENV, fetch: fetchFalso as unknown as typeof fetch, simular, clasificar: descartar() as never })
      expect(res.codigo, `${bloque}: ${texto(res)}`).toBe(0)
      expect(texto(res)).toContain('ninguna combinación viva')
      // El log tiene que decir POR QUÉ no pasó ninguna: si no, los números hay que ir a buscarlos al almacén.
      for (const e of ['E1', 'E2', 'E3'])
        expect(texto(res)).toContain(`diseño: ${e} (veto-${e.toLowerCase()}-agrupado-agrupado-`)
      expect(texto(res)).toContain('descartada — x: valor 1, umbral >= 2')
      expect(carpetas(r)).toEqual(antes)
    }
    expect(simular).not.toHaveBeenCalled()
    expect(fetchFalso.mock.calls.filter(([, init]) => (init?.method ?? 'GET').toUpperCase() === 'PATCH')).toHaveLength(0)
  })

  it('C13 · validación previa de velas e instrumentos', async () => {
    const casos: { esperado: string[]; preparar: (r: string, inst: Yaml) => void }[] = [
      { esperado: ['spx', 'valor_por_paso'], preparar: (_r, i) => { i['activos']['spx']['valor_por_paso'] = null } },
      { esperado: ['xauusd', 'tasa_corto'], preparar: (_r, i) => { i['activos']['xauusd']['tasa_corto'] = null } },
      { esperado: ['eurusd', 'clase'], preparar: (_r, i) => { delete i['activos']['eurusd']['clase'] } },
      { esperado: ['xauusd_4h.csv'], preparar: (r) => rmSync(join(r, 'data', 'velas', 'xauusd_4h.csv')) },
      { esperado: ['xauusd_1d.csv'], preparar: (r) => rmSync(join(r, 'data', 'velas', 'xauusd_1d.csv')) },
    ]
    for (const caso of casos) {
      const r = crearRaiz()
      const ruta = join(r, 'config', 'instruments.yaml')
      const inst = parse(readFileSync(ruta, 'utf8')) as Yaml
      caso.preparar(r, inst)
      writeFileSync(ruta, stringify(inst))
      const simular = simFalsa()
      const res = await ejecutarCorrer({ argv: ['--bloque', 'base'], raiz: r, env: ENV, fetch: fetchNunca() as unknown as typeof fetch, simular })
      expect(res.codigo).not.toBe(0)
      for (const t of caso.esperado) expect(texto(res)).toContain(t)
      expect(simular).not.toHaveBeenCalled()
      expect(carpetas(r)).toEqual([])
    }
  })

  it('C14 · requisitos entre bloques', async () => {
    const casos: { bloque: string; hasta: 'gestion' | 'veto' | 'robustez' | 'no_vistos' | null; falta: string }[] = [
      { bloque: 'veto', hasta: null, falta: 'gestion' },
      { bloque: 'robustez', hasta: 'gestion', falta: 'veto' },
      { bloque: 'no_vistos', hasta: 'veto', falta: 'robustez' },
      { bloque: 'portafolio', hasta: 'robustez', falta: 'no_vistos' },
      { bloque: 'prueba', hasta: 'robustez', falta: 'no_vistos' },
    ]
    for (const c of casos) {
      const r = crearRaiz()
      if (c.hasta) sembrarHasta(r, c.hasta)
      const antes = carpetas(r)
      const simular = simFalsa()
      const fetchFalso = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => ((init?.method ?? 'GET') === 'GET' ? vigente(r) : new Response('[]')))
      const res = await ejecutarCorrer({ argv: ['--bloque', c.bloque], raiz: r, env: ENV, fetch: fetchFalso as unknown as typeof fetch, simular, clasificar: aprobar() as never })
      expect(res.codigo, c.bloque).not.toBe(0)
      expect(texto(res), c.bloque).toContain(c.falta)
      expect(carpetas(r), c.bloque).toEqual(antes)
      expect(simular).not.toHaveBeenCalled()
      expect(fetchFalso.mock.calls.filter(([, init]) => (init?.method ?? 'GET').toUpperCase() === 'PATCH')).toHaveLength(0)
    }
  })

  it('C17 · misma entrada, mismos bytes', async () => {
    const r = crearRaiz()
    const correr = async (): Promise<Record<string, string>> => {
      const res = await ejecutarCorrer({ argv: ['--bloque', 'base'], raiz: r, env: ENV, fetch: fetchNunca() as unknown as typeof fetch, simular: simFalsa() })
      expect(res.codigo, texto(res)).toBe(0)
      return sha(r)
    }
    const primera = await correr()
    expect(carpetas(r).filter((c) => c.startsWith('base-'))).toHaveLength(40)
    rmSync(results(r), { recursive: true })
    mkdirSync(results(r))
    const segunda = await correr()
    expect(Object.keys(primera).length).toBeGreaterThan(24 * 6)
    expect(segunda).toEqual(primera)
  })

  it('C3 · base corre sin velas 4h de índices', async () => {
    const r = crearRaiz()
    const simular = simFalsa()
    const fetchFalso = fetchNunca()
    const res = await ejecutarCorrer({ argv: ['--bloque', 'base'], raiz: r, env: ENV, fetch: fetchFalso as unknown as typeof fetch, simular })
    expect(res.codigo, texto(res)).toBe(0)
    expect(res.stdout).toContain('bloque base: 40 corridas')
    expect(simular).toHaveBeenCalledTimes(40)
    const base = carpetas(r).filter((c) => c.startsWith('base-'))
    expect(base).toHaveLength(40)
    expect(base.filter((c) => c.includes('-spx-4h-') || c.includes('-ndx-4h-'))).toEqual([])
    expect(base).toContain('base-e1-spx-1d-base')
    expect(texto(res)).not.toContain('spx_4h.csv')
    expect(texto(res)).not.toContain('ndx_4h.csv')
  })

  it('C4 · gestion corre sin velas 4h de índices', async () => {
    const r = crearRaiz()
    const simular = simFalsa()
    const res = await ejecutarCorrer({ argv: ['--bloque', 'gestion'], raiz: r, env: ENV, fetch: fetchNunca() as unknown as typeof fetch, simular })
    expect(res.codigo, texto(res)).toBe(0)
    expect(res.stdout).toContain('bloque gestion: 20 corridas')
    expect(carpetas(r).filter((c) => c.startsWith('gestion-'))).toHaveLength(20)
  })

  it('C5 · falta una vela con datos: el bloque no corre', async () => {
    for (const archivo of ['xauusd_4h.csv', 'spx_1d.csv']) {
      const r = crearRaiz()
      rmSync(join(r, 'data', 'velas', archivo))
      const simular = simFalsa()
      const res = await ejecutarCorrer({ argv: ['--bloque', 'base'], raiz: r, env: ENV, fetch: fetchNunca() as unknown as typeof fetch, simular })
      expect(res.codigo, archivo).not.toBe(0)
      expect(texto(res), archivo).toContain(archivo)
      expect(simular, archivo).not.toHaveBeenCalled()
      expect(carpetas(r), archivo).toEqual([])
    }
  })
})

// ADR-007: lo que el tope de stop costó, por combinación, en el log del bloque.
describe('el diagnóstico del tope de stop', () => {
  const fila = (activo: string, pct: number | null, con: number, sin: number) =>
    [`${activo}-1d`, { activo, timeframe: '1d' as const, pct, con_tope: con, sin_tope: sin }] as const

  it('dice por combinación cuántas señales dejó pasar y cuántas descartó', () => {
    const l = diagnosticoTope(new Map([fila('spx', 2.5, 19, 100), fila('ndx', 2.5, 4, 100)]))
    expect(l[0]).toBe('tope de stop: ndx-1d (tope 2.5 %) dejó pasar 4 de 100 señales (4 %); descartó 96')
    expect(l[1]).toBe('tope de stop: spx-1d (tope 2.5 %) dejó pasar 19 de 100 señales (19 %); descartó 81')
    expect(l[2]).toContain('en total dejó pasar 23 de 200 (12 %); descartó 177')
    expect(l[2]).toContain('RN-03 ya acota el riesgo por tamaño')
  })

  it('no dice nada de los activos sin tope, y nada en absoluto si ninguno lo tiene', () => {
    const l = diagnosticoTope(new Map([fila('btcusdt', null, 75, 75), fila('spx', 2.5, 19, 100)]))
    expect(l).toHaveLength(2)
    expect(l.join(' ')).not.toContain('btcusdt')
    expect(diagnosticoTope(new Map([fila('btcusdt', null, 75, 75)]))).toEqual([])
  })

  it('no divide por cero cuando una combinación no dio ninguna señal', () => {
    const l = diagnosticoTope(new Map([fila('eurusd', 1.2, 0, 0)]))
    expect(l[0]).toContain('dejó pasar 0 de 0 señales (n/d)')
  })
})

// El embudo: de las señales que pasaron el tope, dónde murió cada una.
describe('el diagnóstico del embudo', () => {
  it('ordena los motivos de mayor a menor y los traduce con su regla', () => {
    const l = diagnosticoEmbudo({
      senales: 1000,
      motivos: { tope_diario: 120, orden_vencida: 600, max_posiciones: 45, riesgo_fuera_de_rango: 10 },
      operaciones: 93,
    })
    expect(l[0]).toBe('embudo: de 1000 señales que pasaron el tope, 93 llegaron a operación (9.3 %)')
    expect(l[1]).toBe('embudo: 600 (60.0 %) · la orden venció sin que el precio tocara el nivel (RN-06)')
    expect(l[2]).toBe('embudo: 120 (12.0 %) · ya había 2 entradas ese día (RN-02)')
    expect(l[3]).toBe('embudo: 45 (4.5 %) · ya había 3 posiciones abiertas (RN-04)')
    expect(l[4]).toBe('embudo: 10 (1.0 %) · el tamaño en pasos dejaba el riesgo real fuera de 0,7-1,1 % (RN-03)')
  })

  it('no dice nada sin señales, y un motivo que no conoce lo muestra tal cual', () => {
    expect(diagnosticoEmbudo({ senales: 0, motivos: { orden_vencida: 3 }, operaciones: 0 })).toEqual([])
    const l = diagnosticoEmbudo({ senales: 10, motivos: { motivo_nuevo: 2 }, operaciones: 8 })
    expect(l[1]).toBe('embudo: 2 (20.0 %) · motivo_nuevo')
  })
})

// Por estrategia: si una opera poco, saber si le filtran las señales o si casi no las genera.
describe('el embudo por estrategia', () => {
  const m = new Map([
    ['e2', { senales: 400, motivos: { orden_vencida: 200, viernes: 40 }, operaciones: 93 }],
    ['e1', { senales: 8000, motivos: { orden_vencida: 2000, posicion_abierta: 1600, viernes: 520 }, operaciones: 1845 }],
  ])

  it('ordena de más señales a menos y da el peso de cada una en el bloque', () => {
    const l = diagnosticoPorEstrategia(m)
    expect(l[0]).toBe(
      'embudo por estrategia: e1: 8000 señales (95.2 % del bloque) → 1845 operaciones (23.1 %) · pierde en: la orden venció sin que el precio tocara el nivel (RN-06) 25.0 %; ya había una posición abierta en ese activo 20.0 %; era viernes y el activo no abre posiciones (RN-12) 6.5 %',
    )
    expect(l[1]).toBe(
      'embudo por estrategia: e2: 400 señales (4.8 % del bloque) → 93 operaciones (23.3 %) · pierde en: la orden venció sin que el precio tocara el nivel (RN-06) 50.0 %; era viernes y el activo no abre posiciones (RN-12) 10.0 %',
    )
  })

  it('muestra a lo más tres motivos por estrategia, para que el log se pueda leer', () => {
    const l = diagnosticoPorEstrategia(m)
    expect((l[0]?.match(/;/g) ?? []).length, 'tres motivos van con dos puntos y coma').toBe(2)
  })

  it('no dice nada sin estrategias ni sin señales, y no divide por cero', () => {
    expect(diagnosticoPorEstrategia(new Map())).toEqual([])
    expect(diagnosticoPorEstrategia(new Map([['e1', { senales: 0, motivos: {}, operaciones: 0 }]]))).toEqual([])
    const l = diagnosticoPorEstrategia(new Map([['e1', { senales: 5, motivos: {}, operaciones: 0 }]]))
    expect(l[0]).toBe('embudo por estrategia: e1: 5 señales (100.0 % del bloque) → 0 operaciones (0.0 %)')
  })
})
