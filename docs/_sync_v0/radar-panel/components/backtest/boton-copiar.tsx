'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { MENSAJE_ERROR_RED } from '@/lib/formato'

export function BotonCopiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      toast.success(`Copiaste ${etiqueta}.`)
      setTimeout(() => setCopiado(false), 1500)
    } catch {
      toast.error(MENSAJE_ERROR_RED)
    }
  }

  return (
    <Button variant="ghost" size="icon-xs" onClick={copiar} aria-label={`Copiar ${etiqueta}`} title={`Copiar ${etiqueta}`}>
      {copiado ? <Check className="text-senal-texto" aria-hidden="true" /> : <Copy aria-hidden="true" />}
    </Button>
  )
}
