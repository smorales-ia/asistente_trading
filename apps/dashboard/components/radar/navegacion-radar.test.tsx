import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { NavegacionRadar } from './navegacion-radar.tsx'

// Tanda 152 · RF-32 · C12 (Spec §4.6 INT-1 P5): enlace a la otra consola, fuera del menú.
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const enlaces = (h: string): string[] => h.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? []
const href = (a: string): string => /href="([^"]*)"/.exec(a)?.[1] ?? ''

describe('Tanda 152 · RF-32 · navegación del radar', () => {
  it('RF-32 · C12 · el radar enlaza a la Consola de Backtest', () => {
    const html = renderToStaticMarkup(createElement(NavegacionRadar as never))
    const nav = /<nav\b[^>]*aria-label="Dashboard del Radar"[^>]*>[\s\S]*?<\/nav>/.exec(html)?.[0] ?? ''
    expect(enlaces(nav).map(href)).toEqual(['/radar', '/radar/posiciones', '/radar/journal', '/radar/metricas', '/radar/sistema', '/radar/parametros'])
    const fuera = enlaces(html.replace(nav, ''))
    expect(fuera.map(href)).toEqual(['/backtest'])
    expect(dec(fuera[0]!)).toBe('Consola de Backtest')
    expect(/class="([^"]*)"/.exec(fuera[0]!)?.[1]?.split(/\s+/)).toContain('min-h-11')
  })
})
