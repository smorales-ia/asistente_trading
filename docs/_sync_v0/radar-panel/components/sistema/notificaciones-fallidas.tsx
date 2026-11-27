'use client'

import { useState } from 'react'
import { BellOff, Mail, Smartphone } from 'lucide-react'
import { toast } from 'sonner'
import { BotonGuardar } from '@/components/boton-guardar'
import { MENSAJE_ERROR_RED } from '@/lib/formato'
import { guardarSimulado } from '@/lib/guardar'
import type { NotificacionFallida } from '@/lib/sistema'

function FilaNotificacion({
  notificacion,
  onReintentada,
}: {
  notificacion: NotificacionFallida
  onReintentada: (id: string) => void
}) {
  const [reintentando, setReintentando] = useState(false)
  const [error, setError] = useState(false)
  const Icono = notificacion.canal === 'email' ? Mail : Smartphone

  async function reintentar() {
    setReintentando(true)
    setError(false)
    try {
      await guardarSimulado()
      toast.success(`Reenviamos «${notificacion.tipo}» por ${notificacion.canal}.`)
      onReintentada(notificacion.id)
    } catch {
      setError(true)
      setReintentando(false)
    }
  }

  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-sm font-semibold">{notificacion.tipo}</span>
          <span className="inline-flex items-center gap-1 rounded-md border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
            <Icono className="size-3" aria-hidden="true" />
            {notificacion.canal === 'email' ? 'Email' : 'Push'}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {`${notificacion.intentos} ${notificacion.intentos === 1 ? 'intento' : 'intentos'}`}
          </span>
        </div>
        <p className="text-sm text-pretty text-foreground">{notificacion.error}</p>
        {error && (
          <p role="alert" className="text-sm font-medium text-sistema-texto">
            {MENSAJE_ERROR_RED}
          </p>
        )}
      </div>
      <BotonGuardar
        variant="outline"
        size="sm"
        className="self-start sm:self-center"
        guardando={reintentando}
        textoGuardando="Reintentando…"
        onClick={reintentar}
        aria-label={reintentando ? undefined : `Reintentar ${notificacion.tipo}`}
      >
        Reintentar
      </BotonGuardar>
    </li>
  )
}

export function NotificacionesFallidas({ notificaciones, onReintentada }: {
  notificaciones: NotificacionFallida[]
  onReintentada: (id: string) => void
}) {
  return (
    <section id="notificaciones" aria-labelledby="titulo-notificaciones" className="flex scroll-mt-20 flex-col gap-2">
      <h2 id="titulo-notificaciones" className="text-base font-semibold">
        Notificaciones fallidas
        {notificaciones.length > 0 && (
          <span className="ml-1 font-normal text-muted-foreground">{`(${notificaciones.length})`}</span>
        )}
      </h2>
      {notificaciones.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
          <BellOff className="size-4" aria-hidden="true" />
          No hay notificaciones fallidas.
        </div>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border border-sistema/30 bg-card">
          {notificaciones.map((n) => (
            <FilaNotificacion key={n.id} notificacion={n} onReintentada={onReintentada} />
          ))}
        </ul>
      )}
    </section>
  )
}
