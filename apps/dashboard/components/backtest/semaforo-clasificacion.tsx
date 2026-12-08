import { CircleCheck, CircleX } from 'lucide-react'
import { SIN_DATO } from '../../lib/formato'
import { cn } from '../../lib/utils'
import { Badge } from '../ui/badge'

/** Semáforo de la clasificación que puso la base (RF-11): siempre con texto e icono, nunca solo color (Spec §8.1 · RNF-10). */
export function SemaforoClasificacion({ clasificacion }: { clasificacion: string | null | undefined }) {
  if (clasificacion === 'aprobada')
    return (
      <Badge variant="outline" className={cn('border-semaforo-verde/40 text-semaforo-verde')}>
        <CircleCheck aria-hidden="true" className="size-3.5" />
        Aprobada
      </Badge>
    )
  if (clasificacion === 'descartada')
    return (
      <Badge variant="outline" className={cn('border-semaforo-rojo/40 text-semaforo-rojo')}>
        <CircleX aria-hidden="true" className="size-3.5" />
        Descartada
      </Badge>
    )
  return <span>{SIN_DATO}</span>
}
