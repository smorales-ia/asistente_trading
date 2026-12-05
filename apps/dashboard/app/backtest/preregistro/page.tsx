// Pantalla Pre-registro (`/backtest/preregistro` · RF-17): Server Component de solo lectura. La sesión la exige el
// layout de `/backtest` (INT-1); aquí, sin configuración o con un error de lectura, el mensaje canónico.
import { PreregistroVista } from '../../../components/backtest/preregistro-vista'
import { cargarPreregistro, type ResultadoPreregistro } from '../../../lib/backtest/preregistro'
import { crearClienteServidor } from '../../../lib/supabase/servidor'

export const dynamic = 'force-dynamic'

export default async function PreregistroPage() {
  let resultado: ResultadoPreregistro
  try {
    resultado = await cargarPreregistro(await crearClienteServidor())
  } catch {
    resultado = { estado: 'error' }
  }
  return <PreregistroVista resultado={resultado} />
}
