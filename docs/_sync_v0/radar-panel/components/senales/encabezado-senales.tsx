import { PuntoSemaforo } from '@/components/semaforo'
import { formatoFecha } from '@/lib/formato'

export function EncabezadoSenales() {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div className="flex flex-col gap-0.5">
        <h1 id="titulo-senales" className="text-xl font-semibold">
          Señales
        </h1>
        <p className="text-sm text-muted-foreground">{formatoFecha(new Date())} · gráfico diario</p>
      </div>
      <p
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
        title="Las señales nuevas aparecen solas, sin recargar la página."
      >
        <PuntoSemaforo nivel="senal" pulsante />
        En vivo
        <span className="sr-only">: las señales nuevas aparecen solas, sin recargar la página.</span>
      </p>
    </div>
  )
}
