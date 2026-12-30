'use client'

// Formulario de Parámetros (RF-36 · Spec §8.3 Parámetros · §8.1 Regla D): borrador como texto JSON (S6), diff en vivo
// frente a la vigente, motivo, casilla de emergencia y «Publicar versión». La RPC decide si se puede publicar; aquí solo
// se captura. En vuelo: botón y campos deshabilitados con Loader2 y «Publicando…»; resultado por toast y, si falla,
// también por Alert destructive con el mensaje que devuelve la acción (el canónico, o uno de los dos textos propios de
// Spec §4.6 RF-36 P3). El motivo es obligatorio siempre (P6). `VistaFormularioParametros` es la vista sin estado.
import { Loader2 } from 'lucide-react'
import { startTransition, useActionState, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { publicarVersion, type EstadoPublicar } from '../../app/radar/parametros/acciones'
import { SIN_DATO } from '../../lib/formato'
import { diffParametros, leerBorrador, TEXTO_ERROR_FORMATO } from '../../lib/radar/parametros'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { Textarea } from '../ui/textarea'

const valor = (v: unknown): string => (v === undefined ? SIN_DATO : (JSON.stringify(v) ?? SIN_DATO))
const nada = (): void => {}

export function VistaFormularioParametros({
  vigente,
  borrador,
  motivo,
  emergencia,
  pendiente,
  estado,
  accion,
  alCambiarBorrador = nada,
  alCambiarMotivo = nada,
  alCambiarEmergencia = nada,
}: {
  vigente: Record<string, unknown> | null
  borrador: string
  motivo: string
  emergencia: boolean
  pendiente: boolean
  estado: EstadoPublicar
  accion?: (datos: FormData) => void
  alCambiarBorrador?: (texto: string) => void
  alCambiarMotivo?: (texto: string) => void
  alCambiarEmergencia?: (marcada: boolean) => void
}) {
  const leido = leerBorrador(borrador)
  const cambios = leido.ok ? diffParametros(vigente, leido.contenido) : []
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        accion?.(new FormData(e.currentTarget))
      }}
      className="flex flex-col gap-4"
    >
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-neutral-700">Borrador (JSON)</span>
        <Textarea
          name="contenido"
          rows={16}
          spellCheck={false}
          value={borrador}
          onChange={(e) => alCambiarBorrador(e.target.value)}
          disabled={pendiente}
        />
      </label>

      <section aria-label="Cambios frente a la vigente" className="flex flex-col gap-2 text-sm">
        <h2 className="text-base font-semibold">Cambios frente a la vigente</h2>
        {!leido.ok ? (
          <p className="text-semaforo-rojo">{TEXTO_ERROR_FORMATO}</p>
        ) : cambios.length === 0 ? (
          <p className="text-neutral-700">Sin cambios frente a la vigente.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campo</TableHead>
                <TableHead>Vigente</TableHead>
                <TableHead>Borrador</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cambios.map((c) => (
                <TableRow key={c.ruta}>
                  <TableCell className="font-mono">{c.ruta}</TableCell>
                  <TableCell className="font-mono">{valor(c.antes)}</TableCell>
                  <TableCell className="font-mono">{valor(c.despues)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-neutral-700">Motivo</span>
        <Input
          type="text"
          name="motivo"
          value={motivo}
          onChange={(e) => alCambiarMotivo(e.target.value)}
          required
          disabled={pendiente}
          className="h-11"
        />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="emergencia"
          checked={emergencia}
          onChange={(e) => alCambiarEmergencia(e.target.checked)}
          disabled={pendiente}
          className="size-5 accent-acento"
        />
        Emergencia
      </label>

      <Button type="submit" disabled={pendiente || !leido.ok} className="h-11 self-start">
        {pendiente ? (
          <>
            <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden="true" />
            Publicando…
          </>
        ) : (
          'Publicar versión'
        )}
      </Button>
      {estado.estado === 'error' ? <Alert variant="destructive">{estado.mensaje}</Alert> : null}
    </form>
  )
}

export function FormularioParametros({ vigente }: { vigente: Record<string, unknown> | null }) {
  const [estado, despachar, pendiente] = useActionState(publicarVersion, { estado: 'inicial' })
  // El FormData se lee en el evento de envío y, sin `<form action>`, React no reinicia el formulario al terminar: tras un
  // error, la casilla «Emergencia» sigue marcada y el reintento la envía.
  const accion = (datos: FormData): void => startTransition(() => despachar(datos))
  const [borrador, setBorrador] = useState(() => JSON.stringify(vigente ?? {}, null, 2))
  const [motivo, setMotivo] = useState('')
  const [emergencia, setEmergencia] = useState(false)
  useEffect(() => {
    if (estado.estado === 'publicado') {
      toast.success(estado.version === null ? 'Publicaste la versión.' : `Publicaste la versión ${estado.version}.`)
      setMotivo('')
      setEmergencia(false)
    } else if (estado.estado === 'error') {
      toast.error(estado.mensaje)
    }
  }, [estado])
  return (
    <VistaFormularioParametros
      vigente={vigente}
      borrador={borrador}
      motivo={motivo}
      emergencia={emergencia}
      pendiente={pendiente}
      estado={estado}
      accion={accion}
      alCambiarBorrador={setBorrador}
      alCambiarMotivo={setMotivo}
      alCambiarEmergencia={setEmergencia}
    />
  )
}
