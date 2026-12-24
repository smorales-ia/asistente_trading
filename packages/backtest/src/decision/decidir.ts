// Decisión por combinación (RF-16 · Spec §5.5 RN-28 a RN-31): función pura que, sobre las corridas de `backtests` del
// pre-registro vigente (ya clasificadas por la base, RF-11), decide `activa` o `descartada` para cada combinación
// estrategia + activo + timeframe que tiene corrida `prueba`, y calcula la Puerta 1 (RN-30). No lee ni escribe nada:
// la orden `decidir` (aplicar.ts) junta las filas y guarda el resultado con la RPC `decidir_combinacion`.
// Reglas (spec S2–S4). Faltar un dato no aprueba; la combinación es `activa` solo si se cumplen todas:
//   R1 la fila `diseno` (E, A, T) tiene PF ≥ decision.activo_pf_min;
//   R2 E cumple R1 en ≥ diseno.activos_pf_1_min activos distintos;
//   R3 la fila agrupada `veto` elegida (mayor PF; con empate la de veto_macro true) está `aprobada`, salvo para la
//      estrategia con puerta abierta pre-registrada (`excepciones.puerta_abierta`, RN-44), cuyo motivo lo dice;
//   R4 hay robustez.variantes filas `robustez` (E, A, T) y todas están `aprobada`;
//   R5 E tiene al menos una fila `no_visto`;
//   R6 la fila `prueba` AGRUPADA de E (activo_id null) está `aprobada` (RN-29 juzga las operaciones agrupadas por
//      estrategia, v1.2.7); las filas `prueba` por combinación solo dicen qué combinaciones se deciden (S1) e informan
//      el PF por activo, no se juzgan solas.
// El motivo de una descartada son las partes que fallan, en el orden R1…R6, unidas con « · ».

import { puertaAbierta } from '../excepciones.ts'

export interface FilaDecision {
  id: string
  codigo: string
  estrategia_id: string
  /** `null` = corrida agrupada. */
  activo_id: string | null
  timeframe: string | null
  periodo: string
  variante: string
  profit_factor: number | null
  clasificacion: string | null
  metrics: Record<string, unknown> | null
}

export type Decision = 'activa' | 'descartada'

export interface DecisionCombinacion {
  estrategia_id: string
  activo_id: string
  timeframe: string
  decision: Decision
  motivo: string
}

export interface EstrategiaActiva {
  estrategia_id: string
  activos_activos: string[]
}

export interface ResultadoDecision {
  decisiones: DecisionCombinacion[]
  puerta1: boolean
  estrategias: EstrategiaActiva[]
}

export const MOTIVO_ACTIVA = 'criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados'
/** RN-44: activa por la puerta abierta; el diseño agrupado descartado queda dicho en el motivo. */
export const MOTIVO_ACTIVA_PUERTA_ABIERTA =
  'criterios pre-registrados: robustez, no vistos y fuera de muestra aprobados; diseño agrupado descartado, admitido por la puerta abierta pre-registrada (RN-44)'
const SEPARADOR = ' · '

const comparar = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** Número de `criteria.yaml` en la ruta `seccion.clave`; lanza si falta (no se decide sin el criterio). */
function criterio(criterios: Readonly<Record<string, unknown>>, seccion: string, clave: string): number {
  const s = criterios[seccion]
  const v = s !== null && typeof s === 'object' ? (s as Record<string, unknown>)[clave] : undefined
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`criteria.yaml: falta el número ${seccion}.${clave}`)
  return v
}

const pf = (f: FilaDecision): number => (typeof f.profit_factor === 'number' && Number.isFinite(f.profit_factor) ? f.profit_factor : Number.NEGATIVE_INFINITY)

export function decidirCombinaciones(filas: readonly FilaDecision[], criterios: Readonly<Record<string, unknown>>): ResultadoDecision {
  const pfMin = criterio(criterios, 'decision', 'activo_pf_min')
  const activosMin = criterio(criterios, 'diseno', 'activos_pf_1_min')
  const variantes = criterio(criterios, 'robustez', 'variantes')
  const puertaMin = criterio(criterios, 'decision', 'puerta1_activos_min')
  const abierta = puertaAbierta(criterios)

  const de = (e: string, periodo: string): FilaDecision[] => filas.filter((f) => f.estrategia_id === e && f.periodo === periodo)
  const deCombinacion = (e: string, a: string, t: string, periodo: string): FilaDecision[] =>
    de(e, periodo).filter((f) => f.activo_id === a && f.timeframe === t)

  // Combinaciones con corrida `prueba` (S1): solo esas se deciden.
  const claves = new Map<string, { e: string; a: string; t: string }>()
  for (const f of filas)
    if (f.periodo === 'prueba' && f.activo_id !== null && f.timeframe !== null)
      claves.set(`${f.estrategia_id}\u0000${f.activo_id}\u0000${f.timeframe}`, { e: f.estrategia_id, a: f.activo_id, t: f.timeframe })

  const decisiones: DecisionCombinacion[] = []
  for (const { e, a, t } of claves.values()) {
    const partes: string[] = []
    let porPuerta = false

    // R1
    const diseno = deCombinacion(e, a, t, 'diseno')
    if (diseno.length === 0) partes.push('diseño: sin corrida')
    else {
      const peor = diseno.reduce((m, f) => (pf(f) < pf(m) ? f : m))
      if (!(pf(peor) >= pfMin)) partes.push(`diseño: PF ${String(peor.profit_factor)}, umbral >= ${String(pfMin)}`)
    }

    // R2
    const activosOk = new Set(de(e, 'diseno').filter((f) => f.activo_id !== null && pf(f) >= pfMin).map((f) => f.activo_id))
    if (activosOk.size < activosMin)
      partes.push(`diseño: ${activosOk.size} activos con PF >= ${String(pfMin)}, umbral >= ${String(activosMin)}`)

    // R3
    const vetos = de(e, 'veto').filter((f) => f.activo_id === null)
    if (vetos.length === 0) partes.push('diseño agrupado: sin corrida')
    else {
      const elegida = vetos.reduce((m, f) => {
        if (pf(f) > pf(m)) return f
        if (pf(f) === pf(m) && f.metrics?.['veto_macro'] === true && m.metrics?.['veto_macro'] !== true) return f
        return m
      })
      if (elegida.clasificacion !== 'aprobada') {
        if (abierta === e) porPuerta = true
        else partes.push(`diseño agrupado: ${elegida.clasificacion ?? 'sin clasificación'}`)
      }
    }

    // R4
    const robustez = deCombinacion(e, a, t, 'robustez')
    const aprobadas = robustez.filter((f) => f.clasificacion === 'aprobada').length
    if (robustez.length !== variantes || aprobadas !== variantes)
      partes.push(`robustez: ${aprobadas} de ${String(variantes)} variantes aprobadas`)

    // R5
    if (de(e, 'no_visto').length === 0) partes.push('no vistos: sin corrida')

    // R6
    const pruebaAgrupada = de(e, 'prueba').filter((f) => f.activo_id === null)
    if (pruebaAgrupada.length === 0) partes.push('fuera de muestra agrupado: sin corrida')
    else if (!pruebaAgrupada.every((f) => f.clasificacion === 'aprobada')) partes.push('fuera de muestra agrupado: descartada')

    decisiones.push(
      partes.length === 0
        ? { estrategia_id: e, activo_id: a, timeframe: t, decision: 'activa', motivo: porPuerta ? MOTIVO_ACTIVA_PUERTA_ABIERTA : MOTIVO_ACTIVA }
        : { estrategia_id: e, activo_id: a, timeframe: t, decision: 'descartada', motivo: partes.join(SEPARADOR) },
    )
  }
  decisiones.sort((x, y) => comparar(x.estrategia_id, y.estrategia_id) || comparar(x.activo_id, y.activo_id) || comparar(x.timeframe, y.timeframe))

  // Puerta 1 (RN-30): al menos una estrategia activa en ≥ puerta1_activos_min activos distintos.
  const porEstrategia = new Map<string, Set<string>>()
  for (const d of decisiones) {
    if (d.decision !== 'activa') continue
    const s = porEstrategia.get(d.estrategia_id) ?? new Set<string>()
    s.add(d.activo_id)
    porEstrategia.set(d.estrategia_id, s)
  }
  const estrategias = [...porEstrategia.entries()]
    .sort(([x], [y]) => comparar(x, y))
    .map(([estrategia_id, s]) => ({ estrategia_id, activos_activos: [...s].sort(comparar) }))
  const puerta1 = estrategias.some((x) => x.activos_activos.length >= puertaMin)
  return { decisiones, puerta1, estrategias }
}
