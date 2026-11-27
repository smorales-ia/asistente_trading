import Link from 'next/link'
import { CircleCheck, CircleX } from 'lucide-react'
import type { ResultadoCriterio } from '@/lib/backtest'
import { cn } from '@/lib/utils'

export function TablaCriterios({ criterios }: { criterios: ResultadoCriterio[] }) {
  const cumplidos = criterios.filter((c) => c.cumple).length
  return (
    <section aria-labelledby="titulo-criterios" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="titulo-criterios" className="text-base font-semibold">
          Criterios
        </h2>
        <p className="text-sm text-muted-foreground">
          {`Cumple ${cumplidos} de ${criterios.length} · `}
          <Link href="/backtest/preregistro" className="text-primary underline-offset-4 hover:underline">
            ver pre-registro
          </Link>
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[560px] text-sm">
          <caption className="sr-only">Criterios pre-registrados y su resultado</caption>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th scope="col" className="px-4 py-2.5 font-medium">Criterio</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">Valor</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Umbral</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {criterios.map((c) => (
              <tr key={c.clave} className={cn('border-b last:border-0', !c.cumple && 'bg-sistema/5')}>
                <th scope="row" className="px-4 py-2.5 text-left font-medium">{c.nombre}</th>
                <td className={cn('px-4 py-2.5 text-right font-semibold tabular-nums', !c.cumple && 'text-sistema-texto')}>
                  {c.valor}
                </td>
                <td className="px-4 py-2.5 text-muted-foreground">{c.umbral}</td>
                <td className="px-4 py-2.5">
                  {c.cumple ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-senal-texto">
                      <CircleCheck className="size-4" aria-hidden="true" />
                      Cumple
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-medium text-sistema-texto">
                      <CircleX className="size-4" aria-hidden="true" />
                      No cumple
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
