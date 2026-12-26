'use client'

// Señales en vivo (RF-32 · Spec §8.3 Señales · §6.1 Realtime privado): parte de lo que leyó el servidor y se actualiza
// sola con los cambios de `senales` que llegan por el canal privado, sin recargar. Si el canal falla, avisa con el
// mensaje canónico y sigue mostrando lo último que tiene. `VistaSenalesEnVivo` es la vista sin estado.
import { useEffect, useState } from 'react'
import { horaDeChile, SIN_DATO } from '../../lib/formato'
import {
  aplicarCambio,
  inicioDelDiaEnChile,
  suscribirSenales,
  type ActivoSenal,
  type EstadoSenales,
  type Senal,
} from '../../lib/radar/senales'
import { crearClienteNavegador } from '../../lib/supabase/navegador'
import { MENSAJE_ERROR } from '../../lib/utils'
import { Alert } from '../ui/alert'
import { TarjetaSenal } from './tarjeta-senal'

/** Solo la hora de Chile («07:00») de un instante UTC. */
const soloHora = (iso: string | null | undefined): string => horaDeChile(iso).split(' ')[1] ?? SIN_DATO

function lineaHistorial(s: Senal, activos: Record<string, ActivoSenal>): string {
  const nombre = (activos[s.activo_id ?? '']?.nombre ?? s.activo_id ?? SIN_DATO).toUpperCase()
  const partes = [soloHora(s.creado_en), nombre, s.lado, s.estado]
  if (s.motivo_rechazo) partes.push(s.motivo_rechazo)
  return partes.join(' · ')
}

export function VistaSenalesEnVivo({
  activas,
  historial,
  activos,
  falloRealtime,
}: {
  activas: Senal[]
  historial: Senal[]
  activos: Record<string, ActivoSenal>
  falloRealtime: boolean
}) {
  return (
    <div className="flex flex-col gap-6">
      {falloRealtime ? <Alert variant="destructive">{MENSAJE_ERROR}</Alert> : null}
      <section aria-label="Señales activas" className="flex flex-col gap-4">
        {activas.length === 0 ? (
          <p className="text-sm text-neutral-700">No hay señales activas.</p>
        ) : (
          activas.map((s) => <TarjetaSenal key={s.id} senal={s} activo={activos[s.activo_id ?? '']} />)
        )}
      </section>
      <section aria-label="Historial de hoy" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Historial de hoy</h2>
        {historial.length === 0 ? (
          <p className="text-sm text-neutral-700">Hoy no hay otras señales.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {historial.map((s) => (
              <li key={s.id}>{lineaHistorial(s, activos)}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export function SenalesEnVivo({
  url,
  clave,
  activas,
  historial,
  activos,
}: {
  url: string
  clave: string
  activas: Senal[]
  historial: Senal[]
  activos: Record<string, ActivoSenal>
}) {
  const [estado, setEstado] = useState<EstadoSenales>({ activas, historial })
  const [falloRealtime, setFalloRealtime] = useState(false)

  // Tras una decisión, el servidor vuelve a leer (revalidatePath) y trae otras props.
  useEffect(() => {
    setEstado({ activas, historial })
  }, [activas, historial])

  useEffect(() => {
    const inicio = inicioDelDiaEnChile(new Date())
    let cerrar = (): void => {}
    try {
      const cliente = crearClienteNavegador(url, clave)
      cerrar = suscribirSenales(
        cliente,
        (cambio) => setEstado((previo) => aplicarCambio(previo, cambio, inicio)),
        () => setFalloRealtime(true),
      )
    } catch {
      setFalloRealtime(true)
    }
    return () => cerrar()
  }, [url, clave])

  return <VistaSenalesEnVivo activas={estado.activas} historial={estado.historial} activos={activos} falloRealtime={falloRealtime} />
}
