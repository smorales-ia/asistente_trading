// RF-27 · entrada de la Edge Function `redactar` (Deno). La llama `lanzar_redactar()` (pg_net) con `{ "senal_id": … }`
// cuando la primera notificación de la señal pasa a `enviada`. Arma la base PostgREST con la clave del service role y el
// SDK de Claude con `OPCIONES_CLAUDE` (Spec §7.8: 20 s y 1 reintento), y le pasa todo a `manejarPeticion` (redactar.ts).
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta el runtime; ANTHROPIC_API_KEY viene de los secretos de la función
// (Spec §12.2). Ninguno va fijo en el código ni se escribe en un log. Sin ANTHROPIC_API_KEY, `claude` es `null` y cada
// señal deja `jobs_runs` en `error` con `claude_sin_configurar`: la pantalla muestra la plantilla.
import Anthropic from '@anthropic-ai/sdk'
import { conObservabilidad } from '../_shared/observabilidad.ts'
import { esperarFondo, iniciarSentry } from '../_shared/sentry.ts'
import { crearBase } from './base.ts'
import { type ClienteClaude, manejarPeticion, OPCIONES_CLAUDE } from './redactar.ts'

const URL_BASE = Deno.env.get('SUPABASE_URL') ?? ''
const CLAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const CLAVE_CLAUDE = Deno.env.get('ANTHROPIC_API_KEY') ?? ''

const db = crearBase({ url: URL_BASE, clave: CLAVE, fetch: (entrada, init) => fetch(entrada, init) })

function clienteClaude(): ClienteClaude | null {
  if (CLAVE_CLAUDE === '') return null
  const sdk = new Anthropic({ apiKey: CLAVE_CLAUDE, timeout: OPCIONES_CLAUDE.timeout, maxRetries: OPCIONES_CLAUDE.maxRetries })
  // Los parámetros los arma `peticionClaude` de radar-core (los mismos que mide la evaluación por Batch).
  return { crear: async (params) => await sdk.messages.create(params as never) }
}

const claude = clienteClaude()

async function manejar(req: Request): Promise<Response> {
  if (URL_BASE === '') return new Response('{"error":"redactar_fallo"}', { status: 500, headers: { 'content-type': 'application/json' } })
  return await manejarPeticion(req, { clave: CLAVE, db, claude })
}

// RF-37: Sentry sin payloads (un error o un 5xx); `jobs_runs` ya lo escribe redactarSenal, no se duplica.
Deno.serve(conObservabilidad(manejar, { funcion: 'redactar', capturar: iniciarSentry('redactar'), esperarFondo }))
