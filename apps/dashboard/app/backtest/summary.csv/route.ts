// Descarga `summary.csv` (RF-15 · Spec §3.2 Corridas · S5): CSV generado en el servidor desde `backtests`, con los
// mismos filtros de la pantalla, bajo la sesión del usuario (RLS). Sin sesión va a /entrar; con un error, el mensaje
// canónico sin el detalle del servicio.
import { NextResponse } from 'next/server'
import { csvSummary, COLUMNAS_SUMMARY, filtrosValidos, igualdades } from '../../../lib/backtest/corridas'
import { crearClienteServidor, obtenerUsuario, RUTA_ENTRAR, type ClienteServidor } from '../../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../../lib/utils'

export const dynamic = 'force-dynamic'

const error = (): Response => new Response(MENSAJE_ERROR, { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  let cliente: ClienteServidor
  try {
    cliente = await crearClienteServidor()
  } catch {
    return error()
  }
  if (!(await obtenerUsuario(cliente))) return NextResponse.redirect(new URL(RUTA_ENTRAR, url.origin))

  try {
    let consulta = cliente.from('backtests').select(COLUMNAS_SUMMARY.join(','))
    for (const [columna, valor] of igualdades(filtrosValidos(url.searchParams))) consulta = consulta.eq(columna, valor)
    const { data, error: fallo } = await consulta.order('codigo', { ascending: true })
    if (fallo || !Array.isArray(data)) return error()
    return new Response(csvSummary(data as unknown as Record<string, unknown>[]), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="summary.csv"',
        'Cache-Control': 'no-store',
      },
    })
  } catch {
    return error()
  }
}
