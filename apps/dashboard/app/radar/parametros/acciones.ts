'use server'

// Server Action de «Publicar versión» (RF-36 · Spec §8.3 Parámetros · §6.4 `nueva_version_parametros`): manda el
// borrador, el motivo y la casilla de emergencia a la RPC, que decide (solo el dueño, una versión por mes salvo
// emergencia con motivo) y guarda la fila nueva. Aquí solo se revisa que el borrador sea un objeto JSON. Ante cualquier
// problema, el mensaje canónico, nunca el código ni el texto de Postgres (S5).
import { revalidatePath } from 'next/cache'
import { leerBorrador } from '../../../lib/radar/parametros'
import { crearClienteServidor } from '../../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../../lib/utils'

export type EstadoPublicar =
  | { estado: 'inicial' }
  | { estado: 'publicado'; version: number | null }
  | { estado: 'error'; mensaje: string }

export async function publicarVersion(_previo: EstadoPublicar, formData: FormData): Promise<EstadoPublicar> {
  const error: EstadoPublicar = { estado: 'error', mensaje: MENSAJE_ERROR }
  try {
    const borrador = leerBorrador(String(formData.get('contenido') ?? ''))
    if (!borrador.ok) return error
    const texto = String(formData.get('motivo') ?? '').trim()
    const cliente = await crearClienteServidor()
    const { data, error: fallo } = await cliente.rpc('nueva_version_parametros', {
      contenido: borrador.contenido,
      motivo: texto === '' ? null : texto,
      emergencia: formData.get('emergencia') !== null,
    })
    if (fallo) return error
    const version = (data as { version?: unknown } | null)?.version
    revalidatePath('/radar/parametros')
    return { estado: 'publicado', version: typeof version === 'number' ? version : null }
  } catch {
    return error
  }
}
