// Vuelta del magic link (RF-15 S1 · DE-08): canjea `code` por la sesión y lleva a /radar (Spec §4.6 INT-1 P5; desde ahí
// se enlaza la Consola de Backtest). Cualquier otro destino de la URL (`next`, …) se ignora: sin redirección abierta. Si
// el enlace no sirve, vuelve a /entrar?error=1.
import { NextResponse } from 'next/server'
import { crearClienteServidor, RUTA_ENTRAR } from '../../../lib/supabase/servidor'

export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const fallo = (): Response => NextResponse.redirect(new URL(`${RUTA_ENTRAR}?error=1`, url.origin))
  const code = url.searchParams.get('code')
  if (!code) return fallo()
  try {
    const cliente = await crearClienteServidor()
    const { error } = await cliente.auth.exchangeCodeForSession(code)
    if (error) return fallo()
  } catch {
    return fallo()
  }
  return NextResponse.redirect(new URL('/radar', url.origin))
}
