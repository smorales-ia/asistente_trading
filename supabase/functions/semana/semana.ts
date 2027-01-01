// Tanda 3 · RF-31 · lógica de la Edge Function `semana` (Spec §4.2 Flujo A · §4.6 RF-31 P1 y RF-23 P3 · RN-02 · RN-39).
// La llama `RD-semana` el domingo con la clave del service role. Lee los parámetros vigentes y las posiciones, arma cierres
// y llenados igual que `detectar` (`procesar.ts`) y llama `estadoSemana` de radar-core: el escalón sale de la misma
// escalera (RNF-01). Deja la foto en `parametros_semana` (informativa: ninguna lógica la lee, RF-23 P3) con el sesgo
// macro vacío (§4.6 RF-31 P1). No decide señales ni avisa: n8n arma el correo con lo que esta función responde.
// La base llega inyectada (`db`): en Deno la arma index.ts con PostgREST; en las pruebas es un mock.
import { compararSecreto } from '../ingest/ingest.ts'
import { estadoSemana } from '../../../packages/radar-core/src/mod.ts'
import type { Cierre } from '../../../packages/radar-core/src/mod.ts'

export type Fila = Record<string, unknown>

/** Lo que `semana` necesita de la base. */
export interface DbSemana {
  /** La fila de `parametros` con `vigente = true`, o `null`. */
  parametrosVigentes(): Promise<Fila | null>
  /** Las filas de `posiciones` (abiertas y cerradas). */
  posiciones(): Promise<Fila[]>
  /** El único insert, en `parametros_semana`. */
  guardarSemana(fila: FilaSemana): Promise<void>
}

export interface FilaSemana {
  /** Lunes de la semana (`AAAA-MM-DD`). */
  semana: string
  escalon_riesgo_pct: number
  drawdown_pct: number
  sesgo: null
}

const DIA_MS = 86_400_000
const FECHA_CHILE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' })

const num = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : Number.NaN)
const finito = (v: unknown): boolean => Number.isFinite(num(v))
const objeto = (v: unknown): Fila => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Fila) : {})

function horaIso(t: unknown): string | null {
  const ms = typeof t === 'number' ? t : typeof t === 'string' ? Date.parse(t) : Number.NaN
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null
}

/** Lunes siguiente a `ahora` en America/Santiago (spec RF-31 S3), la misma regla que `lunesYSemana` de RD-semana. */
export function lunesSiguiente(ahora: Date): string {
  const [a = 0, m = 1, d = 1] = FECHA_CHILE.format(ahora).split('-').map(Number)
  const hoy = new Date(Date.UTC(a, m - 1, d))
  const diaIso = hoy.getUTCDay() === 0 ? 7 : hoy.getUTCDay()
  return new Date(hoy.getTime() + (8 - diaIso) * DIA_MS).toISOString().slice(0, 10)
}

/** Fallo controlado: la respuesta nunca lleva su texto (RNF-04). */
class Fallo extends Error {}

/** Calcula y guarda la foto de la semana. Lanza si falta algo; el llamador responde sin el detalle. */
export async function calcularSemana(db: DbSemana, ahora: Date): Promise<FilaSemana> {
  const parametros = await db.parametrosVigentes()
  if (parametros === null || parametros === undefined) throw new Fallo('sin_parametros')
  const capitalBase = objeto(objeto(parametros['contenido'])['capital'])['base_usd']
  if (typeof capitalBase !== 'number' || !Number.isFinite(capitalBase)) throw new Fallo('sin_capital_base')

  // Cierres y llenados como `detectar` (procesar.ts): una orden `no_llenada` no cuenta como llenado ni como cierre.
  const cierres: Cierre[] = []
  const llenados: string[] = []
  for (const p of await db.posiciones()) {
    const abiertaEn = horaIso(p['abierta_en'])
    if (abiertaEn !== null && p['motivo_cierre'] !== 'no_llenada') llenados.push(abiertaEn)
    const cerradaEn = horaIso(p['cerrada_en'])
    if (cerradaEn !== null && finito(p['resultado_usd'])) {
      cierres.push({ tiempoCierreUtc: cerradaEn, resultadoUsd: num(p['resultado_usd']), rNeto: finito(p['r_real']) ? num(p['r_real']) : 0 })
    }
  }

  const r = estadoSemana({ capitalBase, cierres, llenados })
  const fila: FilaSemana = {
    semana: lunesSiguiente(ahora),
    escalon_riesgo_pct: r.escalonRiesgoPct,
    drawdown_pct: r.drawdownPct,
    sesgo: null,
  }
  await db.guardarSemana(fila)
  return fila
}

const json = (status: number, cuerpo: unknown): Response =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })

/**
 * Atiende el POST de `RD-semana`. Solo con la clave del service role (`Authorization: Bearer …`, comparada en tiempo
 * constante): otra clave recibe 401 sin tocar la base. Un fallo responde 500 sin texto interno.
 */
export async function manejarPeticion(req: Request, opciones: { clave: string; db: DbSemana; ahora: Date }): Promise<Response> {
  if (req.method !== 'POST') return json(405, { error: 'metodo_no_permitido' })
  if (opciones.clave === '') return json(500, { error: 'semana_fallo' })
  const bearer = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!(await compararSecreto(bearer, opciones.clave))) return json(401, { error: 'no_autorizado' })
  try {
    const fila = await calcularSemana(opciones.db, opciones.ahora)
    return json(200, { semana: fila.semana, escalon_riesgo_pct: fila.escalon_riesgo_pct, drawdown_pct: fila.drawdown_pct })
  } catch {
    return json(500, { error: 'semana_fallo' })
  }
}
