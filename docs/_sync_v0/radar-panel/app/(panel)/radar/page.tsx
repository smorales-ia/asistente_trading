import { Suspense } from 'react'
import { EncabezadoSenales } from '@/components/senales/encabezado-senales'
import { SenalesSkeleton } from '@/components/senales/senales-skeleton'
import { VistaSenales } from '@/components/senales/vista-senales'
import { EstadoVacio } from '@/components/senales/estado-vacio'
import { obtenerSenalesDelDia, type VistaDemo } from '@/lib/datos'

async function ContenidoSenales({ vista }: { vista: VistaDemo }) {
  const senales = await obtenerSenalesDelDia(vista)
  if (senales.length === 0) return <EstadoVacio />
  return <VistaSenales senales={senales} />
}

export default async function SenalesPage({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams
  const vistaDemo: VistaDemo = vista === 'vacio' || vista === 'error' ? vista : undefined

  return (
    <section aria-labelledby="titulo-senales" className="flex flex-col gap-5">
      <EncabezadoSenales />
      <Suspense key={vistaDemo ?? 'normal'} fallback={<SenalesSkeleton />}>
        <ContenidoSenales vista={vistaDemo} />
      </Suspense>
    </section>
  )
}
