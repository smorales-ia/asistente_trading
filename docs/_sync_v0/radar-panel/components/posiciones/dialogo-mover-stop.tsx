'use client'

import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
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
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { MENSAJE_ERROR_RED, decimalesDePrecio, formatoNumero, parsearNumeroChileno } from '@/lib/formato'
import { guardarSimulado } from '@/lib/guardar'
import { stopAFavor } from '@/lib/guardian'
import type { Posicion } from '@/lib/types'

const esquema = z.object({
  stop: z
    .string()
    .trim()
    .min(1, 'Ingresa el stop nuevo.')
    .refine((v) => {
      const n = parsearNumeroChileno(v)
      return Number.isFinite(n) && n > 0
    }, 'Ingresa un precio válido, por ejemplo 20.800,0.'),
})

type Valores = z.infer<typeof esquema>

export function DialogoMoverStop({
  posicion,
  onAbiertoChange,
  onGuardado,
}: {
  posicion: Posicion | null
  onAbiertoChange: (v: boolean) => void
  onGuardado: (id: string, nuevoStop: number) => void
}) {
  const [guardando, setGuardando] = useState(false)
  const [errorRed, setErrorRed] = useState(false)
  const form = useForm<Valores>({ resolver: zodResolver(esquema), values: { stop: '' } })
  const texto = useWatch({ control: form.control, name: 'stop' })
  const nuevo = parsearNumeroChileno(texto ?? '')
  const valido = Number.isFinite(nuevo) && nuevo > 0
  const enContra = posicion !== null && valido && !stopAFavor(posicion, nuevo)
  const dec = posicion ? decimalesDePrecio(posicion.entrada_real) : 1

  async function enviar(valores: Valores) {
    if (!posicion) return
    const n = parsearNumeroChileno(valores.stop)
    if (!stopAFavor(posicion, n)) return
    setGuardando(true)
    setErrorRed(false)
    try {
      await guardarSimulado()
      toast.success(`Moviste el stop de ${posicion.activo} a ${formatoNumero(n, dec)}.`)
      onGuardado(posicion.id, n)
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
      <DialogContent>
        {posicion && (
          <form onSubmit={form.handleSubmit(enviar)} className="flex flex-col gap-4" noValidate>
            <DialogHeader>
              <DialogTitle>Mover stop</DialogTitle>
              <DialogDescription>
                {posicion.activo} · {posicion.lado}. Mueve primero el stop en tu broker y luego anótalo aquí.
              </DialogDescription>
            </DialogHeader>

            <Controller
              name="stop"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid || enContra}>
                  <FieldLabel htmlFor="stop-nuevo">Stop nuevo</FieldLabel>
                  <Input
                    {...field}
                    id="stop-nuevo"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={formatoNumero(posicion.stop_actual, dec)}
                    aria-invalid={fieldState.invalid || enContra}
                    aria-describedby="stop-nuevo-ayuda"
                    className="tabular-nums"
                  />
                  <FieldDescription id="stop-nuevo-ayuda" className="tabular-nums">
                    Stop actual {formatoNumero(posicion.stop_actual, dec)} ·{' '}
                    {posicion.lado === 'largo' ? 'en largo solo puede subir' : 'en corto solo puede bajar'}
                  </FieldDescription>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  {enContra && !fieldState.invalid && (
                    <p role="status" className="text-sm font-medium text-sistema-texto">
                      El stop solo se mueve a favor
                    </p>
                  )}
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
              <BotonGuardar
                type="submit"
                guardando={guardando}
                textoGuardando="Guardando…"
                disabled={enContra}
                className="hover:bg-primary-hover"
              >
                {enContra ? 'El stop solo se mueve a favor' : 'Guardar'}
              </BotonGuardar>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
