'use server'

// Server Action de «Reintentar notificación» (RF-35 · Spec §8.3 Sistema · S3): llama a la RPC
// `reintentar_notificacion`, que valida que quien llama sea el dueño y que la fila esté fallida, la vuelve a la cola y
// la avisa a n8n (RF-29). Aquí solo se revisa la forma del id. Ante cualquier problema, el mensaje canónico.
import { revalidatePath } from 'next/cache'
import { crearClienteServidor } from '../../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../../lib/utils'

export type ResultadoReintento = { ok: true } | { ok: false; mensaje: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function reintentarNotificacion(id: string): Promise<ResultadoReintento> {
  const error: ResultadoReintento = { ok: false, mensaje: MENSAJE_ERROR }
  try {
    if (typeof id !== 'string' || !UUID.test(id)) return error
    const cliente = await crearClienteServidor()
    const { error: fallo } = await cliente.rpc('reintentar_notificacion', { p_notificacion_id: id })
    if (fallo) return error
    revalidatePath('/radar/sistema')
    return { ok: true }
  } catch {
    return error
  }
}
