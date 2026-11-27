import { Button } from '@/components/ui/button'
import { PuntoSemaforo } from '@/components/semaforo'
import { BadgeGuardian } from './badge-guardian'
import { reglasGuardian } from '@/lib/guardian'
import type { Posicion } from '@/lib/types'

export function AvisoGuardian({ posicion, onCerre }: { posicion: Posicion; onCerre: () => void }) {
  const { accion } = reglasGuardian[posicion.ultima_regla_guardian]
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border-2 border-atencion bg-atencion/5 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-col gap-1">
        <p className="inline-flex items-center gap-2 text-base font-semibold text-atencion-texto">
          <PuntoSemaforo nivel="atencion" className="size-2.5" />
          <span>
            CERRAR · {posicion.activo} · <span className="tabular-nums">día {posicion.dias}</span>
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <BadgeGuardian regla={posicion.ultima_regla_guardian} />
          {accion && <span className="font-medium text-foreground">{accion}</span>}
        </div>
      </div>
      <Button onClick={onCerre} className="hover:bg-primary-hover">
        Cerré
      </Button>
    </div>
  )
}
