// Layout del Dashboard del Radar (`/radar/**` · IF-02 · Spec §4.4 · RF-32 S10): exige sesión antes de pintar (sin
// sesión redirige a `/entrar`) y pone el menú del radar sobre cada pantalla. Server Component; la RLS sigue como segunda
// capa. Sin configuración del servidor, el mensaje canónico.
import type { ReactNode } from 'react'
import { NavegacionRadar } from '../../components/radar/navegacion-radar'
import { Alert } from '../../components/ui/alert'
import { crearClienteServidor, exigirSesion, type ClienteServidor } from '../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../lib/utils'

export const dynamic = 'force-dynamic'

export default async function Layout({ children }: { children: ReactNode }) {
  let cliente: ClienteServidor
  try {
    cliente = await crearClienteServidor()
  } catch {
    return (
      <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
        <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
      </main>
    )
  }
  await exigirSesion(cliente)
  return (
    <>
      <NavegacionRadar />
      {children}
    </>
  )
}
