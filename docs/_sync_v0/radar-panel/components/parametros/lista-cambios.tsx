import { ArrowRight } from 'lucide-react'
import { GRUPOS, formatoValor, type Cambio } from '@/lib/parametros'

export function ListaCambios({ cambios }: { cambios: Cambio[] }) {
  if (cambios.length === 0) {
    return <p className="text-sm text-muted-foreground">Sin cambios en los parámetros.</p>
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {cambios.map(({ campo, antes, despues }) => (
        <li key={campo.clave} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
          <span className="text-muted-foreground">{GRUPOS.find((g) => g.id === campo.grupo)?.titulo} ·</span>
          <span className="font-medium">{campo.etiqueta}</span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <del className="text-muted-foreground">
              <span className="sr-only">antes </span>
              {formatoValor(campo, antes)}
            </del>
            <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <ins className="rounded bg-primary/10 px-1 font-semibold text-primary no-underline">
              <span className="sr-only">ahora </span>
              {formatoValor(campo, despues)}
            </ins>
          </span>
        </li>
      ))}
    </ul>
  )
}
