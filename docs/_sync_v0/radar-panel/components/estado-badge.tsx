import {
  Ban,
  BellRing,
  CircleCheck,
  CircleDot,
  CircleSlash,
  Clock,
  EyeOff,
  Minus,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { EstadoPosicion, EstadoSenal } from '@/lib/types'

type Tono = 'senal' | 'atencion' | 'sistema' | 'neutro'

const tonos: Record<Tono, string> = {
  senal: 'border-senal/30 bg-senal/10 text-senal-texto',
  atencion: 'border-atencion/40 bg-atencion/10 text-atencion-texto',
  sistema: 'border-sistema/30 bg-sistema/10 text-sistema-texto',
  neutro: 'border-border bg-muted text-muted-foreground',
}

const config: Record<EstadoSenal | EstadoPosicion, { texto: string; tono: Tono; icono: LucideIcon }> = {
  nueva: { texto: 'Nueva', tono: 'senal', icono: Sparkles },
  notificada: { texto: 'Notificada', tono: 'senal', icono: BellRing },
  ejecutada: { texto: 'Ejecutada', tono: 'senal', icono: CircleCheck },
  ignorada: { texto: 'Ignorada', tono: 'neutro', icono: EyeOff },
  rechazada: { texto: 'Rechazada', tono: 'neutro', icono: Ban },
  vencida: { texto: 'Vencida', tono: 'neutro', icono: Clock },
  cancelada: { texto: 'Cancelada', tono: 'neutro', icono: CircleSlash },
  abierta: { texto: 'Abierta', tono: 'senal', icono: CircleDot },
  breakeven: { texto: 'En breakeven', tono: 'neutro', icono: ShieldCheck },
  reducida: { texto: 'Reducida', tono: 'atencion', icono: Minus },
  cerrada: { texto: 'Cerrada', tono: 'neutro', icono: CircleSlash },
}

export function EstadoBadge({ estado, className }: { estado: EstadoSenal | EstadoPosicion; className?: string }) {
  const { texto, tono, icono: Icono } = config[estado]
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-xs font-medium',
        tonos[tono],
        className,
      )}
    >
      <Icono className="size-3.5" aria-hidden="true" />
      {texto}
    </span>
  )
}
