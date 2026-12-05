'use client'

// Formulario de Entrar (RF-15 · Spec §8.1 Regla D): en vuelo el botón y el correo quedan deshabilitados, con Loader2 y
// «Enviando…»; el resultado va por toast (sonner) y, si falla, también por Alert destructive. La vista sin estado
// (`VistaFormularioEntrar`) se separa para probarla pintando HTML (S9).
import { Loader2 } from 'lucide-react'
import { useActionState, useEffect } from 'react'
import { toast } from 'sonner'
import { Alert } from '../../components/ui/alert'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { enviarEnlace, type EstadoEntrar } from './acciones'

const ENVIADO = 'Te enviamos un enlace a tu correo. Ábrelo en este navegador para entrar.'

export function VistaFormularioEntrar({ pendiente, estado, accion }: { pendiente: boolean; estado: EstadoEntrar; accion?: (datos: FormData) => void }) {
  return (
    <form action={accion} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-neutral-700">Correo</span>
        <Input type="email" name="correo" required autoComplete="email" disabled={pendiente} />
      </label>
      <Button type="submit" disabled={pendiente} className="h-11">
        {pendiente ? (
          <>
            <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden="true" />
            Enviando…
          </>
        ) : (
          'Enviar enlace'
        )}
      </Button>
      {estado.estado === 'error' ? <Alert variant="destructive">{estado.mensaje}</Alert> : null}
      {estado.estado === 'enviado' ? <p className="text-sm text-neutral-700">{ENVIADO}</p> : null}
    </form>
  )
}

export function FormularioEntrar() {
  const [estado, accion, pendiente] = useActionState(enviarEnlace, { estado: 'inicial' })
  useEffect(() => {
    if (estado.estado === 'enviado') toast.success(ENVIADO)
    else if (estado.estado === 'error') toast.error(estado.mensaje)
  }, [estado])
  return <VistaFormularioEntrar pendiente={pendiente} estado={estado} accion={accion} />
}
