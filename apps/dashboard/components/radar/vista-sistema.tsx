// Vista de Sistema (RF-35 · Spec §8.3 Sistema · RNF-07 · RNF-10): las cinco secciones con lo que leyó el servidor —
// semáforo de alertas de TradingView (lo decide la base), ejecuciones de hoy, notificaciones fallidas con «Reintentar
// notificación», calendario macro de 7 días y parámetros vigentes. Horas en Chile con la del símbolo (NY); «vence el»
// como fecha sola. No muestra `error`, `payload` ni `detalle` (pueden traer el cuerpo de un servicio). Sin estado.
import type { ReactNode } from 'react'
import { fechaSola, horaDeChile, horaDeNuevaYork, numero, SIN_DATO } from '../../lib/formato'
import type { DatosSistema } from '../../lib/radar/sistema'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { BotonReintentar } from './boton-reintentar'
import { EstadoJob, SemaforoAlerta } from './semaforo-alerta'

const TIPOS: Readonly<Record<string, string>> = {
  senal: 'Señal',
  cerrar: 'Cerrar',
  sistema: 'Sistema',
  semana: 'Semana',
  informe: 'Informe',
}
const CANALES: Readonly<Record<string, string>> = { email: 'Email', pushover: 'Pushover', telegram: 'Telegram' }
const PRIORIDADES: Readonly<Record<string, string>> = {
  normal: 'Normal',
  alta: 'Alta',
  emergency: 'Emergencia',
  emergencia: 'Emergencia',
}
const rotulo = (tabla: Readonly<Record<string, string>>, valor: string | null | undefined): string =>
  (valor ? tabla[valor] : undefined) ?? SIN_DATO

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-2">
      <h2 className="text-base font-semibold">{titulo}</h2>
      {children}
    </section>
  )
}

const Vacio = ({ texto }: { texto: string }) => <p className="text-sm text-neutral-700">{texto}</p>

function Encabezados({ nombres }: { nombres: readonly string[] }) {
  return (
    <TableHeader>
      <TableRow>
        {nombres.map((n) => (
          <TableHead key={n}>{n}</TableHead>
        ))}
      </TableRow>
    </TableHeader>
  )
}

export function VistaSistema({ datos }: { datos: DatosSistema }) {
  const { alertas, jobs, fallidas, eventos, parametros } = datos
  return (
    <div className="flex flex-col gap-6">
      <Seccion titulo="Alertas de TradingView">
        {alertas.length === 0 ? (
          <Vacio texto="Sin alertas registradas." />
        ) : (
          <Table>
            <Encabezados nombres={['Activo', 'Alerta', 'Estado', 'Último latido', 'Vence el']} />
            <TableBody>
              {alertas.map((a) => (
                <TableRow key={`${a.activo_id}-${a.alert_name}`}>
                  <TableCell className="font-medium">{a.activo_nombre ?? a.activo_id}</TableCell>
                  <TableCell>{a.alert_name}</TableCell>
                  <TableCell>
                    <SemaforoAlerta estado={a.estado} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {a.ultimo_latido ? `${horaDeChile(a.ultimo_latido)} · NY ${horaDeNuevaYork(a.ultimo_latido)}` : SIN_DATO}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{fechaSola(a.vence_el)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Seccion>

      <Seccion titulo="Ejecuciones de hoy">
        {jobs.length === 0 ? (
          <Vacio texto="Sin ejecuciones hoy." />
        ) : (
          <Table>
            <Encabezados nombres={['Job', 'Inicio', 'Fin', 'Estado']} />
            <TableBody>
              {jobs.map((j, i) => (
                <TableRow key={`${j.job}-${j.inicio}-${i}`}>
                  <TableCell className="font-medium">{j.job}</TableCell>
                  <TableCell className="whitespace-nowrap">{horaDeChile(j.inicio)}</TableCell>
                  <TableCell className="whitespace-nowrap">{horaDeChile(j.fin)}</TableCell>
                  <TableCell>
                    <EstadoJob estado={j.estado} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Seccion>

      <Seccion titulo="Notificaciones fallidas">
        {fallidas.length === 0 ? (
          <Vacio texto="Sin notificaciones fallidas." />
        ) : (
          <Table>
            <Encabezados nombres={['Tipo', 'Canal', 'Prioridad', 'Intentos', 'Acción']} />
            <TableBody>
              {fallidas.map((n) => (
                <TableRow key={n.id}>
                  <TableCell>{rotulo(TIPOS, n.tipo)}</TableCell>
                  <TableCell>{rotulo(CANALES, n.canal)}</TableCell>
                  <TableCell>{rotulo(PRIORIDADES, n.prioridad)}</TableCell>
                  <TableCell className="tabular-nums">{numero(n.intentos)}</TableCell>
                  <TableCell>
                    <BotonReintentar id={n.id} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Seccion>

      <Seccion titulo="Calendario macro · 7 días">
        {eventos.length === 0 ? (
          <Vacio texto="Sin eventos en los próximos 7 días." />
        ) : (
          <Table>
            <Encabezados nombres={['Fecha (hora de Chile)', 'País', 'Evento', 'Impacto']} />
            <TableBody>
              {eventos.map((e) => (
                <TableRow key={`${e.fecha_utc}-${e.evento}`}>
                  <TableCell className="whitespace-nowrap">
                    {horaDeChile(e.fecha_utc)} (NY {horaDeNuevaYork(e.fecha_utc)})
                  </TableCell>
                  <TableCell>{e.pais ?? SIN_DATO}</TableCell>
                  <TableCell>{e.evento}</TableCell>
                  <TableCell>{e.impacto ?? SIN_DATO}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Seccion>

      <Seccion titulo="Parámetros vigentes">
        {parametros === null ? (
          <Vacio texto="Sin parámetros vigentes." />
        ) : (
          <div className="flex flex-col gap-2 text-sm">
            <p className="font-medium">
              Versión {parametros.version} · desde {horaDeChile(parametros.creado_en)}
            </p>
            {parametros.motivo ? <p className="text-neutral-700">{parametros.motivo}</p> : null}
            <pre className="overflow-x-auto rounded-md border border-neutral-200 bg-white p-3 text-xs">
              {JSON.stringify(parametros.contenido, null, 2)}
            </pre>
          </div>
        )}
      </Seccion>
    </div>
  )
}
