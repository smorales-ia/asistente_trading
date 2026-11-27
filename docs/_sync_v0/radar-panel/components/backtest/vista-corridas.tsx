'use client'

import { useMemo, useState } from 'react'
import { RotateCcw, SearchX } from 'lucide-react'
import { BotonCopiar } from '@/components/backtest/boton-copiar'
import { Descargas } from '@/components/backtest/descargas'
import { TablaCorridas } from '@/components/backtest/tabla-corridas'
import { FiltroSelect } from '@/components/journal/filtros-journal'
import { Button } from '@/components/ui/button'
import { PERIODOS, hashCorto, type Periodo, type ResumenCorrida } from '@/lib/backtest'
import { resumenACsv } from '@/lib/backtest-csv'

type Filtros = {
  estrategia: string
  activo: string
  timeframe: string
  periodo: string
  variante: string
  clasificacion: string
}

const SIN_FILTROS: Filtros = {
  estrategia: 'todos',
  activo: 'todos',
  timeframe: 'todos',
  periodo: 'todos',
  variante: 'todos',
  clasificacion: 'todos',
}

const unicos = (valores: string[]) => [...new Set(valores)]

export function VistaCorridas({ corridas, hashVigente }: { corridas: ResumenCorrida[]; hashVigente: string }) {
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS)
  const cambiar = (f: Partial<Filtros>) => setFiltros((prev) => ({ ...prev, ...f }))

  const activos = useMemo(() => unicos(corridas.map((c) => c.activo)), [corridas])
  const variantes = useMemo(() => unicos(corridas.map((c) => c.variante)), [corridas])

  const filtradas = corridas.filter(
    (c) =>
      (filtros.estrategia === 'todos' || c.estrategia === filtros.estrategia) &&
      (filtros.activo === 'todos' || c.activo === filtros.activo) &&
      (filtros.timeframe === 'todos' || c.timeframe === filtros.timeframe) &&
      (filtros.periodo === 'todos' || c.periodo === filtros.periodo) &&
      (filtros.variante === 'todos' || c.variante === filtros.variante) &&
      (filtros.clasificacion === 'todos' || c.clasificacion === filtros.clasificacion),
  )
  const hayFiltros = Object.values(filtros).some((v) => v !== 'todos')
  const conHashVigente = corridas.filter((c) => c.hash_parametros === hashVigente).length
  const aprobadas = corridas.filter((c) => c.clasificacion === 'aprobada').length

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 id="titulo-corridas" className="text-xl font-semibold">
            Corridas
          </h1>
          <p className="text-sm text-muted-foreground">
            {`${corridas.length} corridas · ${aprobadas} aprobadas y ${corridas.length - aprobadas} descartadas · solo lectura`}
          </p>
        </div>
        <Descargas
          archivos={[{ etiqueta: 'Descargar summary.csv', nombre: 'summary.csv', contenido: () => resumenACsv(corridas), principal: true }]}
        />
      </div>

      <fieldset className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
        <legend className="sr-only">Filtrar las corridas</legend>
        <FiltroSelect
          id="filtro-estrategia"
          etiqueta="Estrategia"
          valor={filtros.estrategia}
          onCambio={(estrategia) => cambiar({ estrategia })}
          opciones={[
            { label: 'Todas', value: 'todos' },
            { label: 'E1', value: 'E1' },
            { label: 'E2', value: 'E2' },
            { label: 'E3', value: 'E3' },
            { label: 'E1 + E2 + E3', value: 'cartera' },
          ]}
        />
        <FiltroSelect
          id="filtro-activo"
          etiqueta="Activo"
          valor={filtros.activo}
          onCambio={(activo) => cambiar({ activo })}
          opciones={[{ label: 'Todos', value: 'todos' }, ...activos.map((a) => ({ label: a, value: a }))]}
        />
        <FiltroSelect
          id="filtro-timeframe"
          etiqueta="Timeframe"
          valor={filtros.timeframe}
          onCambio={(timeframe) => cambiar({ timeframe })}
          opciones={[
            { label: 'Todos', value: 'todos' },
            { label: '1d', value: '1d' },
            { label: '4h', value: '4h' },
          ]}
        />
        <FiltroSelect
          id="filtro-periodo"
          etiqueta="Periodo"
          valor={filtros.periodo}
          onCambio={(periodo) => cambiar({ periodo })}
          opciones={[
            { label: 'Todos', value: 'todos' },
            ...(Object.keys(PERIODOS) as Periodo[]).map((p) => ({ label: PERIODOS[p].nombre, value: p })),
          ]}
        />
        <FiltroSelect
          id="filtro-variante"
          etiqueta="Variante"
          valor={filtros.variante}
          onCambio={(variante) => cambiar({ variante })}
          opciones={[{ label: 'Todas', value: 'todos' }, ...variantes.map((v) => ({ label: v, value: v }))]}
        />
        <FiltroSelect
          id="filtro-clasificacion"
          etiqueta="Clasificación"
          valor={filtros.clasificacion}
          onCambio={(clasificacion) => cambiar({ clasificacion })}
          opciones={[
            { label: 'Todas', value: 'todos' },
            { label: 'Aprobada', value: 'aprobada' },
            { label: 'Descartada', value: 'descartada' },
          ]}
        />
        {hayFiltros && (
          <Button variant="ghost" onClick={() => setFiltros(SIN_FILTROS)}>
            <RotateCcw aria-hidden="true" />
            Limpiar filtros
          </Button>
        )}
      </fieldset>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {hayFiltros ? `Mostrando ${filtradas.length} de ${corridas.length} corridas` : `Mostrando las ${corridas.length} corridas`}
      </p>

      {filtradas.length > 0 ? (
        <TablaCorridas corridas={filtradas} />
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-12 text-center">
          <SearchX className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Ninguna corrida cumple estos filtros.</p>
          <Button variant="outline" onClick={() => setFiltros(SIN_FILTROS)}>
            <RotateCcw aria-hidden="true" />
            Limpiar filtros
          </Button>
        </div>
      )}

      <footer className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border bg-card px-4 py-3 text-sm">
        <span className="text-muted-foreground">Hash de parámetros vigente</span>
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs" title={hashVigente}>
          {hashCorto(hashVigente)}
        </code>
        <BotonCopiar texto={hashVigente} etiqueta="el hash de parámetros" />
        <span className="text-muted-foreground">
          {`· ${conHashVigente} de ${corridas.length} corridas lo usan; las de robustez usan su propio hash.`}
        </span>
      </footer>
    </>
  )
}
