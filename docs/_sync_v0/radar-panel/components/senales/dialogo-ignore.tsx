'use client'

import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CircleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { BotonGuardar } from '@/components/boton-guardar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { MENSAJE_ERROR_RED } from '@/lib/formato'
import { guardarSimulado } from '@/lib/guardar'
import type { Senal } from '@/lib/types'

const MOTIVOS = ['no estaba disponible', 'no confío en esta señal', 'evento personal', 'otro'] as const

const esquema = z.object({
  motivo: z.string().refine((v) => (MOTIVOS as readonly string[]).includes(v), 'Elige un motivo.'),
  comentario: z.string().trim().max(280, 'El comentario puede tener hasta 280 caracteres.'),
})

type Valores = z.infer<typeof esquema>

export function DialogoIgnore({
  abierto,
  onAbiertoChange,
  senal,
  onGuardado,
}: {
  abierto: boolean
  onAbiertoChange: (v: boolean) => void
  senal: Senal
  onGuardado: (motivo: string) => void
}) {
  const [guardando, setGuardando] = useState(false)
  const [errorRed, setErrorRed] = useState(false)
  const form = useForm<Valores>({ resolver: zodResolver(esquema), defaultValues: { motivo: '', comentario: '' } })

  async function enviar(valores: Valores) {
    setGuardando(true)
    setErrorRed(false)
    try {
      await guardarSimulado()
      toast.success(`Registraste que ignoraste la señal de ${senal.activo}.`)
      form.reset()
      onGuardado(valores.motivo)
    } catch {
      setErrorRed(true)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(v) => {
        if (guardando) return
        if (!v) {
          form.reset()
          setErrorRed(false)
        }
        onAbiertoChange(v)
      }}
    >
      <DialogContent>
        <form onSubmit={form.handleSubmit(enviar)} className="flex flex-col gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Registrar que ignoraste la señal</DialogTitle>
            <DialogDescription>
              {senal.activo} · {senal.lado}. Elige el motivo para que quede en tu journal.
            </DialogDescription>
          </DialogHeader>

          <Controller
            name="motivo"
            control={form.control}
            render={({ field, fieldState }) => (
              <FieldSet data-invalid={fieldState.invalid}>
                <FieldLegend variant="label">Motivo</FieldLegend>
                <RadioGroup
                  name={field.name}
                  value={field.value}
                  onValueChange={(v) => field.onChange(v as string)}
                  aria-invalid={fieldState.invalid}
                >
                  {MOTIVOS.map((m) => {
                    const id = `motivo-${m.replace(/\s/g, '-')}`
                    return (
                      <Field key={m} orientation="horizontal" data-invalid={fieldState.invalid}>
                        <RadioGroupItem value={m} id={id} aria-invalid={fieldState.invalid} />
                        <FieldLabel htmlFor={id} className="font-normal">
                          {m.charAt(0).toUpperCase() + m.slice(1)}
                        </FieldLabel>
                      </Field>
                    )
                  })}
                </RadioGroup>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </FieldSet>
            )}
          />

          <Controller
            name="comentario"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="comentario-ignore">
                  Comentario <span className="font-normal text-muted-foreground">(opcional)</span>
                </FieldLabel>
                <Textarea {...field} id="comentario-ignore" rows={3} aria-invalid={fieldState.invalid} />
                <FieldDescription>Hasta 280 caracteres.</FieldDescription>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          {errorRed && (
            <Alert variant="destructive">
              <CircleAlert aria-hidden="true" />
              <AlertDescription>{MENSAJE_ERROR_RED}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={guardando} onClick={() => onAbiertoChange(false)}>
              Cancelar
            </Button>
            <BotonGuardar type="submit" guardando={guardando} textoGuardando="Guardando…" className="hover:bg-primary-hover">
              Guardar motivo
            </BotonGuardar>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
