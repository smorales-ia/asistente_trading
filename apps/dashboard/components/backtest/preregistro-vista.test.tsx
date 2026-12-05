import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { PreregistroVista } from './preregistro-vista.tsx'
import { renderToStaticMarkup } from 'react-dom/server'

// RF-17 · C4 a C9 (Pre-registro). Contrato: `PreregistroVista({ resultado })` recibe el resultado de `cargarPreregistro`
// (`{ estado: 'ok', preregistro } | { estado: 'vacio' } | { estado: 'error' }`); sin estado ni eventos.
const AQUI = dirname(fileURLToPath(import.meta.url))
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const HASH = /canonical_hash:\s*([0-9a-f]{64})/.exec(readFileSync(join(AQUI, '..', '..', '..', '..', 'packages', 'backtest', 'config', 'prereg.md'), 'utf8'))![1]!
const FILA = {
  canonical_hash: HASH, tag_git: 'prereg-2026-11-27', contenido_md: 'Texto de prueba del pre-registro',
  firmado_en: '2026-11-27T15:30:00Z', firmado_por: 'usuario-de-prueba', oos_corrido: false,
}
const vista = (resultado: Record<string, unknown>): string => renderToStaticMarkup(createElement(PreregistroVista as never, { resultado } as never))
const ok = (extra: Record<string, unknown> = {}): string => vista({ estado: 'ok', preregistro: { ...FILA, ...extra } })
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

describe('RF-17 · vista Pre-registro', () => {
  it('C4 · muestra hash, tag, fecha, quién mergeó y el texto', () => {
    const t = dec(ok())
    for (const x of ['Pre-registro', 'Hash canónico', 'Tag de git', 'Fecha de firma', 'Firmado por', 'Fuera de muestra', HASH, 'prereg-2026-11-27', 'usuario-de-prueba', '27-11-2026', '12:30', 'hora de Chile', 'Aún no se corre', 'Texto de prueba del pre-registro']) {
      expect(t).toContain(x)
    }
    expect(HASH).toHaveLength(64)
  })

  it('C5 · fuera de muestra ya corrido', () => {
    const t = dec(ok({ oos_corrido: true }))
    expect(t).toContain('Ya se corrió')
    expect(t).not.toContain('Aún no se corre')
  })

  it('C6 · pre-registro todavía sin firmar', () => {
    const html = ok({ firmado_en: null, firmado_por: null, tag_git: null })
    const t = dec(html)
    expect(t).toContain('Sin firmar')
    expect(t).toContain(HASH)
    expect(t).toContain('Texto de prueba del pre-registro')
    expect((t.match(/—/g) ?? []).length).toBeGreaterThanOrEqual(2)
    for (const x of ['hora de Chile', 'null', 'undefined']) expect(html).not.toContain(x)
  })

  it('C7 · el texto del pre-registro se muestra escapado', () => {
    const html = ok({ contenido_md: '## Reglas\n<script>alert(1)</script>' })
    expect(html).toContain('## Reglas')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).not.toContain('<script>')
    expect(/<pre[^>]*>[\s\S]*## Reglas/.test(html)).toBe(true)
    expect(readFileSync(join(AQUI, 'preregistro-vista.tsx'), 'utf8')).not.toContain('dangerouslySetInnerHTML')
  })

  it('C8 · sin pre-registro y error con el mensaje canónico', () => {
    const a = vista({ estado: 'vacio' })
    expect(dec(a)).toContain('Todavía no hay un pre-registro vigente.')
    expect(a).not.toContain('Hash canónico')
    const b = vista({ estado: 'error' })
    expect(b).toContain('role="alert"')
    expect(dec(b)).toContain(CANONICO)
    expect(b).not.toContain('Hash canónico')
  })

  it('C9 · Pre-registro sin botones ni formularios', () => {
    const estados = [
      ok(), ok({ oos_corrido: true }), ok({ firmado_en: null, firmado_por: null, tag_git: null }),
      vista({ estado: 'vacio' }), vista({ estado: 'error' }),
    ]
    for (const html of estados) for (const x of ['<button', '<form', '<input', 'Firmar']) expect(html).not.toContain(x)
  })
})
