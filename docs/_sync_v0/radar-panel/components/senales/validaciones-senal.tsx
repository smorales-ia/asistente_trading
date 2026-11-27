'use client'

import { Check, ChevronDown, X } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { Validacion } from '@/lib/types'
import { cn } from '@/lib/utils'

export function ValidacionesSenal({ validaciones }: { validaciones: Validacion[] }) {
  const ok = validaciones.filter((v) => v.ok).length
  const total = validaciones.length
  const todas = ok === total

  return (
    <Collapsible className="rounded-lg border">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring">
        <span className="font-medium">Validaciones</span>
        <span
          className={cn(
            'inline-flex items-center gap-1 font-semibold tabular-nums',
            todas ? 'text-senal-texto' : 'text-sistema-texto',
          )}
        >
          {ok} de {total}
          {todas ? <Check className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
          <span className="sr-only">{todas ? 'todas cumplidas' : 'hay validaciones sin cumplir'}</span>
        </span>
        <span className="ml-auto text-xs text-muted-foreground">Ver detalle</span>
        <ChevronDown
          className="size-4 text-muted-foreground transition-transform group-data-[panel-open]:rotate-180"
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="flex flex-col gap-2 border-t px-3 py-3">
          {validaciones.map((v) => (
            <li key={v.id} className="flex gap-2 text-sm">
              {v.ok ? (
                <Check className="mt-0.5 size-4 shrink-0 text-senal-texto" aria-hidden="true" />
              ) : (
                <X className="mt-0.5 size-4 shrink-0 text-sistema-texto" aria-hidden="true" />
              )}
              <span className="flex flex-col">
                <span className="font-medium">
                  <span className="sr-only">{v.ok ? 'Cumple: ' : 'No cumple: '}</span>
                  {v.nombre}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">{v.detalle}</span>
              </span>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
