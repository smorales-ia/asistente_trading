// Pantalla Datos (`/backtest/datos` · RF-17): Server Component de solo lectura que baja el manifiesto de Storage. La
// sesión la exige el layout de `/backtest` (INT-1); aquí, sin configuración o con un error, el mensaje canónico.
import { DatosVista } from '../../../components/backtest/datos-vista'
import { cargarManifiesto, type ResultadoManifiesto } from '../../../lib/backtest/manifiesto'
import { crearClienteServidor } from '../../../lib/supabase/servidor'

export const dynamic = 'force-dynamic'

export default async function DatosPage() {
  let resultado: ResultadoManifiesto
  try {
    resultado = await cargarManifiesto(await crearClienteServidor())
  } catch {
    resultado = { estado: 'error' }
  }
  return <DatosVista resultado={resultado} />
}
