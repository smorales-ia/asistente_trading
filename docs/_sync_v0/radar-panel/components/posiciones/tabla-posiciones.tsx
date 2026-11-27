import { ArrowDownRight, ArrowUpRight, ChartCandlestick } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Cifra } from '@/components/cifra'
import { BadgeGuardian } from './badge-guardian'
import { decimalesDePrecio, formatoR } from '@/lib/formato'
import { tieneAviso } from '@/lib/guardian'
import type { Posicion } from '@/lib/types'
import { cn } from '@/lib/utils'

function RFlotante({ valor }: { valor: number }) {
  return (
    <span
      className={cn(
        'font-semibold tabular-nums',
        valor > 0 && 'text-senal-texto',
        valor < 0 && 'text-sistema-texto',
      )}
    >
      {formatoR(valor)}
    </span>
  )
}

const encabezados = [
  { texto: 'Activo', alinear: 'left' },
  { texto: 'Lado', alinear: 'left' },
  { texto: 'Entrada', alinear: 'right' },
  { texto: 'Stop actual', alinear: 'right' },
  { texto: 'Objetivo', alinear: 'right' },
  { texto: 'Pasos', alinear: 'right' },
  { texto: 'Días', alinear: 'right' },
  { texto: 'R flotante', alinear: 'right' },
  { texto: 'Financiación', alinear: 'right' },
  { texto: 'Guardián', alinear: 'left' },
  { texto: 'Acciones', alinear: 'right' },
] as const

export function TablaPosiciones({
  posiciones,
  seleccionadaId,
  onSeleccionar,
  onCerre,
  onMoverStop,
}: {
  posiciones: Posicion[]
  seleccionadaId: string | null
  onSeleccionar: (id: string) => void
  onCerre: (p: Posicion) => void
  onMoverStop: (p: Posicion) => void
}) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[900px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Posiciones abiertas</caption>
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
                {h.texto}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {posiciones.map((p) => {
            const dec = decimalesDePrecio(p.entrada_real)
            const aviso = tieneAviso(p)
            const seleccionada = p.id === seleccionadaId
            const celda = cn(
              'whitespace-nowrap border-b px-2.5 py-3 align-middle',
              aviso && 'border-y-2 border-atencion bg-atencion/5 first:border-l-2 last:border-r-2',
            )
            return (
              <tr key={p.id} className={cn(seleccionada && !aviso && 'bg-accent/60')}>
                <th scope="row" className={cn(celda, 'text-left font-semibold')}>
                  <button
                    type="button"
                    onClick={() => onSeleccionar(p.id)}
                    aria-pressed={seleccionada}
                    aria-label={`Ver gráfico de ${p.activo}`}
                    className="inline-flex items-center gap-1.5 rounded-md outline-none hover:text-acento-texto focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {p.activo}
                    <ChartCandlestick
                      className={cn('size-3.5', seleccionada ? 'text-acento-texto' : 'text-muted-foreground')}
                      aria-hidden="true"
                    />
                  </button>
                </th>
                <td className={celda}>
                  <span className="inline-flex items-center gap-1">
                    {p.lado === 'largo' ? (
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    ) : (
                      <ArrowDownRight className="size-3.5" aria-hidden="true" />
                    )}
                    {p.lado}
                  </span>
                </td>
                <td className={cn(celda, 'text-right')}>
                  <Cifra valor={p.entrada_real} decimales={dec} />
                </td>
                <td className={cn(celda, 'text-right')}>
                  <Cifra valor={p.stop_actual} decimales={dec} />
                </td>
                <td className={cn(celda, 'text-right')}>
                  <Cifra valor={p.objetivo} decimales={dec} />
                </td>
                <td className={cn(celda, 'text-right')}>
                  <Cifra valor={p.pasos} decimales={0} />
                </td>
                <td className={cn(celda, 'text-right')}>
                  <Cifra valor={p.dias} decimales={0} />
                </td>
                <td className={cn(celda, 'text-right')}>
                  <RFlotante valor={p.r_flotante} />
                </td>
                <td className={cn(celda, 'text-right text-muted-foreground')}>
                  <span className="tabular-nums">{formatoR(p.financiacion_r, 2)}</span>
                </td>
                <td className={celda}>
                  <BadgeGuardian regla={p.ultima_regla_guardian} />
                </td>
                <td className={cn(celda, 'text-right')}>
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onMoverStop(p)}
                      aria-label={`Mover stop de ${p.activo}`}
                    >
                      Mover stop
                    </Button>
                    <Button
                      size="sm"
                      variant={aviso ? 'default' : 'secondary'}
                      onClick={() => onCerre(p)}
                      aria-label={`Registrar cierre de ${p.activo}`}
                      className={cn(aviso && 'hover:bg-primary-hover')}
                    >
                      Cerré
                    </Button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
