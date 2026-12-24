// Criterios y decisión por estrategia del informe (RF-13 · RN-28 · RN-29 · RN-30 · RN-31 · Spec §5.5). Función pura:
// cada criterio de `criteria.yaml` con su valor y su umbral, en el formato del motivo de RF-11
// (`<ruta>: valor <v>, umbral <op> <u>`, números con `String(n)`, `null` literal). Lo que falta no cumple (S3).
//   - Diseño (9 filas, RN-28) sobre el diseño agrupado; «activos con PF ≥ 1,0» cuenta los activos con al menos una
//     combinación de PF ≥ `decision.activo_pf_min` (S4).
//   - Robustez (3 filas por corrida, RN-28 y RN-31), no vistos (1 fila) y fuera de muestra (6 filas, RN-29), agrupados.
//   - Decisión (S5): `activa` si cumplen las 9 de diseño, al menos una combinación tiene sus `robustez.variantes`
//     corridas cumpliendo las 3 filas, cumple no vistos y cumplen las 6 de fuera de muestra; si no, `descartada`.
//     Puerta abierta (RN-44 · ADR-013): si `criteria.yaml` declara `excepciones.puerta_abierta.estrategia` igual a esta
//     estrategia, el diseño agrupado descartado no la detiene, como en `decidir` R3; `puertaAbierta` dice si se usó.
// Exportada para que la decisión por combinación de RF-16 la pueda reutilizar (P1).
import { puertaAbierta } from '../excepciones.ts'
import type { Datos, Metricas } from './datos.ts'

export type Decision = 'activa' | 'descartada'
type Operador = '>=' | '<=' | '>' | '<'

export interface FilaCriterio {
  ruta: string
  corrida: string
  valor: number | null
  umbral: string
  cumple: boolean
}

export interface Evaluacion {
  filas: FilaCriterio[]
  decision: Decision
  /** true si el diseño agrupado no cumplió y la estrategia siguió por la puerta abierta pre-registrada (RN-44). */
  puertaAbierta?: boolean
}

const SIN_CORRIDA = '—'
const NO_VISTOS = 'no_vistos agrupado'
const PRUEBA = 'prueba agrupado'

const numero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const texto = (v: number | null): string => (v === null ? 'null' : String(v))

function grupo(criterios: Record<string, unknown>, nombre: string): Record<string, unknown> {
  const g = criterios[nombre]
  return g !== null && typeof g === 'object' && !Array.isArray(g) ? (g as Record<string, unknown>) : {}
}

function fila(ruta: string, corrida: string, valor: unknown, op: Operador, umbral: unknown): FilaCriterio {
  const v = numero(valor)
  const u = numero(umbral)
  let cumple = false
  if (v !== null && u !== null) {
    if (op === '>=') cumple = v >= u
    else if (op === '<=') cumple = v <= u
    else if (op === '>') cumple = v > u
    else cumple = v < u
  }
  return { ruta, corrida, valor: v, umbral: `${op} ${texto(u)}`, cumple }
}

/** Activos con al menos una combinación `<activo>-<tf>` de PF ≥ `minimo`; `null` si no hay PF por combinación. */
function activosConPf(pf: Record<string, number | null> | null, minimo: number | null): number | null {
  if (pf === null || minimo === null) return null
  const activos = new Set<string>()
  for (const [par, v] of Object.entries(pf)) if (v !== null && Number.isFinite(v) && v >= minimo) activos.add(par.slice(0, par.lastIndexOf('-')))
  return activos.size
}

function filasDiseno(d: Datos, criterios: Record<string, unknown>): FilaCriterio[] {
  const c = grupo(criterios, 'diseno')
  const m: Metricas = d.diseno?.metrics ?? {}
  const corrida = d.diseno?.codigo ?? SIN_CORRIDA
  const activos = activosConPf(d.pfPorCombinacion, numero(grupo(criterios, 'decision')['activo_pf_min']))
  // RN-28: ≥ 0,35R si la duración media supera 10 días; una duración (o un límite) que falta exige la larga (RF-11).
  const dias = numero(m['dias_promedio'])
  const limite = numero(c['duracion_larga_dias'])
  const larga = dias === null || limite === null || dias > limite
  return [
    fila('diseno.operaciones_min', corrida, m['operaciones'], '>=', c['operaciones_min']),
    fila('diseno.activos_pf_1_min', corrida, activos, '>=', c['activos_pf_1_min']),
    fila('diseno.profit_factor_min', corrida, m['profit_factor'], '>=', c['profit_factor_min']),
    fila('diseno.t_stat_min', corrida, m['t_stat'], '>=', c['t_stat_min']),
    larga
      ? fila('diseno.expectativa_r_min_larga', corrida, m['expectativa_r'], '>=', c['expectativa_r_min_larga'])
      : fila('diseno.expectativa_r_min', corrida, m['expectativa_r'], '>=', c['expectativa_r_min']),
    fila('diseno.mc_dd_p95_max_pct', corrida, m['mc_dd_p95'], '<=', c['mc_dd_p95_max_pct']),
    fila('diseno.mc_pf_p5_min', corrida, m['mc_pf_p5'], '>=', c['mc_pf_p5_min']),
    fila('diseno.peor_anio_min_pct', corrida, m['peor_anio_pct'], '>=', c['peor_anio_min_pct']),
    fila('diseno.mayor_ganadora_max_pct', corrida, m['mayor_ganadora_pct'], '<=', c['mayor_ganadora_max_pct']),
  ]
}

function filasRobustez(corrida: string, m: Metricas, c: Record<string, unknown>): FilaCriterio[] {
  return [
    fila('robustez.pf_mayor_que', corrida, m['profit_factor'], '>', c['pf_mayor_que']),
    fila('robustez.dd_menor_que_pct', corrida, m['drawdown_max_pct'], '<', c['dd_menor_que_pct']),
    fila('robustez.pf_desplome', corrida, m['profit_factor'], '>=', c['pf_desplome']),
  ]
}

function filasPrueba(d: Datos, criterios: Record<string, unknown>): FilaCriterio[] {
  const c = grupo(criterios, 'prueba')
  const m: Metricas = d.prueba.agrupado ?? {}
  // RN-29: no menor a la mitad de la expectativa del diseño agrupado de la misma estrategia (S6).
  const fraccion = numero(c['expectativa_fraccion_diseno_min'])
  const disenoR = numero(d.diseno?.metrics['expectativa_r'])
  const umbralFraccion = fraccion === null || disenoR === null ? null : fraccion * disenoR
  const neto = c['neto_positivo']
  const filas = [
    fila('prueba.operaciones_min', PRUEBA, m['operaciones'], '>=', c['operaciones_min']),
    fila('prueba.profit_factor_min', PRUEBA, m['profit_factor'], '>=', c['profit_factor_min']),
    fila('prueba.dd_max_pct', PRUEBA, m['drawdown_max_pct'], '<=', c['dd_max_pct']),
    fila('prueba.expectativa_r_min', PRUEBA, m['expectativa_r'], '>=', c['expectativa_r_min']),
    fila('prueba.expectativa_fraccion_diseno_min', PRUEBA, m['expectativa_r'], '>=', umbralFraccion),
  ]
  // RN-29: neto positivo. `false` no exige nada; un valor que falta no cumple (como en RF-11).
  if (neto !== false) filas.push(fila('prueba.neto_positivo', PRUEBA, m['retorno_neto_pct'], '>', neto === true ? 0 : null))
  return filas
}

/** Filas de criterios y decisión por estrategia (C5–C10). Pura y determinista. */
export function evaluarEstrategia(d: Datos, criterios: Record<string, unknown>): Evaluacion {
  const diseno = filasDiseno(d, criterios)

  const cRob = grupo(criterios, 'robustez')
  const variantes = numero(cRob['variantes'])
  const robustez: FilaCriterio[] = []
  const porCombinacion = new Map<string, boolean[]>()
  for (const r of d.robustez) {
    const tres = filasRobustez(r.codigo, r.metrics, cRob)
    robustez.push(...tres)
    const par = `${String(r.metrics['activo_id'])}-${String(r.metrics['timeframe'])}`
    const lista = porCombinacion.get(par) ?? []
    lista.push(tres.every((f) => f.cumple))
    porCombinacion.set(par, lista)
  }
  if (d.robustez.length === 0) robustez.push(...filasRobustez(SIN_CORRIDA, {}, cRob))
  const robustezPasa =
    variantes !== null && [...porCombinacion.values()].some((lista) => lista.length >= variantes && lista.every(Boolean))

  const noVistos = fila('no_vistos.pf_min', NO_VISTOS, d.noVistos.agrupado?.['profit_factor'], '>=', grupo(criterios, 'no_vistos')['pf_min'])
  const prueba = filasPrueba(d, criterios)

  const disenoOk = diseno.every((f) => f.cumple)
  const porPuerta = !disenoOk && puertaAbierta(criterios) === d.estrategia
  const activa = (disenoOk || porPuerta) && robustezPasa && noVistos.cumple && prueba.every((f) => f.cumple)
  return { filas: [...diseno, ...robustez, noVistos, ...prueba], decision: activa ? 'activa' : 'descartada', puertaAbierta: porPuerta && activa }
}
