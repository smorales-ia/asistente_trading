// Pantalla Entrar (`/entrar` · RF-15 S1 · Spec §8.3 «Correo → magic link»): el correo recibe un enlace de Supabase
// Auth; no se crean usuarios. `?error=1` lo pone /auth/confirmar cuando el enlace no sirvió.
import { Alert } from '../../components/ui/alert'
import { MENSAJE_ERROR } from '../../lib/utils'
import { FormularioEntrar } from './formulario-entrar'

export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { error } = await searchParams
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Radar de Oportunidades</h1>
        <p className="text-sm text-neutral-600">Escribe tu correo y te enviamos un enlace para entrar.</p>
      </div>
      {error === '1' ? <Alert variant="destructive">{MENSAJE_ERROR}</Alert> : null}
      <FormularioEntrar />
    </main>
  )
}
