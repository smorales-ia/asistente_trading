'use client'

import { useState } from 'react'
import { CircleAlert, FileDown } from 'lucide-react'
import { toast } from 'sonner'
import { BotonGuardar } from '@/components/boton-guardar'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { descargarArchivo } from '@/lib/csv'
import { MENSAJE_ERROR_RED } from '@/lib/formato'
import { guardarSimulado } from '@/lib/guardar'
import { cn } from '@/lib/utils'

export type ArchivoDescarga = {
  etiqueta: string
  nombre: string
  contenido: string | (() => string)
  principal?: boolean
}

export function Descargas({ archivos, className }: { archivos: ArchivoDescarga[]; className?: string }) {
  const [descargando, setDescargando] = useState<string | null>(null)
  const [error, setError] = useState(false)

  async function descargar(a: ArchivoDescarga) {
    setDescargando(a.nombre)
    setError(false)
    try {
      await guardarSimulado()
      descargarArchivo(typeof a.contenido === 'function' ? a.contenido() : a.contenido, a.nombre)
      toast.success(`Descargaste ${a.nombre}.`)
    } catch {
      setError(true)
    } finally {
      setDescargando(null)
    }
  }

  return (
    <div className={cn('flex flex-col items-start gap-2 sm:items-end', className)}>
      <div className="flex flex-wrap gap-2">
        {archivos.map((a) => (
          <BotonGuardar
            key={a.nombre}
            variant={a.principal ? 'default' : 'outline'}
            className={a.principal ? 'hover:bg-primary-hover' : undefined}
            guardando={descargando === a.nombre}
            textoGuardando="Descargando…"
            disabled={descargando !== null}
            onClick={() => descargar(a)}
          >
            <FileDown aria-hidden="true" />
            {a.etiqueta}
          </BotonGuardar>
        ))}
      </div>
      {error && (
        <Alert variant="destructive" className="max-w-md">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>No se descargó el archivo</AlertTitle>
          <AlertDescription>{MENSAJE_ERROR_RED}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
