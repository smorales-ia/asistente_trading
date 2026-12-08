import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { DatosVista } from './datos-vista.tsx'
import { renderToStaticMarkup } from 'react-dom/server'

// RF-17 · C13, C14 y C9 (Datos). Contrato: `DatosVista({ resultado })` recibe el resultado de `cargarManifiesto`
// (`{ estado: 'ok', entradas } | { estado: 'vacio' } | { estado: 'error' }`); sin estado ni eventos.
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const HASH = 'c'.repeat(64)
const ENTRADAS = [
  { path: 'data/raw/yahoo/GSPC/1d/2024-01.json', source_url: 'https://ejemplo.invalid/a', downloaded_at_utc: '2026-11-26T20:00:00Z', rows: 21, first_ts: '2024-01-02T00:00:00Z', last_ts: '2024-01-31T00:00:00Z', sha256: HASH },
  { path: 'data/raw/yahoo/GSPC/1d/2024-02.json', source_url: 'https://ejemplo.invalid/b', downloaded_at_utc: '2026-11-26T20:01:00Z', rows: 1234, first_ts: '2024-02-01T00:00:00Z', last_ts: '2024-02-29T00:00:00Z', sha256: HASH },
]
const vista = (resultado: Record<string, unknown>): string => renderToStaticMarkup(createElement(DatosVista as never, { resultado } as never))
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const filasDe = (html: string): string[][] => [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => [...m[1]!.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => dec(c[1]!)))

describe('RF-17 · vista Datos', () => {
  it('C13 · tabla del manifiesto', () => {
    const html = vista({ estado: 'ok', entradas: ENTRADAS })
    expect(dec(html)).toContain('Datos')
    expect(html).toContain('<table')
    const filas = filasDe(html)
    expect(filas[0]).toEqual(['Archivo', 'Fuente', 'Filas', 'Primer timestamp (UTC)', 'Último timestamp (UTC)', 'sha256', 'Descargado el (hora de Chile)'])
    expect(filas).toHaveLength(3)
    const a = filas[1]!
    expect(a.slice(0, 6)).toEqual(['data/raw/yahoo/GSPC/1d/2024-01.json', 'https://ejemplo.invalid/a', '21', '2024-01-02T00:00:00Z', '2024-01-31T00:00:00Z', HASH])
    expect(a[6]).toContain('26-11-2026')
    expect(a[6]).toContain('17:00')
    expect(filas[2]![2]).toBe('1.234')
  })

  it('C14 · sin datos y error con el mensaje canónico', () => {
    const a = vista({ estado: 'vacio' })
    expect(dec(a)).toContain('Todavía no hay datos descargados.')
    expect(a).not.toContain('<table')
    const b = vista({ estado: 'error' })
    expect(b).toContain('role="alert"')
    expect(dec(b)).toContain(CANONICO)
    expect(b).not.toContain('<table')
  })

  it('C9 · Datos sin botones ni formularios', () => {
    for (const html of [vista({ estado: 'ok', entradas: ENTRADAS }), vista({ estado: 'vacio' }), vista({ estado: 'error' })]) {
      for (const x of ['<button', '<form', '<input', 'Firmar']) expect(html).not.toContain(x)
    }
  })
})
