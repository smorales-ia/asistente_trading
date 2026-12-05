import { ChartCandlestick } from 'lucide-react'
import { cn } from '@/lib/utils'

export function GraficoTradingView({ simbolo, className }: { simbolo: string; className?: string }) {
  const simboloCompleto = `OANDA:${simbolo}`
  return (
    <figure className={cn('flex flex-col gap-2', className)}>
      <div
        role="img"
        aria-label={`Gráfico diario de ${simboloCompleto}`}
        className="flex min-h-64 flex-1 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-input bg-card p-6 text-center"
      >
        <ChartCandlestick className="size-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">Gráfico de TradingView · {simboloCompleto}</p>
        <p className="text-xs text-muted-foreground">Temporalidad diaria</p>
      </div>
      <figcaption className="text-right text-xs text-muted-foreground">Gráfico de TradingView</figcaption>
    </figure>
  )
}
