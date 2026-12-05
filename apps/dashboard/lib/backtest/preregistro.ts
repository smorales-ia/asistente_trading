// Lector del pre-registro vigente (RF-17 · Spec §6.2 `preregistros`): una consulta de solo lectura con el cliente que
// recibe (la sesión del usuario, bajo RLS). Devuelve la fila, «vacío» o «error», nunca el detalle de la base.
import type { ClienteServidor } from '../supabase/servidor'

export interface Preregistro {
  canonical_hash: string
  tag_git: string | null
  contenido_md: string
  firmado_en: string | null
  firmado_por: string | null
  oos_corrido: boolean
}

export type ResultadoPreregistro = { estado: 'ok'; preregistro: Preregistro } | { estado: 'vacio' } | { estado: 'error' }

/** Lo que se usa del cliente de servidor (en los tests, un doble). */
export type ClienteLectura = Pick<ClienteServidor, 'from'>

const COLUMNAS = 'canonical_hash, tag_git, contenido_md, firmado_en, firmado_por, oos_corrido'

export async function cargarPreregistro(cliente: ClienteLectura): Promise<ResultadoPreregistro> {
  try {
    const { data, error } = await cliente.from('preregistros').select(COLUMNAS).eq('vigente', true).maybeSingle()
    if (error) return { estado: 'error' }
    if (data === null || data === undefined) return { estado: 'vacio' }
    return { estado: 'ok', preregistro: data as Preregistro }
  } catch {
    return { estado: 'error' }
  }
}
