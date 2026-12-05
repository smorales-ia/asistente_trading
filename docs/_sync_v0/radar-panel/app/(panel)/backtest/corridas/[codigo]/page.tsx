import { notFound } from 'next/navigation'
import { CurvaBacktest } from '@/components/backtest/curva-backtest'
import { EncabezadoCorrida } from '@/components/backtest/encabezado-corrida'
import { TablaCriterios } from '@/components/backtest/tabla-criterios'
import { TablaOperaciones } from '@/components/backtest/tabla-operaciones'
import { TarjetasMetricas } from '@/components/backtest/tarjetas-metricas'
import { PERIODOS, obtenerCorrida } from '@/lib/backtest'

type Props = { params: Promise<{ codigo: string }> }

export async function generateMetadata({ params }: Props) {
  const { codigo } = await params
  return { title: `${decodeURIComponent(codigo)} · Corridas · Radar de Oportunidades` }
}

export default async function DetalleCorridaPage({ params }: Props) {
  const { codigo } = await params
  const corrida = obtenerCorrida(decodeURIComponent(codigo))
  if (!corrida) notFound()

  const desde =
    corrida.activo === 'BTC' && corrida.periodo !== 'prueba' ? '2014-01-02T12:00:00Z' : `${PERIODOS[corrida.periodo].desde}T12:00:00Z`

  return (
    <section aria-labelledby="titulo-corrida" className="flex flex-col gap-6">
      <EncabezadoCorrida corrida={corrida} />
      <TarjetasMetricas metricas={corrida.metricas} />
      <CurvaBacktest operaciones={corrida.operaciones} desde={desde} />
      <TablaCriterios criterios={corrida.criterios} />
      <TablaOperaciones operaciones={corrida.operaciones} />
    </section>
  )
}
