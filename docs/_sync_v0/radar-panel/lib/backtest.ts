import { formatoNumero, formatoPct } from './formato'

export type CodigoEstrategia = 'E1' | 'E2' | 'E3'
export type EstrategiaCorrida = CodigoEstrategia | 'cartera'
export type Timeframe = '1d' | '4h' | 'mixto'
export type Periodo = 'diseno' | 'gestion' | 'veto' | 'sesgo' | 'robustez' | 'no_vistos' | 'prueba' | 'portafolio'
export type Clasificacion = 'aprobada' | 'descartada'
export type MotivoSalida = 'Objetivo' | 'Trailing' | 'Breakeven' | 'Tiempo' | 'Stop'

export const ESTRATEGIAS: Record<CodigoEstrategia, string> = {
  E1: 'Pullback a EMA20',
  E2: 'Ruptura de 20 días',
  E3: 'Reversión a la media',
}

export const ACTIVOS = ['S&P 500', 'NASDAQ', 'ORO', 'EUR/USD', 'BTC'] as const
export const ACTIVOS_NO_VISTOS = ['Plata', 'GBP/USD', 'DAX', 'ETH'] as const
export const TIMEFRAMES = ['1d', '4h'] as const

export const PERIODOS: Record<Periodo, { nombre: string; desde: string; hasta: string; descripcion: string }> = {
  diseno: { nombre: 'Diseño', desde: '2012-01-02', hasta: '2021-12-31', descripcion: 'Reglas base en la muestra de diseño' },
  gestion: { nombre: 'Gestión', desde: '2012-01-02', hasta: '2021-12-31', descripcion: 'Variantes de breakeven y trailing' },
  veto: { nombre: 'Veto', desde: '2012-01-02', hasta: '2021-12-31', descripcion: 'Sin entradas antes de eventos de alto impacto' },
  sesgo: { nombre: 'Sesgo', desde: '2012-01-02', hasta: '2021-12-31', descripcion: 'Filtro de tendencia mayor' },
  robustez: { nombre: 'Robustez', desde: '2012-01-02', hasta: '2021-12-31', descripcion: 'Parámetros movidos ±10 %' },
  no_vistos: { nombre: 'No vistos', desde: '2012-01-02', hasta: '2021-12-31', descripcion: 'Activos que no se usaron al diseñar' },
  prueba: { nombre: 'Prueba', desde: '2022-01-03', hasta: '2025-12-31', descripcion: 'Fuera de muestra, corrido una sola vez' },
  portafolio: { nombre: 'Portafolio', desde: '2012-01-02', hasta: '2025-12-31', descripcion: 'Combinaciones activas juntas' },
}

export const CAPITAL_INICIAL = 10_000
const RIESGO_POR_OPERACION = 0.01
const DIA_MS = 86_400_000
const ITERACIONES_MONTE_CARLO = 500

export type OperacionBacktest = {
  n: number
  entrada: string
  salida: string
  dias: number
  lado: 'Largo' | 'Corto'
  motivo_salida: MotivoSalida
  costo_r: number
  r_neto: number
  capital: number
}

export type MetricasCorrida = {
  operaciones: number
  profit_factor: number | null
  retorno_neto_pct: number
  drawdown_max_pct: number
  acierto_pct: number
  ratio_promedio: number
  expectativa_r: number
  t_stat: number
  peor_anio_pct: number
  peor_anio: number
  mayor_ganadora_pct: number | null
  racha_perdedora: number
  costo_promedio_r: number
  dias_promedio: number
  saltadas_tamano: number
  mc_dd_p95_pct: number
  mc_pf_p5: number
}

export type ResultadoCriterio = {
  clave: string
  nombre: string
  umbral: string
  valor: string
  cumple: boolean
}

export type ResumenCorrida = {
  codigo: string
  estrategia: EstrategiaCorrida
  activo: string
  timeframe: Timeframe
  periodo: Periodo
  variante: string
  hash_parametros: string
  ejecutada: string
  metricas: MetricasCorrida
  clasificacion: Clasificacion
  motivo: string
}

export type Corrida = ResumenCorrida & {
  criterios: ResultadoCriterio[]
  operaciones: OperacionBacktest[]
}

/* ---------- Números pseudoaleatorios reproducibles ---------- */

function semilla(texto: string) {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(inicial: number) {
  let a = inicial
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hexDe(texto: string, largo = 64) {
  const rng = mulberry32(semilla(texto))
  let hex = ''
  while (hex.length < largo) hex += Math.floor(rng() * 2 ** 32).toString(16).padStart(8, '0')
  return hex.slice(0, largo)
}

export const HASH_PARAMETROS_VIGENTE = hexDe('parametros-backtest-v3')

/* ---------- Criterios pre-registrados ---------- */

type Criterio = {
  clave: string
  nombre: string
  umbral: string
  evaluar: (m: MetricasCorrida) => { valor: string; cumple: boolean; motivo: string }
}

export const CRITERIOS: Criterio[] = [
  {
    clave: 'pf',
    nombre: 'Profit factor',
    umbral: 'Al menos 1,20',
    evaluar: (m) => ({
      valor: m.profit_factor === null ? 'Sin pérdidas' : formatoNumero(m.profit_factor, 2),
      cumple: m.profit_factor === null || m.profit_factor >= 1.2,
      motivo: `Profit factor ${formatoNumero(m.profit_factor ?? 0, 2)} bajo 1,20`,
    }),
  },
  {
    clave: 't',
    nombre: 't-stat de la expectativa',
    umbral: 'Al menos 2,0',
    evaluar: (m) => ({
      valor: formatoNumero(m.t_stat, 2),
      cumple: m.t_stat >= 2,
      motivo: `t-stat ${formatoNumero(m.t_stat, 2)} bajo 2,00`,
    }),
  },
  {
    clave: 'n',
    nombre: 'Operaciones',
    umbral: 'Al menos 30',
    evaluar: (m) => ({
      valor: String(m.operaciones),
      cumple: m.operaciones >= 30,
      motivo: `Solo ${m.operaciones} operaciones (mínimo 30)`,
    }),
  },
  {
    clave: 'dd',
    nombre: 'Drawdown máximo',
    umbral: 'Como mucho 20 %',
    evaluar: (m) => ({
      valor: formatoPct(-m.drawdown_max_pct, 1),
      cumple: m.drawdown_max_pct <= 20,
      motivo: `Drawdown de ${formatoPct(m.drawdown_max_pct, 1)} sobre 20 %`,
    }),
  },
  {
    clave: 'anio',
    nombre: 'Peor año',
    umbral: 'No peor que −10 %',
    evaluar: (m) => ({
      valor: `${formatoPct(m.peor_anio_pct, 1, { signo: true })} (${m.peor_anio})`,
      cumple: m.peor_anio_pct >= -10,
      motivo: `${m.peor_anio} cerró en ${formatoPct(m.peor_anio_pct, 1, { signo: true })}`,
    }),
  },
  {
    clave: 'ganadora',
    nombre: 'Mayor ganadora',
    umbral: 'Como mucho 25 % del neto',
    evaluar: (m) => ({
      valor: m.mayor_ganadora_pct === null ? 'Sin neto positivo' : formatoPct(m.mayor_ganadora_pct, 0),
      cumple: m.mayor_ganadora_pct !== null && m.mayor_ganadora_pct <= 25,
      motivo:
        m.mayor_ganadora_pct === null
          ? 'Sin ganancia neta'
          : `Una sola operación hace el ${formatoPct(m.mayor_ganadora_pct, 0)} del neto`,
    }),
  },
  {
    clave: 'mc_dd',
    nombre: 'Monte Carlo · drawdown P95',
    umbral: 'Como mucho 30 %',
    evaluar: (m) => ({
      valor: formatoPct(-m.mc_dd_p95_pct, 1),
      cumple: m.mc_dd_p95_pct <= 30,
      motivo: `Monte Carlo: drawdown P95 de ${formatoPct(m.mc_dd_p95_pct, 0)}`,
    }),
  },
  {
    clave: 'mc_pf',
    nombre: 'Monte Carlo · profit factor P5',
    umbral: 'Al menos 1,00',
    evaluar: (m) => ({
      valor: formatoNumero(m.mc_pf_p5, 2),
      cumple: m.mc_pf_p5 >= 1,
      motivo: `Monte Carlo: profit factor P5 de ${formatoNumero(m.mc_pf_p5, 2)}`,
    }),
  },
]

function clasificar(m: MetricasCorrida) {
  const evaluados = CRITERIOS.map((c) => ({ c, r: c.evaluar(m) }))
  const criterios: ResultadoCriterio[] = evaluados.map(({ c, r }) => ({
    clave: c.clave,
    nombre: c.nombre,
    umbral: c.umbral,
    valor: r.valor,
    cumple: r.cumple,
  }))
  const fallidos = evaluados.filter(({ r }) => !r.cumple)
  if (fallidos.length === 0) {
    return { criterios, clasificacion: 'aprobada' as const, motivo: `Cumple los ${CRITERIOS.length} criterios` }
  }
  const extra = fallidos.length - 1
  const motivo = extra === 0 ? fallidos[0].r.motivo : `${fallidos[0].r.motivo} · ${extra} ${extra === 1 ? 'criterio' : 'criterios'} más`
  return { criterios, clasificacion: 'descartada' as const, motivo }
}

/* ---------- Simulación de cada corrida ---------- */

type Especificacion = {
  estrategia: EstrategiaCorrida
  activo: string
  timeframe: Timeframe
  periodo: Periodo
  variante: string
  calidad: number
  n: number
  colas?: boolean
  hash?: string
  ejecutada: string
}

const TICKER: Record<string, string> = {
  'S&P 500': 'SPX',
  NASDAQ: 'NDX',
  ORO: 'XAU',
  'EUR/USD': 'EURUSD',
  BTC: 'BTC',
  Agrupado: 'AGR',
  'No vistos': 'NV',
  'Cartera activa': 'CAR',
}

const SIGLA_PERIODO: Record<Periodo, string> = {
  diseno: 'DIS',
  gestion: 'GES',
  veto: 'VET',
  sesgo: 'SES',
  robustez: 'ROB',
  no_vistos: 'NVI',
  prueba: 'PRU',
  portafolio: 'POR',
}

function redondear(v: number, d = 2) {
  const f = 10 ** d
  return Math.round(v * f) / f
}

function profitFactor(rs: number[]) {
  let ganado = 0
  let perdido = 0
  for (const r of rs) {
    if (r > 0) ganado += r
    else perdido -= r
  }
  return perdido === 0 ? null : ganado / perdido
}

function drawdownMaximo(rs: number[]) {
  let capital = 1
  let pico = 1
  let peor = 0
  for (const r of rs) {
    capital *= 1 + r * RIESGO_POR_OPERACION
    pico = Math.max(pico, capital)
    peor = Math.max(peor, (pico - capital) / pico)
  }
  return peor * 100
}

function percentil(valores: number[], p: number) {
  const orden = [...valores].sort((a, b) => a - b)
  const i = Math.min(orden.length - 1, Math.max(0, Math.round((p / 100) * (orden.length - 1))))
  return orden[i]
}

function aIso(ms: number) {
  return `${new Date(ms).toISOString().slice(0, 10)}T12:00:00Z`
}

function simular(codigo: string, e: Especificacion): Corrida {
  const rng = mulberry32(semilla(codigo))
  const { desde, hasta } = PERIODOS[e.periodo]
  const inicio = Date.parse(`${e.activo === 'BTC' && e.periodo !== 'prueba' ? '2014-01-02' : desde}T12:00:00Z`)
  const fin = Date.parse(`${hasta}T12:00:00Z`)
  const paso = (fin - inicio) / e.n
  const intradia = e.timeframe === '4h'
  const probGanar = 0.34 + e.calidad * 0.13

  const operaciones: OperacionBacktest[] = []
  let capital = CAPITAL_INICIAL
  for (let i = 0; i < e.n; i++) {
    const entradaMs = inicio + paso * i + rng() * paso * 0.4
    const dias = intradia ? 1 + Math.floor(rng() * 6) : 3 + Math.floor(rng() * 20)
    const u = rng()
    let bruto: number
    let motivo: MotivoSalida
    if (u < probGanar) {
      bruto = 0.9 + rng() * (1.3 + e.calidad * 1.5)
      motivo = rng() < 0.55 ? 'Objetivo' : 'Trailing'
      if (e.colas && rng() < 0.035) bruto = 7 + rng() * 9
    } else if (u < probGanar + 0.1) {
      bruto = -0.05 + rng() * 0.2
      motivo = 'Breakeven'
    } else if (u < probGanar + 0.18) {
      bruto = -0.7 + rng() * 0.9
      motivo = 'Tiempo'
    } else {
      bruto = -1 - rng() * 0.12
      motivo = 'Stop'
    }
    const costo = redondear(0.02 + rng() * 0.05 + (intradia ? 0.03 : 0))
    const rNeto = redondear(bruto - costo)
    capital *= 1 + rNeto * RIESGO_POR_OPERACION
    operaciones.push({
      n: i + 1,
      entrada: aIso(entradaMs),
      salida: aIso(entradaMs + dias * DIA_MS),
      dias,
      lado: e.activo === 'BTC' || rng() < 0.62 ? 'Largo' : 'Corto',
      motivo_salida: motivo,
      costo_r: costo,
      r_neto: rNeto,
      capital: redondear(capital, 0),
    })
  }

  const rs = operaciones.map((o) => o.r_neto)
  const n = rs.length
  const ganadoras = rs.filter((r) => r > 0)
  const perdedoras = rs.filter((r) => r <= 0)
  const suma = rs.reduce((a, b) => a + b, 0)
  const media = suma / n
  const desviacion = Math.sqrt(rs.reduce((a, r) => a + (r - media) ** 2, 0) / (n - 1))
  const promGanadora = ganadoras.reduce((a, b) => a + b, 0) / (ganadoras.length || 1)
  const promPerdedora = Math.abs(perdedoras.reduce((a, b) => a + b, 0) / (perdedoras.length || 1))

  const porAnio = new Map<number, number>()
  for (const o of operaciones) {
    const anio = Number(o.salida.slice(0, 4))
    porAnio.set(anio, (porAnio.get(anio) ?? 1) * (1 + o.r_neto * RIESGO_POR_OPERACION))
  }
  let peorAnio = 0
  let peorAnioPct = Number.POSITIVE_INFINITY
  for (const [anio, factor] of porAnio) {
    if ((factor - 1) * 100 < peorAnioPct) {
      peorAnioPct = (factor - 1) * 100
      peorAnio = anio
    }
  }

  let racha = 0
  let rachaMax = 0
  for (const r of rs) {
    racha = r <= 0 ? racha + 1 : 0
    rachaMax = Math.max(rachaMax, racha)
  }

  const ddMuestras: number[] = []
  const pfMuestras: number[] = []
  for (let k = 0; k < ITERACIONES_MONTE_CARLO; k++) {
    const muestra = Array.from({ length: n }, () => rs[Math.floor(rng() * n)])
    ddMuestras.push(drawdownMaximo(muestra))
    pfMuestras.push(profitFactor(muestra) ?? 99)
  }

  const pf = profitFactor(rs)
  const metricas: MetricasCorrida = {
    operaciones: n,
    profit_factor: pf === null ? null : redondear(pf),
    retorno_neto_pct: redondear((capital / CAPITAL_INICIAL - 1) * 100, 1),
    drawdown_max_pct: redondear(drawdownMaximo(rs), 1),
    acierto_pct: redondear((ganadoras.length / n) * 100, 1),
    ratio_promedio: redondear(promGanadora / (promPerdedora || 1)),
    expectativa_r: redondear(media),
    t_stat: redondear(media / (desviacion / Math.sqrt(n))),
    peor_anio_pct: redondear(peorAnioPct, 1),
    peor_anio: peorAnio,
    mayor_ganadora_pct: suma > 0 ? redondear((Math.max(...rs) / suma) * 100, 0) : null,
    racha_perdedora: rachaMax,
    costo_promedio_r: redondear(operaciones.reduce((a, o) => a + o.costo_r, 0) / n, 3),
    dias_promedio: redondear(operaciones.reduce((a, o) => a + o.dias, 0) / n, 1),
    saltadas_tamano: Math.floor(rng() * (e.activo === 'BTC' || e.activo === 'ORO' ? 7 : 3)),
    mc_dd_p95_pct: redondear(percentil(ddMuestras, 95), 1),
    mc_pf_p5: redondear(percentil(pfMuestras, 5)),
  }

  return {
    codigo,
    estrategia: e.estrategia,
    activo: e.activo,
    timeframe: e.timeframe,
    periodo: e.periodo,
    variante: e.variante,
    hash_parametros: e.hash ?? HASH_PARAMETROS_VIGENTE,
    ejecutada: e.ejecutada,
    metricas,
    ...clasificar(metricas),
    operaciones,
  }
}

/* ---------- Catálogo de corridas ---------- */

const CALIDAD_DISENO: Record<CodigoEstrategia, Record<(typeof ACTIVOS)[number], [number, number]>> = {
  E1: { 'S&P 500': [0.95, 0.5], NASDAQ: [0.9, 0.35], ORO: [0.8, 0.3], 'EUR/USD': [0.3, 0.15], BTC: [0.9, 0.45] },
  E2: { 'S&P 500': [0.45, 0.3], NASDAQ: [0.85, 0.35], ORO: [0.9, 0.55], 'EUR/USD': [0.25, 0.1], BTC: [0.95, 0.6] },
  E3: { 'S&P 500': [0.8, 0.3], NASDAQ: [0.4, 0.2], ORO: [0.45, 0.25], 'EUR/USD': [0.95, 0.7], BTC: [0.2, 0.1] },
}

function especificaciones(): Especificacion[] {
  const lista: Especificacion[] = []
  const estrategias: CodigoEstrategia[] = ['E1', 'E2', 'E3']

  estrategias.forEach((estrategia, ie) => {
    ACTIVOS.forEach((activo, ia) => {
      TIMEFRAMES.forEach((timeframe, it) => {
        lista.push({
          estrategia,
          activo,
          timeframe,
          periodo: 'diseno',
          variante: 'Base',
          calidad: CALIDAD_DISENO[estrategia][activo][it],
          n: (estrategia === 'E3' ? 90 : 110) * (timeframe === '4h' ? 2 : 1),
          colas: activo === 'BTC',
          ejecutada: `2026-01-${String(6 + ie * 6 + ia).padStart(2, '0')}T15:00:00Z`,
        })
      })
    })
  })

  const extra: Omit<Especificacion, 'ejecutada'>[] = [
    { estrategia: 'E1', activo: 'Agrupado', timeframe: 'mixto', periodo: 'diseno', variante: 'Combinaciones activas', calidad: 0.85, n: 420 },
    { estrategia: 'E2', activo: 'Agrupado', timeframe: 'mixto', periodo: 'diseno', variante: 'Combinaciones activas', calidad: 0.8, n: 380 },
    { estrategia: 'E3', activo: 'Agrupado', timeframe: 'mixto', periodo: 'diseno', variante: 'Combinaciones activas', calidad: 0.75, n: 300 },
    { estrategia: 'E1', activo: 'S&P 500', timeframe: '1d', periodo: 'gestion', variante: 'Breakeven a +0,5R', calidad: 0.7, n: 110 },
    { estrategia: 'E1', activo: 'S&P 500', timeframe: '1d', periodo: 'gestion', variante: 'Breakeven a +1R', calidad: 0.95, n: 110 },
    { estrategia: 'E2', activo: 'NASDAQ', timeframe: '1d', periodo: 'gestion', variante: 'Trailing 2 ATR', calidad: 0.85, n: 110 },
    { estrategia: 'E2', activo: 'NASDAQ', timeframe: '1d', periodo: 'gestion', variante: 'Trailing 3 ATR', calidad: 0.55, n: 110 },
    { estrategia: 'E1', activo: 'S&P 500', timeframe: '1d', periodo: 'veto', variante: 'Veto 24 h', calidad: 0.97, n: 104 },
    { estrategia: 'E1', activo: 'S&P 500', timeframe: '1d', periodo: 'veto', variante: 'Veto 48 h', calidad: 0.9, n: 96 },
    { estrategia: 'E2', activo: 'EUR/USD', timeframe: '1d', periodo: 'veto', variante: 'Veto 24 h', calidad: 0.35, n: 104 },
    { estrategia: 'E1', activo: 'NASDAQ', timeframe: '1d', periodo: 'sesgo', variante: 'Solo sobre EMA200', calidad: 0.92, n: 92 },
    { estrategia: 'E3', activo: 'ORO', timeframe: '1d', periodo: 'sesgo', variante: 'Solo sobre EMA200', calidad: 0.5, n: 70 },
    { estrategia: 'E1', activo: 'S&P 500', timeframe: '1d', periodo: 'robustez', variante: 'Parámetros −10 %', calidad: 0.9, n: 116, hash: hexDe('rob-e1-menos') },
    { estrategia: 'E1', activo: 'S&P 500', timeframe: '1d', periodo: 'robustez', variante: 'Parámetros +10 %', calidad: 0.88, n: 104, hash: hexDe('rob-e1-mas') },
    { estrategia: 'E2', activo: 'BTC', timeframe: '1d', periodo: 'robustez', variante: 'Parámetros −10 %', calidad: 0.85, n: 118, colas: true, hash: hexDe('rob-e2-menos') },
    { estrategia: 'E2', activo: 'BTC', timeframe: '1d', periodo: 'robustez', variante: 'Parámetros +10 %', calidad: 0.45, n: 98, colas: true, hash: hexDe('rob-e2-mas') },
    { estrategia: 'E1', activo: 'No vistos', timeframe: '1d', periodo: 'no_vistos', variante: ACTIVOS_NO_VISTOS.join(', '), calidad: 0.8, n: 160 },
    { estrategia: 'E2', activo: 'No vistos', timeframe: '1d', periodo: 'no_vistos', variante: ACTIVOS_NO_VISTOS.join(', '), calidad: 0.7, n: 150 },
    { estrategia: 'E3', activo: 'No vistos', timeframe: '1d', periodo: 'no_vistos', variante: ACTIVOS_NO_VISTOS.join(', '), calidad: 0.3, n: 120 },
    { estrategia: 'E1', activo: 'Agrupado', timeframe: 'mixto', periodo: 'prueba', variante: 'Combinaciones activas', calidad: 0.85, n: 130 },
    { estrategia: 'E2', activo: 'Agrupado', timeframe: 'mixto', periodo: 'prueba', variante: 'Combinaciones activas', calidad: 0.75, n: 115 },
    { estrategia: 'E3', activo: 'Agrupado', timeframe: 'mixto', periodo: 'prueba', variante: 'Combinaciones activas', calidad: 0.45, n: 64 },
    { estrategia: 'cartera', activo: 'Cartera activa', timeframe: 'mixto', periodo: 'portafolio', variante: 'Combinaciones activas', calidad: 0.85, n: 520 },
  ]

  const fechas: Record<Periodo, string> = {
    diseno: '2026-01-30',
    gestion: '2026-02-05',
    veto: '2026-02-10',
    sesgo: '2026-02-13',
    robustez: '2026-02-19',
    no_vistos: '2026-02-24',
    prueba: '2026-04-14',
    portafolio: '2026-04-16',
  }
  extra.forEach((e, i) => lista.push({ ...e, ejecutada: `${fechas[e.periodo]}T${String(14 + (i % 5)).padStart(2, '0')}:00:00Z` }))
  return lista
}

function codigoDe(e: Especificacion, indice: number) {
  const estrategia = e.estrategia === 'cartera' ? 'CAR' : e.estrategia
  const tf = e.timeframe === 'mixto' ? 'MX' : e.timeframe.toUpperCase()
  const base = `${estrategia}-${TICKER[e.activo]}-${tf}-${SIGLA_PERIODO[e.periodo]}`
  return indice === 0 ? base : `${base}${indice + 1}`
}

let cache: Corrida[] | null = null

function todas(): Corrida[] {
  if (cache) return cache
  const usados = new Map<string, number>()
  cache = especificaciones().map((e) => {
    const provisional = codigoDe(e, 0)
    const indice = usados.get(provisional) ?? 0
    usados.set(provisional, indice + 1)
    return simular(codigoDe(e, indice), e)
  })
  return cache
}

export function resumen({ criterios: _c, operaciones: _o, ...r }: Corrida): ResumenCorrida {
  return r
}

export function listarCorridas(): ResumenCorrida[] {
  return todas().map(resumen)
}

export function obtenerCorrida(codigo: string): Corrida | undefined {
  return todas().find((c) => c.codigo === codigo)
}

export function celdaCombinacion(estrategia: CodigoEstrategia, activo: string, timeframe: '1d' | '4h') {
  return todas().find(
    (c) => c.estrategia === estrategia && c.activo === activo && c.timeframe === timeframe && c.periodo === 'diseno' && c.variante === 'Base',
  )
}

export function corridaResumen(estrategia: CodigoEstrategia, activo: 'Agrupado' | 'No vistos', periodo: Periodo) {
  return todas().find((c) => c.estrategia === estrategia && c.activo === activo && c.periodo === periodo)
}

/* ---------- Textos ---------- */

export function nombreEstrategia(e: EstrategiaCorrida) {
  return e === 'cartera' ? 'E1 + E2 + E3' : e
}

export function nombreTimeframe(t: Timeframe) {
  return t === 'mixto' ? '1d + 4h' : t
}

export function hashCorto(hash: string) {
  return hash.slice(0, 12)
}
