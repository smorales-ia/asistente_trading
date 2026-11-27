'use client'

import { useState } from 'react'
import { listarRevisiones, type DatosSistema } from '@/lib/sistema'
import { AlertasTradingView } from './alertas-tradingview'
import { CalendarioMacro } from './calendario-macro'
import { EncabezadoSistema } from './encabezado-sistema'
import { NotificacionesFallidas } from './notificaciones-fallidas'
import { ParametrosVigentes } from './parametros-vigentes'
import { TrabajosHoy } from './trabajos-hoy'

export function VistaSistema({ datos }: { datos: DatosSistema }) {
  const [notificaciones, setNotificaciones] = useState(datos.notificaciones)
  const revisiones = listarRevisiones({ ...datos, notificaciones })

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoSistema revisiones={revisiones} />
      <AlertasTradingView alertas={datos.alertas} />
      <div className="grid gap-6 lg:grid-cols-2">
        <TrabajosHoy trabajos={datos.trabajos} />
        <NotificacionesFallidas
          notificaciones={notificaciones}
          onReintentada={(id) => setNotificaciones((actuales) => actuales.filter((n) => n.id !== id))}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <CalendarioMacro eventos={datos.calendario} />
        <ParametrosVigentes parametros={datos.parametros} />
      </div>
    </div>
  )
}
