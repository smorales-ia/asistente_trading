import { Ban } from 'lucide-react'
import { formatoFecha, formatoHora } from '@/lib/formato'
import type { EventoMacro, Impacto } from '@/lib/sistema'
import { cn } from '@/lib/utils'

const impactoVisual: Record<Impacto, { texto: string; clase: string }> = {
  alto: { texto: 'Alto', clase: 'border-atencion/40 bg-atencion/10 text-atencion-texto' },
  medio: { texto: 'Medio', clase: 'border-border bg-muted text-foreground' },
  bajo: { texto: 'Bajo', clase: 'border-border bg-muted text-muted-foreground' },
}

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

function diaSemana(fecha: string) {
  const nombre = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'America/Santiago' }).format(new Date(fecha))
  return DIAS[['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(nombre)]
}

export function CalendarioMacro({ eventos }: { eventos: EventoMacro[] }) {
  return (
    <section aria-labelledby="titulo-calendario" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="titulo-calendario" className="text-base font-semibold">
          Calendario macro
        </h2>
        <p className="text-sm text-muted-foreground">Próximos 7 días · hora de Chile</p>
      </div>
      <ul className="flex flex-col divide-y rounded-xl border bg-card">
        {eventos.map((e) => {
          const visual = impactoVisual[e.impacto]
          return (
            <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3">
              <div className="flex w-28 flex-col text-sm tabular-nums">
                <span className="font-medium">{`${diaSemana(e.fecha)} ${formatoFecha(e.fecha).replace(/ \d{4}$/, '')}`}</span>
                <span className="text-xs text-muted-foreground">{formatoHora(e.fecha)}</span>
              </div>
              <div className="flex min-w-40 flex-1 flex-col">
                <span className="text-sm font-semibold">{e.evento}</span>
                <span className="text-xs text-muted-foreground">{e.pais}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn('rounded-md border px-1.5 py-0.5 text-xs font-medium', visual.clase)}>
                  {`Impacto ${visual.texto.toLowerCase()}`}
                </span>
                {e.impacto === 'alto' && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-atencion-texto">
                    <Ban className="size-3" aria-hidden="true" />
                    Sin entradas 24 h antes
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
