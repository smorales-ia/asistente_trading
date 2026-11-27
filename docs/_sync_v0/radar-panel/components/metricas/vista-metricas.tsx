'use client'

import { useMemo, useState } from 'react'
import { Info } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CurvaCapital } from './curva-capital'
import { PropuestaPausa } from './propuesta-pausa'
import { TablaCombinaciones } from './tabla-combinaciones'
import { formatoNumero, formatoPct, formatoR } from '@/lib/formato'
import {
  MINIMO_OPERACIONES,
  capitalAlInicioDelMes,
  claveMes,
  curvaDeCapital,
  mesesDisponibles,
  metricasPorCombinacion,
  nombreMes,
  profitFactor,
  propuestasDePausa,
} from '@/lib/metricas'
import type { RegistroJournal } from '@/lib/types'
import { cn } from '@/lib/utils'

function Tarjeta({ titulo, children, detalle }: { titulo: string; children: React.ReactNode; detalle?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{titulo}</p>
      <p className="text-2xl font-semibold tabular-nums">{children}</p>
      {detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}
    </div>
  )
}

export function VistaMetricas({ registros, capitalBase }: { registros: RegistroJournal[]; capitalBase: number }) {
  const meses = useMemo(() => mesesDisponibles(registros), [registros])
  const [mes, setMes] = useState(meses[0])
  const nombre = nombreMes(mes)

  const delMes = useMemo(
    () => registros.filter((r) => claveMes(r.fecha) === mes).sort((a, b) => a.fecha.localeCompare(b.fecha)),
    [registros, mes],
  )
  const metricas = useMemo(() => metricasPorCombinacion(delMes), [delMes])
  const rs = delMes.filter((r) => r.r_real !== null).map((r) => r.r_real as number)
  const operaciones = rs.length
  const pocas = operaciones < MINIMO_OPERACIONES
  const pausas = pocas ? [] : propuestasDePausa(metricas)
  const pfMes = profitFactor(rs)
  const totalR = rs.reduce((s, r) => s + r, 0)
  const inicial = capitalAlInicioDelMes(registros, mes, capitalBase)
  const curva = curvaDeCapital(delMes, inicial)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="selector-mes" className="text-xs text-muted-foreground">
            Mes
          </Label>
          <Select
            items={meses.map((m) => ({ value: m, label: nombreMes(m) }))}
            value={mes}
            onValueChange={(v) => v && setMes(String(v))}
          >
            <SelectTrigger id="selector-mes" className="min-w-48 capitalize">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {meses.map((m) => (
                <SelectItem key={m} value={m} className="capitalize">
                  {nombreMes(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tarjeta titulo="Operaciones" detalle={`Cerradas en ${nombre}`}>
          {operaciones}
        </Tarjeta>
        <Tarjeta titulo="Profit factor del mes" detalle="Ganancia bruta / pérdida bruta">
          {operaciones === 0 ? '—' : pfMes === null ? 'Sin pérdidas' : formatoNumero(pfMes, 2)}
        </Tarjeta>
        <Tarjeta titulo="Resultado" detalle="Suma de R reales">
          <span className={cn(totalR > 0 && 'text-senal-texto', totalR < 0 && 'text-sistema-texto')}>
            {formatoR(totalR, 2)}
          </span>
        </Tarjeta>
        <Tarjeta titulo="Acierto" detalle="Operaciones con R positivo">
          {operaciones === 0 ? '—' : formatoPct((rs.filter((r) => r > 0).length / operaciones) * 100, 0)}
        </Tarjeta>
      </div>

      {pausas.map((p) => (
        <PropuestaPausa key={p.clave} metrica={p} mes={nombre} />
      ))}

      {pocas && (
        <div className="flex items-start gap-3 rounded-xl border bg-card p-4" role="status">
          <Info className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            <p className="font-medium">Muy pocas operaciones para evaluar este mes.</p>
            <p className="text-sm text-muted-foreground">
              Hubo <span className="tabular-nums">{operaciones}</span> operaciones cerradas; se necesitan{' '}
              {MINIMO_OPERACIONES} o más para proponer una pausa.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="font-medium">Por combinación</h2>
        <TablaCombinaciones metricas={metricas} enPausa={new Set(pausas.map((p) => p.clave))} />
      </div>

      <CurvaCapital inicial={inicial} puntos={curva} mes={nombre} />
    </div>
  )
}
