// Parámetros (`/radar/parametros` · RF-36 · Spec §8.3): exige sesión (sin sesión, a `/entrar`), lee la versión vigente
// con la sesión del usuario (RLS) y pinta la vista con el formulario para publicar la siguiente. Si la lectura falla,
// solo el mensaje canónico. Server Component.
import { ParametrosVista } from '../../../components/radar/parametros-vista'
import { Alert } from '../../../components/ui/alert'
import { cargarParametrosVigentes } from '../../../lib/radar/parametros'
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
  const lectura = await cargarParametrosVigentes(cliente)
  if (lectura.estado === 'error') return <Fallo />
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-xl font-semibold">Parámetros</h1>
      <ParametrosVista vigente={lectura.estado === 'ok' ? lectura.vigente : null} />
    </main>
  )
}
