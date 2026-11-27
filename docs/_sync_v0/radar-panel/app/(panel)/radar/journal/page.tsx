import { Suspense } from 'react'
import { NotebookText } from 'lucide-react'
import { TablaSkeleton } from '@/components/panel/tabla-skeleton'
import { VistaJournal } from '@/components/journal/vista-journal'
import { obtenerJournal, type VistaDemo } from '@/lib/datos'

export const metadata = { title: 'Journal · Radar de Oportunidades' }

async function ContenidoJournal({ vista }: { vista: VistaDemo }) {
  const registros = await obtenerJournal(vista)
  if (registros.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
        <NotebookText className="size-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">Aún no hay historial.</p>
        <p className="text-sm text-muted-foreground">Cada señal que decidas o que el radar descarte quedará aquí.</p>
      </div>
    )
  }
  return <VistaJournal registros={registros} />
}

export default async function JournalPage({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams
  const vistaDemo: VistaDemo = vista === 'vacio' || vista === 'error' ? vista : undefined

  return (
    <section aria-labelledby="titulo-journal" className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h1 id="titulo-journal" className="text-xl font-semibold">
          Journal
        </h1>
        <p className="text-sm text-muted-foreground">Historial de señales y posiciones de los últimos 3 meses</p>
      </div>
      <Suspense key={vistaDemo ?? 'normal'} fallback={<TablaSkeleton />}>
        <ContenidoJournal vista={vistaDemo} />
      </Suspense>
    </section>
  )
}
