import { CirclePause } from 'lucide-react'
import { formatoNumero, formatoPct, formatoR } from '@/lib/formato'
import { MINIMO_OPERACIONES, PF_MINIMO, type MetricaCombinacion } from '@/lib/metricas'
import { cn } from '@/lib/utils'

const encabezados = [
  { texto: 'Combinación', alinear: 'left' },
  { texto: 'Operaciones', alinear: 'right' },
  { texto: 'Profit factor', alinear: 'right' },
  { texto: 'Drawdown', alinear: 'right' },
  { texto: 'Expectativa', alinear: 'right' },
  { texto: 'Acierto', alinear: 'right' },
  { texto: 'Ignoradas que habrían ganado', alinear: 'right' },
  { texto: 'Salidas por regla dura que habrían llegado al objetivo', alinear: 'right' },
] as const

function Fraccion({ parte, total }: { parte: number; total: number }) {
  if (total === 0) return <span className="text-muted-foreground">—</span>
  return (
    <span className="tabular-nums">
      {parte} de {total}
    </span>
  )
}

export function TablaCombinaciones({
  metricas,
  enPausa,
}: {
  metricas: MetricaCombinacion[]
  enPausa: Set<string>
}) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[960px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Métricas por combinación de estrategia y activo</caption>
        <thead>
          <tr className="text-xs text-muted-foreground">
            {encabezados.map((h) => (
              <th
                key={h.texto}
                scope="col"
                className={cn(
                  'border-b px-2.5 py-2.5 align-bottom font-medium',
                  h.alinear === 'right' ? 'max-w-36 text-right' : 'text-left',
                )}
              >
                {h.texto}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metricas.map((m) => {
            const pausa = enPausa.has(m.clave)
            const pocas = m.operaciones < MINIMO_OPERACIONES
            const celda = cn(
              'whitespace-nowrap border-b px-2.5 py-3 text-right tabular-nums',
              pausa && 'border-y-2 border-atencion bg-atencion/5 first:border-l-2 last:border-r-2',
            )
            return (
              <tr key={m.clave}>
                <th scope="row" className={cn(celda, 'text-left')}>
                  <span className="flex flex-col gap-0.5">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      {m.clave}
                      {pausa && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-atencion/40 bg-atencion/10 px-1.5 text-xs font-medium text-atencion-texto">
                          <CirclePause className="size-3" aria-hidden="true" />
                          Pausa propuesta
                        </span>
                      )}
                    </span>
                    <span className="text-xs font-normal text-muted-foreground">
                      {m.estrategia.split(' · ')[1]}
                      {pocas && m.operaciones > 0 ? ' · pocas operaciones' : ''}
                    </span>
                  </span>
                </th>
                <td className={celda}>{m.operaciones}</td>
                <td
                  className={cn(
                    celda,
                    'font-semibold',
                    m.profit_factor !== null && m.profit_factor < PF_MINIMO && 'text-sistema-texto',
                    (m.profit_factor === null || m.profit_factor >= PF_MINIMO) && m.operaciones > 0 && 'text-senal-texto',
                  )}
                >
                  {m.operaciones === 0 ? (
                    <span className="font-normal text-muted-foreground">—</span>
                  ) : m.profit_factor === null ? (
                    'Sin pérdidas'
                  ) : (
                    formatoNumero(m.profit_factor, 2)
                  )}
                </td>
                <td className={cn(celda, m.drawdown_r < 0 ? 'text-sistema-texto' : 'text-muted-foreground')}>
                  {m.operaciones === 0 ? '—' : m.drawdown_r === 0 ? '0R' : formatoR(m.drawdown_r, 2)}
                </td>
                <td
                  className={cn(
                    celda,
                    m.expectativa_r > 0 && 'text-senal-texto',
                    m.expectativa_r < 0 && 'text-sistema-texto',
                  )}
                >
                  {m.operaciones === 0 ? '—' : formatoR(m.expectativa_r, 2)}
                </td>
                <td className={celda}>{m.operaciones === 0 ? '—' : formatoPct(m.acierto_pct, 0)}</td>
                <td className={celda}>
                  <Fraccion parte={m.ignoradas_ganadoras} total={m.ignoradas} />
                </td>
                <td className={celda}>
                  <Fraccion parte={m.salidas_duras_objetivo} total={m.salidas_duras} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
