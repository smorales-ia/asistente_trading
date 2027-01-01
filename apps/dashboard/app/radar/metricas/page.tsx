// Métricas (`/radar/metricas` · RF-34 · Spec §8.3 «Journal y métricas» · RN-46 de §5.7): las métricas de un mes por
// combinación, una fila por combinación con su propuesta de pausa (Spec §4.6 RF-34 P1), la caída con su estado y las
// propuestas de pausa tal como las dejó la base. Exige sesión; lee `metricas_mensuales` y `combinaciones` con la sesión
// del usuario (RLS). Solo lectura: no recalcula PF, caída, umbral ni la regla de pausa.
import { TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { Alert } from '../../../components/ui/alert'
import { Button } from '../../../components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { numero, porcentaje, SIN_DATO } from '../../../lib/formato'
import {
  COLUMNAS_METRICAS,
  cotaInferior,
  etiquetaCombinacion,
  etiquetaMes,
  mesElegido,
  textoCaida,
  textoPropuesta,
  type CombinacionMetricas,
  type FilaMetricas,
} from '../../../lib/radar/metricas'
import { crearClienteServidor, exigirSesion, type ClienteServidor } from '../../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../../lib/utils'

export const dynamic = 'force-dynamic'

type Parametros = Record<string, string | string[] | undefined>

function Fallo() {
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
      <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
    </main>
  )
}

async function leer(cliente: ClienteServidor): Promise<{ filas: FilaMetricas[]; combinaciones: CombinacionMetricas[] } | null> {
  try {
    const [m, c] = await Promise.all([
      cliente.from('metricas_mensuales').select(COLUMNAS_METRICAS.join(', ')).order('mes', { ascending: false }),
      cliente.from('combinaciones').select('id, estrategia_id, activo_id, timeframe'),
    ])
    if (m.error || c.error || !Array.isArray(m.data) || !Array.isArray(c.data)) return null
    return { filas: m.data as unknown as FilaMetricas[], combinaciones: c.data as unknown as CombinacionMetricas[] }
  } catch {
    return null
  }
}

const ENCABEZADOS = [
  'Combinación',
  'Operaciones',
  'PF',
  'Caída acumulada',
  'Umbral de caída',
  'Expectativa (R)',
  'Acierto',
  'Ignoradas que ganaron',
  'Salidas por regla dura que habrían llegado al objetivo',
  'Empates sin resolver',
  'Propuesta de pausa',
] as const

export default async function Page({ searchParams }: { searchParams: Promise<Parametros> }) {
  const mes = (await searchParams)['mes']
  let cliente: ClienteServidor
  try {
    cliente = await crearClienteServidor()
  } catch {
    return <Fallo />
  }
  await exigirSesion(cliente)
  const datos = await leer(cliente)
  if (datos === null) return <Fallo />

  const combinaciones = new Map<string, string>()
  for (const c of datos.combinaciones) if (c.id) combinaciones.set(c.id, etiquetaCombinacion(c))
  const etiqueta = (id: string): string => combinaciones.get(id) ?? SIN_DATO
  const enlaceJournal = (
    <Link href="/radar/journal" className="text-sm font-medium text-acento hover:text-acento-hover hover:underline">
      Ver journal
    </Link>
  )

  if (datos.filas.length === 0) {
    return (
      <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
        <h1 className="text-xl font-semibold">Métricas del mes</h1>
        <p className="text-sm text-neutral-700">Todavía no hay métricas mensuales.</p>
        {enlaceJournal}
      </main>
    )
  }

  const meses = [...new Set(datos.filas.map((f) => f.mes))]
  const elegido = mesElegido(meses, mes)
  const delMes = datos.filas.filter((f) => f.mes === elegido)
  const pausas = delMes.filter((f) => f.propuesta_pausa === true)

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-xl font-semibold">Métricas de {etiquetaMes(elegido)}</h1>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <form method="get" action="/radar/metricas" className="flex items-end gap-2 text-sm">
          <label className="flex flex-col gap-1">
            <span className="text-neutral-700">Mes</span>
            <select
              name="mes"
              defaultValue={elegido.slice(0, 7)}
              className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-acento"
            >
              {meses.map((m) => (
                <option key={m} value={m.slice(0, 7)}>
                  {etiquetaMes(m)}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="outline">
            Ver
          </Button>
        </form>
        {enlaceJournal}
      </div>

      {delMes.length === 0 ? (
        <p className="text-sm text-neutral-700">No hay métricas para ese mes.</p>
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
            {delMes.map((f) => (
              <TableRow key={`${f.combinacion_id}-${f.mes}`}>
                <TableCell className="font-medium">{etiqueta(f.combinacion_id)}</TableCell>
                <TableCell className="tabular-nums">{numero(f.operaciones)}</TableCell>
                <TableCell className="tabular-nums">{numero(f.profit_factor)}</TableCell>
                <TableCell className="tabular-nums">{textoCaida(f)}</TableCell>
                <TableCell className="tabular-nums">{porcentaje(f.umbral_caida_pct)}</TableCell>
                <TableCell className="tabular-nums">{numero(f.expectativa_r)}</TableCell>
                <TableCell className="tabular-nums">{porcentaje(f.acierto_pct)}</TableCell>
                <TableCell className="tabular-nums">{cotaInferior(f.ignoradas_ganadoras)}</TableCell>
                <TableCell className="tabular-nums">{cotaInferior(f.salidas_regla_dura_al_objetivo)}</TableCell>
                <TableCell className="tabular-nums">{numero(f.empates_sin_resolver)}</TableCell>
                <TableCell>
                  {f.propuesta_pausa === true ? (
                    <span className="flex items-start gap-2 text-semaforo-ambar">
                      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      {textoPropuesta(f)}
                    </span>
                  ) : (
                    textoPropuesta(f)
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <section aria-label="Propuestas de pausa" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Propuestas de pausa</h2>
        {pausas.length === 0 ? (
          <p className="text-sm text-neutral-700">Sin propuestas de pausa este mes.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {pausas.map((f) => (
              <li key={f.combinacion_id} className="flex items-start gap-2 border-l-4 border-semaforo-ambar pl-2 text-neutral-900">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-semaforo-ambar" />
                <span>
                  <span className="font-medium">Propuesta de pausa</span> · {etiqueta(f.combinacion_id)}
                  {f.motivo_pausa ? ` · ${f.motivo_pausa}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
