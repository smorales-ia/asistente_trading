import { Cifra } from '@/components/cifra'
import { Semaforo } from '@/components/semaforo'
import { fondoNivel, nivelRiesgoAbierto, textoNivelRiesgo } from '@/lib/riesgo'
import type { RiesgoAbierto } from '@/lib/types'
import { cn } from '@/lib/utils'

function Tarjeta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <h2 className="text-sm text-muted-foreground">{titulo}</h2>
      {children}
    </div>
  )
}

export function ResumenRiesgo({ riesgo }: { riesgo: RiesgoAbierto }) {
  const { riesgo_abierto_pct, tope_pct, apalancamiento, margen_libre_pct } = riesgo
  const nivel = nivelRiesgoAbierto(riesgo_abierto_pct, tope_pct)
  const proporcion = Math.min(100, (riesgo_abierto_pct / tope_pct) * 100)

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Tarjeta titulo="Riesgo abierto">
        <p className="text-2xl font-semibold">
          <Cifra valor={riesgo_abierto_pct} sufijo=" %" />
          <span className="text-base font-normal text-muted-foreground">
            {' '}de <Cifra valor={tope_pct} decimales={0} sufijo=" %" />
          </span>
        </p>
        <div
          role="meter"
          aria-label="Riesgo abierto sobre el tope de 3 %"
          aria-valuemin={0}
          aria-valuemax={tope_pct}
          aria-valuenow={riesgo_abierto_pct}
          aria-valuetext={`${riesgo_abierto_pct.toString().replace('.', ',')} % de ${tope_pct} %`}
          className="h-2 w-full overflow-hidden rounded-full bg-muted"
        >
          <div className={cn('h-full rounded-full', fondoNivel[nivel])} style={{ width: `${proporcion}%` }} />
        </div>
        <Semaforo nivel={nivel} className="text-xs">
          {textoNivelRiesgo[nivel]}
        </Semaforo>
      </Tarjeta>
      <Tarjeta titulo="Apalancamiento efectivo">
        <p className="text-2xl font-semibold">
          <Cifra valor={apalancamiento} sufijo="×" />
        </p>
        <p className="text-xs text-muted-foreground">Exposición total sobre tu capital</p>
      </Tarjeta>
      <Tarjeta titulo="Margen libre">
        <p className="text-2xl font-semibold">
          <Cifra valor={margen_libre_pct} decimales={0} sufijo=" %" />
        </p>
        <p className="text-xs text-muted-foreground">Del capital, disponible para nuevas entradas</p>
      </Tarjeta>
    </div>
  )
}
