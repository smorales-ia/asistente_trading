import Link from 'next/link'
import { Cpu } from 'lucide-react'
import { MatrizCombinaciones } from '@/components/backtest/matriz-combinaciones'
import { ResumenEstrategia } from '@/components/backtest/resumen-estrategia'
import {
  ACTIVOS,
  ACTIVOS_NO_VISTOS,
  ESTRATEGIAS,
  TIMEFRAMES,
  celdaCombinacion,
  corridaResumen,
  resumen,
  type CodigoEstrategia,
} from '@/lib/backtest'

export const metadata = { title: 'Combinaciones · Radar de Oportunidades' }

const LISTA: CodigoEstrategia[] = ['E1', 'E2', 'E3']

function activas(estrategia: CodigoEstrategia) {
  return ACTIVOS.flatMap((a) => TIMEFRAMES.map((tf) => celdaCombinacion(estrategia, a, tf))).filter(
    (c) => c?.clasificacion === 'aprobada',
  ).length
}

function opcional<T extends Parameters<typeof resumen>[0]>(c: T | undefined) {
  return c ? resumen(c) : undefined
}

export default function CombinacionesPage() {
  return (
    <section aria-labelledby="titulo-combinaciones" className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 id="titulo-combinaciones" className="text-xl font-semibold">
            Combinaciones
          </h1>
          <p className="text-sm text-muted-foreground">Estrategia × activo × timeframe en el periodo de diseño · solo lectura</p>
        </div>
        <p className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm">
          <Cpu className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            La decisión la aplica el código con los criterios pre-registrados.{' '}
            <Link href="/backtest/preregistro" className="font-medium text-primary underline-offset-4 hover:underline">
              Ver pre-registro
            </Link>
          </span>
        </p>
      </div>

      {LISTA.map((e) => {
        const total = ACTIVOS.length * TIMEFRAMES.length
        return (
          <section key={e} aria-labelledby={`titulo-${e}`} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 id={`titulo-${e}`} className="text-base font-semibold">
                {`${e} · ${ESTRATEGIAS[e]}`}
              </h2>
              <p className="text-sm tabular-nums text-muted-foreground">{`${activas(e)} de ${total} activas`}</p>
            </div>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
              <div className="min-w-0 lg:flex-1">
                <MatrizCombinaciones estrategia={e} />
              </div>
              <div className="flex flex-col gap-3 lg:w-96 lg:shrink-0">
                <ResumenEstrategia
                  titulo="Resultado agrupado"
                  detalle="Diseño · combinaciones activas juntas"
                  corrida={opcional(corridaResumen(e, 'Agrupado', 'diseno'))}
                />
                <ResumenEstrategia
                  titulo="Activos no vistos"
                  detalle={ACTIVOS_NO_VISTOS.join(', ')}
                  corrida={opcional(corridaResumen(e, 'No vistos', 'no_vistos'))}
                />
                <ResumenEstrategia
                  titulo="Fuera de muestra"
                  detalle="Prueba 2022–2025 · corrida una sola vez"
                  corrida={opcional(corridaResumen(e, 'Agrupado', 'prueba'))}
                />
              </div>
            </div>
          </section>
        )
      })}
    </section>
  )
}
