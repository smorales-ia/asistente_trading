import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-36 · C14 a C16.
const estado = vi.hoisted(() => ({ crear: vi.fn(), exigir: vi.fn() }))
vi.mock('../../../lib/supabase/servidor.ts', () => ({
  RUTA_ENTRAR: '/entrar',
  crearClienteServidor: (...a: unknown[]) => estado.crear(...a),
  exigirSesion: (...a: unknown[]) => estado.exigir(...a),
}))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import Page from './page.tsx'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const ent = (s: string): string => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const dec = (s: string): string => ent(s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
const pintar = async (): Promise<string> => renderToStaticMarkup((await (Page as unknown as () => Promise<unknown>)()) as never)
const FILA = { version: 4, contenido: { riesgo: { base_pct: 1 } }, motivo: 'Versión de prueba', emergencia: false, creado_en: '2026-11-27T15:30:00Z' }
const textarea = (h: string): string => ent(/<textarea\b[^>]*name="contenido"[^>]*>([\s\S]*?)<\/textarea>/.exec(h)?.[1] ?? '')
const from = vi.fn()
function sirve(resp: unknown): void {
  from.mockReset()
  from.mockImplementation(() => {
    const q: Record<string, unknown> = {}
    q['select'] = q['eq'] = () => q
    q['maybeSingle'] = async () => resp
    return q
  })
  estado.crear.mockResolvedValue({ from })
}

beforeEach(() => {
  estado.crear.mockReset()
  estado.exigir.mockReset()
  estado.exigir.mockResolvedValue({ id: 'u' })
  sirve({ data: FILA, error: null })
})

describe('RF-36 · página Parámetros', () => {
  it('C14 · sin sesión va a /entrar', async () => {
    estado.exigir.mockRejectedValue(new Error('NEXT_REDIRECT:/entrar'))
    await expect(pintar()).rejects.toThrow('NEXT_REDIRECT:/entrar')
    expect(from).not.toHaveBeenCalled()
  })

  it('C15 · muestra la vigente y el formulario', async () => {
    const html = await pintar()
    const t = dec(html)
    for (const x of ['Parámetros', 'Versión 4', '27-11-2026 12:30 (hora de Chile)', 'Versión de prueba']) expect(t).toContain(x)
    expect(textarea(html)).toBe(JSON.stringify(FILA.contenido, null, 2))
    expect(html).toMatch(/<input\b[^>]*name="motivo"/)
    expect(/<input\b[^>]*name="emergencia"[^>]*>/.exec(html)?.[0] ?? '').toContain('type="checkbox"')
    expect((html.match(/<button\b[\s\S]*?<\/button>/g) ?? []).map(dec)).toContain('Publicar versión')
  })

  it('C16 · sin vigente y camino de error', async () => {
    sirve({ data: null, error: null })
    const b = await pintar()
    expect(dec(b)).toContain('Todavía no hay parámetros vigentes.')
    expect(textarea(b)).toBe('{}')
    sirve({ data: null, error: { message: 'x' } })
    const c = await pintar()
    estado.crear.mockRejectedValue(new Error('x'))
    const d = await pintar()
    for (const h of [c, d]) {
      expect(h).toContain('role="alert"')
      expect(dec(h)).toContain(CANONICO)
      expect(h).not.toContain('Publicar versión')
    }
  })
})
