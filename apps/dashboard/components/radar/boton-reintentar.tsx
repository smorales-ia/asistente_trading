'use client'

// Botón «Reintentar notificación» (RF-35 · Spec §8.3 Sistema · §8.1 Regla D): en vuelo queda deshabilitado con Loader2
// y «Reintentando…»; el resultado va por toast y, si falla, también por Alert destructive con el mensaje canónico, y el
// botón vuelve a habilitarse. Si sale bien, la fila sale de la lista al revalidar. `VistaBotonReintentar` es la vista
// sin estado.
import { Loader2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { reintentarNotificacion } from '../../app/radar/sistema/acciones'
import { MENSAJE_ERROR } from '../../lib/utils'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'

const EXITO = 'La notificación volvió a la cola de envío.'

export function VistaBotonReintentar({
  pendiente,
  error,
  alPulsar,
}: {
  pendiente: boolean
  error?: string | null
  alPulsar?: () => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="outline" disabled={pendiente} onClick={alPulsar} className="h-11">
        {pendiente ? (
          <>
            <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden="true" />
            Reintentando…
          </>
        ) : (
          'Reintentar notificación'
        )}
      </Button>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
    </div>
  )
}

export function BotonReintentar({ id }: { id: string }) {
  const [pendiente, iniciar] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const alPulsar = (): void => {
    setError(null)
    iniciar(async () => {
      try {
        const r = await reintentarNotificacion(id)
        if (r.ok) {
          toast.success(EXITO)
        } else {
          setError(r.mensaje)
          toast.error(r.mensaje)
        }
      } catch {
        setError(MENSAJE_ERROR)
        toast.error(MENSAJE_ERROR)
      }
    })
  }
  return <VistaBotonReintentar pendiente={pendiente} error={error} alPulsar={alPulsar} />
}
