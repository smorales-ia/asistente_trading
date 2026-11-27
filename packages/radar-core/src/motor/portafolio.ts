// Límites del portafolio (RF-05 · RN-04 · RN-14) y el 2 % de fin de semana en CFD (RF-07 · RN-12). Se comprueban al
// colocar la orden; las órdenes colocadas y aún no llenadas cuentan como posiciones con su riesgo planificado (S10).
// Orden de las comprobaciones (S11): sin_corto, max_posiciones, cluster_<nombre>, riesgo_abierto, riesgo_usd, nocional,
// margen_portafolio y, con `riesgoMaxFinDeSemanaPct`, fin_de_semana_riesgo (RF-07 S8).
import type { Direccion, Instrumento, MotivoRechazo } from './tipos.ts'
import { cabeEnFinDeSemana, riesgoAbiertoCfd } from './vetos.ts'

export const LIMITES_PORTAFOLIO = {
  maxPosiciones: 3,
  riesgoAbiertoMaxPct: 3,
  /** La nueva cuenta con max(1 %, su riesgo real) en riesgo abierto y en USD (RN-04 «+ 1 %», S10). */
  riesgoNuevaMinPct: 1,
  riesgoNetoUsdMaxPct: 2,
  margenUsadoMaxPct: 30,
  nocionalMaxX: 3,
} as const
/** Orden en que se nombra el clúster cuando la nueva comparte más de uno (S9). */
export const ORDEN_CLUSTERS = ['risk_on', 'anti_usd'] as const
const EPS = 1e-9

export interface PosicionPortafolio {
  instrumento: Instrumento
  direccion: Direccion
  /** % del capital con el stop actual (BE = 0) en las abiertas; el riesgo real en la nueva. */
  riesgoPct: number
  nocional: number
}

export interface EntradaPortafolio {
  capital: number
  posiciones: readonly PosicionPortafolio[]
  nueva: PosicionPortafolio
  /** Sin él no se comprueba el 2 % de RF-07. */
  riesgoMaxFinDeSemanaPct?: number
}

export type ResultadoPortafolio = { ok: true } | { ok: false; motivo: MotivoRechazo }

/** BTC solo largos (RN-14): un corto en un instrumento sin `permiteCorto` no se opera. */
export function permiteDireccion(instrumento: Instrumento, direccion: Direccion): boolean {
  return direccion === 'largo' || instrumento.permiteCorto
}

function ordenCluster(nombre: string): number {
  const i = (ORDEN_CLUSTERS as readonly string[]).indexOf(nombre)
  return i === -1 ? ORDEN_CLUSTERS.length : i
}

const signoUsd = (p: PosicionPortafolio): number => {
  const d = p.instrumento.usd[p.direccion]
  return d === 'contra' ? 1 : d === 'favor' ? -1 : 0
}

export function evaluarPortafolio(e: EntradaPortafolio): ResultadoPortafolio {
  const { capital, posiciones, nueva } = e
  const L = LIMITES_PORTAFOLIO
  if (!permiteDireccion(nueva.instrumento, nueva.direccion)) return { ok: false, motivo: 'sin_corto' }
  if (posiciones.length >= L.maxPosiciones) return { ok: false, motivo: 'max_posiciones' }

  const clusters = [...nueva.instrumento.clusters[nueva.direccion]].sort(
    (a, b) => ordenCluster(a) - ordenCluster(b) || (a < b ? -1 : a > b ? 1 : 0),
  )
  for (const c of clusters) {
    const choca = posiciones.some((p) => p.direccion === nueva.direccion && p.instrumento.clusters[p.direccion].includes(c))
    if (choca) return { ok: false, motivo: `cluster_${c}` }
  }

  const riesgoNueva = Math.max(L.riesgoNuevaMinPct, nueva.riesgoPct)
  const abierto = posiciones.reduce((s, p) => s + Math.max(0, p.riesgoPct), 0)
  if (abierto + riesgoNueva > L.riesgoAbiertoMaxPct + EPS) return { ok: false, motivo: 'riesgo_abierto' }

  const signoNueva = signoUsd(nueva)
  if (signoNueva !== 0) {
    const neto = posiciones.reduce((s, p) => s + signoUsd(p) * Math.max(0, p.riesgoPct), 0) + signoNueva * riesgoNueva
    if (Math.abs(neto) > L.riesgoNetoUsdMaxPct + EPS) return { ok: false, motivo: 'riesgo_usd' }
  }

  const todas = [...posiciones, nueva]
  const nocional = todas.reduce((s, p) => s + Math.abs(p.nocional), 0)
  if (nocional > L.nocionalMaxX * capital + EPS) return { ok: false, motivo: 'nocional' }
  const margen = todas.reduce((s, p) => s + (Math.abs(p.nocional) * p.instrumento.margenPct) / 100, 0)
  if (margen > (L.margenUsadoMaxPct / 100) * capital + EPS) return { ok: false, motivo: 'margen_portafolio' }

  if (e.riesgoMaxFinDeSemanaPct !== undefined) {
    const cfd = riesgoAbiertoCfd(posiciones.map((p) => ({ clase: p.instrumento.clase, riesgoPct: p.riesgoPct })))
    if (!cabeEnFinDeSemana(cfd, nueva.riesgoPct, nueva.instrumento.clase, e.riesgoMaxFinDeSemanaPct))
      return { ok: false, motivo: 'fin_de_semana_riesgo' }
  }
  return { ok: true }
}
