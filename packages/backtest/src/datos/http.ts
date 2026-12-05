// Cliente HTTP de las descargas (RF-03): `fetch` y `sleep` inyectables (los tests nunca salen a la red, DE-12),
// reintentos con espera creciente ante error de red, 429 o 5xx; cualquier otro 4xx no se reintenta.
// Sigue las redirecciones (opción por defecto de `fetch`): FRED las usa (Spec §7.1).

/** Intentos totales por URL (el primero más los reintentos). */
export const MAX_INTENTOS = 4
/** Espera antes del primer reintento; se duplica en cada uno (1 s, 2 s, 4 s). */
export const ESPERA_BASE_MS = 1000

/** User-Agent genérico de navegador: el BLS puede bloquear otros (Spec §7.1). Sin datos de contacto. */
export const USER_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'

export type Dormir = (ms: number) => Promise<void>

export interface Red {
  fetch: typeof fetch
  sleep: Dormir
}

const reintentable = (status: number): boolean => status === 429 || status >= 500

/** Pide `url` hasta `MAX_INTENTOS` veces. Devuelve la respuesta 2xx o rechaza con el status (o el error de red). */
export async function pedirConReintentos(url: string, red: Red, init?: RequestInit): Promise<Response> {
  let ultimo = ''
  for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
    if (intento > 1) await red.sleep(ESPERA_BASE_MS * 2 ** (intento - 2))
    let r: Response
    try {
      r = await red.fetch(url, init)
    } catch (e) {
      ultimo = `error de red (${(e as Error).message})`
      continue
    }
    if (r.ok) return r
    ultimo = `HTTP ${r.status}`
    if (!reintentable(r.status)) throw new Error(`GET ${url}: ${ultimo}`)
  }
  throw new Error(`GET ${url}: ${ultimo} tras ${MAX_INTENTOS} intentos`)
}
