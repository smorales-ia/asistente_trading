'use client'

import { useState } from 'react'
import { GraficoTradingView } from '@/components/grafico-tradingview'
import { AvisoGuardian } from './aviso-guardian'
import { DialogoCerre } from './dialogo-cerre'
import { DialogoMoverStop } from './dialogo-mover-stop'
import { EstadoVacioPosiciones } from './estado-vacio-posiciones'
import { TablaPosiciones } from './tabla-posiciones'
import { ordenarPosiciones, tieneAviso } from '@/lib/guardian'
import { ACTIVOS } from '@/lib/mock-data'
import type { Posicion } from '@/lib/types'

function simboloDe(activo: string) {
  return ACTIVOS.find((a) => a.activo === activo)?.simbolo_oanda ?? 'XAUUSD'
}

export function VistaPosiciones({ posicionesIniciales }: { posicionesIniciales: Posicion[] }) {
  const [posiciones, setPosiciones] = useState(() => ordenarPosiciones(posicionesIniciales))
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(posiciones[0]?.id ?? null)
  const [cerrando, setCerrando] = useState<Posicion | null>(null)
  const [moviendo, setMoviendo] = useState<Posicion | null>(null)

  if (posiciones.length === 0) return <EstadoVacioPosiciones />

  const seleccionada = posiciones.find((p) => p.id === seleccionadaId) ?? posiciones[0]
  const conAviso = posiciones.filter(tieneAviso)

  function cerrar(id: string) {
    const restantes = posiciones.filter((p) => p.id !== id)
    setPosiciones(restantes)
    if (seleccionadaId === id) setSeleccionadaId(restantes[0]?.id ?? null)
    setCerrando(null)
  }

  function moverStop(id: string, nuevoStop: number) {
    setPosiciones((lista) => lista.map((p) => (p.id === id ? { ...p, stop_actual: nuevoStop } : p)))
    setMoviendo(null)
  }

  return (
    <div className="flex flex-col gap-5">
      {conAviso.map((p) => (
        <AvisoGuardian key={p.id} posicion={p} onCerre={() => setCerrando(p)} />
      ))}

      <section aria-labelledby="titulo-abiertas" className="flex flex-col gap-2">
        <h2 id="titulo-abiertas" className="text-base font-semibold">
          Abiertas <span className="font-normal text-muted-foreground tabular-nums">({posiciones.length})</span>
        </h2>
        <TablaPosiciones
          posiciones={posiciones}
          seleccionadaId={seleccionada.id}
          onSeleccionar={setSeleccionadaId}
          onCerre={setCerrando}
          onMoverStop={setMoviendo}
        />
      </section>

      <section aria-labelledby="titulo-grafico" className="flex flex-col gap-2">
        <h2 id="titulo-grafico" className="text-base font-semibold">
          {seleccionada.activo} · {seleccionada.lado}
        </h2>
        <GraficoTradingView simbolo={simboloDe(seleccionada.activo)} />
      </section>

      <DialogoCerre posicion={cerrando} onAbiertoChange={(v) => !v && setCerrando(null)} onGuardado={cerrar} />
      <DialogoMoverStop
        posicion={moviendo}
        onAbiertoChange={(v) => !v && setMoviendo(null)}
        onGuardado={moverStop}
      />
    </div>
  )
}
