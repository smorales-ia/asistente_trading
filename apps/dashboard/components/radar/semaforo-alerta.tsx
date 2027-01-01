// Semáforo de Sistema (RF-35 · Spec §8.1 paleta · RNF-10): el estado de una alerta de TradingView y el de un job,
// siempre con icono y texto, nunca solo color. Verde = sana / OK; ámbar = por expirar; rojo = sistema (sin latido,
// expirada, error). El estado lo decide la base; aquí solo se pinta. Sin estado ni eventos.
import { CircleCheck, CircleMinus, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react'
import { SIN_DATO } from '../../lib/formato'
import { cn } from '../../lib/utils'
import { Badge } from '../ui/badge'

interface Aspecto {
  texto: string
  clase: string
  Icono: LucideIcon
}

const VERDE = 'border-semaforo-verde/40 text-semaforo-verde'
const AMBAR = 'border-semaforo-ambar/40 text-semaforo-ambar'
const ROJO = 'border-semaforo-rojo/40 text-semaforo-rojo'

const ALERTAS: Readonly<Record<string, Aspecto>> = {
  sana: { texto: 'Sana', clase: VERDE, Icono: CircleCheck },
  por_expirar: { texto: 'Por expirar', clase: AMBAR, Icono: TriangleAlert },
  sin_latido: { texto: 'Sin latido', clase: ROJO, Icono: CircleX },
  expirada: { texto: 'Expirada', clase: ROJO, Icono: CircleX },
}

const JOBS: Readonly<Record<string, Aspecto>> = {
  ok: { texto: 'OK', clase: VERDE, Icono: CircleCheck },
  error: { texto: 'Error', clase: ROJO, Icono: CircleX },
  omitido: { texto: 'Omitido', clase: 'border-neutral-300 text-neutral-700', Icono: CircleMinus },
}

function Insignia({ aspecto }: { aspecto: Aspecto | undefined }) {
  if (!aspecto) return <span>{SIN_DATO}</span>
  const { Icono } = aspecto
  return (
    <Badge variant="outline" className={cn(aspecto.clase)}>
      <Icono aria-hidden="true" className="size-3.5" />
      {aspecto.texto}
    </Badge>
  )
}

export function SemaforoAlerta({ estado }: { estado: string | null | undefined }) {
  return <Insignia aspecto={estado ? ALERTAS[estado] : undefined} />
}

export function EstadoJob({ estado }: { estado: string | null | undefined }) {
  return <Insignia aspecto={estado ? JOBS[estado] : undefined} />
}
