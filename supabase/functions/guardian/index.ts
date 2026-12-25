// RF-24 · entrada de la Edge Function `guardian` (Deno). La llama `lanzar_guardian()` (migración 0016, pg_net) a las 17:10
// de Nueva York. Arma un cliente PostgREST mínimo con `fetch` y la clave del service role del entorno (sin dependencias,
// spec RF-24 S9) y le pasa todo a `manejarPeticion` (guardian.ts).
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta el runtime de Edge Functions; nunca van fijos en el código.
// Las respuestas no traen el texto de un error de la base (RNF-04).
import { conObservabilidad } from '../_shared/observabilidad.ts'
import { esperarFondo, iniciarSentry } from '../_shared/sentry.ts'
import { type DbGuardian, type Fila, manejarPeticion } from './guardian.ts'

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

const db: DbGuardian = {
  async iniciarJob(job) {
    const filas = (await pedir('jobs_runs', {
      method: 'POST',
      headers: cabeceras('return=representation'),
      body: JSON.stringify({ job, inicio: new Date().toISOString() }),
    })) as Fila[]
    const id = filas[0]?.['id']
    if (typeof id !== 'string') throw new Error('jobs_runs sin id')
    return id
  },
  async posicionesGuardian() {
    const filas = await pedir('rpc/posiciones_guardian', { method: 'POST', headers: cabeceras(), body: '{}' })
    if (!Array.isArray(filas)) throw new Error('posiciones_guardian no devolvió una lista')
    return filas as Fila[]
  },
  async registrarEvaluacion(e) {
    const nueva = await pedir('rpc/registrar_evaluacion_guardian', {
      method: 'POST',
      headers: cabeceras(),
      body: JSON.stringify({ p_posicion_id: e.posicion_id, p_dia: e.dia, p_regla: e.regla, p_accion: e.accion, p_datos: e.datos }),
    })
    return nueva === true
  },
  async terminarJob(id, cierre) {
    await pedir(`jobs_runs?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: cabeceras('return=minimal'),
      body: JSON.stringify({ fin: new Date().toISOString(), estado: cierre.estado, detalle: cierre.detalle }),
    })
  },
}

async function manejar(req: Request): Promise<Response> {
  if (BASE === '') return new Response('{"error":"guardian_fallo"}', { status: 500, headers: { 'content-type': 'application/json' } })
  return await manejarPeticion(req, { clave: CLAVE, db, ahora: new Date() })
}

// RF-37: Sentry sin payloads (un error o un 5xx); `jobs_runs` ya lo escribe correrGuardian (RF-24), no se duplica.
Deno.serve(conObservabilidad(manejar, { funcion: 'guardian', capturar: iniciarSentry('guardian'), esperarFondo }))
