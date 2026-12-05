// Clasificación de una corrida del backtest (RF-11 · RN-28 · RN-29 · RN-30 · Spec §5.5 · §6.2). TypeScript puro, sin
// dependencias (RT-01). Cada fila se juzga con sus propias métricas y con los criterios del grupo de su `periodo` (S1);
// lo que exige mirar varias filas a la vez (agrupar activos, desplome de robustez, Puerta 1) es de la decisión (RF-16).
// La misma regla, con el mismo texto de motivo, vive en Postgres: `clasificar_backtest()` de 0004_backtests.sql.
// Un valor o un umbral que falta (`null`) no cumple (S2). Solo `aprobada` o `descartada`: no hay «observación» (RN-30).

export type Clasificacion = 'aprobada' | 'descartada'

/** Lo que devuelve la clasificación: `motivo` vacío ⇔ `aprobada`. */
export interface ResultadoClasificacion {
  clasificacion: Clasificacion
  motivo: string[]
}

/** Contexto de una fila de `prueba` (RN-29): la expectativa de su diseño, o `null` si no hay ninguna (S6). */
export interface ContextoClasificacion {
  expectativaDisenoR: number | null
}

type Umbral = number | null

/** El objeto completo de `criteria.yaml` (RF-02 C7). Solo se leen las claves de abajo; las demás se ignoran. */
export interface Criterios {
  diseno: {
    operaciones_min: Umbral
    profit_factor_min: Umbral
    t_stat_min: Umbral
    expectativa_r_min: Umbral
    expectativa_r_min_larga: Umbral
    duracion_larga_dias: Umbral
    mc_dd_p95_max_pct: Umbral
    mc_pf_p5_min: Umbral
    peor_anio_min_pct: Umbral
    mayor_ganadora_max_pct: Umbral
    [clave: string]: unknown
  }
  robustez: { pf_mayor_que: Umbral; dd_menor_que_pct: Umbral; [clave: string]: unknown }
  no_vistos: { pf_min: Umbral; [clave: string]: unknown }
  prueba: {
    operaciones_min: Umbral
    profit_factor_min: Umbral
    dd_max_pct: Umbral
    expectativa_r_min: Umbral
    expectativa_fraccion_diseno_min: Umbral
    neto_positivo: boolean | null
    [clave: string]: unknown
  }
  [clave: string]: unknown
}

/** Una fila de `backtests` (Spec §6.2): `periodo` y las métricas de RN-27. Lo demás (identidad) no se juzga. */
export interface FilaClasificable {
  periodo: string
  operaciones?: number | null
  profit_factor?: number | null
  t_stat?: number | null
  expectativa_r?: number | null
  dias_promedio?: number | null
  mc_dd_p95?: number | null
  mc_pf_p5?: number | null
  peor_anio_pct?: number | null
  mayor_ganadora_pct?: number | null
  drawdown_max_pct?: number | null
  retorno_neto_pct?: number | null
  [clave: string]: unknown
}

type Operador = '>=' | '<=' | '>' | '<'

/** Periodos que se juzgan con los criterios `diseno.*` de RN-28 (S1). */
const PERIODOS_DISENO = new Set(['diseno', 'gestion', 'veto', 'sesgo', 'portafolio'])

const numero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const texto = (v: number | null): string => (v === null ? 'null' : String(v))

function cumple(valor: number | null, op: Operador, umbral: number | null): boolean {
  if (valor === null || umbral === null) return false
  if (op === '>=') return valor >= umbral
  if (op === '<=') return valor <= umbral
  if (op === '>') return valor > umbral
  return valor < umbral
}

/** Formato único del motivo, igual en SQL: `<ruta>: valor <v>, umbral <op> <u>`. */
function evaluar(motivos: string[], ruta: string, valor: unknown, op: Operador, umbral: unknown): void {
  const v = numero(valor)
  const u = numero(umbral)
  if (!cumple(v, op, u)) motivos.push(`${ruta}: valor ${texto(v)}, umbral ${op} ${texto(u)}`)
}

function grupo(criterios: Criterios, nombre: string): Record<string, unknown> {
  const g = criterios[nombre]
  return g !== null && typeof g === 'object' ? (g as Record<string, unknown>) : {}
}

function juzgarDiseno(fila: FilaClasificable, criterios: Criterios, motivos: string[]): void {
  const c = grupo(criterios, 'diseno')
  evaluar(motivos, 'diseno.operaciones_min', fila.operaciones, '>=', c['operaciones_min'])
  evaluar(motivos, 'diseno.profit_factor_min', fila.profit_factor, '>=', c['profit_factor_min'])
  evaluar(motivos, 'diseno.t_stat_min', fila.t_stat, '>=', c['t_stat_min'])
  // RN-28: ≥ 0,35R si la duración media supera 10 días; una duración (o un límite) que falta exige la larga (S3).
  const dias = numero(fila.dias_promedio)
  const limite = numero(c['duracion_larga_dias'])
  const larga = dias === null || limite === null || dias > limite
  if (larga) evaluar(motivos, 'diseno.expectativa_r_min_larga', fila.expectativa_r, '>=', c['expectativa_r_min_larga'])
  else evaluar(motivos, 'diseno.expectativa_r_min', fila.expectativa_r, '>=', c['expectativa_r_min'])
  evaluar(motivos, 'diseno.mc_dd_p95_max_pct', fila.mc_dd_p95, '<=', c['mc_dd_p95_max_pct'])
  evaluar(motivos, 'diseno.mc_pf_p5_min', fila.mc_pf_p5, '>=', c['mc_pf_p5_min'])
  evaluar(motivos, 'diseno.peor_anio_min_pct', fila.peor_anio_pct, '>=', c['peor_anio_min_pct'])
  evaluar(motivos, 'diseno.mayor_ganadora_max_pct', fila.mayor_ganadora_pct, '<=', c['mayor_ganadora_max_pct'])
}

function juzgarPrueba(fila: FilaClasificable, criterios: Criterios, contexto: ContextoClasificacion, motivos: string[]): void {
  const c = grupo(criterios, 'prueba')
  evaluar(motivos, 'prueba.operaciones_min', fila.operaciones, '>=', c['operaciones_min'])
  evaluar(motivos, 'prueba.profit_factor_min', fila.profit_factor, '>=', c['profit_factor_min'])
  evaluar(motivos, 'prueba.dd_max_pct', fila.drawdown_max_pct, '<=', c['dd_max_pct'])
  // RN-29: expectativa ≥ mínimo y no menor a la mitad de la del diseño; sin diseño previo el umbral falta y no
  // cumple (S6). Como en `diseno`, la expectativa da un solo motivo (C7): si no llega al mínimo, la fracción ya no se
  // informa (la fila queda `descartada` igual).
  const antes = motivos.length
  evaluar(motivos, 'prueba.expectativa_r_min', fila.expectativa_r, '>=', c['expectativa_r_min'])
  if (motivos.length === antes) {
    const fraccion = numero(c['expectativa_fraccion_diseno_min'])
    const disenoR = numero(contexto.expectativaDisenoR)
    const umbralFraccion = fraccion === null || disenoR === null ? null : fraccion * disenoR
    evaluar(motivos, 'prueba.expectativa_fraccion_diseno_min', fila.expectativa_r, '>=', umbralFraccion)
  }
  // RN-29: neto positivo. `false` no exige nada; un valor que falta no cumple (S2).
  const neto = c['neto_positivo']
  if (neto === true) evaluar(motivos, 'prueba.neto_positivo', fila.retorno_neto_pct, '>', 0)
  else if (neto !== false) evaluar(motivos, 'prueba.neto_positivo', fila.retorno_neto_pct, '>', null)
}

/** Clasifica una fila con los criterios de su `periodo` (RF-11 C1–C9). Pura y determinista. */
export function clasificarBacktest(
  fila: FilaClasificable,
  criterios: Criterios,
  contexto: ContextoClasificacion,
): ResultadoClasificacion {
  const motivos: string[] = []
  const periodo = fila.periodo
  if (PERIODOS_DISENO.has(periodo)) juzgarDiseno(fila, criterios, motivos)
  else if (periodo === 'robustez') {
    const c = grupo(criterios, 'robustez')
    evaluar(motivos, 'robustez.pf_mayor_que', fila.profit_factor, '>', c['pf_mayor_que'])
    evaluar(motivos, 'robustez.dd_menor_que_pct', fila.drawdown_max_pct, '<', c['dd_menor_que_pct'])
  } else if (periodo === 'no_visto') {
    evaluar(motivos, 'no_vistos.pf_min', fila.profit_factor, '>=', grupo(criterios, 'no_vistos')['pf_min'])
  } else if (periodo === 'prueba') juzgarPrueba(fila, criterios, contexto, motivos)
  else motivos.push(`periodo ${String(periodo)}: sin criterios pre-registrados`)
  return { clasificacion: motivos.length === 0 ? 'aprobada' : 'descartada', motivo: motivos }
}
