// Pantalla Estrategias y combinaciones (`/backtest/combinaciones` · RF-16 · Spec §3.2 · §8.2): solo lectura. La
// decisión de cada combinación la aplica el código (la orden `pnpm backtest decidir` con la RPC de RF-16); aquí no
// hay botones de decisión. La sesión la exige el layout de `/backtest` (INT-1).
import { VistaCombinaciones } from '../../../components/backtest/vista-combinaciones'
import { Alert } from '../../../components/ui/alert'
import { armarVista, leerCombinaciones } from '../../../lib/backtest/combinaciones'
import { MENSAJE_ERROR } from '../../../lib/utils'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const lectura = await leerCombinaciones()
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Estrategias y combinaciones</h1>
        <p className="text-sm text-neutral-600">La decisión de cada combinación la aplican los criterios pre-registrados.</p>
      </div>
      {lectura.ok ? <VistaCombinaciones vista={armarVista(lectura.datos)} /> : <Alert variant="destructive">{MENSAJE_ERROR}</Alert>}
    </main>
  )
}
