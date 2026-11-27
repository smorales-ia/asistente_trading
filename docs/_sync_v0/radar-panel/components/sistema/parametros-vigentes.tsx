import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { formatoFecha } from '@/lib/formato'
import type { ParametrosVigentes as Parametros } from '@/lib/sistema'

export function ParametrosVigentes({ parametros }: { parametros: Parametros }) {
  return (
    <section aria-labelledby="titulo-parametros" className="flex flex-col gap-2">
      <h2 id="titulo-parametros" className="text-base font-semibold">
        Parámetros vigentes
      </h2>
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-semibold tabular-nums">{`v${parametros.version}`}</span>
          <span className="text-sm text-muted-foreground">{`publicada el ${formatoFecha(parametros.publicada_en)}`}</span>
        </div>
        <ul className="flex flex-col gap-1.5">
          {parametros.resumen.map((linea) => (
            <li key={linea} className="flex gap-2 text-sm">
              <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground" />
              {linea}
            </li>
          ))}
        </ul>
        <Link
          href="/radar/parametros"
          className="inline-flex items-center gap-1 self-start rounded-sm text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Ver parámetros
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
