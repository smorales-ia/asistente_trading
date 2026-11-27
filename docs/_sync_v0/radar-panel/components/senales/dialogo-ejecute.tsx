'use client'

import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CircleAlert, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { BotonGuardar } from '@/components/boton-guardar'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { MENSAJE_ERROR_RED, decimalesDePrecio, formatoNumero, parsearNumeroChileno } from '@/lib/formato'
import { guardarSimulado } from '@/lib/guardar'
import type { Senal } from '@/lib/types'

const esquema = z.object({
  precio: z
    .string()
    .trim()
    .min(1, 'Ingresa el precio al que entraste.')
    .refine((v) => {
      const n = parsearNumeroChileno(v)
      return Number.isFinite(n) && n > 0
    }, 'Ingresa un precio válido, por ejemplo 4.090,0.'),
})

type Valores = z.infer<typeof esquema>

export function entradaLejos(senal: Senal, precio: number) {
  const desvio = senal.lado === 'largo' ? precio - senal.entrada : senal.entrada - precio
  return desvio > 0.3 * senal.atr
}

export function DialogoEjecute({
  abierto,
  onAbiertoChange,
  senal,
  onGuardado,
}: {
  abierto: boolean
  onAbiertoChange: (v: boolean) => void
  senal: Senal
  onGuardado: (precio: number, lejos: boolean) => void
}) {
  const [guardando, setGuardando] = useState(false)
  const [errorRed, setErrorRed] = useState(false)
  const dec = decimalesDePrecio(senal.entrada)
  const form = useForm<Valores>({ resolver: zodResolver(esquema), defaultValues: { precio: '' } })
  const texto = useWatch({ control: form.control, name: 'precio' })
  const precio = parsearNumeroChileno(texto ?? '')
  const lejos = Number.isFinite(precio) && precio > 0 && entradaLejos(senal, precio)

  async function enviar(valores: Valores) {
    const p = parsearNumeroChileno(valores.precio)
    setGuardando(true)
    setErrorRed(false)
    try {
      await guardarSimulado()
      const fueLejos = entradaLejos(senal, p)
      toast.success(`Registraste la ejecución de ${senal.activo} a ${formatoNumero(p, dec)}.`)
      form.reset()
      onGuardado(p, fueLejos)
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
            <DialogTitle>Registrar ejecución</DialogTitle>
            <DialogDescription>
              {senal.activo} · {senal.lado}. Ingresa el precio real al que se llenó tu orden en el broker.
            </DialogDescription>
          </DialogHeader>

          <Controller
            name="precio"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="precio-real">Precio real de entrada</FieldLabel>
                <Input
                  {...field}
                  id="precio-real"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={formatoNumero(senal.entrada, dec)}
                  aria-invalid={fieldState.invalid}
                  className="tabular-nums"
                />
                <FieldDescription className="tabular-nums">
                  Entrada planeada {formatoNumero(senal.entrada, dec)} · ATR {formatoNumero(senal.atr, dec)}
                </FieldDescription>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          {lejos && (
            <Alert className="border-atencion/40 bg-atencion/10 text-atencion-texto">
              <TriangleAlert aria-hidden="true" />
              <AlertTitle>Entraste lejos de la entrada planeada</AlertTitle>
              <AlertDescription className="text-atencion-texto">
                Entraste lejos de la entrada planeada: se registrará como perdida por reapertura.
              </AlertDescription>
            </Alert>
          )}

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
              Guardar ejecución
            </BotonGuardar>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
