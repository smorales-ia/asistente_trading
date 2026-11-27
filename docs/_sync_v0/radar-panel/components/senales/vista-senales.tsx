'use client'

import { useState } from 'react'
import { GraficoTradingView } from '@/components/grafico-tradingview'
import type { EstadoSenal, Senal } from '@/lib/types'
import { SenalActiva } from './senal-activa'
import { ListaHoy, type DetalleDecision } from './lista-hoy'

export function VistaSenales({ senales: iniciales }: { senales: Senal[] }) {
  const [senales, setSenales] = useState(iniciales)
  const [detalles, setDetalles] = useState<Record<string, DetalleDecision>>({})
  const [activaId] = useState(
    () => iniciales.find((s) => s.estado === 'nueva' || s.estado === 'notificada')?.id ?? null,
  )
  const activa = senales.find((s) => s.id === activaId) ?? null

  function decidir(id: string, estado: EstadoSenal, detalle: DetalleDecision) {
    setSenales((prev) => prev.map((s) => (s.id === id ? { ...s, estado } : s)))
    setDetalles((prev) => ({ ...prev, [id]: detalle }))
  }

  return (
    <div className="flex flex-col gap-6">
      {activa ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <SenalActiva
            senal={activa}
            detalle={detalles[activa.id]}
            onEjecutada={(precio, lejos) => decidir(activa.id, 'ejecutada', { tipo: 'ejecutada', precio, lejos })}
            onIgnorada={(motivo) => decidir(activa.id, 'ignorada', { tipo: 'ignorada', motivo })}
          />
          <GraficoTradingView simbolo={activa.simbolo_oanda} className="lg:sticky lg:top-24" />
        </div>
      ) : (
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
          No hay una señal activa esperando tu decisión. Revisa abajo lo que pasó hoy.
        </p>
      )}
      <ListaHoy senales={senales} activaId={activaId} detalles={detalles} />
    </div>
  )
}
