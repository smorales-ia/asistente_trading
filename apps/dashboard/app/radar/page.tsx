// Señales (`/radar` · RF-32 · Spec §8.3 · §4.2 Flujo C): lee en el servidor, con la sesión del usuario (clave
// `publishable`, RLS), las señales activas, el historial de hoy y los activos, y se los pasa a la lista en vivo junto con
// la URL y la clave pública para Realtime (S6). Si algo falla, solo el mensaje canónico. La sesión la exige el layout.
import { SenalesEnVivo } from '../../components/radar/senales-en-vivo'
import { Alert } from '../../components/ui/alert'
import { cargarSenales } from '../../lib/radar/senales'
import { configuracionPublica, crearClienteServidor } from '../../lib/supabase/servidor'
import { MENSAJE_ERROR } from '../../lib/utils'

export const dynamic = 'force-dynamic'

export default async function Page() {
  try {
    const cliente = await crearClienteServidor()
    const { url, clave } = configuracionPublica()
    const datos = await cargarSenales(cliente, new Date())
    return (
      <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
        <h1 className="text-xl font-semibold">Señales</h1>
        <SenalesEnVivo url={url} clave={clave} activas={datos.activas} historial={datos.historial} activos={datos.activos} />
      </main>
    )
  } catch {
    return (
      <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:p-6">
        <Alert variant="destructive">{MENSAJE_ERROR}</Alert>
      </main>
    )
  }
}
