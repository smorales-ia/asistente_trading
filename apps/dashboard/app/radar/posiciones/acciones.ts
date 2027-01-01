'use server'

// Server Action de «Cerré» (RF-33 · Spec §8.3 Posiciones · §6.4 `cerrar_posicion`): llama a la RPC de RF-26 con los
// seis argumentos; la base valida (solo el dueño, posición abierta, motivo de la lista, precio > 0) y calcula el
// resultado. Aquí solo se revisa que los números sean números (S12: coma o punto decimal). Ante cualquier problema, el
// mensaje canónico, nunca el texto de Postgres.
// Tanda 3 (Spec §4.6 RF-33 P1 y P4, RF-26 «no estaba preguntado»): «Mover stop» llama a `mover_stop()` y «Cerré» con el
// motivo `no_llenada` va sin precio ni swap (la RPC los deja en `null`).
import { revalidatePath } from 'next/cache'
import { crearClienteServidor } from '../../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../../lib/utils'

export type EstadoCierre = { estado: 'inicial' } | { estado: 'ok' } | { estado: 'error'; mensaje: string }

export type EstadoMoverStop =
  | { estado: 'inicial' }
  | { estado: 'ok' }
  | { estado: 'error'; mensaje: string }
  | { estado: 'rechazado'; mensaje: string }

/** Aviso cuando la base no movió el stop porque iba en contra (spec RF-33 S2 y S3). */
const STOP_EN_CONTRA = 'El stop solo se mueve a favor. No lo movimos y quedó registrada la desviación.'
const SIN_LLENAR = 'no_llenada'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Texto del formulario como número (acepta coma decimal); `null` si viene vacío, `NaN` si no es un número. */
function numeroDe(valor: FormDataEntryValue | null): number | null {
  const texto = String(valor ?? '').trim().replace(',', '.')
  if (texto === '') return null
  const n = Number(texto)
  return Number.isFinite(n) ? n : Number.NaN
}

const textoOpcional = (valor: FormDataEntryValue | null): string | null => {
  const texto = String(valor ?? '').trim()
  return texto === '' ? null : texto
}

export async function cerrarPosicion(_previo: EstadoCierre, formData: FormData): Promise<EstadoCierre> {
  const error: EstadoCierre = { estado: 'error', mensaje: MENSAJE_ERROR }
  try {
    const posicionId = String(formData.get('posicion_id') ?? '')
    if (!UUID.test(posicionId)) return error
    const precio = numeroDe(formData.get('precio'))
    const swap = numeroDe(formData.get('swap_usd'))
    const dolar = numeroDe(formData.get('dolar_observado'))
    const motivo = textoOpcional(formData.get('motivo'))
    if (motivo === null) return error
    // Con «No se llenó» precio y swap pueden faltar (campos deshabilitados); un texto que no es número sigue rechazado.
    const exigeCifras = motivo !== SIN_LLENAR
    if (Number.isNaN(precio) || Number.isNaN(swap)) return error
    if (exigeCifras && (precio === null || swap === null)) return error
    if (dolar !== null && Number.isNaN(dolar)) return error
    const cliente = await crearClienteServidor()
    const { error: fallo } = await cliente.rpc('cerrar_posicion', {
      posicion_id: posicionId,
      precio,
      motivo,
      swap_usd: swap,
      captura_url: textoOpcional(formData.get('captura_url')),
      dolar_observado: dolar,
    })
    if (fallo) return error
    revalidatePath('/radar/posiciones')
    return { estado: 'ok' }
  } catch {
    return error
  }
}

/** «Mover stop» (Spec §4.6 RF-33 P1 · §6.4 `mover_stop`): la base decide si el stop va a favor. En contra no lanza error:
 *  devuelve la posición con su `stop_actual` sin cambiar (spec RF-26 S3), y eso es lo único que aquí se mira. */
export async function moverStop(_previo: EstadoMoverStop, formData: FormData): Promise<EstadoMoverStop> {
  const error: EstadoMoverStop = { estado: 'error', mensaje: MENSAJE_ERROR }
  try {
    const posicionId = String(formData.get('posicion_id') ?? '')
    if (!UUID.test(posicionId)) return error
    const nuevoStop = numeroDe(formData.get('nuevo_stop'))
    if (nuevoStop === null || Number.isNaN(nuevoStop)) return error
    const cliente = await crearClienteServidor()
    const { data, error: fallo } = await cliente.rpc('mover_stop', { posicion_id: posicionId, nuevo_stop: nuevoStop })
    if (fallo || !data || typeof data !== 'object') return error
    const stopActual = (data as { stop_actual?: unknown }).stop_actual
    revalidatePath('/radar/posiciones')
    return Number(stopActual) === nuevoStop ? { estado: 'ok' } : { estado: 'rechazado', mensaje: STOP_EN_CONTRA }
  } catch {
    return error
  }
}
