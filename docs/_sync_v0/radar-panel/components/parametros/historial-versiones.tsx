'use client'

import { ChevronRight } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { formatoFecha } from '@/lib/formato'
import { diferencias, type VersionParametros } from '@/lib/parametros'
import { BadgeEmergencia } from './badge-emergencia'
import { ListaCambios } from './lista-cambios'

export function HistorialVersiones({ versiones }: { versiones: VersionParametros[] }) {
  const anteriores = versiones.slice(1)

  return (
    <section aria-labelledby="titulo-historial" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="titulo-historial" className="text-base font-semibold">
          Historial de versiones
        </h2>
        <span className="text-sm text-muted-foreground">Solo lectura</span>
      </div>
      {anteriores.length === 0 ? (
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Aún no hay versiones anteriores.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border bg-card">
          {anteriores.map((version, i) => {
            const previa = anteriores[i + 1]
            const cambios = previa ? diferencias(previa.valores, version.valores) : []
            return (
              <li key={version.version}>
                <Collapsible>
                  <CollapsibleTrigger className="group flex w-full items-start gap-3 rounded-xl px-4 py-3 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
                    <ChevronRight
                      className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-90"
                      aria-hidden="true"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-semibold tabular-nums">{`v${version.version}`}</span>
                        <span className="text-sm text-muted-foreground">
                          {`${formatoFecha(version.publicada_en)} · ${version.autor}`}
                        </span>
                        {version.emergencia && <BadgeEmergencia />}
                      </div>
                      <p className="text-sm text-pretty">{version.motivo}</p>
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-4 pb-3 pl-11">
                    {previa ? (
                      <ListaCambios cambios={cambios} />
                    ) : (
                      <p className="text-sm text-muted-foreground">Versión inicial, sin versión anterior con qué comparar.</p>
                    )}
                  </CollapsibleContent>
                </Collapsible>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
