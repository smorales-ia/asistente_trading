import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-32 · C1 y C2. Contrato: `export default async function Layout({ children })`.
const estado = vi.hoisted(() => ({ crear: vi.fn(), exigir: vi.fn() }))
vi.mock('../../lib/supabase/servidor.ts', () => ({
  RUTA_ENTRAR: '/entrar',
  crearClienteServidor: (...a: unknown[]) => estado.crear(...a),
  exigirSesion: (...a: unknown[]) => estado.exigir(...a),
}))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/radar',
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
}))

import Layout from './layout.tsx'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const CLIENTE = { auth: {} }
const pintar = async (): Promise<string> =>
  renderToStaticMarkup((await (Layout as unknown as (p: unknown) => Promise<unknown>)({ children: createElement('p', null, 'hijo') })) as never)

beforeEach(() => {
  estado.crear.mockReset()
  estado.crear.mockResolvedValue(CLIENTE)
  estado.exigir.mockReset()
  estado.exigir.mockResolvedValue({ id: 'u' })
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-32 · layout del radar', () => {
  it('C1 · /radar exige sesión', async () => {
    const html = await pintar()
    expect(estado.exigir).toHaveBeenCalledTimes(1)
    expect(estado.exigir).toHaveBeenCalledWith(CLIENTE)
    expect(html).toContain('<nav')
    expect(html).toContain('<p>hijo</p>')

    estado.exigir.mockClear()
    estado.crear.mockRejectedValue(new Error('sin configuración'))
    const error = await pintar()
    expect(error).toContain('role="alert"')
    expect(dec(error)).toContain(CANONICO)
    expect(error).not.toContain('hijo')
    expect(estado.exigir).not.toHaveBeenCalled()

    estado.crear.mockResolvedValue(CLIENTE)
    estado.exigir.mockRejectedValue(new Error('NEXT_REDIRECT:/entrar'))
    await expect(pintar()).rejects.toThrow('NEXT_REDIRECT:/entrar')
  })

  it('C2 · menú con las seis pantallas del radar', async () => {
    const html = await pintar()
    const nav = /<nav[^>]*aria-label="Dashboard del Radar"[^>]*>([\s\S]*?)<\/nav>/.exec(html)
    expect(nav).not.toBeNull()
    const enlaces = [...nav![1]!.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], dec(m[2]!)])
    expect(enlaces).toEqual([
      ['/radar', 'Señales'],
      ['/radar/posiciones', 'Posiciones'],
      ['/radar/journal', 'Journal'],
      ['/radar/metricas', 'Métricas'],
      ['/radar/sistema', 'Sistema'],
      ['/radar/parametros', 'Parámetros'],
    ])
  })
})
