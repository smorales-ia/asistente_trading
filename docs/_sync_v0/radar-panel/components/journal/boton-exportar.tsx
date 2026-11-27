'use client'

import { useState } from 'react'
import { FileDown } from 'lucide-react'
import { toast } from 'sonner'
import { BotonGuardar } from '@/components/boton-guardar'
import { descargarArchivo, journalACsv } from '@/lib/csv'
import { guardarSimulado } from '@/lib/guardar'
import type { RegistroJournal } from '@/lib/types'

export function BotonExportar({
  registros,
  onError,
}: {
  registros: RegistroJournal[]
  onError: (hayError: boolean) => void
}) {
  const [exportando, setExportando] = useState(false)

  async function exportar() {
    setExportando(true)
    onError(false)
    try {
      await guardarSimulado()
      const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date())
      const nombre = `journal-radar-${hoy}.csv`
      descargarArchivo(journalACsv(registros), nombre)
      toast.success(`Exportaste ${registros.length} filas en ${nombre}.`)
    } catch {
      onError(true)
    } finally {
      setExportando(false)
    }
  }

  return (
    <BotonGuardar
      guardando={exportando}
      textoGuardando="Exportando…"
      onClick={exportar}
      disabled={registros.length === 0}
      className="hover:bg-primary-hover"
    >
      <FileDown aria-hidden="true" />
      Exportar CSV para el contador
    </BotonGuardar>
  )
}
