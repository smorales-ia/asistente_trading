import Link from 'next/link'
import { CircleCheck, CircleX } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ACTIVOS, TIMEFRAMES, celdaCombinacion, type CodigoEstrategia } from '@/lib/backtest'
import { formatoNumero } from '@/lib/formato'
import { cn } from '@/lib/utils'

export function MatrizCombinaciones({ estrategia }: { estrategia: CodigoEstrategia }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[420px] text-sm">
        <caption className="sr-only">{`Combinaciones de ${estrategia} por activo y timeframe`}</caption>
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th scope="col" className="px-4 py-2.5 font-medium">Activo</th>
            {TIMEFRAMES.map((tf) => (
              <th key={tf} scope="col" className="px-2 py-2.5 font-medium">{tf}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ACTIVOS.map((activo) => (
            <tr key={activo} className="border-b last:border-0">
              <th scope="row" className="whitespace-nowrap px-4 py-2 text-left font-semibold">{activo}</th>
              {TIMEFRAMES.map((tf) => {
                const c = celdaCombinacion(estrategia, activo, tf)
                if (!c) return <td key={tf} className="px-2 py-2 text-muted-foreground">—</td>
                const activa = c.clasificacion === 'aprobada'
                const pf = c.metricas.profit_factor === null ? 'sin pérdidas' : formatoNumero(c.metricas.profit_factor, 2)
                const t = formatoNumero(c.metricas.t_stat, 2)
                const Icono = activa ? CircleCheck : CircleX
                return (
                  <td key={tf} className="px-2 py-2">
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Link
                            href={`/backtest/corridas/${c.codigo}`}
                            aria-label={`${estrategia} ${activo} ${tf}: ${activa ? 'Activa' : 'Descartada'}, profit factor ${pf}, t-stat ${t}. ${c.motivo}.`}
                          />
                        }
                        className={cn(
                          'flex min-w-36 flex-col gap-0.5 rounded-lg border px-3 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                          activa
                            ? 'border-senal/30 bg-senal/10 hover:bg-senal/15'
                            : 'border-sistema/30 bg-sistema/5 hover:bg-sistema/10',
                        )}
                      >
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 text-sm font-semibold',
                            activa ? 'text-senal-texto' : 'text-sistema-texto',
                          )}
                        >
                          <Icono className="size-3.5" aria-hidden="true" />
                          {activa ? 'Activa' : 'Descartada'}
                        </span>
                        <span className="text-xs tabular-nums text-muted-foreground">{`PF ${pf} · t ${t}`}</span>
                      </TooltipTrigger>
                      <TooltipContent>{c.motivo}</TooltipContent>
                    </Tooltip>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
