'use server'

// Server Action de Señales (RF-32 · Spec §4.2 Flujo C · §6.4): «Ejecuté» (precio real) o «Ignoré» (motivo) llaman a la
// RPC `decidir_senal` (RF-25), que valida el estado, el vencimiento y los límites y hace la transición. Aquí solo se
// revisa que los datos tengan forma; ante cualquier problema, el mensaje canónico, nunca el texto de Postgres.
import { revalidatePath } from 'next/cache'
import { crearClienteServidor } from '../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../lib/utils'

export type DecisionSenal = 'ejecutada' | 'ignorada'

export type EstadoDecision =
  | { estado: 'inicial' }
  | { estado: 'ok'; decision: DecisionSenal }
  | { estado: 'error'; mensaje: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Número escrito con coma o punto decimal; `null` si no es un número. */
function numeroDe(valor: FormDataEntryValue | null): number | null {
  const texto = String(valor ?? '').trim().replace(',', '.')
  if (texto === '') return null
  const n = Number(texto)
  return Number.isFinite(n) ? n : null
}

export async function decidirSenal(_previo: EstadoDecision, formData: FormData): Promise<EstadoDecision> {
  const error: EstadoDecision = { estado: 'error', mensaje: MENSAJE_ERROR }
  try {
    const senalId = String(formData.get('senal_id') ?? '')
    const decision = String(formData.get('decision') ?? '')
    if (!UUID.test(senalId)) return error
    let precioReal: number | null = null
    let motivo: string | null = null
    if (decision === 'ejecutada') {
      precioReal = numeroDe(formData.get('precio_real'))
      if (precioReal === null || precioReal <= 0) return error
    } else if (decision === 'ignorada') {
      motivo = String(formData.get('motivo') ?? '').trim()
      if (motivo === '') return error
    } else {
      return error
    }
    const cliente = await crearClienteServidor()
    const { error: fallo } = await cliente.rpc('decidir_senal', {
      senal_id: senalId,
      decision,
      precio_real: precioReal,
      motivo,
    })
    if (fallo) return error
    revalidatePath('/radar')
    return { estado: 'ok', decision }
  } catch {
    return error
  }
}
