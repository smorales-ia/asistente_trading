import Link from 'next/link'
import { ClasificacionBadge } from '@/components/backtest/clasificacion-badge'
import { PERIODOS, nombreEstrategia, nombreTimeframe, type ResumenCorrida } from '@/lib/backtest'
import { formatoNumero, formatoPct } from '@/lib/formato'
import { cn } from '@/lib/utils'

const columnas = [
  { texto: 'Código', derecha: false },
  { texto: 'Estrategia', derecha: false },
  { texto: 'Activo', derecha: false },
  { texto: 'Timeframe', derecha: false },
  { texto: 'Periodo', derecha: false },
  { texto: 'Operaciones', derecha: true },
  { texto: 'Profit factor', derecha: true },
  { texto: 't-stat', derecha: true },
  { texto: 'Drawdown máx.', derecha: true },
  { texto: 'Clasificación', derecha: false },
  { texto: 'Motivo', derecha: false },
]

export function TablaCorridas({ corridas }: { corridas: ResumenCorrida[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[1120px] text-sm">
        <caption className="sr-only">Corridas del backtest</caption>
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            {columnas.map((c) => (
              <th
                key={c.texto}
                scope="col"
                className={cn('whitespace-nowrap px-3 py-2.5 font-medium', c.derecha ? 'text-right' : 'text-left')}
              >
                {c.texto}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {corridas.map((c) => {
            const m = c.metricas
            return (
              <tr key={c.codigo} className="border-b last:border-0 hover:bg-muted/40">
                <th scope="row" className="whitespace-nowrap px-3 py-2.5 text-left">
                  <Link
                    href={`/backtest/corridas/${c.codigo}`}
                    className="rounded-sm font-mono text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {c.codigo}
                  </Link>
                </th>
                <td className="whitespace-nowrap px-3 py-2.5 font-medium">{nombreEstrategia(c.estrategia)}</td>
                <td className="px-3 py-2.5">
                  <span className="flex flex-col">
                    <span className="whitespace-nowrap">{c.activo}</span>
                    <span className="max-w-44 truncate text-xs text-muted-foreground" title={c.variante}>
                      {c.variante}
                    </span>
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{nombreTimeframe(c.timeframe)}</td>
                <td className="whitespace-nowrap px-3 py-2.5">{PERIODOS[c.periodo].nombre}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatoNumero(m.operaciones, 0)}</td>
                <td className="px-3 py-2.5 text-right font-medium tabular-nums">
                  {m.profit_factor === null ? 'Sin pérdidas' : formatoNumero(m.profit_factor, 2)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatoNumero(m.t_stat, 2)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatoPct(-m.drawdown_max_pct, 1)}</td>
                <td className="px-3 py-2.5">
                  <ClasificacionBadge clasificacion={c.clasificacion} />
                </td>
                <td className="min-w-56 px-3 py-2.5 text-xs text-muted-foreground">{c.motivo}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
