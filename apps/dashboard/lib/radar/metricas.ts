// Métricas del mes (RF-34 · Spec §8.3 «Journal y métricas» · §6.3 `metricas_mensuales`): columnas que lee la pantalla,
// el mes elegido por la URL y las etiquetas. Funciones puras: las métricas, el estado de la caída y la propuesta de pausa
// los calcula la base (RF-28, RN-46); aquí no se recalcula nada. `textoCaida` y `textoPropuesta` solo eligen el texto del
// estado que dejó la base, con las palabras del informe de RF-28 (Spec §4.6 RF-34 P1 y RF-29 P1: «caída»).
import { numero, porcentaje, SIN_DATO } from '../formato'

export const COLUMNAS_METRICAS = [
  'combinacion_id',
  'mes',
  'operaciones',
  'profit_factor',
  'drawdown_max_pct',
  'expectativa_r',
  'acierto_pct',
  'ignoradas_ganadoras',
  'salidas_regla_dura_al_objetivo',
  'propuesta_pausa',
  'motivo_pausa',
  'operaciones_cerradas_total',
  'estado_caida',
  'drawdown_diseno_pct',
  'umbral_caida_pct',
  'empates_sin_resolver',
] as const

export interface FilaMetricas {
  combinacion_id: string
  mes: string
  operaciones: number | null
  profit_factor: number | null
  drawdown_max_pct: number | null
  expectativa_r: number | null
  acierto_pct: number | null
  ignoradas_ganadoras: number | null
  salidas_regla_dura_al_objetivo: number | null
  propuesta_pausa: boolean | null
  motivo_pausa: string | null
  operaciones_cerradas_total: number | null
  /** `sin_datos` (0 cerradas), `insuficiente` (1 a 4) o `medida` (RN-46). */
  estado_caida: string | null
  drawdown_diseno_pct: number | null
  umbral_caida_pct: number | null
  empates_sin_resolver: number | null
}

/** La caída acumulada con su estado (RN-46): nunca una cifra con `sin_datos` ni con `insuficiente`. */
export function textoCaida(fila: FilaMetricas): string {
  if (fila.estado_caida === 'sin_datos') return 'sin datos'
  if (fila.estado_caida === 'insuficiente') return 'insuficiente'
  return porcentaje(fila.drawdown_max_pct)
}

/** La propuesta de pausa de la fila tal como la dejó la base, o por qué no hay (RN-46, textos del informe de RF-28). */
export function textoPropuesta(fila: FilaMetricas): string {
  if (fila.propuesta_pausa === true) return fila.motivo_pausa ? `Pausa propuesta: ${fila.motivo_pausa}` : 'Pausa propuesta'
  const sin = 'Sin propuesta de pausa'
  if (fila.estado_caida === 'sin_datos') return `${sin}: caída sin datos`
  if (fila.estado_caida === 'insuficiente') {
    const n = fila.operaciones_cerradas_total
    if (typeof n !== 'number' || !Number.isFinite(n)) return `${sin}: caída insuficiente`
    return `${sin}: caída insuficiente (${numero(n)} ${n === 1 ? 'operación cerrada' : 'operaciones cerradas'})`
  }
  if (fila.estado_caida === 'medida' && (fila.drawdown_diseno_pct === null || fila.drawdown_diseno_pct === undefined)) {
    return `${sin}: falta la corrida de diseño de referencia`
  }
  return sin
}

/** Cota inferior de un conteo contrafactual (Spec §4.6 RF-28 P4): «al menos N»; sin dato, «—». */
export function cotaInferior(n: number | null | undefined): string {
  return typeof n === 'number' && Number.isFinite(n) ? `al menos ${numero(n)}` : SIN_DATO
}

export interface CombinacionMetricas {
  id?: string
  estrategia_id: string
  activo_id: string
  timeframe: string
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

/** `AAAA-MM` de la URL → `AAAA-MM-01` (el `mes` de la vista); cualquier otra cosa, `null`. */
export function mesValido(mes: string | string[] | undefined): string | null {
  const v = Array.isArray(mes) ? mes[0] : mes
  if (typeof v !== 'string') return null
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(v)
  return m ? `${m[1]}-${m[2]}-01` : null
}

/** El mes pedido si es válido; si no, el primero de la lista (vienen del más nuevo al más viejo). */
export function mesElegido(meses: readonly string[], mes: string | string[] | undefined): string {
  return mesValido(mes) ?? meses[0] ?? ''
}

/** «noviembre de 2026» de un `AAAA-MM-DD`, sin pasar por zona horaria (es un dato solo fecha, RNF-07). */
export function etiquetaMes(mes: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(mes)
  const nombre = m ? MESES[Number(m[2]) - 1] : undefined
  return m && nombre ? `${nombre} de ${m[1]}` : mes
}

/** «E5 · xauusd · 1d» con los id de `combinaciones` (S7). */
export function etiquetaCombinacion(c: CombinacionMetricas): string {
  return `${c.estrategia_id} · ${c.activo_id} · ${c.timeframe}`
}
