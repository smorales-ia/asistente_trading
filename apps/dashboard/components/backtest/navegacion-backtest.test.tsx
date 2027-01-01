import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { NavegacionBacktest } from './navegacion-backtest.tsx'

// Tanda 152 · RF-32 · C13 (Spec §4.6 INT-1 P5): enlace a la otra consola, fuera del menú.
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const enlaces = (h: string): string[] => h.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? []
const href = (a: string): string => /href="([^"]*)"/.exec(a)?.[1] ?? ''

describe('Tanda 152 · RF-32 · navegación del backtest', () => {
  it('RF-32 · C13 · el backtest enlaza al Dashboard del Radar', () => {
    const html = renderToStaticMarkup(createElement(NavegacionBacktest as never))
    const nav = /<nav\b[^>]*aria-label="Consola de Backtest"[^>]*>[\s\S]*?<\/nav>/.exec(html)?.[0] ?? ''
    expect(enlaces(nav).map(href)).toEqual(['/backtest', '/backtest/combinaciones', '/backtest/preregistro', '/backtest/datos'])
    const fuera = enlaces(html.replace(nav, ''))
    expect(fuera.map(href)).toEqual(['/radar'])
    expect(dec(fuera[0]!)).toBe('Dashboard del Radar')
  })
})
