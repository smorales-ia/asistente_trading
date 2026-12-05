import { Siren } from 'lucide-react'

export function BadgeEmergencia() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-atencion/40 bg-atencion/10 px-1.5 py-0.5 text-xs font-medium text-atencion-texto">
      <Siren className="size-3" aria-hidden="true" />
      Emergencia
    </span>
  )
}
