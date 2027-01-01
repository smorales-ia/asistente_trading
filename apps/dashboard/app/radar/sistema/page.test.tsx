import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-35 · C14 y C15.
const estado = vi.hoisted(() => ({ exigir: vi.fn(), leer: vi.fn() }))
vi.mock('../../../lib/supabase/servidor.ts', () => ({
  RUTA_ENTRAR: '/entrar',
  crearClienteServidor: async () => ({}),
  exigirSesion: (...a: unknown[]) => estado.exigir(...a),
}))
vi.mock('../../../lib/radar/sistema.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  leerSistema: (...a: unknown[]) => estado.leer(...a),
}))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import Page from './page.tsx'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const pintar = async (): Promise<string> => renderToStaticMarkup((await (Page as unknown as () => Promise<unknown>)()) as never)

beforeEach(() => {
  estado.exigir.mockReset()
  estado.exigir.mockResolvedValue({ id: 'u' })
  estado.leer.mockReset()
  estado.leer.mockResolvedValue({ ok: true, datos: { alertas: [], jobs: [], fallidas: [], eventos: [], parametros: null } })
})

describe('RF-35 · página Sistema', () => {
  it('C14 · sin sesión va a /entrar; con sesión pinta Sistema', async () => {
    estado.exigir.mockRejectedValue(new Error('NEXT_REDIRECT:/entrar'))
    await expect(pintar()).rejects.toThrow('NEXT_REDIRECT:/entrar')
    expect(estado.leer).not.toHaveBeenCalled()
    estado.exigir.mockResolvedValue({ id: 'u' })
    const t = dec(await pintar())
    expect(t).toContain('Sistema')
    expect(t).toContain('Alertas de TradingView')
  })

  it('C15 · error de lectura con el mensaje canónico', async () => {
    estado.leer.mockResolvedValue({ ok: false })
    const html = await pintar()
    expect(html).toContain('role="alert"')
    expect(dec(html)).toContain(CANONICO)
    expect(html).not.toContain('Alertas de TradingView')
    expect(html).not.toContain('<table')
  })
})
