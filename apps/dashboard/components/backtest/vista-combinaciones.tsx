// Presentación de Estrategias y combinaciones (RF-16 · Spec §3.2 · §8.2): por estrategia, la matriz de los 5 activos
// vistos × 1d/4h con la decisión que guardó la base (en texto, con su motivo, quién y cuándo) y las secciones
// «Agregado por estrategia», «No vistos» y «Fuera de muestra». Solo muestra: sin estado, eventos ni acciones.
import Link from 'next/link'
import { CircleCheck, CircleX } from 'lucide-react'
import { SemaforoClasificacion } from './semaforo-clasificacion'
import { Badge } from '../ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import type { Celda, CorridaVista, EstadoCelda, Vista } from '../../lib/backtest/combinaciones'
import { SIN_DATO, horaDeChile, numero, numeroFijo, porcentajeFijo } from '../../lib/formato'

const enlace = (codigo: string): string => `/backtest/corridas/${encodeURIComponent(codigo)}`

function EstadoDecision({ estado }: { estado: EstadoCelda }) {
  if (estado === 'activa')
    return (
      <Badge variant="outline" className="border-semaforo-verde/40 text-semaforo-verde">
        <CircleCheck aria-hidden="true" className="size-3.5" />
        Activa
      </Badge>
    )
  if (estado === 'descartada')
    return (
      <Badge variant="outline" className="border-semaforo-rojo/40 text-semaforo-rojo">
        <CircleX aria-hidden="true" className="size-3.5" />
        Descartada
      </Badge>
    )
  return <Badge variant="outline">Sin decisión</Badge>
}

function CeldaMatriz({ celda }: { celda: Celda }) {
  return (
    <div data-celda={`${celda.activo_id}-${celda.timeframe}`} className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{`${celda.activo_nombre} · ${celda.timeframe}`}</span>
        <EstadoDecision estado={celda.estado} />
      </div>
      <dl className="grid grid-cols-3 gap-1 text-xs">
        <div>
          <dt className="text-neutral-600">PF neto</dt>
          <dd>{numeroFijo(celda.profit_factor)}</dd>
        </div>
        <div>
          <dt className="text-neutral-600">t-stat</dt>
          <dd>{numeroFijo(celda.t_stat)}</dd>
        </div>
        <div>
          <dt className="text-neutral-600">DD P95</dt>
          <dd>{porcentajeFijo(celda.mc_dd_p95)}</dd>
        </div>
      </dl>
      {celda.motivo ? (
        <div className="text-xs text-neutral-700">
          <p>{celda.motivo}</p>
          <p className="text-neutral-600">
            {`Decidió: ${celda.decidido_por ?? SIN_DATO} · ${horaDeChile(celda.decidido_en)} (hora de Chile)`}
          </p>
        </div>
      ) : null}
      {celda.codigos.length > 0 ? (
        <ul className="flex flex-col gap-0.5 text-xs">
          {celda.codigos.map((c) => (
            <li key={c}>
              <Link href={enlace(c)} className="break-all text-acento hover:text-acento-hover hover:underline">
                {c}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function TablaCorridas({ titulo, corridas }: { titulo: string; corridas: CorridaVista[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{titulo}</h3>
      {corridas.length === 0 ? (
        <p className="text-sm text-neutral-600">Sin corridas.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Corrida</TableHead>
              <TableHead>Periodo</TableHead>
              <TableHead>Activo</TableHead>
              <TableHead>Timeframe</TableHead>
              <TableHead>Variante</TableHead>
              <TableHead>PF neto</TableHead>
              <TableHead>Clasificación</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {corridas.map((c) => (
              <TableRow key={c.codigo}>
                <TableCell>
                  <Link href={enlace(c.codigo)} className="break-all text-acento hover:text-acento-hover hover:underline">
                    {c.codigo}
                  </Link>
                </TableCell>
                <TableCell>{c.periodo}</TableCell>
                <TableCell>{c.activo_id ?? SIN_DATO}</TableCell>
                <TableCell>{c.timeframe ?? SIN_DATO}</TableCell>
                <TableCell>{c.variante ?? SIN_DATO}</TableCell>
                <TableCell>{numero(c.profit_factor)}</TableCell>
                <TableCell>
                  <SemaforoClasificacion clasificacion={c.clasificacion} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  )
}

export function VistaCombinaciones({ vista }: { vista: Vista }) {
  return (
    <div className="flex flex-col gap-10">
      {vista.estrategias.map((e) => (
        <section key={e.id} className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">{`${e.id} · ${e.nombre}`}</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {e.celdas.map((c) => (
              <CeldaMatriz key={`${c.activo_id}-${c.timeframe}`} celda={c} />
            ))}
          </div>
          <TablaCorridas titulo="Agregado por estrategia" corridas={e.agregado} />
          <TablaCorridas titulo="No vistos" corridas={e.noVistos} />
          <TablaCorridas titulo="Fuera de muestra" corridas={e.fueraDeMuestra} />
        </section>
      ))}
    </div>
  )
}
