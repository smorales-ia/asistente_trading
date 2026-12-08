// Pantalla Detalle de corrida (`/backtest/corridas/[codigo]` · RF-15 · Spec §3.2 · §8.2): cabecera, métricas de RN-27,
// curva de capital (imagen de Storage con URL firmada), criterios desde el `motivo` que guardó la base y operaciones
// desde el CSV de Storage. Solo lectura, bajo RLS; cada zona muestra su propio error con el mensaje canónico.
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SemaforoClasificacion } from '../../../../components/backtest/semaforo-clasificacion'
import { Alert } from '../../../../components/ui/alert'
import { Card, CardContent, CardTitle } from '../../../../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../../components/ui/table'
import { BUCKET_BACKTESTS, SEGUNDOS_URL_FIRMADA, leerCsv, partesMotivo, rutaEnBucket } from '../../../../lib/backtest/corridas'
import { SIN_DATO, numero, porcentaje } from '../../../../lib/formato'
import { crearClienteServidor, exigirSesion, type ClienteServidor } from '../../../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../../../lib/utils'

export const dynamic = 'force-dynamic'

type Fila = Record<string, unknown> & {
  codigo: string
  estrategia_id: string
  activo_id: string | null
  timeframe: string | null
  periodo: string
  variante: string | null
  params_hash: string
  clasificacion: string | null
  motivo: string[] | null
  criterios_version: number | null
  csv_url: string | null
  curva_url: string | null
  metrics: Record<string, unknown> | null
}

/** Métricas de RN-27 en el orden de la pantalla; `pct` = el número ya viene en % (las `_pct` y `mc_dd_p95`). */
const METRICAS: { columna: string; rotulo: string; pct?: true }[] = [
  { columna: 'operaciones', rotulo: 'Operaciones' },
  { columna: 'saltadas_por_tamano', rotulo: 'Saltadas por tamaño' },
  { columna: 'profit_factor', rotulo: 'Profit factor neto' },
  { columna: 'retorno_neto_pct', rotulo: 'Retorno neto', pct: true },
  { columna: 'drawdown_max_pct', rotulo: 'Drawdown máximo', pct: true },
  { columna: 'acierto_pct', rotulo: 'Acierto', pct: true },
  { columna: 'ratio_promedio', rotulo: 'Ratio ganancia/pérdida' },
  { columna: 'expectativa_r', rotulo: 'Expectativa (R)' },
  { columna: 't_stat', rotulo: 't-stat' },
  { columna: 'peor_anio_pct', rotulo: 'Peor año', pct: true },
  { columna: 'mayor_ganadora_pct', rotulo: 'Mayor ganadora (% del neto)', pct: true },
  { columna: 'racha_perdedora', rotulo: 'Racha perdedora máxima' },
  { columna: 'costo_promedio_r', rotulo: 'Costo promedio (R)' },
  { columna: 'dias_promedio', rotulo: 'Días promedio en mercado' },
  { columna: 'mc_dd_p95', rotulo: 'Monte Carlo DD P95', pct: true },
  { columna: 'mc_pf_p5', rotulo: 'Monte Carlo PF P5' },
]

const comoNumero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

type Zona<T> = { ok: true; valor: T } | { ok: false }

interface Lectura {
  fila: Fila
  operaciones: Zona<{ encabezado: string[]; filas: string[][] }>
  descargaCsv: string | null
  curva: Zona<string>
  descargaCurva: string | null
}

type Almacen = ReturnType<ClienteServidor['storage']['from']>

async function urlFirmada(bucket: Almacen, ruta: string | null, descarga: boolean): Promise<string | null> {
  if (!ruta) return null
  try {
    const { data, error } = descarga
      ? await bucket.createSignedUrl(ruta, SEGUNDOS_URL_FIRMADA, { download: true })
      : await bucket.createSignedUrl(ruta, SEGUNDOS_URL_FIRMADA)
    return !error && data?.signedUrl ? data.signedUrl : null
  } catch {
    return null
  }
}

async function leerOperaciones(bucket: Almacen, ruta: string | null): Promise<Lectura['operaciones']> {
  if (!ruta) return { ok: false }
  try {
    const { data, error } = await bucket.download(ruta)
    if (error || !data) return { ok: false }
    return { ok: true, valor: leerCsv(await data.text()) }
  } catch {
    return { ok: false }
  }
}

async function leerArchivos(cliente: ClienteServidor, fila: Fila): Promise<Omit<Lectura, 'fila'>> {
  const bucket = cliente.storage.from(BUCKET_BACKTESTS)
  const rutaCsv = rutaEnBucket(fila.csv_url)
  const rutaCurva = rutaEnBucket(fila.curva_url)
  const [operaciones, descargaCsv, curva, descargaCurva] = await Promise.all([
    leerOperaciones(bucket, rutaCsv),
    urlFirmada(bucket, rutaCsv, true),
    urlFirmada(bucket, rutaCurva, false),
    urlFirmada(bucket, rutaCurva, true),
  ])
  return { operaciones, descargaCsv, curva: curva ? { ok: true, valor: curva } : { ok: false }, descargaCurva }
}

function Titulo({ children }: { children: string }) {
  return <h2 className="text-base font-semibold">{children}</h2>
}

function Enlace({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} className="text-sm font-medium text-acento hover:text-acento-hover hover:underline">
      {children}
    </a>
  )
}

function Cabecera({ fila }: { fila: Fila }) {
  const datos: [string, string][] = [
    ['Estrategia', fila.estrategia_id],
    ['Activo', fila.activo_id ?? SIN_DATO],
    ['Timeframe', fila.timeframe ?? SIN_DATO],
    ['Periodo', fila.periodo],
    ['Variante', fila.variante ?? SIN_DATO],
    ['params_hash', fila.params_hash],
  ]
  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold break-all">{fila.codigo}</h1>
        <SemaforoClasificacion clasificacion={fila.clasificacion} />
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm md:grid-cols-3">
        {datos.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex gap-2">
            <dt className="text-neutral-600">{rotulo}</dt>
            <dd className="break-all font-medium">{valor}</dd>
          </div>
        ))}
      </dl>
    </header>
  )
}

function Metricas({ fila }: { fila: Fila }) {
  const porAnio = fila.metrics && typeof fila.metrics['retorno_por_anio'] === 'object' ? (fila.metrics['retorno_por_anio'] as Record<string, unknown> | null) : null
  const anios = porAnio ? Object.keys(porAnio).sort() : []
  return (
    <section className="flex flex-col gap-3">
      <Titulo>Métricas</Titulo>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {METRICAS.map((m) => {
          const v = comoNumero(fila[m.columna])
          return (
            <Card key={m.columna}>
              <CardContent className="pt-3">
                <CardTitle>{m.rotulo}</CardTitle>
                <p className="text-lg font-semibold">{m.pct ? porcentaje(v) : numero(v)}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>
      {anios.length > 0 && porAnio ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Retorno por año</h3>
          <Table className="max-w-sm">
            <TableHeader>
              <TableRow>
                <TableHead>Año</TableHead>
                <TableHead>Retorno</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {anios.map((a) => (
                <TableRow key={a}>
                  <TableCell>{a}</TableCell>
                  <TableCell>{porcentaje(comoNumero(porAnio[a]))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </section>
  )
}

function Curva({ codigo, curva, descarga }: { codigo: string; curva: Lectura['curva']; descarga: string | null }) {
  return (
    <section className="flex flex-col gap-3">
      <Titulo>Curva de capital</Titulo>
      {curva.ok ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagen de Storage con URL firmada de 300 s (S7)
        <img src={curva.valor} alt={`Curva de capital de ${codigo}`} className="w-full max-w-4xl rounded-lg border border-neutral-200 bg-white" />
      ) : (
        <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
      )}
      {descarga ? <Enlace href={descarga}>Descargar curva</Enlace> : null}
    </section>
  )
}

function Criterios({ fila }: { fila: Fila }) {
  const motivos = fila.motivo ?? []
  return (
    <section className="flex flex-col gap-3">
      <Titulo>Criterios</Titulo>
      {motivos.length === 0 && fila.clasificacion === 'aprobada' ? (
        <p className="text-sm text-semaforo-verde">
          ✓ Cumple todos los criterios pre-registrados (versión {fila.criterios_version ?? SIN_DATO}).
        </p>
      ) : motivos.length === 0 ? (
        <p className="text-sm text-neutral-600">{SIN_DATO}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Criterio</TableHead>
              <TableHead>Valor</TableHead>
              <TableHead>Umbral</TableHead>
              <TableHead>Resultado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {motivos.map((m, i) => {
              const p = partesMotivo(m)
              return (
                <TableRow key={`${i}-${m}`}>
                  <TableCell>{p.criterio}</TableCell>
                  <TableCell>{p.valor ?? SIN_DATO}</TableCell>
                  <TableCell>{p.umbral ?? SIN_DATO}</TableCell>
                  <TableCell className="text-semaforo-rojo">✗ No cumple</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </section>
  )
}

function Operaciones({ operaciones, descarga }: { operaciones: Lectura['operaciones']; descarga: string | null }) {
  return (
    <section className="flex flex-col gap-3">
      <Titulo>Operaciones</Titulo>
      {descarga ? <Enlace href={descarga}>Descargar CSV</Enlace> : null}
      {!operaciones.ok ? (
        <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
      ) : operaciones.valor.encabezado.length === 0 ? (
        <p className="text-sm text-neutral-600">{SIN_DATO}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {operaciones.valor.encabezado.map((c, i) => (
                <TableHead key={`${i}-${c}`}>{c}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {operaciones.valor.filas.map((f, i) => (
              <TableRow key={i}>
                {f.map((c, j) => (
                  <TableCell key={j}>{c}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  )
}

function Volver() {
  return (
    <Link href="/backtest" className="text-sm font-medium text-acento hover:text-acento-hover hover:underline">
      Volver a Corridas
    </Link>
  )
}

function PantallaError() {
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-4 p-6">
      <Volver />
      <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
    </main>
  )
}

export default async function Page({ params }: { params: Promise<{ codigo: string }> }) {
  let cliente: ClienteServidor
  try {
    cliente = await crearClienteServidor()
  } catch {
    return <PantallaError />
  }
  await exigirSesion(cliente)
  const { codigo } = await params

  let fila: Fila | null
  try {
    const { data, error } = await cliente.from('backtests').select('*').eq('codigo', codigo).maybeSingle()
    if (error) return <PantallaError />
    fila = (data as Fila | null) ?? null
  } catch {
    return <PantallaError />
  }
  if (!fila) notFound()

  const archivos = await leerArchivos(cliente, fila)
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 p-6">
      <Volver />
      <Cabecera fila={fila} />
      <Metricas fila={fila} />
      <Curva codigo={fila.codigo} curva={archivos.curva} descarga={archivos.descargaCurva} />
      <Criterios fila={fila} />
      <Operaciones operaciones={archivos.operaciones} descarga={archivos.descargaCsv} />
    </main>
  )
}
