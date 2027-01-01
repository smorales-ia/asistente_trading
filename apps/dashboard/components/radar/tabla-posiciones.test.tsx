import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

// Tanda 152 · RF-32 · C10: Posiciones pasa el broker de cada fila al gráfico.
const grafico = vi.hoisted(() => ({ props: [] as Record<string, unknown>[] }))
vi.mock('./grafico-tradingview.tsx', () => ({
  GraficoTradingView: (p: Record<string, unknown>) => {
    grafico.props.push(p)
    return null
  },
}))
vi.mock('../../lib/supabase/servidor.ts', () => ({ crearClienteServidor: async () => ({}), exigirSesion: async () => ({}) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import { TablaPosiciones } from './tabla-posiciones.tsx'

const fila = {
  posicion_id: '11111111-1111-4111-8111-111111111111', activo_id: 'btcusdt', activo_nombre: 'Prueba', instrumento_vivo: 'BTCUSDT',
  broker: 'BINANCE', timeframe: '4h', lado: 'largo', estado: 'abierta', entrada_real: 5000, stop_actual: 4900, objetivo: 5300,
  pasos: 1, abierta_en: '2026-03-02T22:00:00Z', dias: 1, riesgo_usd: 0, riesgo_pct: 0, nocional_usd: 0, margen_usd: 0,
  ultima_regla: null, ultima_accion: null, ultimo_dia: null, r_flotante: null, financiacion_r: null,
}
const total = { posiciones_abiertas: 1, riesgo_abierto_pct: 0.5, limite_pct: 3 }
const pintar = (posiciones: unknown[]): string =>
  renderToStaticMarkup(createElement(TablaPosiciones as never, { posiciones, total } as never))

describe('Tanda 152 · RF-32 · gráfico en Posiciones', () => {
  it('RF-32 · C10 · Posiciones pasa el broker al gráfico', () => {
    grafico.props.length = 0
    pintar([fila])
    expect(grafico.props).toHaveLength(1)
    expect(grafico.props[0]).toMatchObject({ simbolo: 'BTCUSDT', broker: 'BINANCE', timeframe: '4h' })
    grafico.props.length = 0
    const html = pintar([{ ...fila, broker: null }])
    expect(html).toContain('Prueba')
    expect(grafico.props).toEqual([])
  })
})
