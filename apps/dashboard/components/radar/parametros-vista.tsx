// Vista de Parámetros (RF-36 · Spec §8.3 Parámetros): la versión vigente (número, desde cuándo en hora de Chile,
// motivo y contenido) y el formulario para publicar la siguiente. Sin estado: lo que cambia vive en el formulario.
import { horaDeChile } from '../../lib/formato'
import type { ParametrosVigentes } from '../../lib/radar/parametros'
import { Card } from '../ui/card'
import { FormularioParametros } from './formulario-parametros'

export function ParametrosVista({ vigente }: { vigente: ParametrosVigentes | null }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="flex flex-col gap-2 p-4 text-sm">
        <h2 className="text-base font-semibold">Vigente</h2>
        {vigente === null ? (
          <p className="text-neutral-700">Todavía no hay parámetros vigentes.</p>
        ) : (
          <>
            <p className="font-medium">
              Versión {vigente.version} · {horaDeChile(vigente.creado_en)} (hora de Chile)
            </p>
            {vigente.motivo ? <p className="text-neutral-700">{vigente.motivo}</p> : null}
            <pre className="overflow-x-auto rounded-md border border-neutral-200 bg-neutral-50 p-3 text-xs">
              {JSON.stringify(vigente.contenido, null, 2)}
            </pre>
          </>
        )}
      </Card>
      <Card className="p-4">
        <FormularioParametros vigente={vigente?.contenido ?? null} />
      </Card>
    </div>
  )
}
