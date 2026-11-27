import { CAPITAL_INICIAL, type OperacionBacktest } from '@/lib/backtest'
import { formatoFecha, formatoNumero } from '@/lib/formato'

const ANCHO = 800
const ALTO = 200

export function CurvaBacktest({ operaciones, desde }: { operaciones: OperacionBacktest[]; desde: string }) {
  const valores = [CAPITAL_INICIAL, ...operaciones.map((o) => o.capital)]
  const min = Math.min(...valores)
  const max = Math.max(...valores)
  const rango = max - min || 1
  const final = valores.at(-1) ?? CAPITAL_INICIAL
  const diferencia = final - CAPITAL_INICIAL

  const yDe = (v: number) => ALTO - ((v - min) / rango) * (ALTO - 16) - 8
  const linea = valores
    .map((v, i) => `${((i / (valores.length - 1)) * ANCHO).toFixed(1)},${yDe(v).toFixed(1)}`)
    .join(' ')
  const yInicial = yDe(CAPITAL_INICIAL)
  const ultimaFecha = operaciones.at(-1)?.salida ?? desde

  const descripcion = `Curva de capital: parte en ${formatoNumero(CAPITAL_INICIAL, 0)} USD el ${formatoFecha(desde)} y termina en ${formatoNumero(final, 0)} USD el ${formatoFecha(ultimaFecha)} (${formatoNumero(diferencia, 0, { signo: true })} USD).`

  return (
    <section aria-labelledby="titulo-curva" className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titulo-curva" className="text-base font-semibold">
          Curva de capital
        </h2>
        <p className="text-sm tabular-nums">
          <span className="font-semibold">{formatoNumero(final, 0)} USD</span>{' '}
          <span className={diferencia >= 0 ? 'text-senal-texto' : 'text-sistema-texto'}>
            ({formatoNumero(diferencia, 0, { signo: true })} USD desde {formatoNumero(CAPITAL_INICIAL, 0)} USD)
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
          className="h-52 w-full overflow-visible"
          role="img"
          aria-label={descripcion}
        >
          <line
            x1="0"
            x2={ANCHO}
            y1={yInicial}
            y2={yInicial}
            className="stroke-border"
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
          <polygon points={`0,${ALTO} ${linea} ${ANCHO},${ALTO}`} className="fill-primary/10" />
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
      <div className="flex justify-between pl-14 text-xs tabular-nums text-muted-foreground">
        <span>{formatoFecha(desde)}</span>
        <span>La línea punteada marca el capital inicial</span>
        <span>{formatoFecha(ultimaFecha)}</span>
      </div>
    </section>
  )
}
