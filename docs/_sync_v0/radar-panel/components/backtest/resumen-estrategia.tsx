import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ClasificacionBadge } from '@/components/backtest/clasificacion-badge'
import type { ResumenCorrida } from '@/lib/backtest'
import { formatoNumero, formatoPct } from '@/lib/formato'

export function ResumenEstrategia({
  titulo,
  detalle,
  corrida,
}: {
  titulo: string
  detalle: string
  corrida: ResumenCorrida | undefined
}) {
  if (!corrida) return null
  const m = corrida.metricas
  const cifras = [
    { etiqueta: 'Operaciones', valor: formatoNumero(m.operaciones, 0) },
    { etiqueta: 'Profit factor', valor: m.profit_factor === null ? 'Sin pérdidas' : formatoNumero(m.profit_factor, 2) },
    { etiqueta: 't-stat', valor: formatoNumero(m.t_stat, 2) },
    { etiqueta: 'Drawdown', valor: formatoPct(-m.drawdown_max_pct, 1) },
  ]

  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h3 className="text-sm font-semibold">{titulo}</h3>
          <p className="text-xs text-muted-foreground">{detalle}</p>
        </div>
        <ClasificacionBadge clasificacion={corrida.clasificacion} />
      </div>
      <dl className="flex flex-wrap gap-x-5 gap-y-1">
        {cifras.map((c) => (
          <div key={c.etiqueta} className="flex flex-col">
            <dt className="text-xs text-muted-foreground">{c.etiqueta}</dt>
            <dd className="text-sm font-semibold tabular-nums">{c.valor}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{corrida.motivo}</span>
        <Link
          href={`/backtest/corridas/${corrida.codigo}`}
          className="inline-flex items-center gap-1 rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {`Ver ${corrida.codigo}`}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
