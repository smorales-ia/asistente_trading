import { CircleCheck, CircleX } from 'lucide-react'
import type { Clasificacion } from '@/lib/backtest'
import { cn } from '@/lib/utils'

const config = {
  aprobada: { texto: 'Aprobada', icono: CircleCheck, clase: 'border-senal/30 bg-senal/10 text-senal-texto' },
  descartada: { texto: 'Descartada', icono: CircleX, clase: 'border-sistema/30 bg-sistema/10 text-sistema-texto' },
} as const

export function ClasificacionBadge({
  clasificacion,
  texto,
  className,
}: {
  clasificacion: Clasificacion
  texto?: string
  className?: string
}) {
  const { texto: base, icono: Icono, clase } = config[clasificacion]
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-xs font-medium',
        clase,
        className,
      )}
    >
      <Icono className="size-3.5" aria-hidden="true" />
      {texto ?? base}
    </span>
  )
}
