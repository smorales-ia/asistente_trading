// Layout de la Consola de Backtest (`/backtest/**` · IF-01 · Spec §3.2 · INT-1): exige sesión antes de pintar (sin
// sesión redirige a `/entrar`, RF-15) y pone el menú sobre cada pantalla. Server Component; RLS sigue como segunda capa.
import type { ReactNode } from 'react'
import { NavegacionBacktest } from '../../components/backtest/navegacion-backtest'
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
      <main className="mx-auto flex max-w-7xl flex-col gap-4 p-6">
        <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
      </main>
    )
  }
  await exigirSesion(cliente)
  return (
    <>
      <NavegacionBacktest />
      {children}
    </>
  )
}
