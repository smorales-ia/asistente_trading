import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

// RF-32 · C20 (navegador). Contrato: `crearClienteNavegador(url, clave)`.
const estado = vi.hoisted(() => ({ crear: vi.fn(() => ({})) }))
vi.mock('@supabase/ssr', () => ({ createBrowserClient: estado.crear, createServerClient: () => ({}) }))

import { crearClienteNavegador } from './navegador.ts'

const AQUI = dirname(fileURLToPath(import.meta.url))

describe('RF-32 · cliente de navegador', () => {
  it('C20 · cliente de navegador con la publishable', () => {
    crearClienteNavegador('https://ejemplo.invalid', 'clave-publica-de-prueba')
    expect(estado.crear).toHaveBeenCalledTimes(1)
    expect(estado.crear).toHaveBeenCalledWith('https://ejemplo.invalid', 'clave-publica-de-prueba')
    for (const f of ['navegador.ts', 'servidor.ts']) {
      expect(readFileSync(join(AQUI, f), 'utf8'), f).not.toMatch(/SUPABASE_SECRET_KEY|service_role|NEXT_PUBLIC_/)
    }
  })
})
