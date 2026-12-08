// Tipos de la estadística de una corrida (RF-08 · RN-27 · Spec §6.2). TypeScript puro, sin dependencias (RT-01).
// Las fechas son ISO-8601 en UTC; los porcentajes van como número (1 = 1 %); `null` = cifra sin definición (S8).

/** Operación cerrada que entrega el motor (RF-05): sus campos son un subconjunto de `Operacion` de `motor/tipos.ts`. */
export interface OperacionCerrada {
  llenado: string
  salida: string
  /** Neto de costos y financiación, en USD de la cuenta. */
  resultado_usd: number
  r_neto: number
  costos_usd: number
  /** Positiva = se pagó; negativa = abono. */
  financiacion_usd: number
  /** 1R en USD. */
  riesgo_usd: number
}

/** Señal saltada o rechazada: solo se mira su motivo (RN-03). */
export interface SaltadaCorrida {
  motivo: string
}

/** Opciones obligatorias: sus valores vienen de `params.yaml` (RF-02); `radar-core` no lee archivos. */
export interface OpcionesMetricas {
  capital_inicial: number
  semilla: number
  remuestreos: number
}

/** Métricas de una corrida (RN-27): las columnas de `backtests` (Spec §6.2) y las que van a `metrics jsonb`. */
export interface Metricas {
  operaciones: number
  saltadas_por_tamano: number
  profit_factor: number | null
  retorno_neto_pct: number
  /** Magnitud positiva. */
  drawdown_max_pct: number
  acierto_pct: number | null
  ratio_promedio: number | null
  expectativa_r: number | null
  t_stat: number | null
  /** Con signo. */
  peor_anio_pct: number | null
  mayor_ganadora_pct: number | null
  racha_perdedora: number
  costo_promedio_r: number | null
  costo_promedio_r_spread: number | null
  costo_promedio_r_financiacion: number | null
  dias_promedio: number | null
  /** Magnitud positiva. */
  mc_dd_p95: number | null
  mc_pf_p5: number | null
  /** Año UTC de la salida (texto de 4 cifras) → retorno del año en %. */
  retorno_por_anio: Record<string, number>
}
