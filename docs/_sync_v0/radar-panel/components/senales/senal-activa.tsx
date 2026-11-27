'use client'

import { useState } from 'react'
import { EstadoBadge } from '@/components/estado-badge'
import { PuntoSemaforo } from '@/components/semaforo'
import { Button } from '@/components/ui/button'
import { decimalesDePrecio, formatoNumero, formatoPct } from '@/lib/formato'
import type { Senal } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ChecklistEjecucion, PUNTOS_CHECKLIST } from './checklist-ejecucion'
import { DialogoEjecute } from './dialogo-ejecute'
import { DialogoIgnore } from './dialogo-ignore'
import { ExplicacionSenal } from './explicacion-senal'
import type { DetalleDecision } from './lista-hoy'
import { SesgoMacro } from './sesgo-macro'
import { ValidacionesSenal } from './validaciones-senal'
import { VenceCuenta } from './vence-cuenta'

function CifraGrande({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs font-medium text-muted-foreground">{etiqueta}</dt>
      <dd className="flex flex-col">
        <span className="text-xl font-semibold tracking-tight tabular-nums sm:text-3xl">{valor}</span>
        {nota && <span className="text-xs text-muted-foreground tabular-nums">{nota}</span>}
      </dd>
    </div>
  )
}

export function SenalActiva({
  senal,
  detalle,
  onEjecutada,
  onIgnorada,
}: {
  senal: Senal
  detalle?: DetalleDecision
  onEjecutada: (precio: number, lejos: boolean) => void
  onIgnorada: (motivo: string) => void
}) {
  const [marcados, setMarcados] = useState<string[]>([])
  const [dialogo, setDialogo] = useState<'ejecute' | 'ignore' | null>(null)

  const pendiente = senal.estado === 'nueva' || senal.estado === 'notificada'
  const dec = decimalesDePrecio(senal.entrada)
  const riesgoPorUnidad = Math.abs(senal.entrada - senal.stop)
  const multiploR = riesgoPorUnidad > 0 ? Math.abs(senal.objetivo - senal.entrada) / riesgoPorUnidad : 0
  const todosMarcados = marcados.length === PUNTOS_CHECKLIST.length

  return (
    <article
      aria-labelledby="titulo-senal-activa"
      className={cn(
        'flex flex-col gap-4 rounded-xl border-2 bg-card p-4 md:p-5',
        pendiente ? 'border-senal' : 'border-border',
      )}
    >
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titulo-senal-activa" className="flex items-center gap-2 text-lg font-semibold">
            <PuntoSemaforo nivel={pendiente ? 'senal' : 'neutro'} className="size-2.5" />
            <span>
              SEÑAL · {senal.activo} · {senal.lado}
            </span>
          </h2>
          {!pendiente && <EstadoBadge estado={senal.estado} />}
        </div>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span>{senal.estrategia}</span>
          {pendiente && (
            <>
              <span aria-hidden="true">·</span>
              <VenceCuenta />
            </>
          )}
        </p>
      </header>

      <dl className="grid grid-cols-3 gap-3 border-y py-3">
        <CifraGrande
          etiqueta="Entrada"
          valor={formatoNumero(senal.entrada, dec)}
          nota={senal.lado === 'largo' ? 'buy-stop' : 'sell-stop'}
        />
        <CifraGrande etiqueta="Stop" valor={formatoNumero(senal.stop, dec)} />
        <CifraGrande
          etiqueta="Objetivo"
          valor={formatoNumero(senal.objetivo, dec)}
          nota={`${formatoNumero(multiploR, Number.isInteger(Math.round(multiploR * 10) / 10) ? 0 : 1)}R`}
        />
      </dl>

      <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <div className="flex gap-1.5">
          <dt className="text-muted-foreground">Tamaño</dt>
          <dd className="font-medium tabular-nums">
            {senal.pasos} {senal.pasos === 1 ? 'paso' : 'pasos'} ({senal.unidades})
          </dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-muted-foreground">Riesgo real</dt>
          <dd className="font-medium tabular-nums">{formatoPct(senal.riesgo_real_pct, 2)}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-muted-foreground">Margen</dt>
          <dd className="font-medium tabular-nums">{formatoPct(senal.margen_pct, 0)} del capital libre</dd>
        </div>
      </dl>

      <ValidacionesSenal validaciones={senal.validaciones} />
      {senal.sesgo && <SesgoMacro sesgo={senal.sesgo} />}
      <ExplicacionSenal senal={senal} />

      {pendiente ? (
        <div className="flex flex-col gap-4 rounded-lg bg-muted/60 p-3 md:p-4">
          <ChecklistEjecucion marcados={marcados} onChange={setMarcados} />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button
              size="lg"
              className="hover:bg-primary-hover"
              disabled={!todosMarcados}
              aria-describedby="ayuda-ejecute"
              onClick={() => setDialogo('ejecute')}
            >
              Ejecuté
            </Button>
            <Button size="lg" variant="outline" onClick={() => setDialogo('ignore')}>
              Ignoré
            </Button>
            <p id="ayuda-ejecute" className="text-xs text-muted-foreground sm:ml-2">
              {todosMarcados
                ? 'Todo marcado. Registra la ejecución cuando la orden esté en tu broker.'
                : `Marca los 5 puntos para habilitar «Ejecuté» (${marcados.length} de 5).`}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 p-3 text-sm">
          <EstadoBadge estado={senal.estado} />
          <span className="text-muted-foreground tabular-nums">
            {detalle?.tipo === 'ejecutada'
              ? `Registraste la entrada a ${formatoNumero(detalle.precio, dec)}.${detalle.lejos ? ' Se registró como perdida por reapertura.' : ''}`
              : detalle?.tipo === 'ignorada'
                ? `Motivo: ${detalle.motivo}.`
                : (senal.motivo_rechazo ?? 'Esta señal ya no espera una decisión.')}
          </span>
        </div>
      )}

      <DialogoEjecute
        abierto={dialogo === 'ejecute'}
        onAbiertoChange={(v) => setDialogo(v ? 'ejecute' : null)}
        senal={senal}
        onGuardado={(precio, lejos) => {
          setDialogo(null)
          onEjecutada(precio, lejos)
        }}
      />
      <DialogoIgnore
        abierto={dialogo === 'ignore'}
        onAbiertoChange={(v) => setDialogo(v ? 'ignore' : null)}
        senal={senal}
        onGuardado={(motivo) => {
          setDialogo(null)
          onIgnorada(motivo)
        }}
      />
    </article>
  )
}
