'use client'

import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CircleAlert, MailCheck } from 'lucide-react'
import { BotonGuardar } from '@/components/boton-guardar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { MENSAJE_ERROR_RED } from '@/lib/formato'
import { guardarSimulado } from '@/lib/guardar'

const esquema = z.object({
  correo: z.string().trim().min(1, 'Escribe tu correo.').email('Revisa el correo, parece incompleto.'),
})

type Valores = z.infer<typeof esquema>

export function FormularioEntrar() {
  const [enviando, setEnviando] = useState(false)
  const [errorRed, setErrorRed] = useState(false)
  const [enviadoA, setEnviadoA] = useState<string | null>(null)
  const form = useForm<Valores>({ resolver: zodResolver(esquema), defaultValues: { correo: '' } })

  async function enviar({ correo }: Valores) {
    setEnviando(true)
    setErrorRed(false)
    try {
      await guardarSimulado()
      setEnviadoA(correo)
    } catch {
      setErrorRed(true)
    } finally {
      setEnviando(false)
    }
  }

  if (enviadoA) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-10 items-center justify-center rounded-full bg-senal/10 text-senal-texto">
          <MailCheck className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium text-pretty">
          Te enviamos un enlace a tu correo. Ábrelo desde este mismo equipo.
        </p>
        <p className="text-sm break-all text-muted-foreground">{enviadoA}</p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setEnviadoA(null)
            form.reset({ correo: '' })
          }}
        >
          Usar otro correo
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={form.handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
      <Controller
        name="correo"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="correo">Correo</FieldLabel>
            <Input
              {...field}
              id="correo"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoFocus
              placeholder="tu@correo.cl"
              disabled={enviando}
              aria-invalid={fieldState.invalid}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      {errorRed && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>{MENSAJE_ERROR_RED}</AlertDescription>
        </Alert>
      )}
      <BotonGuardar type="submit" className="w-full" guardando={enviando} textoGuardando="Enviando…">
        Enviarme el enlace
      </BotonGuardar>
    </form>
  )
}
