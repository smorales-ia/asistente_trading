// Costos por operación (RF-05 · RN-15): medio spread + slippage por instrumento, el valor alto del rango (dato del
// instrumento). Se cobran por lado, en la entrada y en la salida (supuesto S4, conservador).
import type { Costo } from './tipos.ts'

/** Costo de un lado en unidades de precio: `pt` y `usd` = el valor; `pips` = valor × 0,0001; `pct` = valor % del precio. */
export function costoPorLadoPrecio(costo: Costo, precio: number): number {
  if (!Number.isFinite(costo.valor) || costo.valor < 0) throw new Error(`costo inválido: ${costo.valor} ${costo.unidad}`)
  switch (costo.unidad) {
    case 'pt':
    case 'usd':
      return costo.valor
    case 'pips':
      return costo.valor * 0.0001
    case 'pct':
      return (costo.valor / 100) * Math.abs(precio)
  }
}

export interface CostoOperacion {
  costo: Costo
  valorPorPaso: number
  pasos: number
  precioEntrada: number
  precioSalida: number
}

/** Costo en USD de la operación: un lado en la entrada y otro en la salida. Nunca negativo. */
export function costoOperacionUsd(o: CostoOperacion): number {
  const porPrecio = costoPorLadoPrecio(o.costo, o.precioEntrada) + costoPorLadoPrecio(o.costo, o.precioSalida)
  return porPrecio * Math.abs(o.pasos) * Math.abs(o.valorPorPaso)
}
