'use client'

import { useState } from 'react'
import { Controller, useForm, useWatch, type Control } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CircleAlert, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { BotonGuardar } from '@/components/boton-guardar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { MENSAJE_ERROR_RED, parsearNumeroChileno } from '@/lib/formato'
import { guardarSimulado } from '@/lib/guardar'
import {
  CAMPOS,
  GRUPOS,
  MOTIVO_MINIMO,
  MOTIVO_MINIMO_EMERGENCIA,
  UNIDAD,
  diferencias,
  formatoValor,
  numeroATexto,
  type CampoNumerico,
  type ClaveBooleana,
  type ClaveNumerica,
  type DefinicionCampo,
  type ValoresParametros,
  type VersionParametros,
} from '@/lib/parametros'
import { cn } from '@/lib/utils'
import { ListaCambios } from './lista-cambios'

type ValoresFormulario = { [K in ClaveNumerica]: string } & { [K in ClaveBooleana]: boolean } & {
  motivo: string
  emergencia: boolean
}

function esquemaNumero(campo: CampoNumerico) {
  const rango = `Ingresa un valor entre ${numeroATexto(campo.min)} y ${numeroATexto(campo.max)}.`
  return z
    .string()
    .trim()
    .min(1, 'Completa este valor.')
    .refine((v) => {
      const n = parsearNumeroChileno(v)
      if (!Number.isFinite(n) || n < campo.min || n > campo.max) return false
      return !campo.entero || Number.isInteger(n)
    }, campo.entero ? `${rango.slice(0, -1)}, sin decimales.` : rango)
}

const esquema = z
  .object({
    ...Object.fromEntries(CAMPOS.map((c) => [c.clave, c.tipo === 'bool' ? z.boolean() : esquemaNumero(c)])),
    motivo: z.string().trim(),
    emergencia: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const largo = (v.motivo as string).length
    if (largo === 0) {
      ctx.addIssue({ code: 'custom', path: ['motivo'], message: 'Escribe el motivo del cambio.' })
    } else if (v.emergencia && largo < MOTIVO_MINIMO_EMERGENCIA) {
      ctx.addIssue({
        code: 'custom',
        path: ['motivo'],
        message: `Un cambio de emergencia necesita un motivo de al menos ${MOTIVO_MINIMO_EMERGENCIA} caracteres.`,
      })
    } else if (largo < MOTIVO_MINIMO) {
      ctx.addIssue({ code: 'custom', path: ['motivo'], message: `Explica el motivo en al menos ${MOTIVO_MINIMO} caracteres.` })
    }
  }) as unknown as z.ZodType<ValoresFormulario, ValoresFormulario>

function aFormulario(valores: ValoresParametros): ValoresFormulario {
  const campos = Object.fromEntries(
    CAMPOS.map((c) => [c.clave, c.tipo === 'bool' ? valores[c.clave] : numeroATexto(valores[c.clave])]),
  )
  return { ...campos, motivo: '', emergencia: false } as ValoresFormulario
}

/** Interpreta lo escrito; un número inválido cuenta como sin cambio para el diff. */
function aValores(form: Partial<ValoresFormulario>, base: ValoresParametros): ValoresParametros {
  const resultado = { ...base }
  for (const c of CAMPOS) {
    if (c.tipo === 'bool') {
      const v = form[c.clave]
      if (typeof v === 'boolean') resultado[c.clave] = v
    } else {
      const n = parsearNumeroChileno(form[c.clave] ?? '')
      if (Number.isFinite(n)) resultado[c.clave] = n
    }
  }
  return resultado
}

function FilaCampo({
  campo,
  control,
  valorVigente,
  cambia,
}: {
  campo: DefinicionCampo
  control: Control<ValoresFormulario>
  valorVigente: number | boolean
  cambia: boolean
}) {
  const id = `param-${campo.clave}`
  return (
    <Controller
      name={campo.clave}
      control={control}
      render={({ field, fieldState }) => (
        <Field
          data-invalid={fieldState.invalid}
          className={cn(
            'gap-1 border-l-2 px-3 py-2.5',
            cambia ? 'border-l-primary bg-primary/5' : 'border-l-transparent',
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-col">
              <FieldLabel htmlFor={id} id={`${id}-etiqueta`} className="text-sm font-normal">
                {campo.etiqueta}
                {cambia && (
                  <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">Cambia</span>
                )}
              </FieldLabel>
              {campo.descripcion && <span className="text-xs text-muted-foreground">{campo.descripcion}</span>}
            </div>
            {campo.tipo === 'bool' ? (
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-sm tabular-nums text-muted-foreground" aria-hidden="true">
                  {field.value ? campo.textoSi : campo.textoNo}
                </span>
                <Switch
                  id={id}
                  aria-labelledby={`${id}-etiqueta`}
                  checked={Boolean(field.value)}
                  onCheckedChange={(v) => field.onChange(v)}
                />
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-1.5">
                <Input
                  id={id}
                  name={field.name}
                  ref={field.ref}
                  value={String(field.value ?? '')}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  inputMode="decimal"
                  autoComplete="off"
                  aria-invalid={fieldState.invalid}
                  className="h-8 w-20 text-right tabular-nums"
                />
                {UNIDAD[campo.tipo] && (
                  <span className="w-8 text-sm text-muted-foreground">{UNIDAD[campo.tipo]}</span>
                )}
              </div>
            )}
          </div>
          {cambia && (
            <FieldDescription className="text-xs tabular-nums">
              {`Antes: ${formatoValor(campo, valorVigente)}`}
            </FieldDescription>
          )}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}

export function BorradorParametros({
  vigente,
  bloqueadoEsteMes,
  onPublicada,
}: {
  vigente: VersionParametros
  bloqueadoEsteMes: boolean
  onPublicada: (version: VersionParametros) => void
}) {
  const [publicando, setPublicando] = useState(false)
  const [errorRed, setErrorRed] = useState(false)
  const form = useForm<ValoresFormulario>({ resolver: zodResolver(esquema), defaultValues: aFormulario(vigente.valores) })
  const observados = useWatch({ control: form.control })
  const borrador = aValores(observados, vigente.valores)
  const cambios = diferencias(vigente.valores, borrador)
  const clavesCambiadas = new Set(cambios.map((c) => c.campo.clave))
  const emergencia = Boolean(observados.emergencia)
  const largoMotivo = (observados.motivo ?? '').trim().length
  const minimoMotivo = emergencia ? MOTIVO_MINIMO_EMERGENCIA : MOTIVO_MINIMO
  const bloqueoMes = bloqueadoEsteMes && !emergencia
  const siguiente = vigente.version + 1

  const motivoBloqueo = bloqueoMes
    ? 'Ya publicaste una versión este mes'
    : cambios.length === 0
      ? 'Cambia al menos un parámetro para publicar.'
      : null

  async function publicar(valores: ValoresFormulario) {
    if (bloqueoMes || cambios.length === 0) return
    setPublicando(true)
    setErrorRed(false)
    try {
      await guardarSimulado()
      const nueva: VersionParametros = {
        version: siguiente,
        publicada_en: new Date().toISOString(),
        autor: 'Tú',
        motivo: valores.motivo.trim(),
        emergencia: valores.emergencia,
        valores: aValores(valores, vigente.valores),
      }
      toast.success(`Publicaste la versión ${siguiente}. Rige desde el próximo cierre.`)
      onPublicada(nueva)
    } catch {
      setErrorRed(true)
      setPublicando(false)
    }
  }

  return (
    <section aria-labelledby="titulo-borrador" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titulo-borrador" className="text-base font-semibold">
          {`Borrador de la versión ${siguiente}`}
        </h2>
        <span className="text-sm text-muted-foreground">{`Comparado con v${vigente.version}`}</span>
      </div>

      <form onSubmit={form.handleSubmit(publicar)} noValidate className="flex flex-col gap-4">
        <fieldset disabled={publicando} className="grid gap-4 md:grid-cols-2">
          {GRUPOS.map((grupo) => {
            const campos = CAMPOS.filter((c) => c.grupo === grupo.id)
            const cambiosGrupo = campos.filter((c) => clavesCambiadas.has(c.clave)).length
            return (
              <div key={grupo.id} className="flex flex-col rounded-xl border bg-card">
                <div className="flex items-baseline justify-between gap-2 border-b px-3 py-2.5">
                  <div className="flex flex-col">
                    <h3 className="text-sm font-semibold">{grupo.titulo}</h3>
                    <p className="text-xs text-muted-foreground">{grupo.descripcion}</p>
                  </div>
                  {cambiosGrupo > 0 && (
                    <span className="shrink-0 text-xs font-medium text-primary tabular-nums">
                      {`${cambiosGrupo} ${cambiosGrupo === 1 ? 'cambio' : 'cambios'}`}
                    </span>
                  )}
                </div>
                <div className="flex flex-col divide-y">
                  {campos.map((campo) => (
                    <FilaCampo
                      key={campo.clave}
                      campo={campo}
                      control={form.control}
                      valorVigente={vigente.valores[campo.clave]}
                      cambia={clavesCambiadas.has(campo.clave)}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </fieldset>

        <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">
              {`Cambios frente a v${vigente.version}`}
              <span className="ml-1.5 font-normal text-muted-foreground tabular-nums">{`(${cambios.length})`}</span>
            </h3>
            {cambios.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aún no cambias nada. Edita los valores de arriba.</p>
            ) : (
              <ListaCambios cambios={cambios} />
            )}
          </div>

          <fieldset disabled={publicando} className="flex flex-col gap-4 border-t pt-4">
            <Controller
              name="emergencia"
              control={form.control}
              render={({ field }) => (
                <Field orientation="horizontal" className="items-start gap-3">
                  <Switch
                    id="cambio-emergencia"
                    checked={field.value}
                    onCheckedChange={(v) => {
                      field.onChange(v)
                      if (form.formState.isSubmitted) void form.trigger('motivo')
                    }}
                    aria-describedby="cambio-emergencia-ayuda"
                  />
                  <div className="flex flex-col gap-0.5">
                    <FieldLabel htmlFor="cambio-emergencia">Cambio de emergencia</FieldLabel>
                    <FieldDescription id="cambio-emergencia-ayuda">
                      {`Solo para un problema operativo urgente (broker, datos o margen). Exige un motivo de al menos ${MOTIVO_MINIMO_EMERGENCIA} caracteres.`}
                    </FieldDescription>
                  </div>
                </Field>
              )}
            />

            <Controller
              name="motivo"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="motivo-cambio">Motivo del cambio</FieldLabel>
                  <Textarea
                    {...field}
                    id="motivo-cambio"
                    rows={3}
                    placeholder="Por ejemplo: informe de noviembre, E2 en NASDAQ con profit factor bajo 1,0."
                    aria-invalid={fieldState.invalid}
                    aria-describedby="motivo-cambio-contador"
                    required
                  />
                  <FieldDescription
                    id="motivo-cambio-contador"
                    className={cn('tabular-nums', largoMotivo >= minimoMotivo && 'text-senal-texto')}
                  >
                    {`${largoMotivo} de ${minimoMotivo} caracteres mínimos`}
                  </FieldDescription>
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          </fieldset>

          {errorRed && (
            <Alert variant="destructive">
              <CircleAlert aria-hidden="true" />
              <AlertDescription>{MENSAJE_ERROR_RED}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            {motivoBloqueo ? (
              <p id="publicar-ayuda" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                {bloqueoMes && <Lock className="size-4" aria-hidden="true" />}
                {motivoBloqueo}
              </p>
            ) : (
              <p id="publicar-ayuda" className="text-sm text-muted-foreground">
                {`La versión ${siguiente} reemplaza a la v${vigente.version} desde el próximo cierre.`}
              </p>
            )}
            <div className="flex gap-2 sm:shrink-0">
              <Button
                type="button"
                variant="outline"
                disabled={publicando || (cambios.length === 0 && largoMotivo === 0 && !emergencia)}
                onClick={() => {
                  form.reset(aFormulario(vigente.valores))
                  setErrorRed(false)
                }}
              >
                Descartar cambios
              </Button>
              <BotonGuardar
                type="submit"
                guardando={publicando}
                textoGuardando="Publicando…"
                disabled={motivoBloqueo !== null}
                aria-describedby="publicar-ayuda"
              >
                Publicar versión
              </BotonGuardar>
            </div>
          </div>
        </div>
      </form>
    </section>
  )
}
