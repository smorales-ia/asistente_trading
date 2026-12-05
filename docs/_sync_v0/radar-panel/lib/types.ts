export type Lado = 'largo' | 'corto'

export type EstadoSenal =
  | 'nueva'
  | 'notificada'
  | 'ejecutada'
  | 'ignorada'
  | 'rechazada'
  | 'vencida'
  | 'cancelada'

export type Validacion = { id: string; nombre: string; ok: boolean; detalle: string }

export type Senal = {
  id: string
  activo: string
  simbolo_oanda: string
  estrategia: string
  lado: Lado
  estado: EstadoSenal
  entrada: number
  stop: number
  objetivo: number
  pasos: number
  unidades: string
  riesgo_real_pct: number
  margen_pct: number
  atr: number
  validaciones: Validacion[]
  motivo_rechazo: string | null
  sesgo: {
    usd: 'sube' | 'baja' | 'neutral'
    tasas: 'suben' | 'bajan' | 'neutral'
    riesgo: 'on' | 'off'
  } | null
  explicacion: string[] | null
  parametros_version: number
  vence_en: string
  creado_en: string
}

export type EstadoPosicion = 'abierta' | 'breakeven' | 'reducida' | 'cerrada'

export type Posicion = {
  id: string
  senal_id: string
  activo: string
  lado: Lado
  estado: EstadoPosicion
  entrada_real: number
  stop_inicial: number
  stop_actual: number
  objetivo: number
  pasos: number
  abierta_en: string
  dias: number
  r_flotante: number
  financiacion_r: number
  ultima_regla_guardian: 'ema50' | 't15' | 't25' | 'gap' | 'be' | 'ninguna'
  motivo_cierre: 'stop' | 'tp' | 'be' | 'trail' | 't15' | 't25' | 'ema50' | 'gap' | 'manual' | null
  r_real: number | null
  resultado_usd: number | null
  swap_usd: number | null
}

export type RiesgoAbierto = {
  riesgo_abierto_pct: number
  tope_pct: 3
  apalancamiento: number
  margen_libre_pct: number
}

export type ResultadoJournal = 'ejecutada' | 'ignorada' | 'rechazada' | 'vencida'

export type MotivoCierre = NonNullable<Posicion['motivo_cierre']>

export type RegistroJournal = {
  id: string
  fecha: string
  activo: string
  estrategia: string
  lado: Lado
  resultado: ResultadoJournal
  motivo: string
  motivo_cierre: MotivoCierre | null
  r_real: number | null
  costos_r: number | null
  dias: number | null
  resultado_usd: number | null
  dolar_observado: number
  resultado_clp: number | null
  /** Para ignoradas: el R que habría dado la señal si se hubiese ejecutado. */
  r_hipotetico: number | null
  /** Para salidas por regla dura: si el precio llegó después al objetivo. */
  habria_llegado_objetivo: boolean | null
  nota: string | null
}
