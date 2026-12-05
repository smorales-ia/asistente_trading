'use client'

import { Checkbox } from '@/components/ui/checkbox'

export const PUNTOS_CHECKLIST = [
  { id: 'activo', texto: 'Activo correcto' },
  { id: 'direccion', texto: 'Dirección correcta' },
  { id: 'tamano', texto: 'Tamaño correcto' },
  { id: 'stop', texto: 'Stop puesto en el broker' },
  { id: 'objetivo', texto: 'Objetivo puesto en el broker' },
] as const

export function ChecklistEjecucion({ marcados, onChange }: { marcados: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">Antes de ejecutar, confirma en tu broker</legend>
      <ul className="grid gap-2 sm:grid-cols-2">
        {PUNTOS_CHECKLIST.map((p) => {
          const id = `check-${p.id}`
          const marcado = marcados.includes(p.id)
          return (
            <li key={p.id}>
              <label
                htmlFor={id}
                className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md border bg-card px-3 py-2 text-sm has-focus-visible:ring-2 has-focus-visible:ring-ring"
              >
                <Checkbox
                  id={id}
                  checked={marcado}
                  onCheckedChange={(checked) =>
                    onChange(checked ? [...marcados, p.id] : marcados.filter((m) => m !== p.id))
                  }
                />
                {p.texto}
              </label>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}
