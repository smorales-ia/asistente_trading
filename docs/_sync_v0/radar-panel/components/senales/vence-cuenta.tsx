'use client'

import { useAhora } from '@/hooks/use-ahora'
import { formatoDuracion, proximoCierre } from '@/lib/formato'

export function VenceCuenta() {
  const ahora = useAhora()
  if (!ahora) return <span className="inline-block h-4 w-40 animate-pulse rounded bg-muted" aria-hidden="true" />
  const { minutos } = proximoCierre(ahora)
  return <span className="tabular-nums">Vence al próximo cierre · {formatoDuracion(minutos)}</span>
}
