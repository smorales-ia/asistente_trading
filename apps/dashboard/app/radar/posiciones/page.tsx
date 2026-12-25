// Posiciones (`/radar/posiciones` · RF-33 · Spec §8.3): exige sesión (sin sesión, a `/entrar`), lee las vistas de riesgo
// abierto con la sesión del usuario (RLS) y pinta la barra, la tabla, «Cerré» y el gráfico por fila. Si la lectura
// falla, solo el mensaje canónico. Server Component.
import { TablaPosiciones } from '../../../components/radar/tabla-posiciones'
import { Alert } from '../../../components/ui/alert'
import { leerPosiciones } from '../../../lib/radar/posiciones'
import { crearClienteServidor, exigirSesion, type ClienteServidor } from '../../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../../lib/utils'

export const dynamic = 'force-dynamic'

function Fallo() {
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
      <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
    </main>
  )
}

export default async function Page() {
  let cliente: ClienteServidor
  try {
    cliente = await crearClienteServidor()
  } catch {
    return <Fallo />
  }
  await exigirSesion(cliente)
  const lectura = await leerPosiciones()
  if (!lectura.ok) return <Fallo />
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-xl font-semibold">Posiciones</h1>
      <TablaPosiciones posiciones={lectura.datos.posiciones} total={lectura.datos.total} />
    </main>
  )
}
