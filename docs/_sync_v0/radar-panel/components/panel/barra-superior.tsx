import Link from 'next/link'
import { Radar } from 'lucide-react'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { PuntoSemaforo } from '@/components/semaforo'
import { Cifra } from '@/components/cifra'
import { VentanaOperacion } from './ventana-operacion'
import { SelectorTema } from './selector-tema'
import { RIESGO_POR_OPERACION_PCT, riesgoAbierto } from '@/lib/mock-data'
import { contarAvisosSistema } from '@/lib/sistema'
import { fondoNivel, nivelRiesgoAbierto } from '@/lib/riesgo'
import { cn } from '@/lib/utils'

function EstadoSistema({ avisos }: { avisos: number }) {
  const sano = avisos === 0
  return (
    <Link
      href="/radar/sistema"
      className={cn(
        'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring',
        sano
          ? 'border-senal/30 bg-senal/10 text-senal-texto'
          : 'border-sistema/30 bg-sistema/10 text-sistema-texto',
      )}
    >
      <PuntoSemaforo nivel={sano ? 'senal' : 'sistema'} />
      {sano ? 'Sistema en orden' : `Revisa Sistema · ${avisos} ${avisos === 1 ? 'aviso' : 'avisos'}`}
    </Link>
  )
}

function RiesgoAbiertoIndicador() {
  const { riesgo_abierto_pct, tope_pct } = riesgoAbierto
  const proporcion = Math.min(100, (riesgo_abierto_pct / tope_pct) * 100)
  const nivel = nivelRiesgoAbierto(riesgo_abierto_pct, tope_pct)
  return (
    <div className="inline-flex h-7 shrink-0 items-center gap-2 rounded-full border bg-card px-2.5 text-xs font-medium">
      <span>
        Riesgo abierto <Cifra valor={riesgo_abierto_pct} sufijo=" %" /> de <Cifra valor={tope_pct} decimales={0} sufijo=" %" />
      </span>
      <span
        role="meter"
        aria-label="Riesgo abierto sobre el tope"
        aria-valuemin={0}
        aria-valuemax={tope_pct}
        aria-valuenow={riesgo_abierto_pct}
        className="h-1.5 w-14 overflow-hidden rounded-full bg-muted"
      >
        <span
          className={cn('block h-full rounded-full', fondoNivel[nivel])}
          style={{ width: `${proporcion}%` }}
        />
      </span>
    </div>
  )
}

export function BarraSuperior() {
  return (
    <header className="sticky top-0 z-30 flex flex-col gap-2 border-b bg-background/95 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:flex-row md:items-center md:gap-3">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="hidden md:inline-flex" />
        <Link href="/radar" className="flex items-center gap-2 md:hidden">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Radar className="size-4" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold">Radar de Oportunidades</span>
        </Link>
        <div className="ml-auto md:hidden">
          <SelectorTema />
        </div>
      </div>
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 md:mx-0 md:flex-1 md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
        <EstadoSistema avisos={contarAvisosSistema()} />
        <VentanaOperacion />
        <RiesgoAbiertoIndicador />
        <span className="inline-flex h-7 shrink-0 items-center rounded-full border bg-card px-2.5 text-xs font-medium">
          Riesgo por operación&nbsp;<Cifra valor={RIESGO_POR_OPERACION_PCT} decimales={0} sufijo=" %" />
        </span>
      </div>
      <div className="hidden md:block">
        <SelectorTema />
      </div>
    </header>
  )
}
