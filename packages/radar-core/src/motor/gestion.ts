// Gestión de una posición abierta como variante declarada (RF-06 · RN-09 · RN-10 · RN-11 · RN-32). Función pura y sin
// mirar el futuro: la salida y `stops[0..k]` dependen solo de `velas[0..k]` (Spec §5.8). `velas[0]` es la del llenado.
// El toque de stop y objetivo dentro de la vela lo resuelve `fills.ts` (O→H→L→C) desde `velas[1]`; las reglas de cierre
// (tiempo, EMA50, BE, trailing) corren al cierre de cada vela con `cierreDiario` (S3), en el orden de la spec.
import { resolverSalida } from './fills.ts'
import { diaUtc, type Direccion, type Estrategia } from './tipos.ts'

export const VARIANTES_GESTION = ['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r'] as const
export type VarianteGestion = (typeof VARIANTES_GESTION)[number]

export const DIA_SIN_1R = 15
export const DIA_MAX = 25
export const ATR_TRAILING = 2

export interface VelaGestion {
  /** Cierre de la vela en UTC. */
  ts: string
  open: number
  high: number
  low: number
  close: number
  /** Por defecto `true`. */
  cierreDiario?: boolean
}

export interface EntradaGestion {
  variante: VarianteGestion
  estrategia: Estrategia
  direccion: Direccion
  /** Precio de llenado. */
  entrada: number
  stopInicial: number
  objetivo: number
  /** Distancia de 1R; si falta, |entrada − stopInicial|. */
  distanciaR?: number
  velas: readonly VelaGestion[]
  ema50: readonly (number | null)[]
  atr14: readonly number[]
  /** Financiación acumulada si saliera en cada vela, en unidades de precio (positivo = se paga). */
  swapAcumuladoPrecio: readonly number[]
  costoIdaVueltaPrecio: number
}

export type MotivoGestion = 'stop' | 'objetivo' | 'be' | 'trail' | 'tiempo_dia_15' | 'tiempo_dia_25' | 'ema50' | 'abierta'

export interface SalidaGestion {
  indiceSalida: number | null
  tsSalida: string | null
  precioSalida: number | null
  motivo: MotivoGestion
  rBruto: number | null
  /** `stops[i]` = stop vigente tras el cierre de `velas[i]` (el que rige en `velas[i+1]`). */
  stops: number[]
}

/** BE de RN-09: entrada + costos ida y vuelta + swap acumulado (corto: menos); nunca el precio exacto. */
export function precioBreakEven(direccion: Direccion, entrada: number, costoIdaVueltaPrecio: number, swapAcumuladoPrecio: number): number {
  const ajuste = costoIdaVueltaPrecio + swapAcumuladoPrecio
  return direccion === 'largo' ? entrada + ajuste : entrada - ajuste
}

export function gestionarPosicion(e: EntradaGestion): SalidaGestion {
  const s = e.direccion === 'largo' ? 1 : -1
  const R = e.distanciaR ?? Math.abs(e.entrada - e.stopInicial)
  if (!(R > 0)) throw new Error('gestionarPosicion: la distancia de 1R debe ser positiva')
  if (e.variante === 'trailing_2atr_tras_1r' && e.atr14.length < e.velas.length)
    throw new Error('gestionarPosicion: la variante trailing_2atr_tras_1r necesita la serie atr14 alineada con las velas')
  const primera = e.velas[0]
  const diaLlenado = primera === undefined ? 0 : diaUtc(primera.ts)

  const stops: number[] = []
  let stop = e.stopInicial
  let tipoStop: 'stop' | 'be' | 'trail' = 'stop'
  let tocado1R = false
  let tocado15R = false
  let beHecho = false

  const salir = (i: number, precio: number, motivo: MotivoGestion): SalidaGestion => ({
    indiceSalida: i,
    tsSalida: (e.velas[i] as VelaGestion).ts,
    precioSalida: precio,
    motivo,
    rBruto: (s * (precio - e.entrada)) / R,
    stops,
  })

  for (let i = 0; i < e.velas.length; i++) {
    const v = e.velas[i] as VelaGestion
    if (i >= 1) {
      const toque = resolverSalida(e.direccion, stop, e.objetivo, v, 0)
      if (toque) return salir(i, toque.precio, toque.motivo === 'objetivo' ? 'objetivo' : tipoStop)
    }
    const extremo = s === 1 ? v.high : v.low
    if (s * (extremo - (e.entrada + s * R)) >= 0) tocado1R = true
    if (s * (extremo - (e.entrada + s * 1.5 * R)) >= 0) tocado15R = true

    if (v.cierreDiario ?? true) {
      const dias = diaUtc(v.ts) - diaLlenado
      if (dias >= DIA_MAX) return salir(i, v.close, 'tiempo_dia_25')
      if (dias >= DIA_SIN_1R && !tocado1R) return salir(i, v.close, 'tiempo_dia_15')
      const ema = e.ema50[i]
      if (e.estrategia !== 'E3' && ema !== null && ema !== undefined && s * (v.close - ema) < 0) return salir(i, v.close, 'ema50')

      let propuesta = stop
      let tipo: 'stop' | 'be' | 'trail' = tipoStop
      if (!beHecho && ((e.variante === 'be_1r' && tocado1R) || (e.variante === 'be_1_5r' && tocado15R))) {
        beHecho = true
        propuesta = precioBreakEven(e.direccion, e.entrada, e.costoIdaVueltaPrecio, e.swapAcumuladoPrecio[i] ?? 0)
        tipo = 'be'
      } else if (e.variante === 'trailing_2atr_tras_1r' && tocado1R) {
        const atr = e.atr14[i]
        if (atr === undefined || !Number.isFinite(atr)) throw new Error(`gestionarPosicion: atr14 sin valor en la vela ${i}`)
        propuesta = v.close - s * ATR_TRAILING * atr
        tipo = 'trail'
      }
      // el stop solo se mueve a favor (RN-23)
      if (s * (propuesta - stop) > 0) {
        stop = propuesta
        tipoStop = tipo
      }
    }
    stops.push(stop)
  }
  return { indiceSalida: null, tsSalida: null, precioSalida: null, motivo: 'abierta', rBruto: null, stops }
}
