// RF-29 · entrada de la Edge Function `ingest-pushover` (Deno): el callback de Pushover de un aviso emergency (Spec §7.4).
// `verify_jwt = false` en supabase/config.toml: Pushover no manda JWT; el filtro es la `firma` de la URL (confirmar.ts).
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta el runtime; N8N_HMAC_SECRET sale de `supabase secrets`.
// La base decide: la RPC `confirmar_notificacion` solo confirma un emergency ya enviado (migración 0017).
// RF-37: envuelta con `conObservabilidad` (Sentry sin payloads y `jobs_runs` al empezar y al terminar).
import { createClient } from '@supabase/supabase-js'
import { crearRegistroJobs } from '../_shared/jobs.ts'
import { conObservabilidad } from '../_shared/observabilidad.ts'
import { esperarFondo, iniciarSentry } from '../_shared/sentry.ts'
import { crearConfirmar } from './confirmar.ts'

const URL_PROYECTO = Deno.env.get('SUPABASE_URL') ?? ''
const CLAVE_SERVICIO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

const cliente = createClient(URL_PROYECTO, CLAVE_SERVICIO, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function confirmar(id: string, confirmadaEn: string): Promise<boolean> {
  const { data, error } = await cliente.rpc('confirmar_notificacion', { p_id: id, p_confirmada_en: confirmadaEn })
  // Sin el texto del error de la base (RNF-04): `crearConfirmar` responde 500 `{"ok":false}`.
  if (error) throw new Error('confirmar_notificacion_fallo')
  return data === true
}

Deno.serve(
  conObservabilidad(crearConfirmar({ secreto: Deno.env.get('N8N_HMAC_SECRET'), confirmar }), {
    funcion: 'ingest-pushover',
    capturar: iniciarSentry('ingest-pushover'),
    registrar: crearRegistroJobs({ url: URL_PROYECTO, clave: CLAVE_SERVICIO, fetch: globalThis.fetch }),
    esperarFondo,
  }),
)
