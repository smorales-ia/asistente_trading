// Métricas del mes (RF-34 · Spec §8.3 «Journal y métricas» · §6.3 `metricas_mensuales`): columnas que lee la pantalla,
// el mes elegido por la URL y las etiquetas. Funciones puras: las métricas y la propuesta de pausa las calcula la base
// (RF-28, RN-43); aquí no se recalcula nada. Columnas según RF-34 S6 (RF-28 aún no las fija).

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
