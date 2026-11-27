import { Suspense } from 'react'
import { ChartLine } from 'lucide-react'
import { TablaSkeleton } from '@/components/panel/tabla-skeleton'
import { VistaMetricas } from '@/components/metricas/vista-metricas'
import { obtenerJournal, type VistaDemo } from '@/lib/datos'
import { CAPITAL_USD } from '@/lib/mock-data'

export const metadata = { title: 'Métricas · Radar de Oportunidades' }

async function ContenidoMetricas({ vista }: { vista: VistaDemo }) {
  const registros = await obtenerJournal(vista)
  if (registros.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
        <ChartLine className="size-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">Muy pocas operaciones para evaluar este mes.</p>
      </div>
    )
  }
  return <VistaMetricas registros={registros} capitalBase={CAPITAL_USD} />
}

export default async function MetricasPage({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams
  const vistaDemo: VistaDemo = vista === 'vacio' || vista === 'error' ? vista : undefined

  return (
    <section aria-labelledby="titulo-metricas" className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h1 id="titulo-metricas" className="text-xl font-semibold">
          Métricas
        </h1>
        <p className="text-sm text-muted-foreground">Rendimiento por estrategia y activo, mes a mes</p>
      </div>
      <Suspense key={vistaDemo ?? 'normal'} fallback={<TablaSkeleton tarjetas />}>
        <ContenidoMetricas vista={vistaDemo} />
      </Suspense>
    </section>
  )
}
