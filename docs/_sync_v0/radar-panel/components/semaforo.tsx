import { cn } from '@/lib/utils'

export type NivelSemaforo = 'senal' | 'atencion' | 'sistema' | 'neutro'

const punto: Record<NivelSemaforo, string> = {
  senal: 'bg-senal',
  atencion: 'bg-atencion',
  sistema: 'bg-sistema',
  neutro: 'bg-muted-foreground',
}

const texto: Record<NivelSemaforo, string> = {
  senal: 'text-senal-texto',
  atencion: 'text-atencion-texto',
  sistema: 'text-sistema-texto',
  neutro: 'text-muted-foreground',
}

export function PuntoSemaforo({ nivel, pulsante = false, className }: { nivel: NivelSemaforo; pulsante?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('relative inline-flex size-2 shrink-0', className)}>
      {pulsante && <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-60', punto[nivel])} />}
      <span className={cn('relative inline-flex size-2 rounded-full', punto[nivel])} />
    </span>
  )
}

export function Semaforo({
  nivel,
  children,
  pulsante,
  className,
}: {
  nivel: NivelSemaforo
  children: React.ReactNode
  pulsante?: boolean
  className?: string
}) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-sm font-medium', texto[nivel], className)}>
      <PuntoSemaforo nivel={nivel} pulsante={pulsante} />
      <span>{children}</span>
    </span>
  )
}
