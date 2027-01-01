// Datos del informe por estrategia (RF-13 · RN-26 · Spec §3.3): lee los `metrics.json` de `results/*/` y arma las
// secciones de una estrategia. No recalcula ninguna corrida (S2): el veto elegido sale de la regla de RF-10
// (`vetoElegido`) y el PF por combinación y las métricas agrupadas, de las funciones de `matriz/`, inyectables.
//   - diseño agrupado = la corrida `veto` con el veto elegido (RF-10 C5);
//   - robustez, no vistos, portafolio y fuera de muestra = sus corridas, ordenadas por `codigo`;
//   - no vistos y fuera de muestra, además, sus métricas agrupadas: si el bloque trae su propia corrida AGRUPADA
//     (`<bloque>-<e>-agrupado-agrupado-*`, el fuera de muestra desde v1.2.7 · RN-29 · ADR-014) se usan las de esa corrida,
//     que es la que juzga la base; si no, `agrupar` sobre las corridas (no vistos). Sumar la agrupada con las corridas por
//     combinación contaba las mismas operaciones dos veces (informe E5 del 24-dic-2026: 100 en vez de 50). `null` sin corridas.
// Síncrono y determinista: las carpetas se leen en orden fijo.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { vetoElegido } from '../matriz/elecciones.ts'
import type { Estrategia } from 'radar-core'

export type Metricas = Record<string, unknown>

export interface CorridaInforme {
  codigo: string
  metrics: Metricas
}

export interface Grupo {
  corridas: CorridaInforme[]
  agrupado: Metricas | null
}

export interface Datos {
  estrategia: Estrategia
  diseno: CorridaInforme | null
  pfPorCombinacion: Record<string, number | null> | null
  robustez: CorridaInforme[]
  noVistos: Grupo
  portafolio: CorridaInforme | null
  prueba: Grupo
}

/** Métricas de las operaciones juntas de varias corridas (RF-10, `agrupar` de `matriz/`). */
export type FnAgrupar = (codigos: readonly string[], results: string) => Metricas | null
/** PF de cada combinación `<activo>-<tf>` de una corrida (RF-10, `pfPorCombinacion` de `matriz/`). */
export type FnPfPorCombinacion = (carpeta: string) => Record<string, number | null>

export interface OpcionesDatos {
  results: string
  estrategia: Estrategia
  agrupar: FnAgrupar
  pfPorCombinacion: FnPfPorCombinacion
}

const porCodigo = (a: CorridaInforme, b: CorridaInforme): number => (a.codigo < b.codigo ? -1 : a.codigo > b.codigo ? 1 : 0)

/** Todas las corridas de `results/` (carpetas con `metrics.json`), ordenadas por `codigo`. */
export function leerCorridas(results: string): CorridaInforme[] {
  if (!existsSync(results)) return []
  const out: CorridaInforme[] = []
  for (const nombre of readdirSync(results).sort()) {
    const carpeta = join(results, nombre)
    const ruta = join(carpeta, 'metrics.json')
    if (!statSync(carpeta).isDirectory() || !existsSync(ruta)) continue
    const metrics: unknown = JSON.parse(readFileSync(ruta, 'utf8'))
    if (metrics !== null && typeof metrics === 'object' && !Array.isArray(metrics)) out.push({ codigo: nombre, metrics: metrics as Metricas })
  }
  return out.sort(porCodigo)
}

/** Reúne las secciones del informe de `estrategia` (C3, C4). */
export function reunirDatos(opciones: OpcionesDatos): Datos {
  const { results, estrategia } = opciones
  const propias = leerCorridas(results).filter((c) => c.metrics['estrategia_id'] === estrategia)
  const delPeriodo = (periodo: string): CorridaInforme[] => propias.filter((c) => c.metrics['periodo'] === periodo)

  const codigoDiseno = `veto-${estrategia.toLowerCase()}-agrupado-agrupado-${vetoElegido(results)[estrategia] ? 'con' : 'sin'}`
  const diseno = delPeriodo('veto').find((c) => c.codigo === codigoDiseno) ?? null
  const pfPorCombinacion = diseno === null ? null : opciones.pfPorCombinacion(join(results, diseno.codigo))

  const grupo = (periodo: string): Grupo => {
    const corridas = delPeriodo(periodo)
    const propia = corridas.find((c) => /-agrupado-agrupado-/.test(c.codigo))
    const agrupado = corridas.length === 0 ? null : propia !== undefined ? propia.metrics : opciones.agrupar(corridas.map((c) => c.codigo), results)
    return { corridas, agrupado }
  }

  return {
    estrategia,
    diseno,
    pfPorCombinacion,
    robustez: delPeriodo('robustez'),
    noVistos: grupo('no_visto'),
    portafolio: delPeriodo('portafolio')[0] ?? null,
    prueba: grupo('prueba'),
  }
}
