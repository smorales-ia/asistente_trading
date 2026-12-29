import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

// RF-32 · C12 y RF-33 · C19, C20: un solo componente. Contrato: `GraficoTradingView({ simbolo, timeframe? })`,
// `configuracionGrafico(simbolo)` (RF-32) y `configGrafico(simbolo, timeframe)` (RF-33).
vi.mock('../../lib/supabase/servidor.ts', () => ({ crearClienteServidor: async () => ({}), exigirSesion: async () => ({}) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import * as modulo from './grafico-tradingview.tsx'
import { VistaTarjetaSenal } from './tarjeta-senal.tsx'

const mod = modulo as unknown as Record<string, (...a: unknown[]) => Record<string, unknown>>
const GraficoTradingView = mod['GraficoTradingView'] as unknown
const AQUI = dirname(fileURLToPath(import.meta.url))
const SCRIPT = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js'
const pintar = (props: Record<string, unknown>): string => renderToStaticMarkup(createElement(GraficoTradingView as never, props as never))

function atribucion(html: string): void {
  const a = /<a\b[^>]*href="https:\/\/www\.tradingview\.com\/[^"]*"[^>]*>([\s\S]*?)<\/a>/.exec(html)
  expect(a).not.toBeNull()
  expect(a![1]!.replace(/<[^>]*>/g, '')).toContain('TradingView')
}

describe('RF-32 · gráfico en Señales', () => {
  it('C12 · Advanced Chart con OANDA y atribución', () => {
    expect(mod['configuracionGrafico']!('XAUUSD')).toMatchObject({ symbol: 'OANDA:XAUUSD', locale: 'es', timezone: 'America/Santiago' })
    const html = pintar({ simbolo: 'XAUUSD' })
    atribucion(html)
    expect(html).toContain('href="https://www.tradingview.com/"')
    expect(/<a\b[^>]*tradingview\.com[^>]*>/.exec(html)![0]).toMatch(/rel="[^"]*noopener/)
    expect(html).toContain('Gráfico de TradingView')
    expect(readFileSync(join(AQUI, 'grafico-tradingview.tsx'), 'utf8')).toContain(SCRIPT)

    const senal = {
      id: '00000000-0000-4000-8000-000000000001', activo_id: 'ndx', lado: 'largo', estado: 'nueva', entrada: 10, stop: 9,
      objetivo: 12, pasos: 1, riesgo_real_pct: 1, vence_en: '2026-03-04T22:00:00Z', creado_en: '2026-03-03T22:01:00Z',
      validaciones: [], explicacion: null, llm_rechazado: false,
    }
    const tarjeta = renderToStaticMarkup(createElement(VistaTarjetaSenal as never, {
      senal, activo: { id: 'ndx', nombre: 'Nasdaq 100', paso: 1, instrumento_vivo: null }, enVuelo: null, estado: { estado: 'inicial' },
    } as never))
    expect(tarjeta).toContain('NASDAQ 100')
    expect(tarjeta).not.toContain('tradingview.com')
    expect(tarjeta).not.toContain('tradingview-widget-container')
  })
})

describe('RF-33 · gráfico en Posiciones', () => {
  it('C19 · símbolo OANDA y zona de Chile', () => {
    expect(mod['configGrafico']!('XAUUSD', '1d')).toMatchObject({ symbol: 'OANDA:XAUUSD', interval: 'D', timezone: 'America/Santiago', locale: 'es' })
    expect(mod['configGrafico']!('BTCUSD', '4h')).toMatchObject({ symbol: 'OANDA:BTCUSD', interval: '240' })
  })

  it('C20 · widget con atribución', () => {
    const html = pintar({ simbolo: 'XAUUSD', timeframe: '1d' })
    expect(html).toMatch(/class="[^"]*tradingview-widget-container/)
    atribucion(html)
    expect(readFileSync(join(AQUI, 'grafico-tradingview.tsx'), 'utf8')).toContain(SCRIPT)
  })
})
