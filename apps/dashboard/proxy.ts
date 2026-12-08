// Proxy de Next.js (sucesor del middleware): solo refresca la sesión de Supabase en las cookies. Nunca redirige: la
// redirección a /entrar la hace `exigirSesion()` en cada página (RF-15 C1, C28). Sin configuración, deja pasar.
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest): Promise<NextResponse> {
  let respuesta = NextResponse.next({ request })
  const url = process.env['SUPABASE_URL']
  const clave = process.env['SUPABASE_PUBLISHABLE_KEY']
  if (!url || !clave) return respuesta

  const cliente = createServerClient(url, clave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value)
        respuesta = NextResponse.next({ request })
        for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options)
      },
    },
  })
  try {
    await cliente.auth.getUser()
  } catch {
    // Sin servicio la página decide (mensaje canónico o /entrar); el proxy no cambia la respuesta.
  }
  return respuesta
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
