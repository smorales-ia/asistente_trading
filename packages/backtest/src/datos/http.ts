// Cliente HTTP de las descargas (RF-03): `fetch` y `sleep` inyectables (los tests nunca salen a la red, DE-12),
// reintentos con espera creciente ante error de red, 429 o 5xx; cualquier otro 4xx no se reintenta. Una fuente puede
// pasar sus propios reintentos (`OpcionReintentos`, #46); sin ellos, los de siempre.
// Sigue las redirecciones (opción por defecto de `fetch`): FRED las usa (Spec §7.1).

/** Intentos totales por URL (el primero más los reintentos). */
export const MAX_INTENTOS = 4
/** Espera antes del primer reintento; se duplica en cada uno (1 s, 2 s, 4 s). */
export const ESPERA_BASE_MS = 1000

/**
 * User-Agent genérico de navegador: el BLS puede bloquear otros (Spec §7.1). Sin datos de contacto.
 * **Nunca declarar Linux aquí.** Yahoo (RF-03) responde 429 a todo pedido cuyo User-Agent diga `X11; Linux x86_64`,
 * sea cual sea la versión de Chrome, y contesta 200 al mismo pedido con el sistema de escritorio de abajo. Medido el
 * 15-dic-2026 desde el PC del responsable con `fetch` de Node 22 (12 pedidos, separación perfecta): Linux+Chrome 124
 * y Linux+Chrome 131 dieron 429; Windows+Chrome 124 y Windows+Chrome 131 dieron 200. Ni el protocolo (HTTP/1.1 o
 * HTTP/2), ni `Accept`, `Accept-Language`, `Referer` u `Origin`, ni el rango de fechas cambian nada. FRED, la Fed y el
 * BLS devuelven lo mismo byte por byte con los dos sistemas, así que el cambio no los toca.
 */
export const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export type Dormir = (ms: number) => Promise<void>

export interface Red {
  fetch: typeof fetch
  sleep: Dormir
}

/**
 * Reintentos a medida de una fuente (#46, Yahoo ante 429): `intentos` totales; espera antes del reintento k =
 * `esperaBaseMs × 2^(k−1)`; si la respuesta trae `Retry-After` con un entero de segundos, la espera es
 * `min(max(calendario, Retry-After), esperaMaxMs)` (nunca acorta el calendario). Un `Retry-After` con fecha se ignora.
 */
export interface OpcionReintentos {
  intentos: number
  esperaBaseMs: number
  esperaMaxMs: number
}

const reintentable = (status: number): boolean => status === 429 || status >= 500

/** `Retry-After` en ms si es un entero de segundos; si no (falta o es una fecha HTTP), `null`. */
function retryAfterMs(r: Response): number | null {
  const v = r.headers.get('Retry-After')?.trim()
  return v !== undefined && /^\d+$/.test(v) ? Number(v) * 1000 : null
}

/**
 * Pide `url` hasta `MAX_INTENTOS` veces (o `reintentos.intentos`). Devuelve la respuesta 2xx o rechaza con el status
 * (o el error de red). Sin `reintentos`, esperas de 1, 2 y 4 s y `Retry-After` ignorado.
 */
export async function pedirConReintentos(url: string, red: Red, init?: RequestInit, reintentos?: OpcionReintentos): Promise<Response> {
  const intentos = reintentos?.intentos ?? MAX_INTENTOS
  const base = reintentos?.esperaBaseMs ?? ESPERA_BASE_MS
  let ultimo = ''
  let pide: number | null = null
  for (let intento = 1; intento <= intentos; intento++) {
    if (intento > 1) {
      const calendario = base * 2 ** (intento - 2)
      await red.sleep(reintentos && pide !== null ? Math.min(Math.max(calendario, pide), reintentos.esperaMaxMs) : calendario)
    }
    pide = null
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
    pide = retryAfterMs(r)
  }
  throw new Error(`GET ${url}: ${ultimo} tras ${intentos} intentos`)
}
