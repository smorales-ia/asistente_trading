'use client'

// Formulario «Cerré» de una posición (RF-33 · Spec §8.3 Posiciones · RF-26): precio de cierre, motivo, swap, captura y
// dólar observado (opcional, D-06). Lo envía la Server Action `cerrarPosicion`, que llama a `cerrar_posicion`; la base
// decide y calcula. Regla D: en vuelo, botón y campos deshabilitados con Loader2 y «Guardando…»; resultado por toast y,
// si falla, también por Alert destructive. `VistaFormularioCierre` es la vista sin estado.
import { Loader2 } from 'lucide-react'
import { useActionState, useEffect, type ReactNode } from 'react'
import { toast } from 'sonner'
import { cerrarPosicion, type EstadoCierre } from '../../app/radar/posiciones/acciones'
import { cn } from '../../lib/utils'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

const EXITO = 'Registramos el cierre de la posición.'

/** Motivos de cierre de `posiciones.motivo_cierre` (Spec §6.3), en ese orden, con su rótulo (RF-33 S6). La RPC
 *  `cerrar_posicion` valida que el motivo sea de la lista. */
export const MOTIVOS_CIERRE: readonly { valor: string; rotulo: string }[] = [
  { valor: 'stop', rotulo: 'Stop' },
  { valor: 'tp', rotulo: 'Objetivo' },
  { valor: 'be', rotulo: 'Breakeven (BE)' },
  { valor: 'trail', rotulo: 'Trailing' },
  { valor: 't15', rotulo: 'Día 15 sin +1R' },
  { valor: 't25', rotulo: 'Día 25' },
  { valor: 'ema50', rotulo: 'Cierre contra EMA50' },
  { valor: 'gap', rotulo: 'Stop con gap' },
  { valor: 'manual', rotulo: 'Manual' },
]

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-neutral-700">{rotulo}</span>
      {children}
    </label>
  )
}

export function VistaFormularioCierre({
  posicionId,
  pendiente,
  estado,
  accion,
}: {
  posicionId: string
  pendiente: boolean
  estado: EstadoCierre
  accion?: (datos: FormData) => void
}) {
  return (
    <form action={accion} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="posicion_id" value={posicionId} disabled={pendiente} />
      <Campo rotulo="Precio de cierre">
        <Input type="number" name="precio" step="any" min="0" inputMode="decimal" required disabled={pendiente} className="h-11" />
      </Campo>
      <Campo rotulo="Motivo">
        <select
          name="motivo"
          required
          defaultValue=""
          disabled={pendiente}
          className={cn(
            'h-11 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-acento',
            pendiente && 'cursor-not-allowed opacity-60',
          )}
        >
          <option value="" disabled>
            Elige el motivo
          </option>
          {MOTIVOS_CIERRE.map((m) => (
            <option key={m.valor} value={m.valor}>
              {m.rotulo}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Swap (USD)">
        <Input type="number" name="swap_usd" step="any" inputMode="decimal" required disabled={pendiente} className="h-11" />
        <span className="text-xs text-neutral-600">Positivo si pagaste el swap; negativo si te lo abonaron.</span>
      </Campo>
      <Campo rotulo="Captura (enlace)">
        <Input type="url" name="captura_url" disabled={pendiente} className="h-11" />
      </Campo>
      <Campo rotulo="Dólar observado (CLP)">
        <Input type="number" name="dolar_observado" step="any" min="0" inputMode="decimal" disabled={pendiente} className="h-11" />
      </Campo>
      <div className="flex items-end">
        <Button type="submit" disabled={pendiente} className="h-11 w-full">
          {pendiente ? (
            <>
              <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden="true" />
              Guardando…
            </>
          ) : (
            'Registrar cierre'
          )}
        </Button>
      </div>
      {estado.estado === 'error' ? (
        <Alert variant="destructive" className="sm:col-span-2">
          {estado.mensaje}
        </Alert>
      ) : null}
    </form>
  )
}

export function FormularioCierre({ posicionId }: { posicionId: string }) {
  const [estado, accion, pendiente] = useActionState(cerrarPosicion, { estado: 'inicial' })
  useEffect(() => {
    if (estado.estado === 'ok') toast.success(EXITO)
    else if (estado.estado === 'error') toast.error(estado.mensaje)
  }, [estado])
  return <VistaFormularioCierre posicionId={posicionId} pendiente={pendiente} estado={estado} accion={accion} />
}
