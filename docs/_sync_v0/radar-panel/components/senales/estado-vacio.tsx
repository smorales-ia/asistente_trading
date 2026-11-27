'use client'

import { Radar } from 'lucide-react'
import { useAhora } from '@/hooks/use-ahora'
import { formatoDuracion, formatoFecha, formatoHoraCierre, proximoCierre } from '@/lib/formato'

export function EstadoVacio() {
  const ahora = useAhora()
  const cierre = ahora ? proximoCierre(ahora) : null

  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-12 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-muted">
        <Radar className="size-5 text-muted-foreground" aria-hidden="true" />
      </span>
      <p className="max-w-md text-pretty font-medium">
        Sin señales hoy. El radar revisa cada activo al cierre (19:00 Chile · 17:00 NY).
      </p>
      <p className="text-sm text-muted-foreground tabular-nums">
        {cierre
          ? `Próximo cierre: ${formatoFecha(cierre.fecha)}, ${formatoHoraCierre(cierre.fecha)} · faltan ${formatoDuracion(cierre.minutos)}`
          : 'Calculando el próximo cierre…'}
      </p>
    </div>
  )
}
