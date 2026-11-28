import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-17 · C18 (y los greps de C16 y C17 sobre los archivos de las dos páginas). `servidor.ts` de RF-15 se simula con
// `vi.mock`: `crearClienteServidor` devuelve el doble (o lanza) y `exigirSesion` resuelve un usuario sin redirigir.
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('../../../lib/supabase/servidor.ts', () => ({
  crearClienteServidor: (...a: unknown[]) => estado.crear(...a),
  exigirSesion: vi.fn(async () => ({ id: '00000000-0000-4000-8000-0000000000aa' })),
}))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))

import PreregistroPage from './page.tsx'
import { renderToStaticMarkup } from 'react-dom/server'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ_APP = join(AQUI, '..', '..', '..')
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const FILA = {
  canonical_hash: 'f'.repeat(64), tag_git: 'prereg-2026-11-27', contenido_md: 'Texto de prueba del pre-registro',
  firmado_en: '2026-11-27T15:30:00Z', firmado_por: 'usuario-de-prueba', oos_corrido: false,
}
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

beforeEach(() => {
  estado.crear.mockReset()
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-17 · página Pre-registro', () => {
  it('C18 · la página Pre-registro lee con el cliente de la sesión', async () => {
    const tablas: string[] = []
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'order', 'limit', 'single', 'maybeSingle']) q[m] = () => q
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve({ data: FILA, error: null }).then(ok, ko)
    estado.crear.mockImplementation(() => ({ from: (t: string) => (tablas.push(t), q) }))
    const html = renderToStaticMarkup((await PreregistroPage()) as never)
    const t = dec(html)
    for (const x of ['Pre-registro', 'prereg-2026-11-27', 'usuario-de-prueba']) expect(t).toContain(x)
    expect(tablas).toContain('preregistros')

    // el cliente no se puede crear
    estado.crear.mockImplementation(() => {
      throw new Error('SUPABASE_URL no definida')
    })
    const malo = renderToStaticMarkup((await PreregistroPage()) as never)
    expect(malo).toContain('role="alert"')
    expect(dec(malo)).toContain(CANONICO)
    expect(malo).not.toContain('SUPABASE')
    expect(malo).not.toContain('Hash canónico')
  })

  it('C16 · la página nombra sus piezas y ningún archivo es «use client»', () => {
    const pre = readFileSync(join(AQUI, 'page.tsx'), 'utf8')
    for (const x of ['crearClienteServidor', 'cargarPreregistro', 'PreregistroVista']) expect(pre, x).toContain(x)
    const datos = readFileSync(join(RAIZ_APP, 'app', 'backtest', 'datos', 'page.tsx'), 'utf8')
    for (const x of ['crearClienteServidor', 'cargarManifiesto', 'DatosVista']) expect(datos, x).toContain(x)
    for (const a of ARCHIVOS) expect(readFileSync(a, 'utf8'), a).not.toMatch(/["']use client["']/)
  })

  it('C17 · sin escrituras, secretos ni infracciones de interfaz en los siete archivos', () => {
    const ui = new RegExp([['@radix', '-ui'].join(''), ['as', 'Child'].join('')].join('|'))
    for (const a of ARCHIVOS) {
      expect(readFileSync(a, 'utf8'), a).not.toMatch(ui)
      expect(readFileSync(a, 'utf8'), a).not.toMatch(/\.(rpc|insert|update|upsert|delete|upload|remove)\(|firmar_preregistro|SUPABASE_SECRET_KEY|service_role|#[0-9A-Fa-f]{3,8}\b/)
    }
  })
})

const ARCHIVOS = [
  join(RAIZ_APP, 'app', 'backtest', 'preregistro', 'page.tsx'),
  join(RAIZ_APP, 'app', 'backtest', 'datos', 'page.tsx'),
  join(RAIZ_APP, 'components', 'backtest', 'preregistro-vista.tsx'),
  join(RAIZ_APP, 'components', 'backtest', 'datos-vista.tsx'),
  join(RAIZ_APP, 'lib', 'backtest', 'preregistro.ts'),
  join(RAIZ_APP, 'lib', 'backtest', 'manifiesto.ts'),
  join(RAIZ_APP, 'lib', 'formato.ts'),
]
