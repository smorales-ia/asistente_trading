// Guardián en vivo con las reglas duras (RF-24 · RN-09 · RN-10 · RN-11 · RN-32). Funciones puras, sin reloj ni azar
// (RNF-02). Evalúa una posición real al cierre de su última vela con el mismo orden y las mismas constantes que
// `gestionarPosicion` del backtest (`DIA_MAX` → `DIA_SIN_1R` sin +1R → EMA50 → BE): lo que se avisa es lo que se backtesteó
// (Spec §1.5 reglas 2 y 8). Solo propone; mover el stop o cerrar lo hace Sergio en el broker (Spec §1.5 regla 4).
// No evalúa el stop ejecutado con gap: lo registra `cerrar_posicion()` con el precio real (spec RF-24 S6).
import { DIA_MAX, DIA_SIN_1R, type VarianteGestion } from './gestion.ts'
import { diaSemana, diaUtc, type Direccion, type Estrategia } from './tipos.ts'

/** Vela cerrada que ve el guardián: la del Pine (RF-30) con su EMA50. `ts` = cierre en UTC. */
export interface VelaGuardian {
  ts: string
  high: number
  low: number
  close: number
  /** Sin valor, la regla EMA50 no corre en esa vela (igual que `gestionarPosicion`). */
  ema50: number | null
}

export interface EntradaGuardian {
  variante: VarianteGestion
  estrategia: Estrategia
  direccion: Direccion
  /** Precio real de llenado. */
  entrada: number
  stopInicial: number
  /** Stop vigente en el broker. */
  stopActual: number
  /** Desde la primera vela que cierra después del llenado (`velas[0]`); se evalúa la última. */
  velas: readonly VelaGuardian[]
}

export type ReglaGuardian = 't25' | 't15' | 'ema50' | 'be' | 'ninguna'
export type AccionGuardian = 'cerrar' | 'mover_stop_be' | 'ninguna'

export interface ResultadoGuardian {
  regla: ReglaGuardian
  accion: AccionGuardian
  /** Días calendario UTC entre `velas[0]` y la última vela. */
  dias: number
  tocado1R: boolean
  /** R al cierre de la última vela, sin costos. */
  rFlotante: number
}

/** Días de mercado de un activo (`activos.horario_mercado`, spec RF-24 S4): 1 = lunes … 7 = domingo (ISO). */
export interface HorarioMercado {
  dias: readonly number[]
  feriados?: readonly string[]
}

/** EMA50 solo en E1, E2 y E5 (RN-11 · RN-32). */
const ESTRATEGIAS_EMA50: readonly Estrategia[] = ['E1', 'E2', 'E5']
const DIAS_POR_DEFECTO: readonly number[] = [1, 2, 3, 4, 5]
const FECHA = /^\d{4}-\d{2}-\d{2}$/

export function evaluarGuardian(e: EntradaGuardian): ResultadoGuardian {
  const s = e.direccion === 'largo' ? 1 : -1
  const R = Math.abs(e.entrada - e.stopInicial)
  if (!(R > 0)) throw new Error('evaluarGuardian: la distancia de 1R debe ser positiva')
  const primera = e.velas[0]
  const ultima = e.velas[e.velas.length - 1]
  if (primera === undefined || ultima === undefined) throw new Error('evaluarGuardian: sin velas desde el llenado')

  let tocado1R = false
  let tocado15R = false
  for (const v of e.velas) {
    const extremo = s === 1 ? v.high : v.low
    if (s * (extremo - (e.entrada + s * R)) >= 0) tocado1R = true
    if (s * (extremo - (e.entrada + s * 1.5 * R)) >= 0) tocado15R = true
  }

  const dias = diaUtc(ultima.ts) - diaUtc(primera.ts)
  const rFlotante = (s * (ultima.close - e.entrada)) / R
  const con = (regla: ReglaGuardian, accion: AccionGuardian): ResultadoGuardian => ({ regla, accion, dias, tocado1R, rFlotante })

  if (dias >= DIA_MAX) return con('t25', 'cerrar')
  if (dias >= DIA_SIN_1R && !tocado1R) return con('t15', 'cerrar')
  const ema = ultima.ema50
  if (ESTRATEGIAS_EMA50.includes(e.estrategia) && ema !== null && Number.isFinite(ema) && s * (ultima.close - ema) < 0) {
    return con('ema50', 'cerrar')
  }
  // BE de la variante aprobada (RN-09), solo si el stop sigue del lado de la pérdida (spec RF-24 S7).
  const pideBe = (e.variante === 'be_1r' && tocado1R) || (e.variante === 'be_1_5r' && tocado15R)
  if (pideBe && s * (e.entrada - e.stopActual) > 0) return con('be', 'mover_stop_be')
  return con('ninguna', 'ninguna')
}

/** ¿Abre el mercado del activo en la fecha `AAAA-MM-DD`? Con `null`, de lunes a viernes. Lanza si el horario está mal formado. */
export function mercadoAbierto(fecha: string, horario: HorarioMercado | null): boolean {
  if (!FECHA.test(fecha)) throw new Error(`mercadoAbierto: fecha inválida «${fecha}»`)
  if (horario !== null && (typeof horario !== 'object' || Array.isArray(horario))) throw new Error('mercadoAbierto: horario_mercado mal formado')
  const dias = horario === null ? DIAS_POR_DEFECTO : horario.dias
  const feriados = horario === null ? [] : (horario.feriados ?? [])
  if (!Array.isArray(dias) || !dias.every((d) => Number.isInteger(d) && d >= 1 && d <= 7)) {
    throw new Error('mercadoAbierto: horario_mercado.dias debe ser una lista de 1 a 7')
  }
  if (!Array.isArray(feriados) || !feriados.every((f) => typeof f === 'string' && FECHA.test(f))) {
    throw new Error('mercadoAbierto: horario_mercado.feriados debe ser una lista de fechas AAAA-MM-DD')
  }
  if (feriados.includes(fecha)) return false
  const dow = diaSemana(diaUtc(`${fecha}T00:00:00Z`))
  return dias.includes(dow === 0 ? 7 : dow)
}
