import type { Senal } from '@/lib/types'

type Sesgo = NonNullable<Senal['sesgo']>

const flecha = { sube: '↑', suben: '↑', baja: '↓', bajan: '↓', neutral: '→' } as const
const palabra = { sube: 'al alza', suben: 'al alza', baja: 'a la baja', bajan: 'a la baja', neutral: 'neutral' } as const

function Etiqueta({ visible, leido }: { visible: string; leido: string }) {
  return (
    <li className="inline-flex h-6 items-center rounded-md border bg-background px-2 text-xs font-medium">
      <span aria-hidden="true">{visible}</span>
      <span className="sr-only">{leido}</span>
    </li>
  )
}

export function SesgoMacro({ sesgo }: { sesgo: Sesgo }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">Sesgo macro</span>
      <ul className="flex flex-wrap gap-1.5" aria-label="Sesgo macro">
        <Etiqueta visible={`USD ${flecha[sesgo.usd]}`} leido={`USD ${palabra[sesgo.usd]}`} />
        <Etiqueta visible={`tasas ${flecha[sesgo.tasas]}`} leido={`tasas ${palabra[sesgo.tasas]}`} />
        <Etiqueta visible={`riesgo ${sesgo.riesgo}`} leido={`riesgo ${sesgo.riesgo}`} />
      </ul>
      <span className="text-xs text-muted-foreground">Informativo, no es condición</span>
    </div>
  )
}
