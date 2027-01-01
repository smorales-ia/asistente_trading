// Vista de Posiciones (RF-33 · Spec §8.3 Posiciones · RN-04): barra de riesgo abierto contra el límite, apalancamiento
// efectivo, margen libre y la tabla de posiciones abiertas, con «Cerré» y el gráfico por fila. Muestra lo que calculó la
// base en `riesgo_abierto` y `riesgo_abierto_total`; no hace ninguna cuenta de negocio. Server Component, sin estado.
// Tanda 3 (Spec §4.6 RF-33 P1, P2 y P4, INT-1 P1): «Mover stop» antes de «Cerré» en cada fila, la financiación estimada
// que guardó el guardián y el gráfico con el broker del activo.
import { fechaSola, numero, porcentaje, SIN_DATO } from '../../lib/formato'
import { TEXTO_REGLA, type FilaRiesgoAbierto, type TotalRiesgoAbierto } from '../../lib/radar/posiciones'
import { Card } from '../ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { FormularioCierre } from './formulario-cierre'
import { FormularioMoverStop } from './formulario-mover-stop'
import { GraficoTradingView } from './grafico-tradingview'

const ENCABEZADOS = [
  'Activo',
  'Lado',
  'Entrada',
  'Stop actual',
  'Objetivo',
  'Pasos',
  'Días',
  'R flotante',
  'Financiación estimada (R)',
  'Última regla del guardián',
] as const

const esNumero = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/** Precio con hasta 5 decimales, sin ceros de relleno («2.000», «1,0845»). */
const formatoPrecio = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 5 })
const precioLibre = (n: number | null): string => (esNumero(n) ? formatoPrecio.format(n) : SIN_DATO)

/** R flotante con signo: «+0,2R», «-0,4R». */
function rFlotante(r: number | null): string {
  if (!esNumero(r)) return SIN_DATO
  return `${r > 0 ? '+' : ''}${numero(r)}R`
}

/** Financiación estimada en R, sin «+» (spec RF-33 S5): «0,17R», «-0,05R»; sin dato, «—». */
function financiacion(r: number | null | undefined): string {
  return esNumero(r) ? `${numero(r)}R` : SIN_DATO
}

/** «15 días sin tocar +1R · 17-03-2026» (S5); sin evaluación, «—». */
function ultimaRegla(regla: string | null, dia: string | null): string {
  if (!regla) return SIN_DATO
  return `${TEXTO_REGLA[regla] ?? regla} · ${fechaSola(dia)}`
}

function Resumen({ total }: { total: TotalRiesgoAbierto }) {
  const ahora = total.riesgo_abierto_pct
  const limite = total.limite_pct
  const ancho = esNumero(ahora) && esNumero(limite) && limite > 0 ? Math.min(100, Math.max(0, (ahora / limite) * 100)) : 0
  const margen = esNumero(total.margen_libre_usd)
    ? `${numero(total.margen_libre_usd)} USD (${porcentaje(total.margen_libre_pct)})`
    : SIN_DATO
  return (
    <Card className="flex flex-col gap-3 p-4 text-sm">
      <p className="font-medium">
        Riesgo abierto: {porcentaje(ahora)} de {porcentaje(limite)}
      </p>
      <div
        role="progressbar"
        aria-label="Riesgo abierto"
        aria-valuemin={0}
        aria-valuenow={esNumero(ahora) ? ahora : 0}
        aria-valuemax={esNumero(limite) ? limite : undefined}
        className="h-3 w-full overflow-hidden rounded-full bg-neutral-200"
      >
        <div className="h-full bg-acento" style={{ width: `${ancho}%` }} />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-neutral-700">
        <p>Apalancamiento efectivo: {esNumero(total.apalancamiento_x) ? `${numero(total.apalancamiento_x)}×` : SIN_DATO}</p>
        <p>Margen libre: {margen}</p>
      </div>
    </Card>
  )
}

export function TablaPosiciones({ posiciones, total }: { posiciones: FilaRiesgoAbierto[]; total: TotalRiesgoAbierto }) {
  return (
    <div className="flex flex-col gap-4">
      <Resumen total={total} />
      {posiciones.length === 0 ? (
        <p className="text-sm text-neutral-700">No tienes posiciones abiertas.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {ENCABEZADOS.map((e) => (
                <TableHead key={e}>{e}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {posiciones.map((p) => [
              <TableRow key={p.posicion_id} className="border-b-0">
                <TableCell className="font-medium">{p.activo_nombre ?? p.activo_id}</TableCell>
                <TableCell>{p.lado}</TableCell>
                <TableCell className="tabular-nums">{precioLibre(p.entrada_real)}</TableCell>
                <TableCell className="tabular-nums">{precioLibre(p.stop_actual)}</TableCell>
                <TableCell className="tabular-nums">{precioLibre(p.objetivo)}</TableCell>
                <TableCell className="tabular-nums">{numero(p.pasos)}</TableCell>
                <TableCell className="tabular-nums">{numero(p.dias)}</TableCell>
                <TableCell className="tabular-nums">{rFlotante(p.r_flotante)}</TableCell>
                <TableCell className="tabular-nums">{financiacion(p.financiacion_r)}</TableCell>
                <TableCell>{ultimaRegla(p.ultima_regla, p.ultimo_dia)}</TableCell>
              </TableRow>,
              <TableRow key={`${p.posicion_id}-acciones`}>
                <TableCell colSpan={ENCABEZADOS.length} className="pb-4">
                  <details className="mb-3 rounded-md border border-neutral-200 p-3">
                    <summary className="flex min-h-11 cursor-pointer items-center font-medium">Mover stop</summary>
                    <FormularioMoverStop posicionId={p.posicion_id} />
                  </details>
                  <details className="mb-3 rounded-md border border-neutral-200 p-3">
                    <summary className="flex min-h-11 cursor-pointer items-center font-medium">Cerré</summary>
                    <FormularioCierre posicionId={p.posicion_id} />
                  </details>
                  {p.instrumento_vivo && p.broker ? (
                    <GraficoTradingView simbolo={p.instrumento_vivo} broker={p.broker} timeframe={p.timeframe} />
                  ) : null}
                </TableCell>
              </TableRow>,
            ])}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
