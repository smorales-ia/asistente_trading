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
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { MENSAJE_ERROR_RED, decimalesDePrecio, formatoNumero, parsearNumeroChileno } from '@/lib/formato'
import { guardarSimulado } from '@/lib/guardar'
import { motivoSugerido, motivosCierre } from '@/lib/guardian'
import type { Posicion } from '@/lib/types'

const valoresMotivo = motivosCierre.map((m) => m.valor) as string[]

const esquema = z.object({
  precio: z
    .string()
    .trim()
    .min(1, 'Ingresa el precio al que cerraste.')
    .refine((v) => {
      const n = parsearNumeroChileno(v)
      return Number.isFinite(n) && n > 0
    }, 'Ingresa un precio válido, por ejemplo 21.020,0.'),
  motivo: z.string().refine((v) => valoresMotivo.includes(v), 'Elige el motivo del cierre.'),
  swap: z
    .string()
    .trim()
    .refine((v) => v === '' || Number.isFinite(parsearNumeroChileno(v.replace('−', '-'))), 'Ingresa un monto válido, por ejemplo −2,1.'),
  captura: z
    .string()
    .trim()
    .refine((v) => v === '' || /^https?:\/\/\S+$/.test(v), 'Ingresa un enlace que empiece con https://.'),
})

type Valores = z.infer<typeof esquema>

export function DialogoCerre({
  posicion,
  onAbiertoChange,
  onGuardado,
}: {
  posicion: Posicion | null
  onAbiertoChange: (v: boolean) => void
  onGuardado: (id: string) => void
}) {
  const [guardando, setGuardando] = useState(false)
  const [errorRed, setErrorRed] = useState(false)
  const form = useForm<Valores>({
    resolver: zodResolver(esquema),
    values: {
      precio: '',
      motivo: posicion ? motivoSugerido(posicion.ultima_regla_guardian) : '',
      swap: '',
      captura: '',
    },
  })
  const dec = posicion ? decimalesDePrecio(posicion.entrada_real) : 1

  async function enviar(valores: Valores) {
    if (!posicion) return
    setGuardando(true)
    setErrorRed(false)
    try {
      await guardarSimulado()
      const p = parsearNumeroChileno(valores.precio)
      toast.success(`Registraste el cierre de ${posicion.activo} a ${formatoNumero(p, dec)}.`)
      onGuardado(posicion.id)
    } catch {
      setErrorRed(true)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog
      open={posicion !== null}
      onOpenChange={(v) => {
        if (guardando) return
        if (!v) setErrorRed(false)
        onAbiertoChange(v)
      }}
    >
      <DialogContent className="sm:max-w-lg">
        {posicion && (
          <form onSubmit={form.handleSubmit(enviar)} className="flex flex-col gap-4" noValidate>
            <DialogHeader>
              <DialogTitle>Registrar cierre</DialogTitle>
              <DialogDescription>
                {posicion.activo} · {posicion.lado} · día {posicion.dias}. Anota cómo cerraste la posición en tu broker.
              </DialogDescription>
            </DialogHeader>

            <Controller
              name="precio"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="precio-cierre">Precio de cierre</FieldLabel>
                  <Input
                    {...field}
                    id="precio-cierre"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={formatoNumero(posicion.entrada_real, dec)}
                    aria-invalid={fieldState.invalid}
                    className="tabular-nums"
                  />
                  <FieldDescription className="tabular-nums">
                    Entrada {formatoNumero(posicion.entrada_real, dec)} · Stop {formatoNumero(posicion.stop_actual, dec)}
                  </FieldDescription>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <Controller
              name="motivo"
              control={form.control}
              render={({ field, fieldState }) => (
                <FieldSet data-invalid={fieldState.invalid}>
                  <FieldLegend variant="label">Motivo del cierre</FieldLegend>
                  <RadioGroup
                    name={field.name}
                    value={field.value}
                    onValueChange={(v) => field.onChange(v as string)}
                    className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3"
                  >
                    {motivosCierre.map((m) => {
                      const id = `motivo-cierre-${m.valor}`
                      return (
                        <Field key={m.valor} orientation="horizontal" data-invalid={fieldState.invalid}>
                          <RadioGroupItem value={m.valor} id={id} aria-invalid={fieldState.invalid} />
                          <FieldLabel htmlFor={id} className="font-normal">
                            {m.texto}
                          </FieldLabel>
                        </Field>
                      )
                    })}
                  </RadioGroup>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </FieldSet>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                name="swap"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="swap-cierre">Swap en USD</FieldLabel>
                    <Input
                      {...field}
                      id="swap-cierre"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="−2,1"
                      aria-invalid={fieldState.invalid}
                      className="tabular-nums"
                    />
                    <FieldDescription>Negativo si pagaste financiación.</FieldDescription>
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
              <Controller
                name="captura"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="captura-cierre">Enlace a captura (opcional)</FieldLabel>
                    <Input
                      {...field}
                      id="captura-cierre"
                      type="url"
                      inputMode="url"
                      autoComplete="off"
                      placeholder="https://"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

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
                Guardar cierre
              </BotonGuardar>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
