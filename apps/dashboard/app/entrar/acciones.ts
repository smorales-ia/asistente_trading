'use server'

// Server Action de Entrar (RF-15 S1 · Spec §8.3 «Correo → magic link» · DE-08): pide a Supabase Auth que envíe el
// enlace al correo, sin crear usuarios (registro cerrado). El enlace vuelve a /auth/confirmar del mismo origen. Ante
// cualquier problema devuelve el mensaje canónico, nunca el detalle del servicio.
import { headers } from 'next/headers'
import { crearClienteServidor } from '../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../lib/utils'

export type EstadoEntrar = { estado: 'inicial' } | { estado: 'enviado' } | { estado: 'error'; mensaje: string }

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function enviarEnlace(_previo: EstadoEntrar, formData: FormData): Promise<EstadoEntrar> {
  const error: EstadoEntrar = { estado: 'error', mensaje: MENSAJE_ERROR }
  try {
    const correo = String(formData.get('correo') ?? '').trim()
    if (correo.length > 254 || !CORREO.test(correo)) return error
    const origen = (await headers()).get('origin')
    if (!origen) return error
    const destino = new URL('/auth/confirmar', origen)
    if (destino.protocol !== 'https:' && destino.protocol !== 'http:') return error
    const cliente = await crearClienteServidor()
    const { error: fallo } = await cliente.auth.signInWithOtp({
      email: correo,
      options: { emailRedirectTo: destino.toString(), shouldCreateUser: false },
    })
    return fallo ? error : { estado: 'enviado' }
  } catch {
    return error
  }
}
