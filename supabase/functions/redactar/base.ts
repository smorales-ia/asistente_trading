// RF-27 · base PostgREST de `redactar` (Spec §6.3). Con la clave del service role lee la señal (solo sus números y su
// estado: ningún texto externo entra a la función, Spec §7.8) y la fila activa de `prompts`, escribe la explicación solo
// por la RPC `guardar_explicacion` y deja `jobs_runs` al empezar y al terminar. Nunca un PATCH, PUT ni DELETE a `senales`
// ni a `prompts` (skill plataforma-datos). Solo APIs web (el `fetch` se inyecta): corre en Deno y en Vitest.
// Un error no trae el cuerpo de la respuesta (podría traer el detalle de Postgres) ni la clave (RNF-04).
import type { DbRedactar, Fila } from './redactar.ts'

export interface OpcionesBase {
  /** `SUPABASE_URL` del entorno. */
  url: string
  /** Clave del service role (`SUPABASE_SERVICE_ROLE_KEY`). */
  clave: string
  fetch: typeof globalThis.fetch
}

/** Columnas de `senales` que necesita `redactar`: estado, si ya fue redactada y los números de `entradaRedactor`. */
const COLUMNAS_SENAL = 'id,estado,lado,entrada,stop,objetivo,pasos,riesgo_real_pct,margen_pct,prompt_id'
const COLUMNAS_PROMPT = 'id,nombre,version,system,schema_json,modelo,effort'

export function crearBase({ url, clave, fetch }: OpcionesBase): DbRedactar {
  const rest = `${url.replace(/\/+$/, '')}/rest/v1`
  const cabeceras = (prefer?: string): Record<string, string> => {
    const h: Record<string, string> = { apikey: clave, Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' }
    if (prefer !== undefined) h['Prefer'] = prefer
    return h
  }

  async function pedir(ruta: string, init: RequestInit): Promise<unknown> {
    const r = await fetch(`${rest}/${ruta}`, init)
    if (!r.ok) throw new Error(`PostgREST respondió ${r.status}`)
    const texto = await r.text()
    return texto === '' ? null : JSON.parse(texto)
  }

  async function primera(ruta: string): Promise<Fila | null> {
    const filas = await pedir(ruta, { method: 'GET', headers: cabeceras() })
    if (!Array.isArray(filas)) throw new Error('PostgREST no devolvió una lista')
    const fila: unknown = filas[0]
    return typeof fila === 'object' && fila !== null ? (fila as Fila) : null
  }

  return {
    async leerSenal(id) {
      const q = new URLSearchParams({ select: COLUMNAS_SENAL, id: `eq.${id}`, limit: '1' })
      return await primera(`senales?${q.toString()}`)
    },
    async promptActivo() {
      const q = new URLSearchParams({
        select: COLUMNAS_PROMPT,
        nombre: 'eq.explicacion',
        activo: 'eq.true',
        order: 'version.desc',
        limit: '1',
      })
      return await primera(`prompts?${q.toString()}`)
    },
    async guardarExplicacion(senalId, explicacion, promptId, llmRechazado) {
      const r = await pedir('rpc/guardar_explicacion', {
        method: 'POST',
        headers: cabeceras(),
        body: JSON.stringify({
          p_senal_id: senalId,
          p_explicacion: explicacion,
          p_prompt_id: promptId,
          p_llm_rechazado: llmRechazado,
        }),
      })
      return r === true
    },
    async iniciarJob(job, detalle) {
      const filas = await pedir('jobs_runs', {
        method: 'POST',
        headers: cabeceras('return=representation'),
        body: JSON.stringify({ job, detalle }),
      })
      const id: unknown = Array.isArray(filas) ? (filas[0] as Fila | undefined)?.['id'] : undefined
      if (typeof id !== 'string') throw new Error('jobs_runs sin id')
      return id
    },
    async terminarJob(id, cierre) {
      await pedir(`jobs_runs?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: cabeceras('return=minimal'),
        body: JSON.stringify({ fin: new Date().toISOString(), estado: cierre.estado, detalle: cierre.detalle }),
      })
    },
  }
}
