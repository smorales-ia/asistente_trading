'use client'

// Widget gratuito «Advanced Chart» de TradingView (Spec §4.4 · §7.2 «Widget»), en Señales (RF-32) y en Posiciones
// (RF-33): símbolo `<activos.broker>:<instrumento_vivo>` (Spec §4.6 INT-1 P1 y P6: el broker sale del activo, nunca fijo),
// hora de Chile y su atribución. El script es de TradingView y se carga en el navegador al montar; el widget no recibe
// ningún dato de la base fuera del símbolo.
import { useEffect, useRef } from 'react'

export const SCRIPT_WIDGET = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js'

/** Intervalo del widget según el timeframe de la combinación (RF-33 S9). */
const INTERVALOS: Readonly<Record<string, string>> = { '1d': 'D', '4h': '240' }

export interface ConfiguracionGrafico {
  autosize: boolean
  symbol: string
  interval: string
  timezone: string
  theme: string
  style: string
  locale: string
  allow_symbol_change: boolean
  calendar: boolean
  support_host: string
}

/** Configuración del widget para un símbolo, su broker y un timeframe (`1d` → `D`, `4h` → `240`; sin timeframe, diario). */
export function configGrafico(simbolo: string, broker: string, timeframe?: string | null): ConfiguracionGrafico {
  return {
    autosize: true,
    symbol: `${broker}:${simbolo}`,
    interval: (timeframe ? INTERVALOS[timeframe] : undefined) ?? 'D',
    timezone: 'America/Santiago',
    theme: 'light',
    style: '1',
    locale: 'es',
    allow_symbol_change: false,
    calendar: false,
    support_host: 'https://www.tradingview.com',
  }
}

/** Configuración del gráfico de Señales (gráfico diario, RF-32). */
export function configuracionGrafico(simbolo: string, broker: string): ConfiguracionGrafico {
  return configGrafico(simbolo, broker, '1d')
}

export function GraficoTradingView({ simbolo, broker, timeframe }: { simbolo: string; broker: string; timeframe?: string | null }) {
  const contenedor = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const destino = contenedor.current
    if (!destino) return
    const script = document.createElement('script')
    script.src = SCRIPT_WIDGET
    script.type = 'text/javascript'
    script.async = true
    script.innerHTML = JSON.stringify(configGrafico(simbolo, broker, timeframe))
    destino.appendChild(script)
    return () => {
      destino.replaceChildren()
    }
  }, [simbolo, broker, timeframe])
  return (
    <div className="tradingview-widget-container flex flex-col gap-1">
      <div ref={contenedor} className="tradingview-widget-container__widget h-80 w-full" />
      <div className="tradingview-widget-copyright text-xs text-neutral-600">
        <a href="https://www.tradingview.com/" rel="noopener nofollow" target="_blank" className="inline-flex min-h-11 items-center hover:underline">
          Gráfico de TradingView
        </a>
      </div>
    </div>
  )
}
