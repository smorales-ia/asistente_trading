// `pnpm backtest decidir` (RF-16 · Spec §3.3 RF-16 · §6.2 `combinaciones` · §6.4 `decidir_combinacion`): la corrida de
// RF-18 la llama tras el bloque `prueba`.
//   1. Exige SUPABASE_URL y SUPABASE_SECRET_KEY y lee los criterios de `criteria.yaml` (el lector de RF-02).
//   2. Lee el pre-registro vigente por la API REST y exige `oos_corrido = true` (RN-25: el fuera de muestra se corrió).
//   3. Lee sus corridas de `backtests` (clasificadas por la base, RF-11) y decide con `decidirCombinaciones` (pura).
//   4. Por cada combinación con `prueba`, llama la RPC `decidir_combinacion` (nunca escribe `combinaciones` directo).
//   5. Escribe `results/decision.json` e imprime «Puerta 1: sí» o «Puerta 1: no».
// Nunca imprime la clave ni el cuerpo de una respuesta de la base (RNF-06). Si una llamada falla, sale con código 1 sin
// escribir `decision.json`.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { leerConfiguracion } from '../config.ts'
import type { Resultado } from '../prereg.ts'
import { decidirCombinaciones, type FilaDecision } from './decidir.ts'

export interface OpcionesDecidir {
  /** Carpeta donde se escribe `decision.json`. */
  results: string
  /** Carpeta con `criteria.yaml` (la del pre-registro). */
  config: string
  env: Readonly<Record<string, string | undefined>>
  fetch: typeof fetch
}

const VARIABLES = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'] as const
const COLUMNAS = ['id', 'codigo', 'estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante', 'profit_factor', 'clasificacion', 'metrics'] as const

const fallo = (mensaje: string): Resultado => ({ codigo: 1, stdout: '', stderr: `decidir: ${mensaje}; no se escribió decision.json\n` })

export async function ejecutarDecidir(opciones: OpcionesDecidir): Promise<Resultado> {
  const faltan = VARIABLES.filter((v) => !opciones.env[v])
  if (faltan.length) return fallo(`faltan las variables de entorno ${faltan.join(' y ')}`)
  const url = String(opciones.env['SUPABASE_URL']).replace(/\/+$/, '')
  const clave = String(opciones.env['SUPABASE_SECRET_KEY'])
  const cabeceras = { apikey: clave, Authorization: `Bearer ${clave}`, Accept: 'application/json' }

  let criterios: Record<string, unknown>
  try {
    criterios = leerConfiguracion(opciones.config).criteria
  } catch {
    return fallo('no se pudo leer criteria.yaml')
  }

  // 2. pre-registro vigente
  let prereg: unknown
  try {
    const r = await opciones.fetch(`${url}/rest/v1/preregistros?select=id,oos_corrido&vigente=eq.true`, { method: 'GET', headers: cabeceras })
    if (!r.ok) return fallo(`la base respondió ${r.status} al leer preregistros`)
    prereg = await r.json()
  } catch {
    return fallo('no se pudo leer preregistros en la base')
  }
  if (!Array.isArray(prereg) || prereg.length === 0) return fallo('no hay pre-registro vigente')
  const vigente = prereg[0] as Record<string, unknown>
  if (typeof vigente['id'] !== 'string' || vigente['id'] === '') return fallo('el pre-registro vigente viene sin id')
  if (vigente['oos_corrido'] !== true) return fallo('el fuera de muestra no se ha corrido')
  const preregistroId = vigente['id']

  // 3. corridas del pre-registro vigente
  let filas: unknown
  try {
    const r = await opciones.fetch(
      `${url}/rest/v1/backtests?select=${COLUMNAS.join(',')}&preregistro_id=eq.${encodeURIComponent(preregistroId)}`,
      { method: 'GET', headers: cabeceras },
    )
    if (!r.ok) return fallo(`la base respondió ${r.status} al leer backtests`)
    filas = await r.json()
  } catch {
    return fallo('no se pudo leer backtests en la base')
  }
  if (!Array.isArray(filas)) return fallo('la base no devolvió una lista de backtests')

  let resultado: ReturnType<typeof decidirCombinaciones>
  try {
    resultado = decidirCombinaciones(filas as FilaDecision[], criterios)
  } catch (e) {
    return fallo((e as Error).message)
  }

  // 4. una llamada a la RPC por combinación
  const lineas: string[] = []
  for (const d of resultado.decisiones) {
    const ident = `${d.estrategia_id} ${d.activo_id} ${d.timeframe}`
    try {
      const r = await opciones.fetch(`${url}/rest/v1/rpc/decidir_combinacion`, {
        method: 'POST',
        headers: { ...cabeceras, 'Content-Type': 'application/json' },
        body: JSON.stringify({ estrategia: d.estrategia_id, activo: d.activo_id, timeframe: d.timeframe, decision: d.decision, motivo: d.motivo }),
      })
      if (!r.ok) return fallo(`la base respondió ${r.status} al decidir ${ident}`)
    } catch {
      return fallo(`no se pudo llamar decidir_combinacion para ${ident}`)
    }
    lineas.push(`decidir: ${ident} ${d.decision} (${d.motivo})`)
  }
  if (resultado.decisiones.length === 0) lineas.push('decidir: ninguna combinación con fuera de muestra')

  // 5. decision.json
  mkdirSync(opciones.results, { recursive: true })
  const salida = { preregistro_id: preregistroId, puerta1: resultado.puerta1, estrategias: resultado.estrategias, decisiones: resultado.decisiones }
  writeFileSync(join(opciones.results, 'decision.json'), `${JSON.stringify(salida, null, 2)}\n`)
  lineas.push(`Puerta 1: ${resultado.puerta1 ? 'sí' : 'no'}`)
  return { codigo: 0, stdout: `${lineas.join('\n')}\n`, stderr: '' }
}
