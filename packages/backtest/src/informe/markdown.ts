// Texto Markdown del informe por estrategia (RF-13 · Spec §3.3): solo cifras y la decisión, sin recomendaciones ni
// opiniones. Determinista (RNF-02): sin fecha ni hora del sistema; el orden de secciones, tablas y filas es fijo.
// Las filas llevan las claves de §6.2 (S8); lo que falta se escribe `null` y los números con `String(n)` (RF-11 S7).
import type { Evaluacion } from './criterios.ts'
import type { CorridaInforme, Datos, Grupo, Metricas } from './datos.ts'

/** Las 16 métricas de una corrida (RF-10 C15 · Spec §6.2), en su orden. */
export const CLAVES_METRICAS = [
  'operaciones', 'saltadas_por_tamano', 'profit_factor', 'retorno_neto_pct', 'drawdown_max_pct', 'acierto_pct',
  'ratio_promedio', 'expectativa_r', 't_stat', 'peor_anio_pct', 'mayor_ganadora_pct', 'racha_perdedora',
  'costo_promedio_r', 'dias_promedio', 'mc_dd_p95', 'mc_pf_p5',
] as const

const SIN_VALOR = '—'

function valor(v: unknown): string {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'number') return String(v)
  if (typeof v === 'string') return v
  if (typeof v === 'boolean') return String(v)
  return JSON.stringify(v)
}

function tabla(cabecera: readonly string[], filas: readonly (readonly string[])[]): string[] {
  return [
    `| ${cabecera.join(' | ')} |`,
    `| ${cabecera.map(() => '---').join(' | ')} |`,
    ...filas.map((f) => `| ${f.join(' | ')} |`),
  ]
}

const tablaMetricas = (m: Metricas | null): string[] =>
  tabla(['Métrica', 'Valor'], CLAVES_METRICAS.map((k) => [k, valor(m?.[k])]))

const corridaLinea = (c: CorridaInforme | null): string => `Corrida: ${c?.codigo ?? SIN_VALOR}`

function seccionGrupo(g: Grupo): string[] {
  return [
    ...tabla(['Corrida', 'Operaciones', 'PF'], g.corridas.map((c) => [c.codigo, valor(c.metrics['operaciones']), valor(c.metrics['profit_factor'])])),
    '',
    'Agrupado:',
    '',
    ...tablaMetricas(g.agrupado),
  ]
}

/** `params_hash` distintos de las corridas del informe, ordenados. */
function hashes(d: Datos): string {
  const corridas = [d.diseno, ...d.robustez, ...d.noVistos.corridas, d.portafolio, ...d.prueba.corridas]
  const unicos = new Set<string>()
  for (const c of corridas) {
    const h = c?.metrics['params_hash']
    if (typeof h === 'string' && h) unicos.add(h)
  }
  const lista = [...unicos].sort()
  return lista.length ? lista.join(', ') : SIN_VALOR
}

function porCombinacion(pf: Record<string, number | null> | null): string[][] {
  if (pf === null) return []
  return Object.entries(pf)
    .map(([par, v]) => {
      const i = par.lastIndexOf('-')
      return [par.slice(0, i), par.slice(i + 1), valor(v)]
    })
    .sort((a, b) => (a[0]! < b[0]! ? -1 : a[0]! > b[0]! ? 1 : a[1]! < b[1]! ? -1 : a[1]! > b[1]! ? 1 : 0))
}

/** Informe Markdown de una estrategia (C11–C13). */
export function escribirInforme(d: Datos, e: Evaluacion): string {
  const mc = [d.diseno, d.portafolio]
    .filter((c): c is CorridaInforme => c !== null)
    .map((c) => [c.codigo, valor(c.metrics['mc_dd_p95']), valor(c.metrics['mc_pf_p5'])])
  const lineas = [
    `# Informe ${d.estrategia}`,
    '',
    `params_hash: ${hashes(d)}`,
    '',
    '## Diseño agrupado (5 activos)',
    '',
    corridaLinea(d.diseno),
    '',
    ...tablaMetricas(d.diseno?.metrics ?? null),
    '',
    '## Por combinación (diseño)',
    '',
    'PF de las operaciones de cada combinación dentro de la corrida agrupada de diseño (con el veto elegido y el tope de posiciones). La decisión por combinación (RF-16, R1) mira la corrida `diseno` de cada combinación sola, que puede diferir.',
    '',
    ...tabla(['Activo', 'Timeframe', 'PF'], porCombinacion(d.pfPorCombinacion)),
    '',
    '## Robustez',
    '',
    ...tabla(['Corrida', 'PF', 'DD %'], d.robustez.map((c) => [c.codigo, valor(c.metrics['profit_factor']), valor(c.metrics['drawdown_max_pct'])])),
    '',
    '## No vistos',
    '',
    ...seccionGrupo(d.noVistos),
    '',
    '## Portafolio',
    '',
    corridaLinea(d.portafolio),
    '',
    ...tablaMetricas(d.portafolio?.metrics ?? null),
    '',
    '## Monte Carlo',
    '',
    ...tabla(['Corrida', 'DD P95 %', 'PF P5'], mc),
    '',
    '## Fuera de muestra',
    '',
    ...seccionGrupo(d.prueba),
    '',
    '## Criterios',
    '',
    ...tabla(
      ['Criterio', 'Corrida', 'Valor', 'Umbral', 'Cumple'],
      e.filas.map((f) => [f.ruta, f.corrida, valor(f.valor), f.umbral, f.cumple ? 'sí' : 'no']),
    ),
    '',
    '## Decisión',
    '',
    e.puertaAbierta === true ? `Decisión: ${e.decision} (diseño agrupado descartado, admitido por la puerta abierta pre-registrada, RN-44)` : `Decisión: ${e.decision}`,
    '',
  ]
  return lineas.join('\n')
}
