// Pantalla Corridas (`/backtest` · RF-15 · Spec §3.2 · §8.2): tabla de `backtests` filtrable por la URL, semáforo de la
// clasificación que puso la base, pie con el `params_hash` vigente y descarga de `summary.csv`. Solo lectura, en el
// servidor, con la clave publishable y la sesión del usuario bajo RLS.
import Link from 'next/link'
import { SemaforoClasificacion } from '../../components/backtest/semaforo-clasificacion'
import { Alert } from '../../components/ui/alert'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table'
import {
  CLASIFICACIONES,
  PERIODOS,
  TIMEFRAMES,
  enlaceSummary,
  filtrosValidos,
  igualdades,
  type Filtros,
} from '../../lib/backtest/corridas'
import { SIN_DATO, numero, porcentaje } from '../../lib/formato'
import { crearClienteServidor, exigirSesion, type ClienteServidor } from '../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../lib/utils'

export const dynamic = 'force-dynamic'

const COLUMNAS_LISTA = 'codigo, estrategia_id, activo_id, timeframe, periodo, variante, operaciones, profit_factor, t_stat, drawdown_max_pct, clasificacion'

interface Corrida {
  codigo: string
  estrategia_id: string
  activo_id: string | null
  timeframe: string | null
  periodo: string
  variante: string | null
  operaciones: number | null
  profit_factor: number | null
  t_stat: number | null
  drawdown_max_pct: number | null
  clasificacion: string | null
}

interface Opcion {
  id: string
  nombre: string | null
}

type Lectura =
  | { ok: false }
  | { ok: true; corridas: Corrida[]; estrategias: Opcion[]; activos: Opcion[]; paramsHash: string | null }

async function leer(cliente: ClienteServidor, filtros: Filtros): Promise<Lectura> {
  try {
    let lista = cliente.from('backtests').select(COLUMNAS_LISTA)
    for (const [columna, valor] of igualdades(filtros)) lista = lista.eq(columna, valor)
    const [rLista, rEstrategias, rActivos, rPrereg] = await Promise.all([
      lista.order('codigo', { ascending: true }),
      cliente.from('estrategias').select('id, nombre').order('id', { ascending: true }),
      cliente.from('activos').select('id, nombre').order('id', { ascending: true }),
      cliente.from('preregistros').select('id').eq('vigente', true).maybeSingle(),
    ])
    if (rLista.error || rEstrategias.error || rActivos.error || rPrereg.error) return { ok: false }
    let paramsHash: string | null = null
    const prereg = rPrereg.data as { id?: unknown } | null
    if (prereg && typeof prereg.id === 'string') {
      const rPie = await cliente
        .from('backtests')
        .select('params_hash')
        .eq('preregistro_id', prereg.id)
        .order('creado_en', { ascending: false })
        .limit(1)
      if (rPie.error) return { ok: false }
      const fila = (rPie.data as { params_hash?: unknown }[] | null)?.[0]
      paramsHash = typeof fila?.params_hash === 'string' ? fila.params_hash : null
    }
    return {
      ok: true,
      corridas: (rLista.data ?? []) as Corrida[],
      estrategias: (rEstrategias.data ?? []) as Opcion[],
      activos: (rActivos.data ?? []) as Opcion[],
      paramsHash,
    }
  } catch {
    return { ok: false }
  }
}

function Selector({ nombre, rotulo, valores, elegido }: { nombre: string; rotulo: string; valores: readonly string[]; elegido: string | undefined }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-neutral-600">{rotulo}</span>
      <select name={nombre} defaultValue={elegido ?? ''} className="h-9 rounded-md border border-neutral-300 bg-white px-2 text-sm">
        <option value="">Cualquiera</option>
        {valores.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </label>
  )
}

function FormularioFiltros({ filtros, estrategias, activos }: { filtros: Filtros; estrategias: Opcion[]; activos: Opcion[] }) {
  return (
    <form method="get" action="/backtest" className="flex flex-wrap items-end gap-3">
      <Selector nombre="estrategia" rotulo="Estrategia" valores={estrategias.map((e) => e.id)} elegido={filtros.estrategia} />
      <Selector nombre="activo" rotulo="Activo" valores={activos.map((a) => a.id)} elegido={filtros.activo} />
      <Selector nombre="timeframe" rotulo="Timeframe" valores={TIMEFRAMES} elegido={filtros.timeframe} />
      <Selector nombre="periodo" rotulo="Periodo" valores={PERIODOS} elegido={filtros.periodo} />
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-neutral-600">Variante</span>
        <Input name="variante" defaultValue={filtros.variante ?? ''} maxLength={64} className="w-36" />
      </label>
      <Selector nombre="clasificacion" rotulo="Clasificación" valores={CLASIFICACIONES} elegido={filtros.clasificacion} />
      <Button type="submit">Filtrar</Button>
    </form>
  )
}

function TablaCorridas({ corridas }: { corridas: Corrida[] }) {
  if (corridas.length === 0) return <p className="text-sm text-neutral-600">No hay corridas que coincidan con los filtros.</p>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {['Código', 'Estrategia', 'Activo', 'Timeframe', 'Periodo', 'Variante', 'Operaciones', 'PF neto', 't-stat', 'DD máx.', 'Clasificación'].map((t) => (
            <TableHead key={t}>{t}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {corridas.map((c) => (
          <TableRow key={c.codigo}>
            <TableCell>
              <Link href={`/backtest/corridas/${encodeURIComponent(c.codigo)}`} className="font-medium text-acento hover:text-acento-hover hover:underline">
                {c.codigo}
              </Link>
            </TableCell>
            <TableCell>{c.estrategia_id}</TableCell>
            <TableCell>{c.activo_id ?? SIN_DATO}</TableCell>
            <TableCell>{c.timeframe ?? SIN_DATO}</TableCell>
            <TableCell>{c.periodo}</TableCell>
            <TableCell>{c.variante ?? SIN_DATO}</TableCell>
            <TableCell>{numero(c.operaciones)}</TableCell>
            <TableCell>{numero(c.profit_factor)}</TableCell>
            <TableCell>{numero(c.t_stat)}</TableCell>
            <TableCell>{porcentaje(c.drawdown_max_pct)}</TableCell>
            <TableCell>
              <SemaforoClasificacion clasificacion={c.clasificacion} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function PantallaError() {
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-4 p-6">
      <h1 className="text-xl font-semibold">Corridas</h1>
      <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
    </main>
  )
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  let cliente: ClienteServidor
  try {
    cliente = await crearClienteServidor()
  } catch {
    return <PantallaError />
  }
  await exigirSesion(cliente)
  const filtros = filtrosValidos(await searchParams)
  const datos = await leer(cliente, filtros)
  if (!datos.ok) return <PantallaError />
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 p-6">
      <h1 className="text-xl font-semibold">Corridas</h1>
      <FormularioFiltros filtros={filtros} estrategias={datos.estrategias} activos={datos.activos} />
      <TablaCorridas corridas={datos.corridas} />
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4 text-sm text-neutral-700">
        <p className="break-all">params_hash vigente: {datos.paramsHash ?? 'sin corridas del pre-registro vigente'}</p>
        <a href={enlaceSummary(filtros)} download className="font-medium text-acento hover:text-acento-hover hover:underline">
          Descargar summary.csv
        </a>
      </footer>
    </main>
  )
}
