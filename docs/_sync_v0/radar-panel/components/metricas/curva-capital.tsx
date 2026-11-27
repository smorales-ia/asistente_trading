import { formatoFecha, formatoNumero } from '@/lib/formato'
import type { PuntoCurva } from '@/lib/metricas'

const ANCHO = 600
const ALTO = 180

export function CurvaCapital({ inicial, puntos, mes }: { inicial: number; puntos: PuntoCurva[]; mes: string }) {
  const valores = [inicial, ...puntos.map((p) => p.capital)]
  const min = Math.min(...valores)
  const max = Math.max(...valores)
  const rango = max - min || 1
  const final = valores.at(-1) ?? inicial
  const diferencia = final - inicial

  const coords = valores.map((v, i) => {
    const x = valores.length === 1 ? 0 : (i / (valores.length - 1)) * ANCHO
    const y = ALTO - ((v - min) / rango) * (ALTO - 16) - 8
    return [x, y] as const
  })
  const linea = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `0,${ALTO} ${linea} ${ANCHO},${ALTO}`

  const descripcion = `Curva de capital de ${mes}: parte en ${formatoNumero(inicial, 0)} USD y termina en ${formatoNumero(final, 0)} USD (${formatoNumero(diferencia, 0, { signo: true })} USD).`

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">Curva de capital</h2>
        <p className="text-sm tabular-nums">
          <span className="font-semibold">{formatoNumero(final, 0)} USD</span>{' '}
          <span className={diferencia >= 0 ? 'text-senal-texto' : 'text-sistema-texto'}>
            ({formatoNumero(diferencia, 0, { signo: true })} USD en el mes)
          </span>
        </p>
      </div>
      <div className="flex gap-2">
        <div className="flex flex-col justify-between py-1 text-right text-xs tabular-nums text-muted-foreground">
          <span>{formatoNumero(max, 0)}</span>
          <span>{formatoNumero(min, 0)}</span>
        </div>
        <svg
          viewBox={`0 0 ${ANCHO} ${ALTO}`}
          preserveAspectRatio="none"
          className="h-44 w-full overflow-visible"
          role="img"
          aria-label={descripcion}
        >
          <line x1="0" x2={ANCHO} y1={ALTO - 0.5} y2={ALTO - 0.5} className="stroke-border" vectorEffect="non-scaling-stroke" />
          <polygon points={area} className="fill-primary/10" />
          <polyline
            points={linea}
            fill="none"
            className="stroke-primary"
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <div className="flex justify-between pl-12 text-xs text-muted-foreground">
        <span>Inicio del mes</span>
        <span>{puntos.length ? formatoFecha(puntos[puntos.length - 1].fecha) : 'Sin operaciones cerradas'}</span>
      </div>
    </div>
  )
}
