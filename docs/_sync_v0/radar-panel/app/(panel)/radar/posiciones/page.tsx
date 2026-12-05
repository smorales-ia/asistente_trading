import { Suspense } from 'react'
import { PosicionesSkeleton } from '@/components/posiciones/posiciones-skeleton'
import { ResumenRiesgo } from '@/components/posiciones/resumen-riesgo'
import { VistaPosiciones } from '@/components/posiciones/vista-posiciones'
import { obtenerPosiciones, type VistaDemo } from '@/lib/datos'
import { formatoFecha } from '@/lib/formato'

export const metadata = { title: 'Posiciones · Radar de Oportunidades' }

async function ContenidoPosiciones({ vista }: { vista: VistaDemo }) {
  const { posiciones, riesgo } = await obtenerPosiciones(vista)
  return (
    <div className="flex flex-col gap-5">
      <ResumenRiesgo riesgo={riesgo} />
      <VistaPosiciones posicionesIniciales={posiciones} />
    </div>
  )
}

export default async function PosicionesPage({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams
  const vistaDemo: VistaDemo = vista === 'vacio' || vista === 'error' ? vista : undefined

  return (
    <section aria-labelledby="titulo-posiciones" className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h1 id="titulo-posiciones" className="text-xl font-semibold">
          Posiciones
        </h1>
        <p className="text-sm text-muted-foreground">{formatoFecha(new Date())} · revisadas al cierre por el guardián</p>
      </div>
      <Suspense key={vistaDemo ?? 'normal'} fallback={<PosicionesSkeleton />}>
        <ContenidoPosiciones vista={vistaDemo} />
      </Suspense>
    </section>
  )
}
