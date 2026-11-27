import type { OperacionBacktest } from '@/lib/backtest'
import { formatoFecha, formatoNumero, formatoR } from '@/lib/formato'
import { cn } from '@/lib/utils'

const columnas = [
  { texto: 'N.º', derecha: true },
  { texto: 'Entrada', derecha: false },
  { texto: 'Salida', derecha: false },
  { texto: 'Días', derecha: true },
  { texto: 'Lado', derecha: false },
  { texto: 'Salida por', derecha: false },
  { texto: 'Costo', derecha: true },
  { texto: 'R neto', derecha: true },
  { texto: 'Capital USD', derecha: true },
]

export function TablaOperaciones({ operaciones }: { operaciones: OperacionBacktest[] }) {
  return (
    <section aria-labelledby="titulo-operaciones" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="titulo-operaciones" className="text-base font-semibold">
          Operaciones
        </h2>
        <p className="text-sm text-muted-foreground">{`${formatoNumero(operaciones.length, 0)} operaciones`}</p>
      </div>
      <div className="max-h-[30rem] overflow-auto rounded-xl border bg-card" tabIndex={0} aria-label="Tabla de operaciones, desplazable">
        <table className="w-full min-w-[760px] text-sm">
          <caption className="sr-only">Operaciones simuladas de la corrida</caption>
          <thead className="sticky top-0 z-10 bg-card">
            <tr className="text-xs text-muted-foreground">
              {columnas.map((c) => (
                <th
                  key={c.texto}
                  scope="col"
                  className={cn('border-b px-3 py-2.5 font-medium', c.derecha ? 'text-right' : 'text-left')}
                >
                  {c.texto}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {operaciones.map((o) => (
              <tr key={o.n} className="border-b last:border-0">
                <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{o.n}</td>
                <td className="whitespace-nowrap px-3 py-2 tabular-nums">{formatoFecha(o.entrada)}</td>
                <td className="whitespace-nowrap px-3 py-2 tabular-nums">{formatoFecha(o.salida)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{o.dias}</td>
                <td className="px-3 py-2">{o.lado}</td>
                <td className="px-3 py-2">{o.motivo_salida}</td>
                <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{`${formatoNumero(o.costo_r, 2)}R`}</td>
                <td
                  className={cn(
                    'px-3 py-2 text-right font-medium tabular-nums',
                    o.r_neto > 0 ? 'text-senal-texto' : o.r_neto < 0 ? 'text-sistema-texto' : 'text-muted-foreground',
                  )}
                >
                  {formatoR(o.r_neto, 2)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{formatoNumero(o.capital, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
