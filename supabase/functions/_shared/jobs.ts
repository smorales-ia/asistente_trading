// RF-37 · `jobs_runs` por PostgREST con el service role (Spec §6.3: cada Edge Function escribe al empezar y al terminar).
// Solo APIs web (el `fetch` se inyecta): corre en Deno y en Vitest. Lo usan `ingest` e `ingest-pushover`, que no
// escriben `jobs_runs` por sí mismas. Nunca lanza: si PostgREST falla, `empezar` resuelve `null` y `terminar` no hace
// nada; no escribe en un log ni la clave ni el cuerpo de la respuesta (RNF-04, RNF-06).
import type { EstadoJob, RegistroJobs } from './observabilidad.ts'

export interface OpcionesRegistroJobs {
  /** `SUPABASE_URL` del entorno. */
  url: string
  /** Clave del service role (`SUPABASE_SERVICE_ROLE_KEY`). */
  clave: string
  fetch: typeof globalThis.fetch
}

export function crearRegistroJobs({ url, clave, fetch }: OpcionesRegistroJobs): RegistroJobs {
  const base = `${url.replace(/\/+$/, '')}/rest/v1/jobs_runs`
  const cabeceras = (prefer: string): Record<string, string> => ({
    apikey: clave,
    Authorization: `Bearer ${clave}`,
    'Content-Type': 'application/json',
    Prefer: prefer,
  })

  return {
    async empezar(job: string): Promise<string | null> {
      try {
        const r = await fetch(base, {
          method: 'POST',
          headers: cabeceras('return=representation'),
          body: JSON.stringify({ job, inicio: new Date().toISOString() }),
        })
        if (!r.ok) return null
        const filas = (await r.json()) as unknown
        const id = Array.isArray(filas) ? (filas[0] as Record<string, unknown> | undefined)?.['id'] : undefined
        return typeof id === 'string' ? id : null
      } catch {
        return null
      }
    },
    async terminar(id: string, estado: EstadoJob, detalle: { http: number }): Promise<void> {
      try {
        await fetch(`${base}?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: cabeceras('return=minimal'),
          body: JSON.stringify({ fin: new Date().toISOString(), estado, detalle }),
        })
      } catch {
        // Perder el cierre deja la fila sin `fin`: lo ve la pantalla Sistema; la respuesta no cambia.
      }
    },
  }
}
