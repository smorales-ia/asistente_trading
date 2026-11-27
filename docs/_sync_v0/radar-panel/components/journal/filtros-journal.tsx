'use client'

import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export type Filtros = {
  resultado: string
  activo: string
  estrategia: string
  desde: string
  hasta: string
}

type Opcion = { label: string; value: string }

export function FiltroSelect({
  id,
  etiqueta,
  valor,
  opciones,
  onCambio,
}: {
  id: string
  etiqueta: string
  valor: string
  opciones: Opcion[]
  onCambio: (v: string) => void
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {etiqueta}
      </Label>
      <Select items={opciones} value={valor} onValueChange={(v) => onCambio(String(v ?? 'todos'))}>
        <SelectTrigger id={id} className="w-full min-w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {opciones.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function FiltrosJournal({
  filtros,
  onCambio,
  onLimpiar,
  activos,
  estrategias,
  fechaMin,
  fechaMax,
  hayFiltros,
}: {
  filtros: Filtros
  onCambio: (f: Partial<Filtros>) => void
  onLimpiar: () => void
  activos: string[]
  estrategias: string[]
  fechaMin: string
  fechaMax: string
  hayFiltros: boolean
}) {
  return (
    <fieldset className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
      <legend className="sr-only">Filtrar el historial</legend>
      <FiltroSelect
        id="filtro-resultado"
        etiqueta="Resultado"
        valor={filtros.resultado}
        onCambio={(resultado) => onCambio({ resultado })}
        opciones={[
          { label: 'Todos', value: 'todos' },
          { label: 'Ejecutada', value: 'ejecutada' },
          { label: 'Ignorada', value: 'ignorada' },
          { label: 'Rechazada', value: 'rechazada' },
          { label: 'Vencida', value: 'vencida' },
        ]}
      />
      <FiltroSelect
        id="filtro-activo"
        etiqueta="Activo"
        valor={filtros.activo}
        onCambio={(activo) => onCambio({ activo })}
        opciones={[{ label: 'Todos', value: 'todos' }, ...activos.map((a) => ({ label: a, value: a }))]}
      />
      <FiltroSelect
        id="filtro-estrategia"
        etiqueta="Estrategia"
        valor={filtros.estrategia}
        onCambio={(estrategia) => onCambio({ estrategia })}
        opciones={[{ label: 'Todas', value: 'todos' }, ...estrategias.map((e) => ({ label: e, value: e }))]}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filtro-desde" className="text-xs text-muted-foreground">
          Desde
        </Label>
        <Input
          id="filtro-desde"
          type="date"
          min={fechaMin}
          max={filtros.hasta || fechaMax}
          value={filtros.desde}
          onChange={(e) => onCambio({ desde: e.target.value })}
          className="w-40 tabular-nums"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filtro-hasta" className="text-xs text-muted-foreground">
          Hasta
        </Label>
        <Input
          id="filtro-hasta"
          type="date"
          min={filtros.desde || fechaMin}
          max={fechaMax}
          value={filtros.hasta}
          onChange={(e) => onCambio({ hasta: e.target.value })}
          className="w-40 tabular-nums"
        />
      </div>
      {hayFiltros && (
        <Button variant="ghost" onClick={onLimpiar}>
          <RotateCcw aria-hidden="true" />
          Limpiar filtros
        </Button>
      )}
    </fieldset>
  )
}
