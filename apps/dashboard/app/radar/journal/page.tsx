// Journal (`/radar/journal` · RF-34 · Spec §8.3 «Journal y métricas» · §1.5 regla 7): cada señal con su estado,
// motivo, R y costos, filtrable por estado en la URL (formulario GET), y la descarga del CSV del contador. Exige sesión
// y lee la vista `journal` con la sesión del usuario (RLS). Solo lectura; con un error, el mensaje canónico.
import Link from 'next/link'
import { Alert } from '../../../components/ui/alert'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table'
import { horaDeChile, numero, SIN_DATO } from '../../../lib/formato'
import {
  COLUMNAS_JOURNAL,
  ESTADOS_FILTRO,
  estadoValido,
  etiquetaEstado,
  etiquetaLado,
  type FilaJournal,
} from '../../../lib/radar/journal'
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

async function leerJournal(cliente: ClienteServidor, estado: string | null): Promise<FilaJournal[] | null> {
  try {
    let consulta = cliente.from('journal').select(COLUMNAS_JOURNAL.join(', '))
    if (estado) consulta = consulta.eq('estado', estado)
    const { data, error } = await consulta.order('senal_creada_en', { ascending: false })
    if (error || !Array.isArray(data)) return null
    return data as unknown as FilaJournal[]
  } catch {
    return null
  }
}

export default async function Page({ searchParams }: { searchParams: Promise<Parametros> }) {
  const estado = estadoValido((await searchParams)['estado'])
  let cliente: ClienteServidor
  try {
    cliente = await crearClienteServidor()
  } catch {
    return <Fallo />
  }
  await exigirSesion(cliente)
  const filas = await leerJournal(cliente, estado)
  if (filas === null) return <Fallo />

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-xl font-semibold">Journal</h1>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <form method="get" action="/radar/journal" className="flex items-end gap-2 text-sm">
          <label className="flex flex-col gap-1">
            <span className="text-neutral-700">Estado</span>
            <select
              name="estado"
              defaultValue={estado ?? ''}
              className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-acento"
            >
              <option value="">Todas</option>
              {ESTADOS_FILTRO.map((e) => (
                <option key={e} value={e}>
                  {etiquetaEstado(e)}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="outline">
            Filtrar
          </Button>
        </form>
        <div className="flex flex-wrap gap-4 text-sm">
          <a href="/radar/journal/contador.csv" download className="font-medium text-acento hover:text-acento-hover hover:underline">
            Exportar CSV para el contador
          </a>
          <Link href="/radar/metricas" className="font-medium text-acento hover:text-acento-hover hover:underline">
            Ver métricas del mes
          </Link>
        </div>
      </div>
      {filas.length === 0 ? (
        <p className="text-sm text-neutral-700">No hay registros en el journal con ese filtro.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha (hora de Chile)</TableHead>
              <TableHead>Activo</TableHead>
              <TableHead>Lado</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead>R real</TableHead>
              <TableHead>Costos (USD)</TableHead>
              <TableHead>Notas</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.map((f) => (
              <TableRow key={f.senal_id}>
                <TableCell className="whitespace-nowrap">{horaDeChile(f.senal_creada_en)}</TableCell>
                <TableCell>{f.activo_id ?? SIN_DATO}</TableCell>
                <TableCell>{etiquetaLado(f.lado)}</TableCell>
                <TableCell>
                  <Badge variant="outline">{etiquetaEstado(f.estado)}</Badge>
                </TableCell>
                <TableCell>{f.motivo ?? SIN_DATO}</TableCell>
                <TableCell className="tabular-nums">{numero(f.r_real)}</TableCell>
                <TableCell className="tabular-nums">{numero(f.costo_total_usd)}</TableCell>
                <TableCell>{Array.isArray(f.notas) && f.notas.length > 0 ? f.notas.join(' · ') : SIN_DATO}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </main>
  )
}
