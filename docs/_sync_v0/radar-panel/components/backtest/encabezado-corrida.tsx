import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { BotonCopiar } from '@/components/backtest/boton-copiar'
import { ClasificacionBadge } from '@/components/backtest/clasificacion-badge'
import { Descargas } from '@/components/backtest/descargas'
import { ESTRATEGIAS, PERIODOS, hashCorto, nombreTimeframe, type Corrida } from '@/lib/backtest'
import { curvaACsv, operacionesACsv } from '@/lib/backtest-csv'
import { formatoFecha, formatoHora } from '@/lib/formato'

export function EncabezadoCorrida({ corrida }: { corrida: Corrida }) {
  const periodo = PERIODOS[corrida.periodo]
  const estrategia =
    corrida.estrategia === 'cartera' ? 'E1 + E2 + E3' : `${corrida.estrategia} · ${ESTRATEGIAS[corrida.estrategia]}`

  const datos = [
    { etiqueta: 'Estrategia', valor: estrategia },
    { etiqueta: 'Activo', valor: corrida.activo },
    { etiqueta: 'Timeframe', valor: nombreTimeframe(corrida.timeframe) },
    {
      etiqueta: 'Periodo',
      valor: `${periodo.nombre} · ${formatoFecha(`${periodo.desde}T12:00:00Z`)} al ${formatoFecha(`${periodo.hasta}T12:00:00Z`)}`,
    },
    { etiqueta: 'Variante', valor: corrida.variante },
    { etiqueta: 'Corrida el', valor: `${formatoFecha(corrida.ejecutada)}, ${formatoHora(corrida.ejecutada)}` },
  ]

  return (
    <header className="flex flex-col gap-4">
      <Link
        href="/backtest"
        className="inline-flex w-fit items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Corridas
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 id="titulo-corrida" className="font-mono text-xl font-semibold">
              {corrida.codigo}
            </h1>
            <ClasificacionBadge clasificacion={corrida.clasificacion} />
          </div>
          <p className="text-sm text-muted-foreground">{`${corrida.motivo} · ${periodo.descripcion.toLowerCase()}`}</p>
        </div>
        <Descargas
          archivos={[
            { etiqueta: 'Descargar CSV', nombre: `${corrida.codigo}-operaciones.csv`, contenido: operacionesACsv(corrida), principal: true },
            { etiqueta: 'Descargar curva', nombre: `${corrida.codigo}-curva.csv`, contenido: curvaACsv(corrida) },
          ]}
        />
      </div>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 rounded-xl border bg-card p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {datos.map((d) => (
          <div key={d.etiqueta} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{d.etiqueta}</dt>
            <dd className="font-medium tabular-nums">{d.valor}</dd>
          </div>
        ))}
        <div className="flex min-w-0 flex-col gap-0.5 sm:col-span-2">
          <dt className="text-xs text-muted-foreground">Hash de parámetros</dt>
          <dd className="flex items-center gap-1">
            <code className="truncate font-mono text-xs" title={corrida.hash_parametros}>
              {hashCorto(corrida.hash_parametros)}…
            </code>
            <BotonCopiar texto={corrida.hash_parametros} etiqueta="el hash de parámetros" />
          </dd>
        </div>
      </dl>
    </header>
  )
}
