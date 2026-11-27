'use client'

import { CircleAlert, RotateCw } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { MENSAJE_ERROR_RED } from '@/lib/formato'

export default function ErrorSenales({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Señales</h1>
      <Alert variant="destructive">
        <CircleAlert aria-hidden="true" />
        <AlertTitle>No se pudieron mostrar las señales</AlertTitle>
        <AlertDescription>{MENSAJE_ERROR_RED}</AlertDescription>
      </Alert>
      <div>
        <Button variant="outline" onClick={reset}>
          <RotateCw aria-hidden="true" />
          Reintentar
        </Button>
      </div>
    </section>
  )
}
