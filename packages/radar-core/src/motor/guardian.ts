// Guardián en vivo con las reglas duras (RF-24 · RN-09 · RN-10 · RN-11 · RN-32). Funciones puras, sin reloj ni azar
// (RNF-02). Evalúa una posición real al cierre de su última vela con el mismo orden y las mismas constantes que
// `gestionarPosicion` del backtest (`DIA_MAX` → `DIA_SIN_1R` sin +1R → EMA50 → BE): lo que se avisa es lo que se backtesteó
// (Spec §1.5 reglas 2 y 8). Solo propone; mover el stop o cerrar lo hace Sergio en el broker (Spec §1.5 regla 4).
// No evalúa el stop ejecutado con gap: lo registra `cerrar_posicion()` con el precio real (spec RF-24 S6).
// Tanda 3 (Spec §4.6 RF-24 P3, P4 y P6): el BE es el precio exacto de `precioBreakEven` con los costos y el swap del
// activo, igual que `simular.ts`; la financiación estimada sale de `financiacionUsd`; con trailing propone el stop de
// `gestionarPosicion` (cierre − 2 × ATR, solo a favor); en 4h (`sinSeriesDiarias`) no evalúa la EMA50 ni el trailing.
import { costoPorLadoPrecio } from './costos.ts'
import { financiacionUsd } from './financiacion.ts'
import { ATR_TRAILING, DIA_MAX, DIA_SIN_1R, precioBreakEven, type VarianteGestion } from './gestion.ts'
import { type Clase, type Costo, diaSemana, diaUtc, type Direccion, type Estrategia } from './tipos.ts'

/** Vela cerrada que ve el guardián: la del Pine (RF-30) con su EMA50. `ts` = cierre en UTC. */
export interface VelaGuardian {
  ts: string
  high: number
  low: number
  close: number
  /** Sin valor, la regla EMA50 no corre en esa vela (igual que `gestionarPosicion`). */
  ema50: number | null
  /** ATR(14) de la vela; lo necesita solo el trailing (`trailing_2atr_tras_1r`). */
  atr14?: number | null
}

/** Costos del activo y de la posición para el BE exacto y la financiación estimada (Spec §4.6 RF-24 P3). */
export interface CostosGuardian {
  clase: Clase
  /** Costo por lado (`activos.spread_costo` con su unidad). */
  costo: Costo
  /** Tasa anual del lado de la posición (`tasa_largo` o `tasa_corto`, RN-16 · RN-17). */
  tasaPct: number
  pasos: number
  valorPorPaso: number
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
  /** Sin costos no hay BE exacto (lanza si hace falta) y la financiación es `null`. */
  costos?: CostosGuardian | null
  /** `true` en 4h: sin EMA50 ni ATR diarios, no evalúa la regla EMA50 ni el trailing (Spec §4.6 RF-24 P6). */
  sinSeriesDiarias?: boolean
}

export type ReglaGuardian = 't25' | 't15' | 'ema50' | 'be' | 'ninguna'
/** `mover_stop_trail` = propuesta del trailing; va con `regla = 'be'` (spec RF-24 S3). */
export type AccionGuardian = 'cerrar' | 'mover_stop_be' | 'mover_stop_trail' | 'ninguna'

export interface ResultadoGuardian {
  regla: ReglaGuardian
  accion: AccionGuardian
  /** Días calendario UTC entre `velas[0]` y la última vela. */
  dias: number
  tocado1R: boolean
  /** R al cierre de la última vela, sin costos. */
  rFlotante: number
  /** Stop que propone el aviso (el BE exacto o el del trailing); `null` si no propone mover el stop. */
  stopPropuesto: number | null
  /** Financiación estimada en USD desde `velas[0]` hasta la última vela; `null` sin costos. */
  financiacionUsd: number | null
  /** La misma financiación en R (÷ 1R × pasos × valor por paso); `null` sin costos. */
  financiacionR: number | null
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

  // `ts` de la primera vela que tocó +1R / +1,5R: el BE se fija con el swap hasta ahí, como `gestionarPosicion`.
  let toque1R: string | null = null
  let toque15R: string | null = null
  for (const v of e.velas) {
    const extremo = s === 1 ? v.high : v.low
    if (toque1R === null && s * (extremo - (e.entrada + s * R)) >= 0) toque1R = v.ts
    if (toque15R === null && s * (extremo - (e.entrada + s * 1.5 * R)) >= 0) toque15R = v.ts
  }
  const tocado1R = toque1R !== null

  const dias = diaUtc(ultima.ts) - diaUtc(primera.ts)
  const rFlotante = (s * (ultima.close - e.entrada)) / R
  const k = e.costos ?? null
  // Financiación estimada como `simular.ts`: nocional = pasos × valor por paso × entrada, desde `velas[0]` (spec S6).
  const finUsd =
    k === null
      ? null
      : financiacionUsd({
          clase: k.clase,
          nocional: k.pasos * k.valorPorPaso * e.entrada,
          tasaPct: k.tasaPct,
          llenadoUtc: primera.ts,
          salidaUtc: ultima.ts,
        })
  const finR = k === null || finUsd === null ? null : finUsd / (R * k.pasos * k.valorPorPaso)
  const con = (regla: ReglaGuardian, accion: AccionGuardian, stopPropuesto: number | null = null): ResultadoGuardian => ({
    regla,
    accion,
    dias,
    tocado1R,
    rFlotante,
    stopPropuesto,
    financiacionUsd: finUsd,
    financiacionR: finR,
  })
  const diarias = e.sinSeriesDiarias !== true

  if (dias >= DIA_MAX) return con('t25', 'cerrar')
  if (dias >= DIA_SIN_1R && !tocado1R) return con('t15', 'cerrar')
  const ema = ultima.ema50
  if (diarias && ESTRATEGIAS_EMA50.includes(e.estrategia) && ema !== null && Number.isFinite(ema) && s * (ultima.close - ema) < 0) {
    return con('ema50', 'cerrar')
  }
  // BE exacto de la variante aprobada (RN-09): entrada + costos ida y vuelta + swap acumulado hasta la vela del toque,
  // como `gestionarPosicion` (beHecho fija el BE una vez). Se avisa solo si el stop sigue del lado de la pérdida.
  const toqueBe = e.variante === 'be_1r' ? toque1R : e.variante === 'be_1_5r' ? toque15R : null
  if (toqueBe !== null) {
    if (k === null || finUsd === null) throw new Error('evaluarGuardian: el BE exacto necesita los costos del activo')
    const costoIdaVuelta = 2 * costoPorLadoPrecio(k.costo, e.entrada)
    const swapUsd = financiacionUsd({
      clase: k.clase,
      nocional: k.pasos * k.valorPorPaso * e.entrada,
      tasaPct: k.tasaPct,
      llenadoUtc: primera.ts,
      salidaUtc: toqueBe,
    })
    const swap = swapUsd / (k.pasos * k.valorPorPaso)
    const be = precioBreakEven(e.direccion, e.entrada, costoIdaVuelta, swap)
    if (s * (be - e.stopActual) > 0) return con('be', 'mover_stop_be', be)
    return con('ninguna', 'ninguna')
  }
  // Trailing de `gestionarPosicion`: cierre − signo × 2 × ATR tras +1R, solo a favor (RN-23).
  if (diarias && e.variante === 'trailing_2atr_tras_1r' && tocado1R) {
    const atr = ultima.atr14
    if (atr === null || atr === undefined || !Number.isFinite(atr)) {
      throw new Error('evaluarGuardian: el trailing necesita atr14 en la última vela')
    }
    const propuesta = ultima.close - s * ATR_TRAILING * atr
    if (s * (propuesta - e.stopActual) > 0) return con('be', 'mover_stop_trail', propuesta)
  }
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
