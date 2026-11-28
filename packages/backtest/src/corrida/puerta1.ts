// Resumen «Puerta 1» de la corrida automática (RF-18 · RN-30 · Spec §1.3): `results/puerta1.md`, el cuerpo del issue
// «Puerta 1» que abre `backtest-corrida.yml` con una mención a la cuenta que recibe.
//   - Lee `combinaciones` (la tabla que deja `decidir_combinacion`, RF-16) por la API REST.
//   - Por estrategia: cuántos activos del diseño tienen al menos una combinación `activa`, «de N» (N = activos de
//     `instruments.yaml` con `no_visto: false`), y la tabla de sus combinaciones con decisión y motivo.
//   - El umbral sale de `criteria.yaml` (`decision.puerta1_activos_min`); el resumen no da veredicto: confirmar la
//     Puerta 1 es de Sergio (RF-16). Solo cifras y decisiones, sin recomendaciones (RF-13).
//   - Enlace a la corrida de Actions y nombres de los `informe-*.md` del artefacto; nunca la URL del proyecto.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { leerConfiguracion } from '../config.ts'
import type { Resultado } from '../prereg.ts'
import { crearCliente, ErrorCorrida, fallo, leerFilas, type OpcionesCorrida } from './supabase.ts'

export const ARCHIVO_PUERTA1 = 'puerta1.md'
const RUTA_COMBINACIONES =
  '/rest/v1/combinaciones?select=estrategia_id,activo_id,timeframe,decision,motivo&order=estrategia_id,activo_id,timeframe'

export interface OpcionesPuerta1 extends Pick<OpcionesCorrida, 'raiz' | 'env' | 'fetch'> {
  /** Cuenta de GitHub que recibe la mención (sin `@`). */
  mencion: string
}

interface Combinacion {
  estrategia_id: string
  activo_id: string
  timeframe: string
  decision: string
  motivo: string
}

const esMapa = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)

/** Texto de una celda de tabla Markdown: sin saltos de línea ni barras que la rompan. */
const celda = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim()

interface Diseno {
  estrategias: string[]
  activos: string[]
  umbral: number
}

function leerDiseno(raiz: string): Diseno {
  const c = leerConfiguracion(join(raiz, 'config'))
  const estrategias = Object.keys(c.params)
    .filter((k) => /^e\d+$/.test(k))
    .map((k) => k.toUpperCase())
    .sort()
  const activos = esMapa(c.instruments['activos'])
    ? Object.entries(c.instruments['activos'])
        .filter(([, a]) => esMapa(a) && a['no_visto'] !== true)
        .map(([id]) => id)
    : []
  const decision = c.criteria['decision']
  const umbral = esMapa(decision) ? decision['puerta1_activos_min'] : undefined
  if (typeof umbral !== 'number') throw new Error('criteria.yaml: falta decision.puerta1_activos_min')
  if (estrategias.length === 0) throw new Error('params.yaml: no hay estrategias e1, e2…')
  if (activos.length === 0) throw new Error('instruments.yaml: no hay activos del diseño (no_visto: false)')
  return { estrategias, activos, umbral }
}

function enlaceCorrida(env: OpcionesPuerta1['env']): string | null {
  const servidor = env['GITHUB_SERVER_URL']
  const repo = env['GITHUB_REPOSITORY']
  const run = env['GITHUB_RUN_ID']
  return servidor && repo && run ? `${servidor.replace(/\/+$/, '')}/${repo}/actions/runs/${run}` : null
}

function informes(results: string): string[] {
  if (!existsSync(results)) return []
  return readdirSync(results)
    .filter((n) => /^informe-.+\.md$/.test(n))
    .sort()
}

export function textoPuerta1(d: Diseno, filas: readonly Combinacion[], mencion: string, enlace: string | null, archivos: readonly string[]): string {
  const total = d.activos.length
  const estrategias = [...d.estrategias, ...new Set(filas.map((f) => f.estrategia_id).filter((e) => !d.estrategias.includes(e)))]
  const l: string[] = [
    '## Puerta 1 · resultado del backtest',
    '',
    `@${mencion}, terminó la corrida automática del backtest en dev. Este es el resumen para que revises la Puerta 1.`,
    '',
    `Umbral de la Puerta 1 (RN-30): ${d.umbral} activos con al menos una combinación activa, de los ${total} del diseño.`,
    '',
  ]
  for (const e of estrategias) {
    const propias = filas.filter((f) => f.estrategia_id === e)
    const activos = new Set(propias.filter((f) => f.decision === 'activa' && d.activos.includes(f.activo_id)).map((f) => f.activo_id))
    l.push(`### ${e}`, '', `Activos con al menos una combinación activa: ${activos.size} de ${total}`, '')
    if (propias.length === 0) {
      l.push('Sin combinaciones decididas.', '')
      continue
    }
    l.push('| Estrategia | Activo | Timeframe | Decisión | Motivo |', '|---|---|---|---|---|')
    for (const f of propias) l.push(`| ${celda(f.estrategia_id)} | ${celda(f.activo_id)} | ${celda(f.timeframe)} | ${celda(f.decision)} | ${celda(f.motivo)} |`)
    l.push('')
  }
  l.push('### Detalle', '')
  l.push(enlace ? `Corrida en GitHub Actions: ${enlace}` : 'Corrida en GitHub Actions: sin enlace (no corrió en Actions).')
  l.push('')
  l.push(
    archivos.length
      ? `Informes en el artefacto «results» de la corrida: ${archivos.map((a) => `\`${a}\``).join(', ')}.`
      : 'No hay informes en el artefacto «results» de la corrida.',
  )
  l.push('')
  return l.join('\n')
}

export async function escribirPuerta1(o: OpcionesPuerta1): Promise<Resultado> {
  const cliente = crearCliente(o.env, o.fetch)
  if (typeof cliente === 'string') return fallo('', `puerta1: ${cliente}`)
  let diseno: Diseno
  try {
    diseno = leerDiseno(o.raiz)
  } catch (e) {
    return fallo('', `puerta1: no se pudo leer la configuración (${(e as Error).message}); no se escribió results/${ARCHIVO_PUERTA1}`)
  }
  let filas: Combinacion[]
  try {
    filas = (await leerFilas(cliente, RUTA_COMBINACIONES, 'leer combinaciones')).map((f) => ({
      estrategia_id: String(f['estrategia_id'] ?? ''),
      activo_id: String(f['activo_id'] ?? ''),
      timeframe: String(f['timeframe'] ?? ''),
      decision: String(f['decision'] ?? ''),
      motivo: String(f['motivo'] ?? ''),
    }))
  } catch (e) {
    if (e instanceof ErrorCorrida) return fallo('', `puerta1: ${e.message}; no se escribió results/${ARCHIVO_PUERTA1}`)
    throw e
  }
  const results = join(o.raiz, 'results')
  const texto = textoPuerta1(diseno, filas, o.mencion, enlaceCorrida(o.env), informes(results))
  mkdirSync(results, { recursive: true })
  writeFileSync(join(results, ARCHIVO_PUERTA1), texto)
  return { codigo: 0, stdout: `puerta1: results/${ARCHIVO_PUERTA1} listo para el issue «Puerta 1»\n`, stderr: '' }
}
