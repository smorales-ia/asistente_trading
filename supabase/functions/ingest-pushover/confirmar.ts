// RF-29 · Edge Function `ingest-pushover`: el callback de Pushover cuando Sergio confirma un aviso emergency (Spec §7.4,
// §4.2 Flujo E). Pushover no firma sus callbacks: la URL que arma RD-notificar lleva `id` y `firma` = HMAC-SHA256 del
// `id` con `N8N_HMAC_SECRET` (spec RF-29 S7). Sin una firma válida responde 401 y no escribe nada.
// Lógica pura con APIs web estándar (Request, Response, crypto.subtle, URLSearchParams): corre en Deno y en Vitest.
// Orden de revisión: método 405 → secreto configurado 500 → `id` y `firma` 401 → formulario 400 →
// `confirmar_notificacion` 200 / 500. Nunca escribe en un log el secreto, la firma ni `acknowledged_by` (RNF-04).
import { compararSecreto } from '../ingest/ingest.ts'

/** Llama a la RPC `confirmar_notificacion(id, confirmada_en)`; resuelve `true` si la fila pasó a `confirmada`. */
export type Confirmar = (id: string, confirmadaEn: string) => Promise<boolean>

export interface OpcionesConfirmar {
  /** `N8N_HMAC_SECRET` del entorno; vacío o sin definir → 500 a todo. */
  secreto: string | undefined
  confirmar: Confirmar
}

function responder(status: number): Response {
  return new Response(status === 200 ? '{"ok":true}' : '{"ok":false}', {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

async function hmacHex(texto: string, secreto: string): Promise<string> {
  const clave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secreto),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const firma = new Uint8Array(await crypto.subtle.sign('HMAC', clave, new TextEncoder().encode(texto)))
  return Array.from(firma, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** ¿`firma` es el HMAC-SHA256 hex del `id`? Compara en tiempo constante (`compararSecreto` de RF-21 S4). */
export async function firmaValida(id: string, firma: string, secreto: string): Promise<boolean> {
  return compararSecreto(await hmacHex(id, secreto), firma)
}

/** Crea el manejador del callback. `index.ts` le pasa el secreto del entorno y la llamada a la RPC. */
export function crearConfirmar({ secreto, confirmar }: OpcionesConfirmar): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') return responder(405)
    if (typeof secreto !== 'string' || secreto === '') return responder(500)

    const parametros = new URL(req.url).searchParams
    const id = parametros.get('id') ?? ''
    const firma = parametros.get('firma') ?? ''
    if (id === '' || firma === '' || !(await firmaValida(id, firma, secreto))) return responder(401)

    let formulario: URLSearchParams
    try {
      formulario = new URLSearchParams(await req.text())
    } catch {
      return responder(400)
    }
    const confirmadoEn = formulario.get('acknowledged_at') ?? ''
    if (formulario.get('acknowledged') !== '1' || !/^\d{1,12}$/.test(confirmadoEn)) return responder(400)

    try {
      // `false` (ya confirmada, o no es un emergency enviado) también es 200: Pushover no debe reintentar.
      await confirmar(id, new Date(Number(confirmadoEn) * 1000).toISOString())
      return responder(200)
    } catch {
      // Sin el texto del error: podría traer el detalle de la base (RNF-04).
      return responder(500)
    }
  }
}
