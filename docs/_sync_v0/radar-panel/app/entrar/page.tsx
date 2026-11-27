import type { Metadata } from 'next'
import { Radar } from 'lucide-react'
import { FormularioEntrar } from '@/components/entrar/formulario-entrar'

export const metadata: Metadata = {
  title: 'Entrar · Radar de Oportunidades',
  robots: { index: false, follow: false },
}

export default function EntrarPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex items-center justify-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Radar className="size-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold">Radar de Oportunidades</span>
        </div>
        <div className="flex flex-col gap-5 rounded-xl border bg-card p-6">
          <div className="flex flex-col gap-1">
            <h1 className="text-lg font-semibold">Entrar</h1>
            <p className="text-sm text-pretty text-muted-foreground">
              Te enviaremos un enlace de acceso. No hay registro ni contraseña: solo el dueño del radar puede entrar.
            </p>
          </div>
          <FormularioEntrar />
        </div>
      </div>
    </main>
  )
}
