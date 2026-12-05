// Pre-registro del bloque `prueba` (RF-10 · RN-25 · Spec §5.8 · §6.2 · S13): el fuera de muestra corre una sola vez y
// solo con el pre-registro firmado. Lee la fila vigente de `preregistros` por la API REST y, si todo calza, marca
// `oos_corrido = true` de forma atómica (`oos_corrido=eq.false` en el PATCH) antes de la primera simulación.
// `SUPABASE_URL` y `SUPABASE_SECRET_KEY` salen del entorno (solo el workflow de la corrida, RF-18); la clave nunca se
// imprime y el cuerpo de una respuesta de la base nunca va a un mensaje (RNF-06, C22).

export const VARIABLES_BASE = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'] as const

export interface ConexionBase {
  url: string
  clave: string
  fetch: typeof fetch
}

export interface PreregistroVigente {
  id: string
  canonical_hash: string
}

type Resultado<T> = { ok: true; valor: T } | { ok: false; mensaje: string }

/** Lee las variables de la base; si falta alguna, el mensaje las nombra (C18). */
export function conexionDesdeEntorno(
  env: Readonly<Record<string, string | undefined>>,
  f: typeof fetch,
): Resultado<ConexionBase> {
  const faltan = VARIABLES_BASE.filter((v) => !env[v])
  if (faltan.length)
    return { ok: false, mensaje: `faltan las variables de entorno ${faltan.join(' y ')} (las pone el workflow de la corrida); no se corrió nada` }
  return { ok: true, valor: { url: String(env['SUPABASE_URL']).replace(/\/+$/, ''), clave: String(env['SUPABASE_SECRET_KEY']), fetch: f } }
}

const cabeceras = (clave: string, extra: Record<string, string> = {}): Record<string, string> => ({
  apikey: clave,
  Authorization: `Bearer ${clave}`,
  ...extra,
})

async function pedir(c: ConexionBase, url: string, init: RequestInit, que: string): Promise<Resultado<unknown>> {
  let r: Response
  try {
    r = await c.fetch(url, init)
  } catch {
    return { ok: false, mensaje: `no se pudo conectar con la base al ${que} (error de red)` }
  }
  if (!r.ok) return { ok: false, mensaje: `la base respondió ${r.status} al ${que}` }
  try {
    return { ok: true, valor: (await r.json()) as unknown }
  } catch {
    return { ok: false, mensaje: `la base respondió algo que no es JSON al ${que}` }
  }
}

/**
 * Comprueba el pre-registro vigente (C19, C20): existe, está firmado, `oos_corrido = false` y su `canonical_hash` es el
 * de los archivos de `config/`.
 */
export async function comprobarVigente(c: ConexionBase, hashArchivos: string): Promise<Resultado<PreregistroVigente>> {
  const tabla = `${c.url}/rest/v1/preregistros`
  const r = await pedir(
    c,
    `${tabla}?select=id,canonical_hash,firmado_en,oos_corrido&vigente=eq.true`,
    { method: 'GET', headers: cabeceras(c.clave) },
    'leer preregistros',
  )
  if (!r.ok) return r
  const filas = Array.isArray(r.valor) ? (r.valor as Record<string, unknown>[]) : []
  const fila = filas[0]
  if (fila === undefined) return { ok: false, mensaje: 'no hay pre-registro vigente en la base (RN-25): primero `pnpm backtest prereg` y su firma' }
  if (fila['firmado_en'] === null || fila['firmado_en'] === undefined)
    return { ok: false, mensaje: 'el pre-registro vigente está sin firmar (RN-25): el fuera de muestra no corre sin firma' }
  if (fila['oos_corrido'] !== false)
    return { ok: false, mensaje: 'el fuera de muestra ya corrió (oos_corrido = true): no se repite (RN-25)' }
  if (fila['canonical_hash'] !== hashArchivos)
    return {
      ok: false,
      mensaje: `el hash de los archivos (${hashArchivos}) no es el del pre-registro vigente (${String(fila['canonical_hash'])}): los parámetros cambiaron después de firmar (RN-25)`,
    }
  return { ok: true, valor: { id: String(fila['id']), canonical_hash: hashArchivos } }
}

/** Marca `oos_corrido = true` solo si seguía en `false` (C21): si otra corrida lo marcó antes, falla. */
export async function marcarOosCorrido(c: ConexionBase, id: string): Promise<Resultado<null>> {
  const url = `${c.url}/rest/v1/preregistros?id=eq.${encodeURIComponent(id)}&oos_corrido=eq.false`
  const r = await pedir(
    c,
    url,
    {
      method: 'PATCH',
      headers: cabeceras(c.clave, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
      body: JSON.stringify({ oos_corrido: true }),
    },
    'marcar oos_corrido',
  )
  if (!r.ok) return r
  if (!Array.isArray(r.valor) || r.valor.length !== 1)
    return { ok: false, mensaje: 'no se pudo marcar oos_corrido: otra corrida lo marcó antes; el fuera de muestra no se repite (RN-25)' }
  return { ok: true, valor: null }
}
