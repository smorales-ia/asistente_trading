import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { EstadoBadge } from '@/components/estado-badge'
import { decimalesDePrecio, formatoHora, formatoNumero } from '@/lib/formato'
import type { Senal } from '@/lib/types'
import { cn } from '@/lib/utils'

export type DetalleDecision =
  | { tipo: 'ejecutada'; precio: number; lejos: boolean }
  | { tipo: 'ignorada'; motivo: string }

function textoDetalle(senal: Senal, esActiva: boolean, detalle?: DetalleDecision) {
  if (detalle?.tipo === 'ejecutada') {
    const precio = formatoNumero(detalle.precio, decimalesDePrecio(senal.entrada))
    return detalle.lejos ? `a ${precio} · perdida por reapertura` : `a ${precio}`
  }
  if (detalle?.tipo === 'ignorada') return detalle.motivo
  if (esActiva && (senal.estado === 'nueva' || senal.estado === 'notificada')) return 'esperando tu decisión'
  return senal.motivo_rechazo
}

export function ListaHoy({
  senales,
  activaId,
  detalles,
}: {
  senales: Senal[]
  activaId: string | null
  detalles: Record<string, DetalleDecision>
}) {
  return (
    <section aria-labelledby="titulo-hoy" className="flex flex-col gap-2">
      <h2 id="titulo-hoy" className="text-base font-semibold">
        Hoy <span className="font-normal text-muted-foreground tabular-nums">· {senales.length} señales</span>
      </h2>
      <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
        {senales.map((s) => {
          const esActiva = s.id === activaId
          const detalle = textoDetalle(s, esActiva, detalles[s.id])
          const dec = decimalesDePrecio(s.entrada)
          const IconoLado = s.lado === 'largo' ? ArrowUpRight : ArrowDownRight
          return (
            <li
              key={s.id}
              className={cn(
                'flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4',
                esActiva && 'bg-senal/5',
              )}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="flex items-center gap-1.5 text-sm font-semibold">
                  <IconoLado className="size-4 text-muted-foreground" aria-hidden="true" />
                  {s.activo} · {s.lado}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {s.estrategia} · <span className="tabular-nums">{formatoHora(s.creado_en)}</span>
                </p>
              </div>
              <dl className="grid grid-cols-3 gap-3 text-xs sm:w-72">
                {[
                  ['Entrada', s.entrada],
                  ['Stop', s.stop],
                  ['Objetivo', s.objetivo],
                ].map(([etiqueta, valor]) => (
                  <div key={etiqueta as string} className="flex flex-col">
                    <dt className="text-muted-foreground">{etiqueta}</dt>
                    <dd className="font-medium tabular-nums">{formatoNumero(valor as number, dec)}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground sm:w-64 sm:justify-end">
                <EstadoBadge estado={s.estado} />
                {detalle && <span className="text-pretty">· {detalle}</span>}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
