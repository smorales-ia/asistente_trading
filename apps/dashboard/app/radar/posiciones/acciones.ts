'use server'

// Server Action de «Cerré» (RF-33 · Spec §8.3 Posiciones · §6.4 `cerrar_posicion`): llama a la RPC de RF-26 con los
// seis argumentos; la base valida (solo el dueño, posición abierta, motivo de la lista, precio > 0) y calcula el
// resultado. Aquí solo se revisa que los números sean números (S12: coma o punto decimal). Ante cualquier problema, el
// mensaje canónico, nunca el texto de Postgres.
import { revalidatePath } from 'next/cache'
import { crearClienteServidor } from '../../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../../lib/utils'

export type EstadoCierre = { estado: 'inicial' } | { estado: 'ok' } | { estado: 'error'; mensaje: string }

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
    if (precio === null || Number.isNaN(precio) || swap === null || Number.isNaN(swap)) return error
    if (dolar !== null && Number.isNaN(dolar)) return error
    if (motivo === null) return error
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
