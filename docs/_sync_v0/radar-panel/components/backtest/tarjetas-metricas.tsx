import type { MetricasCorrida } from '@/lib/backtest'
import { formatoNumero, formatoPct, formatoR } from '@/lib/formato'
import { cn } from '@/lib/utils'

type Tarjeta = { etiqueta: string; valor: string; detalle?: string; tono?: 'positivo' | 'negativo' }

function tarjetas(m: MetricasCorrida): Tarjeta[] {
  return [
    { etiqueta: 'Profit factor', valor: m.profit_factor === null ? 'Sin pérdidas' : formatoNumero(m.profit_factor, 2) },
    {
      etiqueta: 'Retorno neto',
      valor: formatoPct(m.retorno_neto_pct, 1, { signo: true }),
      detalle: 'Con riesgo de 1 % por operación',
      tono: m.retorno_neto_pct >= 0 ? 'positivo' : 'negativo',
    },
    { etiqueta: 'Drawdown máximo', valor: formatoPct(-m.drawdown_max_pct, 1) },
    { etiqueta: 'Acierto', valor: formatoPct(m.acierto_pct, 1) },
    { etiqueta: 'Ratio promedio', valor: formatoNumero(m.ratio_promedio, 2), detalle: 'Ganadora media sobre perdedora media' },
    {
      etiqueta: 'Expectativa',
      valor: formatoR(m.expectativa_r, 2),
      detalle: 'Por operación, después de costos',
      tono: m.expectativa_r >= 0 ? 'positivo' : 'negativo',
    },
    { etiqueta: 't-stat', valor: formatoNumero(m.t_stat, 2), detalle: 'De la expectativa' },
    { etiqueta: 'Peor año', valor: formatoPct(m.peor_anio_pct, 1, { signo: true }), detalle: String(m.peor_anio) },
    {
      etiqueta: 'Mayor ganadora',
      valor: m.mayor_ganadora_pct === null ? '—' : formatoPct(m.mayor_ganadora_pct, 0),
      detalle: m.mayor_ganadora_pct === null ? 'Sin ganancia neta' : 'Del resultado neto',
    },
    { etiqueta: 'Racha perdedora', valor: `${m.racha_perdedora} seguidas`, detalle: 'La más larga' },
    { etiqueta: 'Costo promedio', valor: `${formatoNumero(m.costo_promedio_r, 3)}R`, detalle: 'Spread, comisión y deslizamiento' },
    { etiqueta: 'Días promedio', valor: `${formatoNumero(m.dias_promedio, 1)} días`, detalle: 'En posición' },
    { etiqueta: 'Saltadas por tamaño', valor: String(m.saltadas_tamano), detalle: 'Bajo el lote mínimo' },
    { etiqueta: 'Monte Carlo · DD P95', valor: formatoPct(-m.mc_dd_p95_pct, 1), detalle: '500 remuestreos' },
    { etiqueta: 'Monte Carlo · PF P5', valor: formatoNumero(m.mc_pf_p5, 2), detalle: '500 remuestreos' },
  ]
}

export function TarjetasMetricas({ metricas }: { metricas: MetricasCorrida }) {
  return (
    <section aria-labelledby="titulo-metricas" className="flex flex-col gap-2">
      <h2 id="titulo-metricas" className="text-base font-semibold">
        Métricas
      </h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tarjetas(metricas).map((t) => (
          <div key={t.etiqueta} className="flex flex-col gap-1 rounded-xl border bg-card p-3">
            <dt className="text-xs text-muted-foreground">{t.etiqueta}</dt>
            <dd
              className={cn(
                'text-lg font-semibold tabular-nums',
                t.tono === 'positivo' && 'text-senal-texto',
                t.tono === 'negativo' && 'text-sistema-texto',
              )}
            >
              {t.valor}
            </dd>
            {t.detalle && <dd className="text-xs text-muted-foreground">{t.detalle}</dd>}
          </div>
        ))}
      </dl>
    </section>
  )
}
