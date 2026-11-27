'use client'

import { useEffect, useState } from 'react'

/** Hora actual que se refresca sola; es null hasta montar para evitar desajustes de hidratación. */
export function useAhora(intervaloMs = 30_000) {
  const [ahora, setAhora] = useState<Date | null>(null)

  useEffect(() => {
    setAhora(new Date())
    const id = setInterval(() => setAhora(new Date()), intervaloMs)
    return () => clearInterval(id)
  }, [intervaloMs])

  return ahora
}
