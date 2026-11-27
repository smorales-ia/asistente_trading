import Link from 'next/link'
import { Layers } from 'lucide-react'

export function EstadoVacioPosiciones() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border bg-card px-6 py-12 text-center">
      <Layers className="size-6 text-muted-foreground" aria-hidden="true" />
      <p className="text-base font-medium">No tienes posiciones abiertas.</p>
      <p className="text-sm text-muted-foreground">
        Cuando registres una ejecución en{' '}
        <Link href="/radar" className="font-medium text-acento-texto underline-offset-4 hover:underline">
          Señales
        </Link>
        , aparecerá aquí.
      </p>
    </div>
  )
}
