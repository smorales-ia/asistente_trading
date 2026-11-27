'use client'

import { useMemo, useState } from 'react'
import { CircleAlert, SearchX } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { BotonExportar } from './boton-exportar'
import { FiltrosJournal, type Filtros } from './filtros-journal'
import { TablaJournal } from './tabla-journal'
import { MENSAJE_ERROR_RED } from '@/lib/formato'
import type { RegistroJournal } from '@/lib/types'

const SIN_FILTROS: Filtros = { resultado: 'todos', activo: 'todos', estrategia: 'todos', desde: '', hasta: '' }

const dia = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(iso))

export function VistaJournal({ registros }: { registros: RegistroJournal[] }) {
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS)
  const [errorExportar, setErrorExportar] = useState(false)

  const activos = useMemo(() => [...new Set(registros.map((r) => r.activo))].sort(), [registros])
  const estrategias = useMemo(() => [...new Set(registros.map((r) => r.estrategia))].sort(), [registros])
  const dias = useMemo(() => registros.map((r) => dia(r.fecha)).sort(), [registros])

  const filtrados = useMemo(
    () =>
      registros.filter((r) => {
        const d = dia(r.fecha)
        return (
          (filtros.resultado === 'todos' || r.resultado === filtros.resultado) &&
          (filtros.activo === 'todos' || r.activo === filtros.activo) &&
          (filtros.estrategia === 'todos' || r.estrategia === filtros.estrategia) &&
          (!filtros.desde || d >= filtros.desde) &&
          (!filtros.hasta || d <= filtros.hasta)
        )
      }),
    [registros, filtros],
  )

  const hayFiltros = JSON.stringify(filtros) !== JSON.stringify(SIN_FILTROS)

  return (
    <div className="flex flex-col gap-4">
      <FiltrosJournal
        filtros={filtros}
        onCambio={(f) => setFiltros((prev) => ({ ...prev, ...f }))}
        onLimpiar={() => setFiltros(SIN_FILTROS)}
        activos={activos}
        estrategias={estrategias}
        fechaMin={dias[0] ?? ''}
        fechaMax={dias.at(-1) ?? ''}
        hayFiltros={hayFiltros}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          <span className="tabular-nums">{filtrados.length}</span> de{' '}
          <span className="tabular-nums">{registros.length}</span> filas
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-muted-foreground">Separador «;» y coma decimal</p>
          <BotonExportar registros={filtrados} onError={setErrorExportar} />
        </div>
      </div>

      {errorExportar && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>No se exportó el archivo</AlertTitle>
          <AlertDescription>{MENSAJE_ERROR_RED}</AlertDescription>
        </Alert>
      )}

      {filtrados.length > 0 ? (
        <TablaJournal registros={filtrados} />
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-12 text-center">
          <SearchX className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium">Ninguna fila coincide con los filtros.</p>
          <Button variant="outline" size="sm" onClick={() => setFiltros(SIN_FILTROS)}>
            Limpiar filtros
          </Button>
        </div>
      )}
    </div>
  )
}
