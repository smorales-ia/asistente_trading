// Cliente de Supabase de servidor (Spec §6 · RNF-04 · skill plataforma-datos): Server Components, Server Actions y
// Route Handlers leen con la clave `publishable` y la sesión del usuario (cookies), bajo RLS. La URL y la clave salen
// del entorno, nunca del código; sin ellas no se crea el cliente (la pantalla muestra el mensaje canónico).
import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export type ClienteServidor = SupabaseClient

/** Ruta de entrada (magic link) a la que va quien no tiene sesión (Spec §3.3 RF-15). */
export const RUTA_ENTRAR = '/entrar'

function configuracion(): { url: string; clave: string } {
  const url = process.env['SUPABASE_URL']
  const clave = process.env['SUPABASE_PUBLISHABLE_KEY']
  if (!url || !clave) throw new Error('Falta la configuración del servidor de datos')
  return { url, clave }
}

/** URL y clave `publishable` para el cliente del navegador (Realtime de Señales, RF-32 S6): las mismas del servidor,
 *  pasadas por props, sin variables públicas nuevas. Lanza si falta una. */
export function configuracionPublica(): { url: string; clave: string } {
  return configuracion()
}

/** Cliente con la sesión del usuario. Lanza si falta la configuración (sin llamar a Supabase). */
export async function crearClienteServidor(): Promise<ClienteServidor> {
  const { url, clave } = configuracion()
  const almacen = await cookies()
  return createServerClient(url, clave, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options)
        } catch {
          // En un Server Component no se pueden escribir cookies: las refresca proxy.ts.
        }
      },
    },
  })
}

/** Usuario de la sesión, o `null` si no hay sesión o no se pudo leer. */
export async function obtenerUsuario(cliente: Pick<ClienteServidor, 'auth'>): Promise<User | null> {
  try {
    const { data } = await cliente.auth.getUser()
    return data?.user ?? null
  } catch {
    return null
  }
}

/** Exige sesión en cualquier página de `/backtest/**`: sin usuario redirige a `/entrar`. */
export async function exigirSesion(cliente?: ClienteServidor): Promise<User> {
  const c = cliente ?? (await crearClienteServidor())
  const usuario = await obtenerUsuario(c)
  if (!usuario) redirect(RUTA_ENTRAR)
  return usuario
}
