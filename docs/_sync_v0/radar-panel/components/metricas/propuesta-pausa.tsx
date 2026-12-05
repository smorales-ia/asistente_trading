import { CirclePause } from 'lucide-react'
import { formatoNumero } from '@/lib/formato'
import { MINIMO_OPERACIONES, type MetricaCombinacion } from '@/lib/metricas'

export function PropuestaPausa({ metrica, mes }: { metrica: MetricaCombinacion; mes: string }) {
  return (
    <section
      aria-labelledby={`pausa-${metrica.clave}`}
      className="flex gap-3 rounded-xl border-2 border-atencion bg-atencion/5 p-4"
    >
      <CirclePause className="mt-0.5 size-5 shrink-0 text-atencion-texto" aria-hidden="true" />
      <div className="flex flex-col gap-1">
        <h2 id={`pausa-${metrica.clave}`} className="font-semibold text-atencion-texto">
          Propuesta de pausa · {metrica.clave}
        </h2>
        <p className="text-sm text-pretty">
          Profit factor de <span className="font-semibold tabular-nums">{formatoNumero(metrica.profit_factor ?? 0, 2)}</span>{' '}
          en {mes} con <span className="tabular-nums">{metrica.operaciones}</span> operaciones: bajo 1,0 con{' '}
          {MINIMO_OPERACIONES} operaciones o más.
        </p>
        <p className="text-sm text-muted-foreground">La aplicas tú publicando una versión nueva de parámetros.</p>
      </div>
    </section>
  )
}
