// Sistema (`/radar/sistema` · RF-35 · Spec §8.3): exige sesión (sin sesión, a `/entrar`), lee en el servidor las cinco
// zonas con la sesión del usuario (RLS) y las pinta. Si cualquier lectura falla, solo el mensaje canónico. Server
// Component.
import { VistaSistema } from '../../../components/radar/vista-sistema'
import { Alert } from '../../../components/ui/alert'
import { leerSistema } from '../../../lib/radar/sistema'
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
  const lectura = await leerSistema()
  if (!lectura.ok) return <Fallo />
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-xl font-semibold">Sistema</h1>
      <VistaSistema datos={lectura.datos} />
    </main>
  )
}
