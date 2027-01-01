// Resumen «Puerta 1» de la corrida automática (RF-18 · RN-30 · Spec §1.3): `results/puerta1.md`, el cuerpo del issue
// «Puerta 1» que abre `backtest-corrida.yml` con una mención a la cuenta que recibe.
//   - Lee `combinaciones` (la tabla que deja `decidir_combinacion`, RF-16) por la API REST.
//   - Por estrategia: cuántos activos del diseño tienen al menos una combinación `activa`, «de N» (N = activos de
//     `instruments.yaml` con `no_visto: false`), y la tabla de sus combinaciones con decisión y motivo.
//   - El umbral sale de `criteria.yaml` (`decision.puerta1_activos_min`); el resumen no da veredicto: confirmar la
//     Puerta 1 es de Sergio (RF-16). Solo cifras y decisiones, sin recomendaciones (RF-13).
//   - Por estrategia, además, las métricas de RN-29 de su corrida `prueba` AGRUPADA (la que juzga el fuera de muestra,
//     v1.2.7 · ADR-014) y, por combinación, operaciones y PF de su corrida `prueba` (informativo). Salen de `backtests`
//     del pre-registro vigente; si no se pueden leer, el resumen lo dice y sale igual (las decisiones no dependen de eso).
//   - Enlace a la corrida de Actions y nombres de los `informe-*.md` del artefacto; nunca la URL del proyecto.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { leerConfiguracion } from '../config.ts'
import type { Resultado } from '../prereg.ts'
import { crearCliente, ErrorCorrida, fallo, leerFilas, type OpcionesCorrida } from './supabase.ts'

export const ARCHIVO_PUERTA1 = 'puerta1.md'
const RUTA_COMBINACIONES =
  '/rest/v1/combinaciones?select=estrategia_id,activo_id,timeframe,decision,motivo&order=estrategia_id,activo_id,timeframe'

const RUTA_PREREG_VIGENTE = '/rest/v1/preregistros?select=id&vigente=eq.true'
const rutaPruebas = (preregistroId: string): string =>
  `/rest/v1/backtests?select=estrategia_id,activo_id,timeframe,operaciones,profit_factor,expectativa_r,drawdown_max_pct,retorno_neto_pct,clasificacion,motivo&periodo=eq.prueba&preregistro_id=eq.${encodeURIComponent(preregistroId)}&order=estrategia_id,activo_id,timeframe`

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

/** Una corrida `prueba` de `backtests`: agrupada (activo_id null) o por combinación. */
export interface FilaPrueba {
  estrategia_id: string
  activo_id: string | null
  timeframe: string | null
  operaciones: number | null
  profit_factor: number | null
  expectativa_r: number | null
  drawdown_max_pct: number | null
  retorno_neto_pct: number | null
  clasificacion: string | null
  motivo: string[]
}

const esMapa = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)

/** Número en español (coma decimal) con `dec` decimales; `—` si no hay valor. */
const num = (v: number | null, dec: number, sufijo = ''): string => (v === null || !Number.isFinite(v) ? '—' : `${v.toFixed(dec).replace('.', ',')}${sufijo}`)
const numR = (v: number | null): string => (v === null || !Number.isFinite(v) ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(3).replace('.', ',')}R`)

const aNumero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null)

function aFilaPrueba(f: Record<string, unknown>): FilaPrueba {
  return {
    estrategia_id: String(f['estrategia_id'] ?? ''),
    activo_id: typeof f['activo_id'] === 'string' ? f['activo_id'] : null,
    timeframe: typeof f['timeframe'] === 'string' ? f['timeframe'] : null,
    operaciones: aNumero(f['operaciones']),
    profit_factor: aNumero(f['profit_factor']),
    expectativa_r: aNumero(f['expectativa_r']),
    drawdown_max_pct: aNumero(f['drawdown_max_pct']),
    retorno_neto_pct: aNumero(f['retorno_neto_pct']),
    clasificacion: typeof f['clasificacion'] === 'string' ? f['clasificacion'] : null,
    motivo: Array.isArray(f['motivo']) ? f['motivo'].map((m) => String(m)) : [],
  }
}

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

export function textoPuerta1(
  d: Diseno,
  filas: readonly Combinacion[],
  mencion: string,
  enlace: string | null,
  archivos: readonly string[],
  pruebas: readonly FilaPrueba[] | null = null,
): string {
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
    if (pruebas !== null) {
      const agrupada = pruebas.find((p) => p.estrategia_id === e && p.activo_id === null)
      if (agrupada === undefined) l.push('Fuera de muestra agrupado (RN-29): sin corrida agrupada.', '')
      else {
        l.push(
          `Fuera de muestra agrupado (RN-29): **${celda(agrupada.clasificacion ?? 'sin clasificar')}** · operaciones ${num(agrupada.operaciones, 0)} · ` +
            `PF neto ${num(agrupada.profit_factor, 2)} · expectativa ${numR(agrupada.expectativa_r)} · ` +
            `caída máxima ${num(agrupada.drawdown_max_pct, 1, ' %')} · neto ${num(agrupada.retorno_neto_pct, 1, ' %')}`,
        )
        if (agrupada.motivo.length) l.push(`Criterios que no cumplió: ${agrupada.motivo.map(celda).join('; ')}`)
        l.push('')
      }
    }
    const conPrueba = pruebas !== null
    l.push(
      conPrueba
        ? '| Estrategia | Activo | Timeframe | Decisión | Motivo | Operaciones (prueba) | PF (prueba) |'
        : '| Estrategia | Activo | Timeframe | Decisión | Motivo |',
      conPrueba ? '|---|---|---|---|---|---|---|' : '|---|---|---|---|---|',
    )
    for (const f of propias) {
      const base = `| ${celda(f.estrategia_id)} | ${celda(f.activo_id)} | ${celda(f.timeframe)} | ${celda(f.decision)} | ${celda(f.motivo)} |`
      if (!conPrueba) {
        l.push(base)
        continue
      }
      const p = pruebas.find((x) => x.estrategia_id === e && x.activo_id === f.activo_id && x.timeframe === f.timeframe)
      l.push(`${base} ${p ? num(p.operaciones, 0) : '—'} | ${p ? num(p.profit_factor, 2) : '—'} |`)
    }
    l.push('')
    if (!conPrueba) l.push('Métricas del fuera de muestra: no disponibles (no se pudieron leer de la base); las decisiones no dependen de ellas.', '')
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
  // Métricas del fuera de muestra (informativas): si fallan, el resumen sale igual y lo dice.
  let pruebas: FilaPrueba[] | null = null
  try {
    const vigente = await leerFilas(cliente, RUTA_PREREG_VIGENTE, 'leer el pre-registro vigente')
    const id = vigente[0]?.['id']
    if (typeof id === 'string' && id !== '') pruebas = (await leerFilas(cliente, rutaPruebas(id), 'leer las corridas prueba')).map(aFilaPrueba)
  } catch (e) {
    if (!(e instanceof ErrorCorrida)) throw e
    pruebas = null
  }
  const results = join(o.raiz, 'results')
  const texto = textoPuerta1(diseno, filas, o.mencion, enlaceCorrida(o.env), informes(results), pruebas)
  mkdirSync(results, { recursive: true })
  writeFileSync(join(results, ARCHIVO_PUERTA1), texto)
  return { codigo: 0, stdout: `puerta1: results/${ARCHIVO_PUERTA1} listo para el issue «Puerta 1»\n`, stderr: '' }
}
