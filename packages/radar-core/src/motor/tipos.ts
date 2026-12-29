// Tipos del motor de simulación (RF-05 · RF-06 · RF-07 · Spec §3.3). TypeScript puro, sin dependencias (RT-01):
// lo importan el backtest y, en la Tanda 2, el radar (Spec §1.5 regla 2: lo que se opera es lo que se probó).
// Las fechas son ISO-8601 en UTC (`2025-03-04T21:00:00Z`); los porcentajes van como número (1 = 1 %).
import type { PoliticaRevision } from './escalera.ts'
import type { VarianteGestion } from './gestion.ts'

export type Direccion = 'largo' | 'corto'
export type Estrategia = 'E1' | 'E2' | 'E3' | 'E4' | 'E5'
/** Clase del instrumento (RN-12 · RN-14 · RN-16). */
export type Clase = 'indice' | 'oro' | 'plata' | 'forex' | 'cripto'
/** Dirección frente al USD de una posición (RN-04 · S11): `contra` suma, `favor` resta, `null` no cuenta. */
export type DireccionUsd = 'contra' | 'favor' | null

/** Vela cerrada. `tiempoCierreUtc` = cierre de la vela; `cierreDiario` = esta vela cierra la sesión diaria. */
export interface Vela {
  tiempoCierreUtc: string
  open: number
  high: number
  low: number
  close: number
  cierreDiario: boolean
}

/** Señal ya decidida por una estrategia (la forma de RF-09). `nivel` = precio de la orden stop de entrada. */
export interface Senal {
  estrategia: Estrategia
  /** Índice de la vela de señal dentro de las velas del activo. */
  indice: number
  tiempoCierreUtc: string
  direccion: Direccion
  nivel: number
  stop: number
  objetivo: number
  /** E1 y E2: `true` (RN-11); E3: `false`. */
  salidaEma50: boolean
  /** E3: 15 velas sin objetivo → cerrar (RN-22); E1 y E2: `null`. */
  salidaMaxVelas: number | null
}

/** Costo por lado (medio spread + slippage, RN-15): `pt` y `usd` en unidades de precio, `pips` = valor × 0,0001, `pct` del precio. */
export interface Costo {
  valor: number
  unidad: 'pt' | 'usd' | 'pips' | 'pct'
}

export interface Instrumento {
  id: string
  clase: Clase
  permiteCorto: boolean
  /** USD por unidad de precio y por paso del broker (RN-03). */
  valorPorPaso: number
  costo: Costo
  /** Tasas de financiación en % anual (RN-16); positiva = se paga, negativa = abono. */
  tasaLargo: number
  tasaCorto: number
  /** Margen exigido en % del nocional. */
  margenPct: number
  /** Clústeres por dirección (RN-04 · S9). */
  clusters: { largo: string[]; corto: string[] }
  usd: { largo: DireccionUsd; corto: DireccionUsd }
}

/** Evento macro de `events/*.csv` (RN-13): fecha UTC `AAAA-MM-DD` sin hora. */
export interface EventoMacro {
  fechaUtc: string
  evento: string
}

/** Salida de una operación con los valores de Spec §7.5; `t15v` = 15 velas de E3 (RN-22 · S17). */
export type ExitReason = 'stop' | 'tp' | 'be' | 'trail' | 't15' | 't25' | 'ema50' | 't15v'
/** Motivo de salida de `gestionarPosicion` (RF-06) más el de las 15 velas de E3 que resuelve `simular`. */
export type MotivoSalida = 'stop' | 'objetivo' | 'be' | 'trail' | 'tiempo_dia_15' | 'tiempo_dia_25' | 'ema50' | 'tiempo_15_velas'

/** Saltada por tamaño (RN-03): no es ejecutable. */
export type MotivoSaltada = 'riesgo_fuera_de_rango' | 'margen'
/** Rechazada: la señal no llega a orden, o la orden no llega a llenarse. */
export type MotivoRechazo =
  | 'orden_vencida'
  | 'posicion_abierta'
  | 'sin_corto'
  | 'max_posiciones'
  | `cluster_${string}`
  | 'riesgo_abierto'
  | 'riesgo_usd'
  | 'nocional'
  | 'margen_portafolio'
  | 'escalera_revision'
  | 'escalera_sin_entradas_mes'
  | 'pausa_semana'
  | 'semana_menos_3'
  | 'tope_diario'
  | 'tope_semanal'
  // RF-07
  | 'viernes'
  | 'veto_macro'
  | 'fin_de_semana_riesgo'

export interface Operacion {
  activo: string
  llenado: string
  salida: string
  precioLlenado: number
  precioSalida: number
  exit_reason: ExitReason
  motivo: MotivoSalida
  pasos: number
  /** Neto de costos y financiación. */
  resultado_usd: number
  costos_usd: number
  /** Positiva = se pagó; negativa = abono. */
  financiacion_usd: number
  /** 1R en USD: pasos × |nivel − stop| × valorPorPaso (S5). */
  riesgo_usd: number
  r_neto: number
}

/** Posición sin salida al acabar las velas (S18): no se cierra a la fuerza. */
export interface Abierta {
  activo: string
  llenado: string
  precioLlenado: number
  pasos: number
  riesgo_usd: number
}

export interface Saltada {
  activo: string
  tiempoCierreUtc: string
  motivo: MotivoSaltada
}

export interface Rechazada {
  activo: string
  /** La vela donde se decidió: la de la señal, o la siguiente si la orden vence o cae en viernes. */
  tiempoCierreUtc: string
  motivo: MotivoRechazo
}

export interface ActivoSimulado {
  instrumento: Instrumento
  velas: readonly Vela[]
  /** Recibe solo las velas cerradas hasta la que se decide (sin mirar el futuro, Spec §5.8). */
  senal: (velasCerradas: readonly Vela[]) => Senal | null
  /** Series alineadas con `velas` (RF-06): sin `ema50` no hay salida EMA50; el trailing exige `atr14`. */
  ema50?: readonly (number | null)[]
  atr14?: readonly number[]
}

export interface ConfigSimulacion {
  capitalInicial: number
  activos: readonly ActivoSimulado[]
  /** Variante de gestión de RN-09 (RF-06); por defecto `sin_be`. */
  varianteGestion?: VarianteGestion
  /**
   * Qué hace la escalera al caer en revisión por drawdown de 10 % (RN-02). Por defecto `detener`, que es lo que
   * corresponde en vivo: el sistema se queda ahí hasta que Sergio revise. El backtest pide `reanudar` para no
   * apagarse el día que toca −10 % (ADR-008).
   */
  alRevisar?: PoliticaRevision
  // RF-07: obligatorias, sin valor por defecto en el motor (salen de params.yaml).
  vetoMacro: boolean
  eventosMacro: readonly EventoMacro[]
  horasPreviasVeto: number
  riesgoMaxFinDeSemanaPct: number
}

export interface ResultadoSimulacion {
  operaciones: Operacion[]
  abiertas: Abierta[]
  saltadas: Saltada[]
  rechazadas: Rechazada[]
}

// ── Calendario UTC compartido por el motor (aritmética de fechas sin la hora del sistema, RNF-02) ──

const MS_DIA = 86_400_000

/** Días desde 1970-01-01 de la fecha UTC de un instante ISO. */
export function diaUtc(iso: string): number {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) throw new Error(`fecha inválida: «${iso}»`)
  return Math.floor(ms / MS_DIA)
}

/** Día de la semana de un número de día UTC: 0 = domingo … 6 = sábado (1970-01-01 fue jueves). */
export function diaSemana(dia: number): number {
  return (((dia + 4) % 7) + 7) % 7
}

/** Lunes de la semana (lunes a domingo UTC) de un número de día. */
export function lunesDe(dia: number): number {
  return dia - ((diaSemana(dia) + 6) % 7)
}

/** Primer día del mes calendario UTC siguiente al de `dia`. */
export function primerDiaMesSiguiente(dia: number): number {
  const ms = dia * MS_DIA
  const fecha = new Date(ms)
  return Math.floor(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, 1) / MS_DIA)
}
