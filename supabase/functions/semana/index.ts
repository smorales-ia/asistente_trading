// Tanda 3 · RF-31 · entrada de la Edge Function `semana` (Deno). La llama `RD-semana` el domingo con la credencial
// `RD-supabase-service` (`Authorization: Bearer <clave del service role>`, spec RF-31 S1). Arma un cliente PostgREST mínimo
// con `fetch` y la clave del service role del entorno (sin dependencias) y le pasa todo a `manejarPeticion` (semana.ts).
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta el runtime de Edge Functions; nunca van fijos en el código.
// Las respuestas no traen el texto de un error de la base (RNF-04). `jobs_runs` con `job = 'semana'` lo escribe el
// envoltorio común (RF-37 P4, Flujo A): `semana` no lo escribe por sí misma.
import { crearRegistroJobs } from '../_shared/jobs.ts'
import { conObservabilidad } from '../_shared/observabilidad.ts'
import { esperarFondo, iniciarSentry } from '../_shared/sentry.ts'
import { type DbSemana, type Fila, manejarPeticion } from './semana.ts'

const BASE = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/+$/, '')
const CLAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

function cabeceras(prefer?: string): Record<string, string> {
  const h: Record<string, string> = { apikey: CLAVE, Authorization: `Bearer ${CLAVE}`, 'Content-Type': 'application/json' }
  if (prefer) h['Prefer'] = prefer
  return h
}

async function pedir(ruta: string, init: RequestInit): Promise<unknown> {
  const r = await fetch(`${BASE}/rest/v1/${ruta}`, init)
  // Sin el cuerpo de la respuesta: podría traer el detalle de Postgres.
  if (!r.ok) throw new Error(`PostgREST respondió ${r.status}`)
  const texto = await r.text()
  return texto === '' ? null : JSON.parse(texto)
}

const db: DbSemana = {
  async parametrosVigentes() {
    const filas = await pedir('parametros?select=version,contenido&vigente=eq.true&limit=1', { method: 'GET', headers: cabeceras() })
    if (!Array.isArray(filas)) throw new Error('parametros no devolvió una lista')
    return (filas[0] ?? null) as Fila | null
  },
  async posiciones() {
    // Lo reciente primero: PostgREST corta en `max_rows` (supabase/config.toml), como en `detectar`.
    const filas = await pedir('posiciones?select=estado,abierta_en,cerrada_en,resultado_usd,r_real,motivo_cierre&order=abierta_en.desc', {
      method: 'GET',
      headers: cabeceras(),
    })
    if (!Array.isArray(filas)) throw new Error('posiciones no devolvió una lista')
    return filas as Fila[]
  },
  async guardarSemana(fila) {
    await pedir('parametros_semana', { method: 'POST', headers: cabeceras('return=minimal'), body: JSON.stringify(fila) })
  },
}

async function manejar(req: Request): Promise<Response> {
  if (BASE === '') return new Response('{"error":"semana_fallo"}', { status: 500, headers: { 'content-type': 'application/json' } })
  return await manejarPeticion(req, { clave: CLAVE, db, ahora: new Date() })
}

// RF-37: Sentry sin payloads (un error o un 5xx) y `jobs_runs` al empezar y al terminar.
Deno.serve(
  conObservabilidad(manejar, {
    funcion: 'semana',
    capturar: iniciarSentry('semana'),
    registrar: crearRegistroJobs({ url: BASE, clave: CLAVE, fetch: globalThis.fetch }),
    esperarFondo,
  }),
)
