// RF-23 · entrada de la Edge Function `detectar` (Deno). La llama el trigger de RF-22 (`lanzar_detectar`, pg_net) con
// `{ "evento_id": "<uuid>" }`. Arma un cliente PostgREST mínimo con `fetch` y la clave del service role del entorno (sin
// dependencias, spec RF-23 §3 NO) y le pasa todo a `procesarEvento` (procesar.ts).
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta el runtime de Edge Functions; nunca van fijos en el código.
// Las respuestas no traen el texto de un error de la base ni el payload (RNF-04).
import { type Db, type Fila, procesarEvento } from './procesar.ts'

const BASE = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/+$/, '')
const CLAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function cabeceras(prefer?: string): Record<string, string> {
  const h: Record<string, string> = { apikey: CLAVE, Authorization: `Bearer ${CLAVE}`, 'Content-Type': 'application/json' }
  if (prefer) h['Prefer'] = prefer
  return h
}

const literal = (v: unknown): string => `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`

/** Filtros de PostgREST: `{ c: v }` → `c=eq.v`; `{ c: [a, b] }` → `c=in.("a","b")`. */
function url(tabla: string, filtros: Fila = {}, conSelect = false): string {
  const q = new URLSearchParams()
  if (conSelect) q.set('select', '*')
  for (const [c, v] of Object.entries(filtros)) {
    q.append(c, Array.isArray(v) ? `in.(${v.map(literal).join(',')})` : `eq.${String(v)}`)
  }
  return `${BASE}/rest/v1/${tabla}?${q.toString()}`
}

async function pedir(direccion: string, init: RequestInit): Promise<unknown> {
  const r = await fetch(direccion, init)
  // Sin el cuerpo de la respuesta: podría traer el detalle de Postgres.
  if (!r.ok) throw new Error(`PostgREST respondió ${r.status}`)
  const texto = await r.text()
  return texto === '' ? null : JSON.parse(texto)
}

const db: Db = {
  async select(tabla, filtros) {
    return (await pedir(url(tabla, filtros, true), { method: 'GET', headers: cabeceras() })) as Fila[]
  },
  async insert(tabla, fila) {
    const filas = (await pedir(url(tabla), {
      method: 'POST',
      headers: cabeceras('return=representation'),
      body: JSON.stringify(fila),
    })) as Fila[]
    return filas[0] ?? {}
  },
  async update(tabla, filtros, cambios) {
    await pedir(url(tabla, filtros), { method: 'PATCH', headers: cabeceras('return=minimal'), body: JSON.stringify(cambios) })
  },
  // `alertas_tv` no tiene UNIQUE (0012): se actualiza la fila que calza en `claves` y, si no había, se inserta.
  async upsert(tabla, fila, claves) {
    const filtros: Fila = {}
    for (const c of claves) filtros[c] = fila[c]
    const cambiadas = (await pedir(url(tabla, filtros), {
      method: 'PATCH',
      headers: cabeceras('return=representation'),
      body: JSON.stringify(fila),
    })) as Fila[]
    if (cambiadas.length === 0) {
      await pedir(url(tabla), { method: 'POST', headers: cabeceras('return=minimal'), body: JSON.stringify(fila) })
    }
  },
}

const responder = (status: number): Response =>
  new Response(status === 200 ? '{"ok":true}' : '{"ok":false}', { status, headers: { 'content-type': 'application/json' } })

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return responder(405)
  if (BASE === '' || CLAVE === '') return responder(500)
  let eventoId: unknown
  try {
    eventoId = (JSON.parse(await req.text()) as Fila)['evento_id']
  } catch {
    return responder(400)
  }
  if (typeof eventoId !== 'string' || !UUID.test(eventoId)) return responder(400)
  const { status } = await procesarEvento(eventoId, db)
  return responder(status)
})
