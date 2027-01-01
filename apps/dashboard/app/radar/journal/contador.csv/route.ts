// Descarga del CSV del contador (RF-34 · Spec §7.7 · S2 a S5): una línea por operación cerrada de la vista `journal`,
// generada en el servidor bajo la sesión del usuario (RLS), sin caché. Sin sesión va a /entrar; con un error, el
// mensaje canónico sin el detalle del servicio. Solo lee.
import { NextResponse } from 'next/server'
import { COLUMNAS_CSV_CONTADOR, csvContador, type FilaContador } from '../../../../lib/radar/journal'
import { crearClienteServidor, obtenerUsuario, RUTA_ENTRAR, type ClienteServidor } from '../../../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../../../lib/utils'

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
    const { data, error: fallo } = await cliente
      .from('journal')
      .select(COLUMNAS_CSV_CONTADOR.join(','))
      .not('cerrada_en', 'is', null)
      // La orden que nunca se llenó queda sin resultado y fuera del CSV (Spec §4.6 RF-26 «no estaba preguntado»).
      .neq('motivo_cierre', 'no_llenada')
      .order('cerrada_en', { ascending: true })
    if (fallo || !Array.isArray(data)) return error()
    return new Response(csvContador(data as unknown as FilaContador[]), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="journal-contador.csv"',
        'Cache-Control': 'no-store',
      },
    })
  } catch {
    return error()
  }
}
