import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-32 · C4 y C21. Contratos: `export default async function Page()`; `cargarSenales(cliente, ahora: Date)` devuelve
// `{ activas, historial, activos }` (activos = objeto por id); `SenalesEnVivo({ url, clave, activas, historial, activos })`.
const estado = vi.hoisted(() => ({ crear: vi.fn(), cargar: vi.fn(), props: [] as Record<string, unknown>[] }))
vi.mock('../../lib/supabase/servidor.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  crearClienteServidor: (...a: unknown[]) => estado.crear(...a),
  exigirSesion: async () => ({ id: 'u' }),
}))
vi.mock('../../lib/radar/senales.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  cargarSenales: (...a: unknown[]) => estado.cargar(...a),
}))
vi.mock('../../components/radar/senales-en-vivo.tsx', async (original) => {
  const real = await original<Record<string, unknown>>()
  return {
    ...real,
    SenalesEnVivo: (p: Record<string, unknown>) => {
      estado.props.push(p)
      return createElement(real['SenalesEnVivo'] as FunctionComponent<Record<string, unknown>>, p)
    },
  }
})
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({}), createBrowserClient: () => ({}) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
}))

import Page from './page.tsx'

const AQUI = dirname(fileURLToPath(import.meta.url))
const APP = join(AQUI, '..', '..')
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const pintar = async (): Promise<string> => renderToStaticMarkup((await (Page as unknown as () => Promise<unknown>)()) as never)

const SENAL_A = {
  id: '00000000-0000-4000-8000-000000000001', activo_id: 'xauusd', lado: 'largo', estado: 'nueva', entrada: 4088.5,
  stop: 4021, objetivo: 4223.5, pasos: 6, riesgo_real_pct: 0.95, vence_en: '2026-03-04T22:00:00Z',
  creado_en: '2026-03-03T22:01:00Z', validaciones: [{ regla: 'mismo_activo', resultado: 'ok' }], explicacion: null,
  llm_rechazado: false, motivo_rechazo: null,
}
const ACTIVOS = { xauusd: { id: 'xauusd', nombre: 'Oro (XAU/USD)', paso: 0.1, instrumento_vivo: 'XAUUSD' } }

beforeEach(() => {
  estado.props.length = 0
  estado.crear.mockReset()
  estado.crear.mockResolvedValue({})
  estado.cargar.mockReset()
  estado.cargar.mockResolvedValue({ activas: [SENAL_A], historial: [], activos: ACTIVOS })
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-32 · página /radar', () => {
  it('C4 · /radar lee con la sesión y muestra el canónico si falla', async () => {
    const html = await pintar()
    expect(dec(html)).toContain('🟢 SEÑAL · ORO (XAU/USD) · largo')
    expect(estado.cargar).toHaveBeenCalledTimes(1)
    expect(estado.props.at(-1)).toMatchObject({ url: 'https://ejemplo.invalid', clave: 'clave-publica-de-prueba' })
    expect(html).not.toContain('SUPABASE')

    estado.cargar.mockRejectedValue(new Error('error interno SUPABASE'))
    const b = await pintar()
    estado.cargar.mockResolvedValue({ activas: [SENAL_A], historial: [], activos: ACTIVOS })
    estado.crear.mockRejectedValue(new Error('error SUPABASE'))
    const c = await pintar()
    for (const h of [b, c]) {
      expect(h).toContain('role="alert"')
      expect(dec(h)).toContain(CANONICO)
      expect(h).not.toContain('SEÑAL')
      expect(h).not.toContain('SUPABASE')
      expect(dec(h)).not.toMatch(/\berror\b/)
    }
  })

  it('C21 · sin Radix, sin escrituras directas, sin secretos', () => {
    const archivos = [
      'app/radar/layout.tsx', 'app/radar/page.tsx', 'app/radar/acciones.ts', 'components/radar/navegacion-radar.tsx',
      'components/radar/senales-en-vivo.tsx', 'components/radar/tarjeta-senal.tsx', 'components/radar/grafico-tradingview.tsx',
      'lib/radar/senales.ts', 'lib/supabase/navegador.ts', 'lib/supabase/servidor.ts', 'lib/formato.ts',
    ]
    const prohibido = new RegExp([['@radix', '-ui'].join(''), ['as', 'Child'].join(''), '#[0-9A-Fa-f]{3,8}\\b', ['SUPABASE_SECRET', '_KEY'].join(''), ['service', '_role'].join('')].join('|'))
    for (const a of archivos) {
      expect(existsSync(join(APP, a)), a).toBe(true)
      const fuente = readFileSync(join(APP, a), 'utf8')
      expect(fuente, a).not.toMatch(prohibido)
      expect(fuente, a).not.toMatch(/\.(update|insert|upsert|delete)\(/)
      const rpcs = [...fuente.matchAll(/\.rpc\(\s*(['"]?)([\w]*)/g)].map((m) => m[2])
      if (a === 'app/radar/acciones.ts') {
        expect(rpcs.length).toBeGreaterThan(0)
        expect(new Set(rpcs)).toEqual(new Set(['decidir_senal']))
      } else expect(rpcs, a).toEqual([])
    }
    for (const a of ['app/radar/page.tsx', 'app/radar/layout.tsx', 'components/radar/navegacion-radar.tsx']) {
      expect(readFileSync(join(APP, a), 'utf8'), a).not.toMatch(/['"]use client['"]/)
    }
  })
})
