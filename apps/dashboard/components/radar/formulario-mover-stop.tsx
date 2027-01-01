'use client'

// Formulario «Mover stop» de una posición (Spec §4.6 RF-33 P1 · §8.3 Posiciones · §6.4 `mover_stop`): el nuevo stop lo
// envía la Server Action `moverStop`, que llama a la RPC de RF-26. La base decide si va a favor (en una compra solo sube,
// en una venta solo baja); en contra no lo mueve y deja la marca de desviación. La pantalla solo captura y avisa
// (Spec §1.5 reglas 8 y 10). Regla D: en vuelo, botón y campo deshabilitados con Loader2 y «Guardando…»; resultado por
// toast y, si no se movió o falló, también por Alert destructive. `VistaFormularioMoverStop` es la vista sin estado.
import { Loader2 } from 'lucide-react'
import { startTransition, useActionState } from 'react'
import { toast } from 'sonner'
import { moverStop, type EstadoMoverStop } from '../../app/radar/posiciones/acciones'
import { MENSAJE_ERROR } from '../../lib/utils'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

const EXITO = 'Movimos el stop.'

export function VistaFormularioMoverStop({
  posicionId,
  pendiente,
  estado,
  accion,
}: {
  posicionId: string
  pendiente: boolean
  estado: EstadoMoverStop
  accion?: (datos: FormData) => void
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        accion?.(new FormData(e.currentTarget))
      }}
      className="grid gap-3 sm:grid-cols-2"
    >
      <input type="hidden" name="posicion_id" value={posicionId} disabled={pendiente} />
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-neutral-700">Nuevo stop</span>
        <Input type="number" name="nuevo_stop" step="any" inputMode="decimal" required disabled={pendiente} className="h-11" />
        <span className="text-xs text-neutral-600">Solo a favor: en una compra el stop solo sube y en una venta solo baja.</span>
      </label>
      <div className="flex items-start pt-5">
        <Button type="submit" disabled={pendiente} className="h-11 w-full">
          {pendiente ? (
            <>
              <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden="true" />
              Guardando…
            </>
          ) : (
            'Mover stop'
          )}
        </Button>
      </div>
      {estado.estado === 'error' || estado.estado === 'rechazado' ? (
        <Alert variant="destructive" className="sm:col-span-2">
          {estado.mensaje}
        </Alert>
      ) : null}
    </form>
  )
}

export function FormularioMoverStop({ posicionId }: { posicionId: string }) {
  // El toast sale dentro de la acción, no en un efecto, igual que en «Cerré».
  const [estado, despachar, pendiente] = useActionState(
    async (previo: EstadoMoverStop, datos: FormData): Promise<EstadoMoverStop> => {
      try {
        const r = await moverStop(previo, datos)
        if (r.estado === 'ok') toast.success(EXITO)
        else if (r.estado === 'error' || r.estado === 'rechazado') toast.error(r.mensaje)
        return r
      } catch {
        toast.error(MENSAJE_ERROR)
        return { estado: 'error', mensaje: MENSAJE_ERROR }
      }
    },
    { estado: 'inicial' },
  )
  const accion = (datos: FormData): void => startTransition(() => despachar(datos))
  return <VistaFormularioMoverStop posicionId={posicionId} pendiente={pendiente} estado={estado} accion={accion} />
}
