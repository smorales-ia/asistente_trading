'use client'

// Tarjeta de una señal activa (RF-32 · Spec §8.3 Señales · §4.2 Flujo C · RN-41): cifras, vencimiento en hora de Chile y
// de Nueva York, validaciones desglosadas, explicación (Claude o la plantilla 🟢 de RF-29, importada), checklist local de
// 5 puntos, gráfico y los formularios «Ejecuté» / «Ignoré». La decisión la toma `decidir_senal` en la base; la tarjeta
// solo captura (Spec §1.5 regla 10). Regla D: en vuelo, botones y campos deshabilitados con Loader2 y «Guardando…».
// La vista sin estado (`VistaTarjetaSenal`) se separa para probarla pintando HTML.
// Tanda 3 (Spec §4.6 RF-29 P1 y P3, RF-32 P3 y P4, RF-27 P3, INT-1 P1): cabecera con el activo corto de la plantilla,
// unidad del paso, precios con el formato del correo, validaciones con su nombre, incoherencias del redactor en ámbar
// bajo la explicación y gráfico con el broker del activo.
import { Loader2, TriangleAlert } from 'lucide-react'
import { startTransition, useActionState, useState } from 'react'
import { toast } from 'sonner'
import { activoCorto, plantillaSenal, type SenalPlantilla } from '../../../../scripts/n8n/plantillas'
import { decidirSenal, type DecisionSenal, type EstadoDecision } from '../../app/radar/acciones'
import { decimalesDe, decimalesPrecio, horaDeChile, horaDeNuevaYork, precio, SIN_DATO } from '../../lib/formato'
import { resumenValidaciones, type ActivoSenal, type Senal } from '../../lib/radar/senales'
import { MENSAJE_ERROR } from '../../lib/utils'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Input } from '../ui/input'
import { GraficoTradingView } from './grafico-tradingview'

const EXITO: Readonly<Record<DecisionSenal, string>> = {
  ejecutada: 'Registramos la señal como ejecutada.',
  ignorada: 'Registramos la señal como ignorada.',
}

/** Los 5 puntos de RN-41: casillas locales, de ensayo; no se guardan ni condicionan los botones. */
const CHECKLIST = ['Activo', 'Dirección', 'Tamaño', 'Stop puesto', 'Objetivo puesto'] as const

const ICONO: Readonly<Record<string, string>> = { ok: '✓', falla: '✗' }

/** Nombre legible de cada validación de `detectar` (Spec §4.6 RF-32 P4, en el orden de RF-23 P2). Una clave que no está
 *  aquí se muestra tal cual, para no esconder un dato. */
const NOMBRE_VALIDACION: Readonly<Record<string, string>> = {
  mismo_activo: 'Sin posición abierta en el activo',
  viernes: 'Fin de semana',
  veto_macro: 'Veto macro',
  direccion: 'Dirección permitida',
  escalera: 'Escalón de riesgo y topes',
  tamano: 'Tamaño ejecutable',
  portafolio: 'Clúster y riesgo abierto',
}

/** Incoherencias que anotó el redactor (Spec §4.6 RF-27 P3): solo los textos de una explicación de Claude aceptada. */
function incoherencias(senal: Senal): string[] {
  const e = senal.explicacion
  if (!e || senal.llm_rechazado || !Array.isArray(e.incoherencias)) return []
  return e.incoherencias.filter((x): x is string => typeof x === 'string' && x.trim() !== '')
}

function Cifra({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-neutral-600">{rotulo}</dt>
      <dd className="font-medium tabular-nums">{valor}</dd>
    </div>
  )
}

function lineasExplicacion(senal: Senal, activo: ActivoSenal | undefined): string[] {
  const e = senal.explicacion
  if (e && !senal.llm_rechazado) return [e.linea_1, e.linea_2, e.linea_3, e.linea_4, e.linea_5]
  const nombre = activo?.nombre ?? senal.activo_id ?? SIN_DATO
  return plantillaSenal({
    senal: senal as unknown as SenalPlantilla,
    activo: { nombre, paso: activo?.paso ?? null, unidad: activo?.paso_unidad ?? null },
  }).texto.split('\n')
}

export function VistaTarjetaSenal({
  senal,
  activo,
  enVuelo,
  estado,
  alEjecutar,
  alIgnorar,
}: {
  senal: Senal
  activo: ActivoSenal | undefined
  enVuelo: DecisionSenal | null
  estado: EstadoDecision
  alEjecutar?: (datos: FormData) => void
  alIgnorar?: (datos: FormData) => void
}) {
  const nombre = activoCorto(activo?.nombre ?? senal.activo_id ?? SIN_DATO)
  const d = decimalesPrecio([senal.entrada, senal.stop, senal.objetivo])
  const orden = senal.lado === 'corto' ? 'sell-stop' : 'buy-stop'
  const paso = typeof activo?.paso === 'number' ? activo.paso : null
  const unidad = typeof activo?.paso_unidad === 'string' && activo.paso_unidad !== '' ? activo.paso_unidad : null
  const pasos = typeof senal.pasos === 'number' ? senal.pasos : null
  const unidades = pasos === null || paso === null ? null : precio(pasos * paso, decimalesDe(paso))
  const tamano =
    pasos === null
      ? SIN_DATO
      : `${precio(pasos, decimalesDe(pasos))} pasos${unidades === null ? '' : ` (${unidad === null ? unidades : `${unidades} ${unidad}`})`}`
  const notas = incoherencias(senal)
  const riesgo = typeof senal.riesgo_real_pct === 'number' ? `${precio(senal.riesgo_real_pct, 2)} %` : SIN_DATO
  const validaciones = Array.isArray(senal.validaciones) ? senal.validaciones : []
  const resumen = resumenValidaciones(validaciones)
  const enVueloAlgo = enVuelo !== null
  const decidible = senal.estado !== 'vencida'

  return (
    <Card className="flex flex-col gap-4 p-4">
      <h2 className="text-lg font-semibold text-semaforo-verde">
        🟢 SEÑAL · {nombre} · {senal.lado}
      </h2>

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <Cifra rotulo="Entrada" valor={`${precio(senal.entrada, d)} (${orden})`} />
        <Cifra rotulo="Stop" valor={precio(senal.stop, d)} />
        <Cifra rotulo="Objetivo" valor={precio(senal.objetivo, d)} />
        <Cifra rotulo="Tamaño" valor={tamano} />
        <Cifra rotulo="Riesgo real" valor={riesgo} />
      </dl>
      <p className="text-sm text-neutral-700">
        Vence {horaDeChile(senal.vence_en)} hora de Chile · {horaDeNuevaYork(senal.vence_en)} hora de Nueva York
      </p>

      <section aria-label="Validaciones" className="flex flex-col gap-1 text-sm">
        <h3 className="font-medium">
          Validaciones: {resumen.buenas} de {resumen.total}
          {resumen.buenas === resumen.total ? ' ✓' : ''}
        </h3>
        <ul className="flex flex-col gap-0.5">
          {validaciones.map((v) => (
            <li key={v.regla} className={v.resultado === 'falla' ? 'text-semaforo-rojo' : 'text-neutral-700'}>
              <span aria-hidden="true">{ICONO[v.resultado] ?? SIN_DATO}</span> {NOMBRE_VALIDACION[v.regla] ?? v.regla}{' '}
              {String(v.resultado ?? '').replaceAll('_', ' ')}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Explicación" className="flex flex-col gap-1 text-sm">
        <h3 className="font-medium">Explicación</h3>
        {lineasExplicacion(senal, activo).map((linea, i) => (
          <p key={i}>{linea}</p>
        ))}
      </section>

      {notas.length > 0 ? (
        <section aria-label="Incoherencias" className="flex flex-col gap-1 text-sm text-semaforo-ambar">
          <h3 className="flex items-center gap-2 font-medium">
            <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
            Incoherencias
          </h3>
          <ul className="flex flex-col gap-0.5">
            {notas.map((nota, i) => (
              <li key={i}>{nota}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="Checklist" className="flex flex-col gap-1 text-sm">
        <h3 className="font-medium">Checklist de 5 puntos</h3>
        <div className="flex flex-wrap gap-x-4">
          {CHECKLIST.map((punto) => (
            <label key={punto} className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="size-5 accent-acento" />
              {punto}
            </label>
          ))}
        </div>
      </section>

      {activo?.instrumento_vivo && activo.broker ? (
        <GraficoTradingView simbolo={activo.instrumento_vivo} broker={activo.broker} timeframe="1d" />
      ) : null}

      {decidible ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              alEjecutar?.(new FormData(e.currentTarget))
            }}
            className="flex flex-col gap-2"
          >
            <input type="hidden" name="senal_id" value={senal.id} />
            <input type="hidden" name="decision" value="ejecutada" />
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-neutral-700">Precio real</span>
              <Input
                type="number"
                name="precio_real"
                step="any"
                min="0"
                inputMode="decimal"
                required
                disabled={enVueloAlgo}
                className="h-11"
              />
            </label>
            <Button type="submit" disabled={enVueloAlgo} className="h-11">
              {enVuelo === 'ejecutada' ? (
                <>
                  <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden="true" />
                  Guardando…
                </>
              ) : (
                'Ejecuté'
              )}
            </Button>
          </form>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              alIgnorar?.(new FormData(e.currentTarget))
            }}
            className="flex flex-col gap-2"
          >
            <input type="hidden" name="senal_id" value={senal.id} />
            <input type="hidden" name="decision" value="ignorada" />
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-neutral-700">Motivo</span>
              <Input type="text" name="motivo" required disabled={enVueloAlgo} className="h-11" />
            </label>
            <Button type="submit" variant="outline" disabled={enVueloAlgo} className="h-11">
              {enVuelo === 'ignorada' ? (
                <>
                  <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden="true" />
                  Guardando…
                </>
              ) : (
                'Ignoré'
              )}
            </Button>
          </form>
        </div>
      ) : null}

      {estado.estado === 'error' ? <Alert variant="destructive">{estado.mensaje}</Alert> : null}
    </Card>
  )
}

export function TarjetaSenal({ senal, activo }: { senal: Senal; activo: ActivoSenal | undefined }) {
  // El toast sale dentro de la acción, no en un efecto: si Realtime pasa la señal al historial antes de la respuesta, la
  // tarjeta se desmonta y un efecto ya no correría.
  const [estado, accion, pendiente] = useActionState(
    async (previo: EstadoDecision, datos: FormData): Promise<EstadoDecision> => {
      try {
        const r = await decidirSenal(previo, datos)
        if (r.estado === 'ok') toast.success(EXITO[r.decision])
        else if (r.estado === 'error') toast.error(r.mensaje)
        return r
      } catch {
        toast.error(MENSAJE_ERROR)
        return { estado: 'error', mensaje: MENSAJE_ERROR }
      }
    },
    { estado: 'inicial' },
  )
  const [ultima, setUltima] = useState<DecisionSenal | null>(null)
  // `setUltima` corre en el evento de envío, fuera de la transición: se pinta junto con `pendiente` y el primer clic ya
  // deja los dos botones deshabilitados (Regla D, sin doble envío).
  const alEjecutar = (datos: FormData): void => {
    setUltima('ejecutada')
    startTransition(() => accion(datos))
  }
  const alIgnorar = (datos: FormData): void => {
    setUltima('ignorada')
    startTransition(() => accion(datos))
  }
  return (
    <VistaTarjetaSenal
      senal={senal}
      activo={activo}
      enVuelo={pendiente ? ultima : null}
      estado={estado}
      alEjecutar={alEjecutar}
      alIgnorar={alIgnorar}
    />
  )
}
