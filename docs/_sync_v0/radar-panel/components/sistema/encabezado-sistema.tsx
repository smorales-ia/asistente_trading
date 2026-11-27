import { CircleAlert, CircleCheck } from 'lucide-react'
import type { Revision } from '@/lib/sistema'

export function EncabezadoSistema({ revisiones }: { revisiones: Revision[] }) {
  if (revisiones.length === 0) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-xl border-2 border-senal/40 bg-senal/10 p-4">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-senal-texto" aria-hidden="true" />
        <div className="flex flex-col gap-0.5">
          <p className="text-lg font-semibold text-senal-texto">Todo en orden</p>
          <p className="text-sm text-foreground">
            Todas las alertas enviaron latido hoy, los trabajos terminaron sin errores y no hay notificaciones pendientes.
          </p>
        </div>
      </div>
    )
  }

  const n = revisiones.length
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border-2 border-sistema/40 bg-sistema/10 p-4">
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-sistema-texto" aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="text-lg font-semibold text-sistema-texto">
          {`Revisa ${n} ${n === 1 ? 'cosa' : 'cosas'}`}
        </p>
        <ul className="flex flex-col gap-1.5">
          {revisiones.map((r) => (
            <li key={r.id} className="flex gap-2 text-sm text-foreground">
              <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-sistema" />
              <a
                href={`#${r.seccion}`}
                className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                {r.texto}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
