import { Suspense } from 'react'
import { CalendarClock } from 'lucide-react'
import { TablaSkeleton } from '@/components/panel/tabla-skeleton'
import { VistaParametros } from '@/components/parametros/vista-parametros'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { obtenerVersionesParametros, type VistaParametrosDemo } from '@/lib/datos'

export const metadata = { title: 'Parámetros · Radar de Oportunidades' }

async function ContenidoParametros({ vista }: { vista: VistaParametrosDemo }) {
  const versiones = await obtenerVersionesParametros(vista)
  return <VistaParametros versionesIniciales={versiones} />
}

export default async function ParametrosPage({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams
  const vistaDemo: VistaParametrosDemo = vista === 'libre' || vista === 'error' ? vista : undefined

  return (
    <section aria-labelledby="titulo-parametros" className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h1 id="titulo-parametros" className="text-xl font-semibold">
          Parámetros
        </h1>
        <p className="text-sm text-muted-foreground">Las reglas con que el radar detecta, valida y gestiona</p>
      </div>
      <Alert className="border-primary/30 bg-primary/5">
        <CalendarClock aria-hidden="true" className="text-primary" />
        <AlertDescription className="font-medium text-foreground">
          Los parámetros se cambian una vez al mes, con el informe; nunca después de una pérdida.
        </AlertDescription>
      </Alert>
      <Suspense key={vistaDemo ?? 'normal'} fallback={<TablaSkeleton />}>
        <ContenidoParametros vista={vistaDemo} />
      </Suspense>
    </section>
  )
}
