// Llenados y recorrido intravela (RF-05 · RN-06 · RN-32 · RN-08). Recorrido declarado O→H→L→C en cuatro tramos:
//   0 = el open mismo (gap desde el cierre anterior) · 1 = O→H · 2 = H→L · 3 = L→C
// Cada orden se ejecuta en el primer tramo que cruza su nivel. Con gap al open: la entrada y el stop salen al open
// (R real, RN-32); el objetivo sale a su nivel (supuesto S3, conservador). El precio es continuo entre tramos: si un
// tramo empieza ya pasado un nivel, ese nivel se cruzó al final del tramo anterior y sale a su nivel.
import type { Direccion } from './tipos.ts'

export type Tramo = 0 | 1 | 2 | 3

/** Lo que fills necesita de una vela (sirve a `Vela` de tipos.ts y a la vela de `gestion.ts`). */
export interface VelaOhlc {
  open: number
  high: number
  low: number
  close: number
}

export interface Llenado {
  precio: number
  tramo: Tramo
}

export interface SalidaIntravela {
  precio: number
  motivo: 'stop' | 'objetivo'
  tramo: Tramo
}

function tramo(v: VelaOhlc, t: Tramo): [number, number] {
  if (t === 0) return [v.open, v.open]
  if (t === 1) return [v.open, v.high]
  if (t === 2) return [v.high, v.low]
  return [v.low, v.close]
}

/**
 * Orden stop de entrada (buy-stop en largo, sell-stop en corto), válida solo durante `vela` (la siguiente a la de
 * señal). Llena al nivel, o al open si el open ya pasó el nivel (tramo 0). Sin toque: `null` (la orden vence).
 */
export function llenarOrdenStop(direccion: Direccion, nivel: number, vela: VelaOhlc): Llenado | null {
  for (const t of [0, 1, 2, 3] as const) {
    const [a, b] = tramo(vela, t)
    if (direccion === 'largo' ? Math.max(a, b) >= nivel : Math.min(a, b) <= nivel) {
      return t === 0 ? { precio: vela.open, tramo: 0 } : { precio: nivel, tramo: t }
    }
  }
  return null
}

/**
 * Primer tramo, desde `desdeTramo` inclusive, que cruza el stop o el objetivo de una posición abierta. Tras un
 * llenado en el tramo t se mira desde t + 1. Sin toque: `null`.
 */
export function resolverSalida(
  direccion: Direccion,
  stop: number,
  objetivo: number,
  vela: VelaOhlc,
  desdeTramo: Tramo,
): SalidaIntravela | null {
  const largo = direccion === 'largo'
  for (let t = desdeTramo; t <= 3; t++) {
    const tr = t as Tramo
    const [a, b] = tramo(vela, tr)
    const bajo = Math.min(a, b)
    const alto = Math.max(a, b)
    const tocaStop = largo ? bajo <= stop : alto >= stop
    const tocaObjetivo = largo ? alto >= objetivo : bajo <= objetivo
    if (!tocaStop && !tocaObjetivo) continue
    let primero: 'stop' | 'objetivo'
    if (tocaStop && tocaObjetivo) {
      // El que se encuentra primero yendo de a hacia b (el que ya estaba pasado en a, si lo hay).
      const stopEnA = largo ? a <= stop : a >= stop
      const objetivoEnA = largo ? a >= objetivo : a <= objetivo
      if (stopEnA) primero = 'stop'
      else if (objetivoEnA) primero = 'objetivo'
      else primero = (b > a) === largo ? 'objetivo' : 'stop'
    } else primero = tocaStop ? 'stop' : 'objetivo'
    if (primero === 'stop') return { precio: tr === 0 ? vela.open : stop, motivo: 'stop', tramo: tr }
    return { precio: objetivo, motivo: 'objetivo', tramo: tr }
  }
  return null
}
