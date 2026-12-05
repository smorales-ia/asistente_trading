'use client'

import { Fragment, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronRight, NotebookPen } from 'lucide-react'
import { EstadoBadge } from '@/components/estado-badge'
import { formatoFecha, formatoNumero, formatoR } from '@/lib/formato'
import type { RegistroJournal } from '@/lib/types'
import { cn } from '@/lib/utils'

function tonoValor(valor: number | null) {
  if (valor === null || valor === 0) return 'text-muted-foreground'
  return valor > 0 ? 'text-senal-texto' : 'text-sistema-texto'
}

function Vacio() {
  return (
    <span className="text-muted-foreground" aria-label="Sin dato">
      —
    </span>
  )
}

const encabezados = [
  { texto: 'Nota', alinear: 'left', sr: true },
  { texto: 'Fecha', alinear: 'left' },
  { texto: 'Activo', alinear: 'left' },
  { texto: 'Estrategia', alinear: 'left' },
  { texto: 'Lado', alinear: 'left' },
  { texto: 'Resultado', alinear: 'left' },
  { texto: 'Motivo', alinear: 'left' },
  { texto: 'R real', alinear: 'right' },
  { texto: 'Costos', alinear: 'right' },
  { texto: 'Días', alinear: 'right' },
  { texto: 'Resultado USD', alinear: 'right' },
  { texto: 'Dólar obs.', alinear: 'right' },
  { texto: 'Resultado CLP', alinear: 'right' },
] as const

export function TablaJournal({ registros }: { registros: RegistroJournal[] }) {
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set())

  function alternar(id: string) {
    setAbiertas((prev) => {
      const siguiente = new Set(prev)
      if (siguiente.has(id)) siguiente.delete(id)
      else siguiente.add(id)
      return siguiente
    })
  }

  const ejecutadas = registros.filter((r) => r.r_real !== null)
  const totalR = ejecutadas.reduce((s, r) => s + (r.r_real ?? 0), 0)
  const totalCostos = ejecutadas.reduce((s, r) => s + (r.costos_r ?? 0), 0)
  const totalUsd = ejecutadas.reduce((s, r) => s + (r.resultado_usd ?? 0), 0)
  const totalClp = ejecutadas.reduce((s, r) => s + (r.resultado_clp ?? 0), 0)

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[1180px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Historial de señales y posiciones</caption>
        <thead>
          <tr className="text-xs text-muted-foreground">
            {encabezados.map((h) => (
              <th
                key={h.texto}
                scope="col"
                className={cn(
                  'whitespace-nowrap border-b px-2.5 py-2.5 font-medium',
                  h.alinear === 'right' ? 'text-right' : 'text-left',
                )}
              >
                {'sr' in h ? <span className="sr-only">{h.texto}</span> : h.texto}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {registros.map((r) => {
            const abierta = abiertas.has(r.id)
            const idNota = `nota-${r.id}`
            const celda = cn('whitespace-nowrap border-b px-2.5 py-2.5 align-middle', abierta && 'border-b-0')
            return (
              <Fragment key={r.id}>
                <tr className={cn('hover:bg-muted/40', abierta && 'bg-muted/40')}>
                  <td className={cn(celda, 'w-10 pr-0')}>
                    {r.nota ? (
                      <button
                        type="button"
                        onClick={() => alternar(r.id)}
                        aria-expanded={abierta}
                        aria-controls={idNota}
                        aria-label={`${abierta ? 'Ocultar' : 'Ver'} nota de ${r.activo} del ${formatoFecha(r.fecha)}`}
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <ChevronRight
                          className={cn('size-4 transition-transform', abierta && 'rotate-90')}
                          aria-hidden="true"
                        />
                      </button>
                    ) : null}
                  </td>
                  <td className={cn(celda, 'tabular-nums')}>{formatoFecha(r.fecha)}</td>
                  <th scope="row" className={cn(celda, 'text-left font-semibold')}>
                    <span className="inline-flex items-center gap-1.5">
                      {r.activo}
                      {r.nota && <NotebookPen className="size-3.5 text-muted-foreground" aria-label="Tiene nota" />}
                    </span>
                  </th>
                  <td className={cn(celda, 'text-muted-foreground')}>{r.estrategia}</td>
                  <td className={celda}>
                    <span className="inline-flex items-center gap-1">
                      {r.lado === 'largo' ? (
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight className="size-3.5" aria-hidden="true" />
                      )}
                      {r.lado}
                    </span>
                  </td>
                  <td className={celda}>
                    <EstadoBadge estado={r.resultado} />
                  </td>
                  <td className={cn(celda, 'max-w-56 truncate')} title={r.motivo}>
                    {r.motivo}
                  </td>
                  <td className={cn(celda, 'text-right font-semibold tabular-nums', tonoValor(r.r_real))}>
                    {r.r_real === null ? <Vacio /> : formatoR(r.r_real, 2)}
                  </td>
                  <td className={cn(celda, 'text-right tabular-nums text-muted-foreground')}>
                    {r.costos_r === null ? <Vacio /> : formatoR(r.costos_r, 2)}
                  </td>
                  <td className={cn(celda, 'text-right tabular-nums')}>
                    {r.dias === null ? <Vacio /> : r.dias}
                  </td>
                  <td className={cn(celda, 'text-right tabular-nums', tonoValor(r.resultado_usd))}>
                    {r.resultado_usd === null ? <Vacio /> : formatoNumero(r.resultado_usd, 2, { signo: true })}
                  </td>
                  <td className={cn(celda, 'text-right tabular-nums text-muted-foreground')}>
                    {formatoNumero(r.dolar_observado, 2)}
                  </td>
                  <td className={cn(celda, 'text-right tabular-nums', tonoValor(r.resultado_clp))}>
                    {r.resultado_clp === null ? <Vacio /> : formatoNumero(r.resultado_clp, 0, { signo: true })}
                  </td>
                </tr>
                {r.nota && abierta && (
                  <tr id={idNota} className="bg-muted/40">
                    <td className="border-b" />
                    <td colSpan={encabezados.length - 1} className="border-b px-2.5 pb-3 text-sm">
                      <p className="flex gap-2 text-pretty">
                        <span className="font-medium">Tu nota:</span>
                        <span className="text-muted-foreground">{r.nota}</span>
                      </p>
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
        <tfoot>
          <tr className="text-sm font-medium">
            <td className="px-2.5 py-3" />
            <th scope="row" colSpan={6} className="px-2.5 py-3 text-left">
              Total de {ejecutadas.length} {ejecutadas.length === 1 ? 'ejecutada' : 'ejecutadas'}
            </th>
            <td className={cn('px-2.5 py-3 text-right tabular-nums', tonoValor(totalR))}>{formatoR(totalR, 2)}</td>
            <td className="px-2.5 py-3 text-right tabular-nums text-muted-foreground">{formatoR(totalCostos, 2)}</td>
            <td className="px-2.5 py-3" />
            <td className={cn('px-2.5 py-3 text-right tabular-nums', tonoValor(totalUsd))}>
              {formatoNumero(totalUsd, 2, { signo: true })}
            </td>
            <td className="px-2.5 py-3" />
            <td className={cn('px-2.5 py-3 text-right tabular-nums', tonoValor(totalClp))}>
              {formatoNumero(totalClp, 0, { signo: true })}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
