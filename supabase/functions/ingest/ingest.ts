// RF-21 · Edge Function `ingest`: la puerta de entrada del webhook de TradingView (Spec §4.3 RF-21, §7.2, DE-05).
// Solo revisa que el aviso venga de TradingView (IP de origen y secreto `k` en tiempo constante), lo guarda en
// `eventos_webhook` y responde enseguida. Nunca procesa: `detectar` lo lanza el trigger de RF-22.
// Lógica pura con APIs web estándar (Request, Response, crypto.subtle, TextEncoder): corre en Deno y en Vitest.
// Orden de revisión (spec RF-21 S3): método 405 → IP 403 → TV_SECRET configurado 500 → JSON y `k` 401 → campos 400 →
// inserción 200 / 500. Ningún camino escribe el secreto en un log ni en la respuesta (RNF-04).

/** IPs de origen de los webhooks de TradingView (Spec §7.2). */
export const IPS_TRADINGVIEW: readonly string[] = Object.freeze([
  '52.89.214.238',
  '34.212.75.30',
  '54.218.53.128',
  '52.32.178.7',
])

/** Fila que `ingest` guarda en `eventos_webhook`; `id`, `recibido_en` y `procesado_en` los pone la base (RF-20). */
export interface FilaEvento {
  alert_name: string
  symbol: string
  bar_time: string
  payload: Record<string, unknown>
  ip_origen: string
}

export interface ErrorBase {
  code?: string
  message?: string
}

export type Insertar = (fila: FilaEvento) => Promise<{ error: ErrorBase | null }>

export interface OpcionesIngest {
  /** `TV_SECRET` del entorno; vacío o sin definir → 500 a todo. */
  secreto: string | undefined
  insertar: Insertar
}

/** Código de Postgres para una clave única repetida: el reintento de TradingView (RNF-03). */
const DUPLICADO = '23505'

function responder(status: number): Response {
  return new Response(status === 200 ? '{"ok":true}' : '{"ok":false}', {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

/** IP de origen: el primer valor de `x-forwarded-for`, sin espacios (spec RF-21 S2). */
export function ipDeOrigen(req: Request): string | null {
  const cabecera = req.headers.get('x-forwarded-for')
  if (cabecera === null) return null
  const primera = (cabecera.split(',')[0] ?? '').trim()
  return primera === '' ? null : primera
}

async function resumen(texto: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)))
}

/**
 * Compara dos textos en tiempo constante (RNF-04, spec RF-21 S4): compara los SHA-256 de ambos (siempre 32 bytes)
 * acumulando las diferencias byte a byte, sin salir antes según el contenido.
 */
export async function compararSecreto(a: string, b: string): Promise<boolean> {
  const [ra, rb] = await Promise.all([resumen(a), resumen(b)])
  let diferencia = ra.length ^ rb.length
  for (let i = 0; i < ra.length; i++) diferencia |= (ra[i] ?? 0) ^ (rb[i] ?? 0)
  return diferencia === 0
}

/** `alert_name` del evento: el campo `s` del JSON del Pine (spec RF-21 S1; una sola función para cambiarla). */
export function nombreAlerta(cuerpo: Record<string, unknown>): string {
  return cuerpo['s'] as string
}

const textoNoVacio = (v: unknown): v is string => typeof v === 'string' && v !== ''

/** Crea el manejador de `ingest`. `index.ts` le pasa el secreto del entorno y la función que inserta. */
export function crearIngest({ secreto, insertar }: OpcionesIngest): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') return responder(405)

    const ip = ipDeOrigen(req)
    if (ip === null || !IPS_TRADINGVIEW.includes(ip)) return responder(403)

    if (typeof secreto !== 'string' || secreto === '') return responder(500)

    let cuerpo: unknown
    try {
      cuerpo = JSON.parse(await req.text())
    } catch {
      return responder(401)
    }
    if (cuerpo === null || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) return responder(401)
    const datos = cuerpo as Record<string, unknown>
    const k = datos['k']
    if (typeof k !== 'string' || !(await compararSecreto(k, secreto))) return responder(401)

    const t = datos['t']
    if (!textoNoVacio(datos['s']) || !textoNoVacio(datos['sym']) || typeof t !== 'number' || !Number.isFinite(t)) {
      return responder(400)
    }
    const barTime = new Date(t)
    if (Number.isNaN(barTime.getTime())) return responder(400)

    // El payload se guarda sin `k` (spec RF-21 S5): un secreto nunca vive en una tabla.
    const payload: Record<string, unknown> = {}
    for (const [clave, valor] of Object.entries(datos)) if (clave !== 'k') payload[clave] = valor

    const fila: FilaEvento = {
      alert_name: nombreAlerta(datos),
      symbol: datos['sym'] as string,
      bar_time: barTime.toISOString(),
      payload,
      ip_origen: ip,
    }

    try {
      const { error } = await insertar(fila)
      if (error && error.code !== DUPLICADO) return responder(500)
    } catch {
      return responder(500)
    }
    return responder(200)
  }
}
