import { Suspense } from 'react'
import { SistemaSkeleton } from '@/components/sistema/sistema-skeleton'
import { VistaSistema } from '@/components/sistema/vista-sistema'
import { obtenerSistema, type VistaSistemaDemo } from '@/lib/datos'
import { formatoFecha } from '@/lib/formato'

export const metadata = { title: 'Sistema · Radar de Oportunidades' }

async function ContenidoSistema({ vista }: { vista: VistaSistemaDemo }) {
  const datos = await obtenerSistema(vista)
  return <VistaSistema datos={datos} />
}

export default async function SistemaPage({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams
  const vistaDemo: VistaSistemaDemo = vista === 'sano' || vista === 'error' ? vista : undefined

  return (
    <section aria-labelledby="titulo-sistema" className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h1 id="titulo-sistema" className="text-xl font-semibold">
          Sistema
        </h1>
        <p className="text-sm text-muted-foreground">{`${formatoFecha(new Date())} · salud del radar`}</p>
      </div>
      <Suspense key={vistaDemo ?? 'normal'} fallback={<SistemaSkeleton />}>
        <ContenidoSistema vista={vistaDemo} />
      </Suspense>
    </section>
  )
}
