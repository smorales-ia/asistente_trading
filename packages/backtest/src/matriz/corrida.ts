// Una corrida de la matriz (RF-10 · C12 · C28 · C29): entrada → estrategia de RF-09 → motor de RF-05/06/07 → métricas de
// RF-08. Compone `radar-core`; no reimplementa ninguna regla.
//   - La estrategia recibe todas las velas del archivo (también las anteriores a `fecha_inicio`: calentamiento).
//   - Solo se simulan las señales cuya vela de señal cierra entre `fecha_inicio` y `fecha_fin` (incluidas); la salida
//     puede usar velas posteriores a `fecha_fin`.
//   - Cada combinación de una corrida agrupada (`gestion`, `veto`) se simula por separado (S3) y sus operaciones se juntan
//     en el orden de `agrupar` (por salida y, a igual salida, por combinación); `portafolio` simula todas juntas sobre el
//     portafolio de RF-05 (RN-04).
import { join } from 'node:path'
import { atr, calcularMetricas, e1, e2, e3, e4, e5, ema, rsi, simular } from 'radar-core'
import type {
  ActivoSimulado,
  ConfigSimulacion,
  Estrategia,
  InstrumentoEstrategia,
  Metricas,
  Operacion,
  ParamsEstrategias,
  ResultadoSimulacion,
  Saltada,
  Senal,
  Timeframe,
  Vela,
  VarianteGestion,
} from 'radar-core'
import { cargarEventosMacro, opcionesVetos } from '../eventos/cargar.ts'
import { armarInstrumento, leerVelasCorrida, seriesGestion } from './entrada.ts'
import type { Combinacion, CorridaPlan, Yaml } from './plan.ts'

/** Períodos fijos de las columnas de indicadores de `trades.csv` (Spec §7.5: `ema20, ema50, ema200, rsi14, atr14`). */
const COLUMNAS_INDICADORES = { ema20: 20, ema50: 50, ema200: 200, rsi14: 14, atr14: 14 } as const

export interface Indicadores {
  ema20: number | null
  ema50: number | null
  ema200: number | null
  rsi14: number | null
  atr14: number | null
}

/** Operación del motor con lo que necesitan `trades.csv` (Spec §7.5) y el informe. */
export type OperacionDetallada = Operacion & {
  timeframe: Timeframe
  senal: Senal
  /** Capital cerrado antes del llenado (para `risk_pct`, S17). */
  capitalAntes: number
  indicadores: Indicadores
}

export interface ResultadoCorrida {
  operaciones: OperacionDetallada[]
  saltadas: Saltada[]
  metricas: Metricas
  /**
   * Una fila por combinación: cuántas señales descartó el tope de stop (ADR-007). Diagnóstico, no afecta nada.
   * Opcional porque un motor inyectado en un test no tiene por qué calcularlo.
   */
  tope?: DescarteTope[]
  /** Dónde se perdieron las señales de esta corrida. Diagnóstico; no afecta métricas ni decisiones. */
  embudo?: Embudo
}

/** La forma de `e1`, `e2` y `e3` de radar-core. */
export type FnEstrategia = (
  velas: readonly Vela[],
  params: ParamsEstrategias,
  instrumento: InstrumentoEstrategia,
  timeframe: Timeframe,
  velasDiarias?: readonly Vela[],
) => Senal[]

export interface OpcionesCorrida {
  /** Raíz del paquete: `data/velas/` y `events/`. */
  raiz: string
  /** `params.yaml` (en `robustez`, la corrida trae los suyos en `corrida.params`). */
  params: Yaml
  instruments: Yaml
  estrategias?: Partial<Record<Estrategia, FnEstrategia>>
  motor?: (config: ConfigSimulacion) => ResultadoSimulacion
  /** Velas ya leídas, para no releer el mismo archivo en cada corrida. */
  cache?: Map<string, Vela[]>
}

const ESTRATEGIAS_REALES: Record<Estrategia, FnEstrategia> = { E1: e1, E2: e2, E3: e3, E4: e4, E5: e5 }

const valor = (serie: readonly number[], i: number): number | null => {
  const v = serie[i]
  return v === undefined || !Number.isFinite(v) ? null : v
}

interface Preparada {
  c: Combinacion
  id: string
  velas: Vela[]
  senales: Map<number, Senal>
  activo: ActivoSimulado
  indicadores: (i: number) => Indicadores
  tope: DescarteTope
}

/**
 * Cuántas señales descartó el tope de stop de RN-07 en esta combinación, del período de la corrida
 * ([ADR-007](../../../../docs/brain/decisiones/ADR-007-el-tope-de-stop-duplica-a-rn-03.md)). Solo cuenta: la
 * estrategia corre con el tope real y el sistema se comporta igual que siempre. Con `pct` en `null` (cripto spot,
 * sin tope) no hay nada que contar y `sin_tope` repite `con_tope`.
 */
/**
 * El embudo de una corrida: de las señales que entraron, cuántas murieron en cada regla del motor y cuántas
 * llegaron a ser operación. El motor ya devuelve `rechazadas` y `saltadas` con su motivo; el backtest las tiraba,
 * así que ningún informe decía dónde se pierden las señales (ADR-007, mismo vacío que el tope de stop).
 */
export interface Embudo {
  /** Señales del período que pasaron el tope: la entrada del embudo. */
  senales: number
  /** Motivo de `MotivoRechazo` o de `MotivoSaltada` → cuántas. Los `cluster_<id>` se agrupan en `cluster`. */
  motivos: Record<string, number>
  /** Las que llegaron a operación cerrada. */
  operaciones: number
}

export interface DescarteTope {
  activo: string
  timeframe: Timeframe
  pct: number | null
  con_tope: number
  sin_tope: number
}

function preparar(
  c: Combinacion,
  id: string,
  corrida: CorridaPlan,
  params: Yaml,
  o: OpcionesCorrida,
): Preparada {
  const velas = leerVelasCorrida(o.raiz, c.activo, c.timeframe, o.instruments, o.cache)
  const diarias = c.timeframe === '1d' ? velas : leerVelasCorrida(o.raiz, c.activo, '1d', o.instruments, o.cache)
  const instrumento = { ...armarInstrumento(c.activo, o.instruments, params), id }
  const estrategia = o.estrategias?.[corrida.estrategia_id] ?? ESTRATEGIAS_REALES[corrida.estrategia_id]
  const p = params as unknown as ParamsEstrategias
  const ie: InstrumentoEstrategia = { id: c.activo, stopTopePct: instrumento.stopTopePct }
  const todas = c.timeframe === '1d' ? estrategia(velas, p, ie, c.timeframe) : estrategia(velas, p, ie, c.timeframe, diarias)

  // Filtro de período por la fecha UTC del cierre de la vela de señal.
  const delPeriodo = (s: Senal): boolean => {
    const dia = s.tiempoCierreUtc.slice(0, 10)
    return dia >= c.fecha_inicio && dia <= c.fecha_fin
  }
  const senales = new Map<number, Senal>()
  for (const s of todas) if (delPeriodo(s)) senales.set(s.indice, s)

  // Diagnóstico de ADR-007: la misma estrategia sin el tope, solo para contar. No entra a la simulación.
  const sinTope = ie.stopTopePct === null
    ? senales.size
    : (c.timeframe === '1d'
        ? estrategia(velas, p, { ...ie, stopTopePct: null }, c.timeframe)
        : estrategia(velas, p, { ...ie, stopTopePct: null }, c.timeframe, diarias)
      ).filter(delPeriodo).length
  const tope: DescarteTope = {
    activo: c.activo,
    timeframe: c.timeframe,
    pct: ie.stopTopePct,
    con_tope: senales.size,
    sin_tope: sinTope,
  }
  const { ema50, atr14 } = seriesGestion(velas, diarias, c.timeframe, params)
  const activo: ActivoSimulado = {
    instrumento,
    velas,
    senal: (cerradas) => senales.get(cerradas.length - 1) ?? null,
    ema50,
    atr14,
  }

  const cierres = velas.map((v) => v.close)
  let series: Record<keyof Indicadores, number[]> | null = null
  const indicadores = (i: number): Indicadores => {
    series ??= {
      ema20: ema(cierres, COLUMNAS_INDICADORES.ema20),
      ema50: ema(cierres, COLUMNAS_INDICADORES.ema50),
      ema200: ema(cierres, COLUMNAS_INDICADORES.ema200),
      rsi14: rsi(cierres, COLUMNAS_INDICADORES.rsi14),
      atr14: atr(velas.map((v) => v.high), velas.map((v) => v.low), cierres, COLUMNAS_INDICADORES.atr14),
    }
    return {
      ema20: valor(series.ema20, i),
      ema50: valor(series.ema50, i),
      ema200: valor(series.ema200, i),
      rsi14: valor(series.rsi14, i),
      atr14: valor(series.atr14, i),
    }
  }
  return { c, id, velas, senales, activo, indicadores, tope }
}

function opcionesVetosCorrida(params: Yaml, vetoMacro: boolean, dirEventos: string): Omit<ConfigSimulacion, 'capitalInicial' | 'activos'> {
  const o = opcionesVetos(params, vetoMacro, dirEventos)
  if (vetoMacro) return o
  // Sin veto el motor no mira los eventos, pero los recibe igual si existen (C29): misma entrada en las dos corridas.
  let eventosMacro: ConfigSimulacion['eventosMacro'] = []
  try {
    eventosMacro = cargarEventosMacro(dirEventos, ((params['veto_macro'] as Yaml)['eventos'] as string[]) ?? [])
  } catch {
    eventosMacro = []
  }
  return { ...o, eventosMacro }
}

/** Simula un grupo de combinaciones juntas y detalla cada operación con su señal, su capital previo y sus indicadores. */
function simularGrupo(
  grupo: Preparada[],
  corrida: CorridaPlan,
  params: Yaml,
  o: OpcionesCorrida,
  capitalInicial: number,
): { operaciones: OperacionDetallada[]; saltadas: Saltada[]; motivos: Record<string, number> } {
  const motor = o.motor ?? simular
  const config: ConfigSimulacion = {
    capitalInicial,
    activos: grupo.map((g) => g.activo),
    varianteGestion: corrida.variante_gestion as VarianteGestion,
    // El backtest no tiene a nadie que revise: sin esto la corrida se apaga el día que toca −10 % y los años
    // siguientes no se miden (ADR-008). En vivo el radar no pasa esta opción y la revisión sigue siendo de Sergio.
    alRevisar: 'reanudar',
    ...opcionesVetosCorrida(params, corrida.veto_macro, join(o.raiz, 'events')),
  }
  const r = motor(config)
  const porId = new Map(grupo.map((g) => [g.id, g]))
  const indicePorCierre = new Map<string, Map<string, number>>()
  const indice = (g: Preparada, t: string): number => {
    let m = indicePorCierre.get(g.id)
    if (!m) {
      m = new Map(g.velas.map((v, i) => [v.tiempoCierreUtc, i]))
      indicePorCierre.set(g.id, m)
    }
    return m.get(t) ?? -1
  }
  const cerradas = [...r.operaciones].sort((a, b) => Date.parse(a.salida) - Date.parse(b.salida))
  const operaciones = r.operaciones.map((op) => {
    const g = porId.get(op.activo) as Preparada
    // La orden se pone al cierre de la vela de señal y se llena en la vela siguiente (RN-06): la señal es la anterior.
    const senal = g.senales.get(indice(g, op.llenado) - 1) as Senal
    const llenado = Date.parse(op.llenado)
    const capitalAntes = cerradas.reduce((cap, x) => (Date.parse(x.salida) <= llenado && x !== op ? cap + x.resultado_usd : cap), capitalInicial)
    return { ...op, activo: g.c.activo, timeframe: g.c.timeframe, senal, capitalAntes, indicadores: g.indicadores(senal.indice) }
  })
  const saltadas = r.saltadas.map((s) => ({ ...s, activo: (porId.get(s.activo) as Preparada).c.activo }))
  // Un `cluster_<id>` por clúster inflaría la lista: todos cuentan como «cluster» (RN-04).
  const motivos: Record<string, number> = {}
  for (const x of [...r.rechazadas, ...r.saltadas]) {
    const k = x.motivo.startsWith('cluster_') ? 'cluster' : x.motivo
    motivos[k] = (motivos[k] ?? 0) + 1
  }
  return { operaciones, saltadas, motivos }
}

/** Corre una corrida del plan (RF-10). Sincrónica y determinista (RNF-02). */
export function correrCorrida(corrida: CorridaPlan, o: OpcionesCorrida): ResultadoCorrida {
  const params = corrida.params ?? o.params
  const capital = ((params['capital'] ?? {}) as Yaml)['base_usd']
  const est = (params['estadistica'] ?? {}) as Yaml
  if (typeof capital !== 'number') throw new Error('params.yaml: falta capital.base_usd')
  if (typeof est['semilla'] !== 'number' || typeof est['remuestreos'] !== 'number')
    throw new Error('params.yaml: faltan estadistica.semilla y estadistica.remuestreos')

  // Id único por activo en el motor: si una corrida trae el mismo activo en 1d y 4h, el id lleva el timeframe.
  const repetidos = new Set(
    corrida.combinaciones.map((c) => c.activo).filter((a, i, xs) => xs.indexOf(a) !== i),
  )
  const preparadas = corrida.combinaciones.map((c) =>
    preparar(c, repetidos.has(c.activo) ? `${c.activo}-${c.timeframe}` : c.activo, corrida, params, o),
  )
  const grupos = corrida.periodo === 'portafolio' ? [preparadas] : preparadas.map((p) => [p])

  const partes = grupos.map((g) => simularGrupo(g, corrida, params, o, capital))
  const operaciones = partes
    .flatMap((p, k) => p.operaciones.map((op, n) => ({ op, k, n })))
    .sort((a, b) => Date.parse(a.op.salida) - Date.parse(b.op.salida) || a.k - b.k || a.n - b.n)
    .map((x) => x.op)
  const saltadas = partes.flatMap((p) => p.saltadas)
  const metricas = calcularMetricas(operaciones, saltadas, {
    capital_inicial: capital,
    semilla: est['semilla'] as number,
    remuestreos: est['remuestreos'] as number,
  })
  const motivos: Record<string, number> = {}
  for (const p of partes) for (const [k, n] of Object.entries(p.motivos)) motivos[k] = (motivos[k] ?? 0) + n
  const embudo: Embudo = {
    senales: preparadas.reduce((a, x) => a + x.tope.con_tope, 0),
    motivos,
    operaciones: operaciones.length,
  }
  return { operaciones, saltadas, metricas, tope: preparadas.map((x) => x.tope), embudo }
}
