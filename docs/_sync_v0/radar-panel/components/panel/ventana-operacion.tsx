'use client'

import { Clock } from 'lucide-react'
import { useAhora } from '@/hooks/use-ahora'
import { estadoVentana, formatoDuracion } from '@/lib/formato'
import { cn } from '@/lib/utils'

export function VentanaOperacion() {
  const ahora = useAhora()

  if (!ahora) {
    return <span className="h-7 w-52 animate-pulse rounded-full bg-muted" aria-hidden="true" />
  }

  const ventana = estadoVentana(ahora)

  return (
    <span
      className={cn(
        'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium tabular-nums',
        ventana.abierta
          ? 'border-atencion/40 bg-atencion/10 text-atencion-texto'
          : 'border-border bg-card text-muted-foreground',
      )}
    >
      <Clock className="size-3.5" aria-hidden="true" />
      {ventana.abierta
        ? `Ventana abierta · quedan ${formatoDuracion(ventana.minutos)}`
        : `Ventana 21:05–21:40 · faltan ${formatoDuracion(ventana.minutos)}`}
    </span>
  )
}
