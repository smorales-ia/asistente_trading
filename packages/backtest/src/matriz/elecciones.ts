// Elecciones entre bloques de la matriz (RF-10 · RN-09 · RN-13 · RN-28 · RN-30 · RN-31 · S3, S4, S8, S10), recalculadas
// desde `results/` (sin archivo de estado aparte). La clasificación es la de RF-11, inyectada: aquí no hay ningún umbral
// de `criteria.yaml` salvo los que RF-11 deja fuera por mirar varias combinaciones (`diseno.activos_pf_1_min` y
// `decision.activo_pf_min`, S8). `agrupar`, `pfPorCombinacion` y `vetoElegido` los usa también el informe (RF-13, C25).
// Todas síncronas y deterministas: las carpetas se leen en orden fijo.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { calcularMetricas as calcularMetricasCore } from 'radar-core'
import type { Estrategia, Metricas, OpcionesMetricas, OperacionCerrada, SaltadaCorrida } from 'radar-core'
import { leerConfiguracion } from '../config.ts'
import { puertaAbierta } from '../excepciones.ts'
import { ACTIVOS_DISENO, ACTIVOS_NO_VISTOS, ESTRATEGIAS, TIMEFRAMES, type Yaml } from './plan.ts'

export type Vivas = Record<Estrategia, string[]>

/** La clasificación de RF-11 (`clasificarBacktest` de radar-core). */
export type FnClasificar = (
  fila: Record<string, unknown>,
  criterios: Yaml,
  contexto: { expectativaDisenoR: number | null },
) => { clasificacion: string; motivo: string[] }

export interface DepsElecciones {
  results: string
  params: Yaml
  criterios: Yaml
  clasificar: FnClasificar
}

type FnMetricas<M> = (operaciones: readonly OperacionCerrada[], saltadas: readonly SaltadaCorrida[], opciones: OpcionesMetricas) => M

interface OpcionesAgrupar<M> {
  calcularMetricas?: FnMetricas<M>
  params?: Yaml
}

interface Archivo {
  operaciones: (OperacionCerrada & { activo: string; timeframe: string })[]
  saltadas: SaltadaCorrida[]
}

const minus = (e: Estrategia): string => e.toLowerCase()

function leerJson<T>(ruta: string): T | null {
  return existsSync(ruta) ? (JSON.parse(readFileSync(ruta, 'utf8')) as T) : null
}

const metricsDe = (results: string, codigo: string): Record<string, unknown> | null =>
  leerJson<Record<string, unknown>>(join(results, codigo, 'metrics.json'))

function leerOperaciones(carpeta: string): Archivo {
  const a = leerJson<Partial<Archivo>>(join(carpeta, 'operaciones.json'))
  if (a === null) throw new Error(`falta ${join(carpeta, 'operaciones.json')}`)
  return { operaciones: a.operaciones ?? [], saltadas: a.saltadas ?? [] }
}

const pf = (m: Record<string, unknown> | null): number | null =>
  m !== null && typeof m['profit_factor'] === 'number' && Number.isFinite(m['profit_factor']) ? m['profit_factor'] : null

/** Opciones de RF-08 desde `params.yaml` (capital base, semilla y remuestreos). */
function opcionesMetricas(params: Yaml): OpcionesMetricas {
  const capital = ((params['capital'] ?? {}) as Yaml)['base_usd']
  const est = (params['estadistica'] ?? {}) as Yaml
  if (typeof capital !== 'number' || typeof est['semilla'] !== 'number' || typeof est['remuestreos'] !== 'number')
    throw new Error('params.yaml: faltan capital.base_usd, estadistica.semilla o estadistica.remuestreos')
  return { capital_inicial: capital, semilla: est['semilla'], remuestreos: est['remuestreos'] }
}

/** `params.yaml` de la raíz del paquete (`<raíz>/config/`, raíz = carpeta que contiene `results/`). */
const paramsDeRaiz = (raiz: string): Yaml => leerConfiguracion(join(raiz, 'config')).params

/** Variante de gestión por estrategia (RN-09 · S4): mayor `profit_factor`; empate → la primera de `params`. */
export function varianteGestionElegida(results: string, params: Yaml): Record<Estrategia, string> {
  const variantes = ((params['gestion'] ?? {}) as Yaml)['variantes'] as string[]
  const out = {} as Record<Estrategia, string>
  for (const e of ESTRATEGIAS) {
    let mejor = variantes[0] as string
    let mejorPf: number | null = null
    for (const v of variantes) {
      const p = pf(metricsDe(results, `gestion-${minus(e)}-agrupado-agrupado-${v}`))
      if (p !== null && (mejorPf === null || p > mejorPf)) {
        mejor = v
        mejorPf = p
      }
    }
    out[e] = mejor
  }
  return out
}

/** Veto macro por estrategia (RN-13 · S4): se quita solo si el PF sin veto es estrictamente mayor que con veto. */
export function vetoElegido(results: string): Record<Estrategia, boolean> {
  const out = {} as Record<Estrategia, boolean>
  for (const e of ESTRATEGIAS) {
    const con = pf(metricsDe(results, `veto-${minus(e)}-agrupado-agrupado-con`))
    const sin = pf(metricsDe(results, `veto-${minus(e)}-agrupado-agrupado-sin`))
    out[e] = !(con !== null && sin !== null && sin > con)
  }
  return out
}

/**
 * Métricas de RF-08 sobre las operaciones juntas de varias corridas (S3 · C25): ordenadas por `salida` ascendente y, a
 * igual salida, por el orden de `codigos`; las saltadas de todas. Opciones de `<raíz>/config/params.yaml`.
 */
export function agrupar<M = Metricas>(codigos: readonly string[], results: string, opciones: OpcionesAgrupar<M> = {}): M {
  const calcular = (opciones.calcularMetricas ?? calcularMetricasCore) as FnMetricas<M>
  const params = opciones.params ?? paramsDeRaiz(dirname(results))
  const ops: { op: OperacionCerrada; k: number; n: number }[] = []
  const saltadas: SaltadaCorrida[] = []
  codigos.forEach((codigo, k) => {
    const a = leerOperaciones(join(results, codigo))
    a.operaciones.forEach((op, n) => ops.push({ op, k, n }))
    saltadas.push(...a.saltadas)
  })
  ops.sort((a, b) => Date.parse(a.op.salida) - Date.parse(b.op.salida) || a.k - b.k || a.n - b.n)
  return calcular(
    ops.map((x) => x.op),
    saltadas,
    opcionesMetricas(params),
  )
}

/** PF de cada combinación `<activo>-<timeframe>` presente en `operaciones.json` de una corrida (C25); `null` sin PF. */
export function pfPorCombinacion(
  carpeta: string,
  opciones: OpcionesAgrupar<{ profit_factor: number | null }> = {},
): Record<string, number | null> {
  const calcular = opciones.calcularMetricas ?? calcularMetricasCore
  const params = opciones.params ?? paramsDeRaiz(dirname(dirname(carpeta)))
  const grupos = new Map<string, OperacionCerrada[]>()
  for (const op of leerOperaciones(carpeta).operaciones) {
    const clave = `${op.activo}-${op.timeframe}`
    const g = grupos.get(clave) ?? []
    g.push(op)
    grupos.set(clave, g)
  }
  const out: Record<string, number | null> = {}
  for (const [clave, ops] of grupos) {
    const v = calcular(ops, [], opcionesMetricas(params)).profit_factor
    out[clave] = typeof v === 'number' && Number.isFinite(v) ? v : null
  }
  return out
}

function umbral(criterios: Yaml, grupo: string, clave: string): number {
  const v = ((criterios[grupo] ?? {}) as Yaml)[clave]
  if (typeof v !== 'number') throw new Error(`criteria.yaml: falta ${grupo}.${clave}`)
  return v
}

/** Orden fijo de las combinaciones: activos del diseño, luego no vistos; dentro, 1d y 4h. */
function ordenar(pares: readonly string[]): string[] {
  const orden = [...ACTIVOS_DISENO, ...ACTIVOS_NO_VISTOS].flatMap((a) => TIMEFRAMES.map((tf) => `${a}-${tf}`))
  const pos = (p: string): number => (orden.includes(p) ? orden.indexOf(p) : orden.length)
  return [...pares].sort((a, b) => pos(a) - pos(b) || (a < b ? -1 : a > b ? 1 : 0))
}

const vacias = (): Vivas => ({ E1: [], E2: [], E3: [], E4: [], E5: [] })

/**
 * Vivas tras el diseño (S8 · C7): la corrida de `veto` elegida de cada estrategia sale `aprobada` (fila con `periodo`
 * `veto`, que RF-11 juzga con `diseno.*`) y tiene ≥ `diseno.activos_pf_1_min` activos con alguna combinación de PF ≥
 * `decision.activo_pf_min` (RN-28); combinaciones vivas = las de PF ≥ `decision.activo_pf_min` (RN-30).
 */
export function vivasTrasDiseno(d: DepsElecciones): Vivas {
  const out = vacias()
  for (const x of evaluarDiseno(d)) if (x.pasa) out[x.estrategia] = x.vivas
  return out
}

/** Lo que el diseño decidió de una estrategia: por qué pasó o por qué no (S8 · RN-28 · RN-30). */
interface JuicioDiseno {
  estrategia: Estrategia
  codigo: string
  /** `false` si la corrida de veto elegida no dejó `metrics.json` en `results/`. */
  hayCorrida: boolean
  clasificacion: string | null
  /** Los motivos que dio RF-11; vacío si no hubo corrida que clasificar. */
  motivo: readonly string[]
  /** Operaciones de la corrida de veto elegida, y el mínimo que pide el diseño (`diseno.operaciones_min`). */
  operaciones: number | null
  operacionesMin: number
  /**
   * `true` cuando la corrida no llegó al mínimo de operaciones: el resultado no dice que la estrategia falle,
   * dice que no hay con qué juzgarla. No cambia los estados de RN-30, solo cómo se lee el rechazo.
   */
  muestraInsuficiente: boolean
  vivas: string[]
  activos: number
  activosMin: number
  pfMin: number
  pasa: boolean
  /**
   * `true` cuando el diseño la descartó pero la declaración `excepciones.puerta_abierta` de `criteria.yaml` (RN-44) la
   * deja seguir: sus combinaciones con PF ≥ `decision.activo_pf_min` van a robustez, no vistos, portafolio y prueba, y
   * RN-29 es el único juez. Nunca cambia la clasificación del diseño, que queda a la vista en `clasificacion`.
   */
  puertaAbierta: boolean
}

/**
 * Juicio del diseño, estrategia por estrategia. Es lo que `vivasTrasDiseno` decide, con el motivo a la vista: sin
 * esto, una corrida donde nadie pasa solo deja en el log «ninguna combinación viva» y los números hay que ir a
 * buscarlos al almacén.
 */
export function evaluarDiseno(d: DepsElecciones): JuicioDiseno[] {
  const veto = vetoElegido(d.results)
  const pfMin = umbral(d.criterios, 'decision', 'activo_pf_min')
  const activosMin = umbral(d.criterios, 'diseno', 'activos_pf_1_min')
  const operacionesMin = umbral(d.criterios, 'diseno', 'operaciones_min')
  const abierta = puertaAbierta(d.criterios)
  return ESTRATEGIAS.map((e) => {
    const codigo = `veto-${minus(e)}-agrupado-agrupado-${veto[e] ? 'con' : 'sin'}`
    const base = { estrategia: e, codigo, activosMin, pfMin, operacionesMin, vivas: [] as string[], activos: 0, pasa: false, puertaAbierta: false }
    const m = metricsDe(d.results, codigo)
    if (m === null)
      return { ...base, hayCorrida: false, clasificacion: null, motivo: [], operaciones: null, muestraInsuficiente: false }
    const r = d.clasificar({ ...m, codigo, periodo: 'veto' }, d.criterios, { expectativaDisenoR: null })
    const operaciones = typeof m['operaciones'] === 'number' && Number.isFinite(m['operaciones']) ? m['operaciones'] : null
    const juicio = {
      ...base,
      hayCorrida: true,
      clasificacion: r.clasificacion,
      motivo: r.motivo,
      operaciones,
      muestraInsuficiente: r.clasificacion !== 'aprobada' && operaciones !== null && operaciones < operacionesMin,
    }
    // RN-44: la puerta abierta no aprueba el diseño; solo deja seguir a la estrategia declarada con sus combinaciones.
    const porPuerta = r.clasificacion !== 'aprobada' && abierta === e
    if (r.clasificacion !== 'aprobada' && !porPuerta) return juicio
    const porPar = pfPorCombinacion(join(d.results, codigo), { params: d.params })
    const vivas = ordenar(
      Object.entries(porPar)
        .filter(([, v]) => v !== null && v >= pfMin)
        .map(([par]) => par),
    )
    const activos = new Set(vivas.map((p) => p.slice(0, p.lastIndexOf('-')))).size
    return { ...juicio, vivas, activos, pasa: activos >= activosMin, puertaAbierta: porPuerta }
  })
}

/** El juicio del diseño en líneas para el log, una por estrategia, en el orden de `ESTRATEGIAS`. */
export function diagnosticoDiseno(d: DepsElecciones): string[] {
  return evaluarDiseno(d).map((x) => {
    const cabeza = `diseño: ${x.estrategia} (${x.codigo})`
    if (!x.hayCorrida) return `${cabeza}: sin corrida de veto en results/; no se pudo juzgar`
    const porque = x.motivo.length === 0 ? 'sin motivo anotado' : x.motivo.join('; ')
    const cola = `${x.activos} de ${x.activosMin} activos con PF ≥ ${x.pfMin} (combinaciones: ${x.vivas.length === 0 ? 'ninguna' : x.vivas.join(', ')})`
    if (x.puertaAbierta)
      return `${cabeza}: ${x.clasificacion} en el diseño (${porque}) — PUERTA ABIERTA (RN-44): sigue a robustez, no vistos, portafolio y prueba, ${x.pasa ? 'pasa' : 'no pasa'} con ${cola}`
    // Con muestra corta el rechazo no significa que la estrategia falle: significa que no hay con qué juzgarla.
    if (x.muestraInsuficiente)
      return `${cabeza}: NO COMPROBABLE — solo ${x.operaciones} operaciones de las ${x.operacionesMin} que pide el diseño; con esa muestra el rechazo no prueba que la estrategia falle, hay que revisar sus reglas. Lo que midió: ${porque}`
    if (x.clasificacion !== 'aprobada') return `${cabeza}: ${x.clasificacion} — ${porque}`
    return `${cabeza}: aprobada, ${x.pasa ? 'pasa' : 'no pasa'} con ${cola}`
  })
}

/** Vivas tras la robustez (S10 · C8 · RN-31): una combinación sigue si sus N corridas salen `aprobada`. */
export function vivasTrasRobustez(d: DepsElecciones, vivas: Readonly<Record<string, readonly string[]>>): Vivas {
  const n = umbral(d.criterios, 'robustez', 'variantes')
  const out = vacias()
  for (const e of ESTRATEGIAS) {
    out[e] = (vivas[e] ?? []).filter((par) => {
      let pasa = true
      for (let k = 1; k <= n; k++) {
        const codigo = `robustez-${minus(e)}-${par}-r${k}`
        const m = metricsDe(d.results, codigo)
        // Una corrida que falta no prueba nada: la combinación no pasa (lo conservador).
        if (m === null) return false
        const r = d.clasificar({ ...m, codigo, periodo: 'robustez' }, d.criterios, { expectativaDisenoR: null })
        if (r.clasificacion !== 'aprobada') pasa = false
      }
      return pasa
    })
  }
  return out
}

/** Códigos de las corridas `no_vistos` de una estrategia que hay en `results/`, en orden fijo. */
export function codigosNoVistos(results: string, e: Estrategia): string[] {
  if (!existsSync(results)) return []
  const prefijo = `no_vistos-${minus(e)}-`
  const nombres = readdirSync(results).filter((n) => n.startsWith(prefijo) && existsSync(join(results, n, 'metrics.json')))
  const orden = ACTIVOS_NO_VISTOS.flatMap((a) => TIMEFRAMES.map((tf) => `${prefijo}${a}-${tf}-`))
  const pos = (n: string): number => {
    const i = orden.findIndex((p) => n.startsWith(p))
    return i < 0 ? orden.length : i
  }
  return nombres.sort((a, b) => pos(a) - pos(b) || (a < b ? -1 : a > b ? 1 : 0))
}

/** Vivas tras los no vistos (S10 · C10): las métricas de `agrupar` de sus corridas salen `aprobada` («PF agrupado»). */
export function vivasTrasNoVistos(d: DepsElecciones, vivas: Readonly<Record<string, readonly string[]>>): Vivas {
  const out = vacias()
  for (const e of ESTRATEGIAS) {
    const actuales = vivas[e] ?? []
    if (actuales.length === 0) continue
    const codigos = codigosNoVistos(d.results, e)
    if (codigos.length === 0) continue
    const metricas = agrupar(codigos, d.results, { params: d.params })
    const r = d.clasificar(
      { ...metricas, codigo: `no_vistos-${minus(e)}-agrupado-agrupado`, estrategia_id: e, periodo: 'no_visto' },
      d.criterios,
      { expectativaDisenoR: null },
    )
    if (r.clasificacion === 'aprobada') out[e] = [...actuales]
  }
  return out
}
