import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

// RF-02 · C5 a C10. Los yaml se parsean aquí directo: el lector config.ts no fija nombres en la spec.
// Desde el 28-nov-2026 los valores que la Spec no daba son los del panel de expertos (prereg.md, «## Respuestas del
// panel (28-nov-2026)»); un null que queda es una decisión escrita («sin tope»), no un pendiente.
const CARPETA = join(dirname(fileURLToPath(import.meta.url)), '..', 'config')
const leer = (n: string): string => readFileSync(join(CARPETA, n), 'utf8')
const yamlDe = (n: string): any => parse(leer(n))
const SECCION_RESPUESTAS = '## Respuestas del panel (28-nov-2026)'
const escapar = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const RE_RESPUESTAS = new RegExp(`^${escapar(SECCION_RESPUESTAS)}\\s*$`, 'm')

function en(obj: any, ruta: string): unknown {
  let x = obj
  for (const k of ruta.split('.')) {
    if (x === undefined || x === null) return undefined
    x = x[k]
  }
  return x
}

const IDS = ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt', 'dax', 'usdjpy', 'ethusdt', 'xagusd']

function hojasNull(x: unknown, ruta: string, out: string[] = []): string[] {
  if (x === null) out.push(ruta)
  else if (Array.isArray(x)) x.forEach((v, i) => hojasNull(v, `${ruta}.${i}`, out))
  else if (typeof x === 'object' && x !== undefined) for (const [k, v] of Object.entries(x)) hojasNull(v, `${ruta}.${k}`, out)
  return out
}

function claves(x: unknown, out: string[] = []): string[] {
  if (Array.isArray(x)) x.forEach((v) => claves(v, out))
  else if (x && typeof x === 'object')
    for (const [k, v] of Object.entries(x)) {
      out.push(k)
      claves(v, out)
    }
  return out
}

describe('config · params.yaml', () => {
  it('C5 · params.yaml trae los valores de la Spec', () => {
    const p = yamlDe('params.yaml')
    const esperados: [string, unknown][] = [
      ['capital.base_usd', 5000],
      ['capital.minimo_usd', 3000],
      ['riesgo.por_operacion_pct', 1],
      ['riesgo.subir_escalon_operaciones_min', 5],
      ['riesgo.racha.perdidas_reduccion', 3],
      ['riesgo.racha.riesgo_reducido_pct', 0.5],
      ['riesgo.racha.ganancias_para_volver', 2],
      ['riesgo.racha.perdidas_pausa', 5],
      ['riesgo.racha.pausa_dias', 7],
      ['topes.entradas_por_dia', 2],
      ['topes.entradas_por_semana', 4],
      ['topes.semana_perdida_max_pct', -3],
      ['riesgo.rango_ejecutable_pct', [0.7, 1.1]],
      ['riesgo.margen_max_capital_libre_pct', 25],
      ['portafolio.max_posiciones', 3],
      ['portafolio.max_por_cluster', 1],
      ['portafolio.riesgo_abierto_max_pct', 3],
      ['portafolio.riesgo_neto_usd_max_pct', 2],
      ['portafolio.margen_usado_max_pct', 30],
      ['portafolio.nocional_max_x', 3],
      ['portafolio.clusters.risk_on', ['spx', 'ndx', 'btcusdt']],
      ['portafolio.anti_usd_largos', ['eurusd', 'xauusd', 'spx', 'ndx', 'btcusdt']],
      ['entrada.offset_atr', 0.1],
      ['stop.atr_periodo', 14],
      ['stop.atr_mult', 1.5],
      ['objetivo.r', 2],
      ['objetivo.e3_min_r', 1],
      ['gestion.variantes', ['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r']],
      ['salidas.dia_sin_1r', 15],
      ['salidas.dia_max', 25],
      ['fin_de_semana.riesgo_max_pct', 2],
      ['veto_macro.horas_previas', 24],
      ['veto_macro.eventos', ['fomc', 'cpi', 'nfp']],
      ['veto_macro.variantes', [true, false]],
      ['e1.ema', [20, 50, 200]],
      ['e1.rsi_periodo', 14],
      ['e1.rsi_largo', [40, 55]],
      ['e1.rsi_corto', [45, 60]],
      ['e1.tramo_max_velas', 5],
      ['e1.extension_atr', 1],
      ['e2.ema_tendencia', 200],
      ['e2.ruptura_velas.1d', 20],
      ['e2.ruptura_velas.4h', 120],
      ['e2.expansion_atr', 1.2],
      ['e2.sesion_4h_utc', ['07:00', '21:00']],
      ['e5.ventana_velas.1d', 252],
      ['e5.ventana_velas.4h', 1512],
      ['e3.bollinger.periodo', 20],
      ['e3.bollinger.desvios', 2],
      ['e3.rsi_sobreventa', 30],
      ['e3.rsi_sobrecompra', 70],
      ['e3.sin_tendencia_atr', 1.0],
      ['e3.pendiente_ema50_velas', 10],
      ['e3.pendiente_ema50_atr', 0.5],
      ['e3.salida_velas', 15],
      ['periodos.diseno', ['2005-01-01', '2018-12-31']],
      ['periodos.diseno_btc', ['2017-01-01', '2021-12-31']],
      ['periodos.prueba', ['2019-01-01', '2026-11-01']],
      ['estadistica.semilla', 20261113],
      ['estadistica.remuestreos', 1000],
    ]
    for (const [ruta, valor] of esperados) expect(en(p, ruta), ruta).toEqual(valor)

    const esc = en(p, 'riesgo.escalera') as Record<string, unknown>[]
    expect(esc).toHaveLength(5)
    expect(esc[0]).toEqual({ dd_desde_pct: 0, dd_hasta_pct: 4, riesgo_pct: 1 })
    expect(esc[1]).toEqual({ dd_desde_pct: 4, dd_hasta_pct: 6, riesgo_pct: 0.75 })
    expect(esc[2]).toEqual({ dd_desde_pct: 6, dd_hasta_pct: 8, riesgo_pct: 0.5, sin_entradas_resto_mes: true })
    expect(esc[3]).toEqual({ dd_desde_pct: 8, dd_hasta_pct: 10, riesgo_pct: 0.5, sin_entradas_resto_mes: true })
    expect(esc[4]).toEqual({ dd_desde_pct: 10, riesgo_pct: 0, revision: true })
    expect('dd_hasta_pct' in (esc[4] as object)).toBe(false)

    // RN-26 · RN-28 · RN-31: las 6 variantes de robustez del panel (RF-10 P2).
    expect(en(p, 'robustez.variantes')).toEqual([
      { ruta: 'stop.atr_mult', valor: 1.2 },
      { ruta: 'stop.atr_mult', valor: 1.8 },
      { ruta: 'stop.atr_periodo', valor: 12 },
      { ruta: 'stop.atr_periodo', valor: 16 },
      { ruta: 'objetivo.r', valor: 2.4 },
      { ruta: 'e3.sin_tendencia_atr', valor: 1.2 },
    ])
  })

  it('C6 · params.yaml sin parámetros por activo', () => {
    const ids = [...IDS]
    const ks = claves(yamlDe('params.yaml'))
    expect(ks.length).toBeGreaterThan(20)
    expect(ks.filter((k) => ids.includes(k))).toEqual([])
  })
})

describe('config · criteria.yaml', () => {
  it('C7 · criteria.yaml trae los umbrales de RN-05 y RN-28 a RN-31', () => {
    const c = yamlDe('criteria.yaml')
    const esperados: [string, unknown][] = [
      ['diseno.operaciones_min', 300],
      ['diseno.activos_pf_1_min', 3],
      ['diseno.profit_factor_min', 1.3],
      ['diseno.t_stat_min', 2],
      ['diseno.expectativa_r_min', 0.2],
      ['diseno.expectativa_r_min_larga', 0.35],
      ['diseno.duracion_larga_dias', 10],
      ['diseno.mc_dd_p95_max_pct', 25],
      ['diseno.mc_pf_p5_min', 1.1],
      ['diseno.peor_anio_min_pct', -8],
      ['diseno.mayor_ganadora_max_pct', 25],
      ['robustez.variantes', 6],
      ['robustez.pf_mayor_que', 1.15],
      ['robustez.dd_menor_que_pct', 20],
      ['robustez.pf_desplome', 1.0],
      ['no_vistos.pf_min', 1.1],
      ['prueba.operaciones_min', 50],
      ['prueba.profit_factor_min', 1.2],
      ['prueba.dd_max_pct', 18],
      ['prueba.expectativa_r_min', 0.15],
      ['prueba.expectativa_fraccion_diseno_min', 0.5],
      ['prueba.neto_positivo', true],
      ['decision.activo_pf_min', 1.0],
      ['decision.puerta1_activos_min', 3],
      ['decision.estados', ['activa', 'descartada']],
      ['timeframe.principal', '1d'],
      ['timeframe.score_4h_factor_min', 1.5],
      ['timeframe.pf_min', 1.3],
      ['timeframe.mc_dd_p95_max_pct', 25],
      ['timeframe.ventanas_dia_max', 2],
    ]
    for (const [ruta, valor] of esperados) expect(en(c, ruta), ruta).toEqual(valor)
  })
})

describe('config · instruments.yaml', () => {
  it('C8 · instruments.yaml trae los valores de la Spec y, donde no los da, los del panel', () => {
    const a = yamlDe('instruments.yaml').activos as Record<string, Record<string, any>>
    expect(Object.keys(a).sort()).toEqual([...IDS].sort())
    const g = (id: string, campo: string): unknown => a[id]?.[campo]

    const noVistos = ['dax', 'usdjpy', 'ethusdt', 'xagusd']
    for (const id of IDS) expect(g(id, 'no_visto') === true, `no_visto ${id}`).toBe(noVistos.includes(id))

    const cortos = ['spx', 'ndx', 'xauusd', 'eurusd', 'dax', 'usdjpy', 'xagusd']
    for (const id of IDS) expect(g(id, 'permite_corto'), `permite_corto ${id}`).toBe(cortos.includes(id))

    const costos: Record<string, unknown> = {
      spx: { valor: 1, unidad: 'pt' },
      ndx: { valor: 3, unidad: 'pt' },
      xauusd: { valor: 0.5, unidad: 'usd' },
      eurusd: { valor: 1.4, unidad: 'pips' },
      btcusdt: { valor: 0.15, unidad: 'pct' },
      // panel 28-nov-2026 (RN-15)
      dax: { valor: 2.5, unidad: 'pt' },
      usdjpy: { valor: 0.016, unidad: 'pt' },
      ethusdt: { valor: 0.15, unidad: 'pct' },
      xagusd: { valor: 0.05, unidad: 'usd' },
    }
    for (const [id, v] of Object.entries(costos)) expect(g(id, 'costo_por_operacion'), id).toEqual(v)

    const tasas: Record<string, [number, number]> = {
      spx: [6.39, -1.39],
      ndx: [6.39, -1.39],
      xauusd: [6, 1],
      eurusd: [2.9, -0.9],
      btcusdt: [0, 0],
      // panel 28-nov-2026 (RN-16)
      dax: [4.95, 0.1],
      usdjpy: [-1.5, 4],
      ethusdt: [0, 0],
      xagusd: [6, 1],
    }
    for (const [id, [l, c]] of Object.entries(tasas)) {
      expect(g(id, 'tasa_largo'), `tasa_largo ${id}`).toBe(l)
      expect(g(id, 'tasa_corto'), `tasa_corto ${id}`).toBe(c)
    }

    const topes: Record<string, number | null> = { spx: 2.5, ndx: 2.5, xauusd: 2.5, eurusd: 1.2, dax: 2.5, usdjpy: 1.2, xagusd: 2.5, btcusdt: null, ethusdt: null }
    for (const [id, v] of Object.entries(topes)) expect(g(id, 'stop_tope_pct'), id).toBe(v)

    const pasos: Record<string, [number, string]> = {
      spx: [0.01, 'USD/pt'], ndx: [0.01, 'USD/pt'], xauusd: [0.1, 'oz'], eurusd: [0.01, 'lote'],
      btcusdt: [0.00001, 'BTC'], dax: [0.01, 'EUR/pt'], usdjpy: [0.01, 'lote'], ethusdt: [0.0001, 'ETH'], xagusd: [1, 'oz'],
    }
    for (const [id, [p, u]] of Object.entries(pasos)) {
      expect(g(id, 'paso'), `paso ${id}`).toBe(p)
      expect(g(id, 'paso_unidad'), `paso_unidad ${id}`).toBe(u)
    }
    expect(g('eurusd', 'activo_v1')).toBe(false)

    for (const id of ['xauusd', 'eurusd', 'usdjpy', 'xagusd', 'dax']) expect(g(id, 'session_close_utc'), id).toEqual({ invierno: '22:00', verano: '21:00' })
    for (const id of ['spx', 'ndx']) expect(g(id, 'session_close_utc'), id).toEqual({ invierno: '21:00', verano: '20:00' })
    for (const id of ['btcusdt', 'ethusdt']) expect(g(id, 'session_close_utc'), id).toEqual({ invierno: '00:00', verano: '00:00' })

    const clases: Record<string, string> = {
      spx: 'indice', ndx: 'indice', dax: 'indice', xauusd: 'oro', xagusd: 'plata',
      eurusd: 'forex', usdjpy: 'forex', btcusdt: 'cripto', ethusdt: 'cripto',
    }
    for (const [id, c] of Object.entries(clases)) expect(g(id, 'clase'), `clase ${id}`).toBe(c)

    const f = (fuente: string, simbolo: string, timeframe: string) => ({ fuente, simbolo, timeframe })
    const fuentes: Record<string, unknown[]> = {
      spx: [f('yahoo', '^GSPC', '1d')],
      ndx: [f('yahoo', '^NDX', '1d')],
      dax: [f('yahoo', '^GDAXI', '1d'), f('dukascopy', 'DAX', '1h')],
      xauusd: [f('dukascopy', 'XAUUSD', '1h')],
      eurusd: [f('dukascopy', 'EURUSD', '1h')],
      usdjpy: [f('dukascopy', 'USDJPY', '1h')],
      xagusd: [f('dukascopy', 'XAGUSD', '1h')],
      btcusdt: [f('binance', 'BTCUSDT', '4h'), f('binance', 'BTCUSDT', '1d'), f('bitstamp', 'BTCUSD', '4h')],
      ethusdt: [f('binance', 'ETHUSDT', '4h'), f('binance', 'ETHUSDT', '1d')],
    }
    for (const [id, v] of Object.entries(fuentes)) expect(g(id, 'fuente_datos'), `fuente_datos ${id}`).toEqual(v)

    // panel 28-nov-2026 (RN-03): valor por paso en USD por 1,0 de precio, mínimo nocional y margen.
    const tamano: Record<string, [number, number, number]> = {
      spx: [0.01, 0, 5], ndx: [0.01, 0, 5], xauusd: [0.1, 0, 5], eurusd: [1000, 0, 3.33], btcusdt: [0.00001, 5, 100],
      dax: [0.011, 0, 5], usdjpy: [6.4, 0, 3.33], ethusdt: [0.0001, 5, 100], xagusd: [1, 0, 10],
    }
    for (const [id, [v, m, mg]] of Object.entries(tamano)) {
      expect(g(id, 'valor_por_paso'), `valor_por_paso ${id}`).toBe(v)
      expect(g(id, 'minimo_nocional'), `minimo_nocional ${id}`).toBe(m)
      expect(g(id, 'margen_pct'), `margen_pct ${id}`).toBe(mg)
    }
    // RN-17: fecha y fuente de las tasas en los 9 activos.
    for (const id of IDS) {
      expect(g(id, 'tasa_revisada_el'), `tasa_revisada_el ${id}`).toBe('2026-11-28')
      expect(typeof g(id, 'tasa_fuente') === 'string' && (g(id, 'tasa_fuente') as string).length > 0, `tasa_fuente ${id}`).toBe(true)
    }
  })
})

describe('config · citas y pendientes', () => {
  const ARCHIVOS = ['params', 'criteria', 'instruments']

  function valorDeLinea(linea: string): string {
    const sinComentario = linea.replace(/\s+#.*$/, '').replace(/^\s*#.*$/, '')
    const sinComillas = sinComentario.replace(/"[^"]*"|'[^']*'/g, '""')
    return sinComillas.replace(/^\s*(-\s+)?[^\s:{}[\],]+:(\s|$)/, ' ').replace(/^\s*-\s+/, ' ')
  }

  it('C9 · cada valor con su cita y cada null en las Respuestas del panel', () => {
    const prereg = leer('prereg.md')
    const pendientes = prereg.split(RE_RESPUESTAS)[1] ?? ''
    expect(pendientes.length, `prereg.md debe tener ${SECCION_RESPUESTAS}`).toBeGreaterThan(0)
    const sinCita: string[] = []
    const sinPendiente: string[] = []
    for (const n of ARCHIVOS) {
      leer(`${n}.yaml`).split('\n').forEach((linea, i) => {
        const valor = valorDeLinea(linea)
        const comentario = /#(.*)$/.exec(linea.replace(/"[^"]*"|'[^']*'/g, '""'))?.[1] ?? ''
        if (/(^|[\s:[,{])-?\d+(\.\d+)?(?=$|[\s,\]}])/.test(valor) && !/(RN|RF|D)-\d{2}/.test(comentario)) sinCita.push(`${n}.yaml:${i + 1}`)
        if (/(^|[\s:[,{])null(?=$|[\s,\]}])/.test(valor) && !/pendiente|sin tope/.test(comentario)) sinPendiente.push(`${n}.yaml:${i + 1}`)
      })
    }
    expect(sinCita, 'líneas con número sin cita').toEqual([])
    expect(sinPendiente, 'líneas null sin # pendiente ni # sin tope').toEqual([])
    const faltan: string[] = []
    for (const n of ARCHIVOS) for (const ruta of hojasNull(yamlDe(`${n}.yaml`), n)) if (!pendientes.includes(ruta)) faltan.push(ruta)
    expect(faltan, `hojas null ausentes de ${SECCION_RESPUESTAS}`).toEqual([])
    // Los únicos null que quedan son decisiones escritas: cripto spot sin tope de stop (RN-07).
    expect(hojasNull(yamlDe('instruments.yaml'), 'instruments').sort()).toEqual([
      'instruments.activos.btcusdt.stop_tope_pct',
      'instruments.activos.ethusdt.stop_tope_pct',
    ])
    expect(hojasNull(yamlDe('params.yaml'), 'params')).toEqual([])
    expect(hojasNull(yamlDe('criteria.yaml'), 'criteria')).toEqual([])
  })

  it('C10 · prereg.md con sus secciones, las respuestas del panel y una sola línea de hash', () => {
    const md = leer('prereg.md')
    for (const h of ['## Reglas', '## Variantes permitidas', '## Criterios', '## Expectativa a 6 meses', SECCION_RESPUESTAS])
      expect(md, h).toMatch(new RegExp(`^${escapar(h)}\\s*$`, 'm'))
    expect(md, 'ya no hay ## Pendientes').not.toMatch(/^## Pendientes\s*$/m)
    const expectativa = md.split(/^## Expectativa a 6 meses\s*$/m)[1] ?? ''
    expect(expectativa).toContain('−8 % a +5 %')
    expect(expectativa).toContain('30–60 operaciones')
    const pend = md.split(RE_RESPUESTAS)[1] ?? ''
    for (const r of [
      'instruments.activos.usdjpy.permite_corto',
      'instruments.activos.xagusd.permite_corto',
      'instruments.activos.ethusdt.permite_corto',
      'params.gestion.variantes',
    ])
      expect(pend, r).toContain(r)
    expect(md.split('\n').filter((l) => /^canonical_hash: [0-9a-f]{64}$/.test(l))).toHaveLength(1)
  })
})
