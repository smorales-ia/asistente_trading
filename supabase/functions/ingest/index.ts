// RF-21 · entrada de la Edge Function `ingest` (Deno). Lee las variables del entorno, crea el cliente de Supabase con el
// service role y le pasa a la lógica (`ingest.ts`) la función que inserta en `eventos_webhook`.
// `verify_jwt = false` en supabase/config.toml: TradingView no manda cabeceras (Spec §7.2); el filtro es IP + secreto.
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta el runtime; TV_SECRET sale de `supabase secrets` (Spec §12).
// RF-37: envuelta con `conObservabilidad` (Sentry sin payloads y `jobs_runs` al empezar y al terminar, sin esperar
// antes de responder: RNF-05).
import { createClient } from '@supabase/supabase-js'
import { crearRegistroJobs } from '../_shared/jobs.ts'
import { conObservabilidad } from '../_shared/observabilidad.ts'
import { esperarFondo, iniciarSentry } from '../_shared/sentry.ts'
import { crearIngest, type FilaEvento } from './ingest.ts'

const URL_PROYECTO = Deno.env.get('SUPABASE_URL') ?? ''
const CLAVE_SERVICIO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

const cliente = createClient(URL_PROYECTO, CLAVE_SERVICIO, {
  auth: { persistSession: false, autoRefreshToken: false },
})

// Un reintento de TradingView con la misma terna no crea otra fila ni falla (RNF-03); el 23505 lo trata además ingest.ts.
async function insertar(fila: FilaEvento) {
  const { error } = await cliente
    .from('eventos_webhook')
    .upsert(fila, { onConflict: 'alert_name,symbol,bar_time', ignoreDuplicates: true })
  return { error: error ? { code: error.code, message: error.message } : null }
}

Deno.serve(
  conObservabilidad(crearIngest({ secreto: Deno.env.get('TV_SECRET'), insertar }), {
    funcion: 'ingest',
    capturar: iniciarSentry('ingest'),
    registrar: crearRegistroJobs({ url: URL_PROYECTO, clave: CLAVE_SERVICIO, fetch: globalThis.fetch }),
    esperarFondo,
  }),
)
