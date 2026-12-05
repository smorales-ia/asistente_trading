import { VistaCorridas } from '@/components/backtest/vista-corridas'
import { HASH_PARAMETROS_VIGENTE, listarCorridas } from '@/lib/backtest'

export const metadata = { title: 'Corridas · Radar de Oportunidades' }

export default function CorridasPage() {
  return (
    <section aria-labelledby="titulo-corridas" className="flex flex-col gap-4">
      <VistaCorridas corridas={listarCorridas()} hashVigente={HASH_PARAMETROS_VIGENTE} />
    </section>
  )
}
