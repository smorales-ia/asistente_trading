import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

// Tanda 152 · RF-33 · C6 y C7. Contrato: `VistaFormularioMoverStop({ posicionId, pendiente, estado })`.
vi.mock('../../lib/supabase/servidor.ts', () => ({ crearClienteServidor: async () => ({}), exigirSesion: async () => ({}) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import { VistaFormularioMoverStop } from './formulario-mover-stop.tsx'

const AQUI = dirname(fileURLToPath(import.meta.url))
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const RECHAZO = 'El stop solo se mueve a favor. No lo movimos y quedó registrada la desviación.'
const ID = '11111111-1111-4111-8111-111111111111'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const vista = (pendiente: boolean, estado: unknown = { estado: 'inicial' }): string =>
  renderToStaticMarkup(createElement(VistaFormularioMoverStop as never, { posicionId: ID, pendiente, estado } as never))
const boton = (h: string): string => /<button\b[\s\S]*?<\/button>/.exec(h)?.[0] ?? ''
const input = (h: string, name: string): string => new RegExp(`<input\\b[^>]*name="${name}"[^>]*>`).exec(h)?.[0] ?? ''
const apagado = (tag: string): boolean => / disabled=""/.test(/^<[^>]*>/.exec(tag)?.[0] ?? '')

describe('Tanda 3 · RF-33 · formulario Mover stop', () => {
  it('Tanda 3 · RF-33 · C6 · Regla D, campo y avisos de Mover stop', () => {
    const a = vista(true)
    expect(apagado(boton(a))).toBe(true)
    expect(boton(a)).toMatch(/<svg[^>]*data-icon="inline-start"/)
    expect(boton(a)).toContain('animate-spin')
    expect(dec(boton(a))).toBe('Guardando…')
    expect(apagado(input(a, 'nuevo_stop'))).toBe(true)

    const b = vista(false)
    expect(dec(boton(b))).toBe('Mover stop')
    expect(apagado(boton(b))).toBe(false)
    expect(input(b, 'posicion_id')).toContain('type="hidden"')
    expect(input(b, 'posicion_id')).toContain(`value="${ID}"`)
    for (const x of ['type="number"', 'step="any"', 'required=""']) expect(input(b, 'nuevo_stop')).toContain(x)
    expect(dec(b)).toContain('Nuevo stop')
    expect(dec(b)).toContain('Solo a favor: en una compra el stop solo sube y en una venta solo baja.')
    expect(b).not.toContain('role="alert"')

    for (const [estado, mensaje] of [['error', CANONICO], ['rechazado', RECHAZO]] as const) {
      const h = vista(false, { estado, mensaje })
      expect(h).toContain('role="alert"')
      expect(dec(h)).toContain(mensaje)
    }
  })

  it('Tanda 3 · RF-33 · C7 · useActionState, toast y sin regla de negocio', () => {
    const f = readFileSync(join(AQUI, 'formulario-mover-stop.tsx'), 'utf8')
    expect(f).toMatch(/^['"]use client['"]/)
    for (const x of ['useActionState', 'toast.success(', 'Movimos el stop.', 'toast.error(']) expect(f).toContain(x)
    expect(f).toMatch(/import\s*\{[^}]*moverStop[^}]*\}\s*from\s*['"][^'"]*app\/radar\/posiciones\/acciones(\.ts)?['"]/)
    for (const x of ['.rpc(', 'stop_actual >', 'stop_actual <']) expect(f).not.toContain(x)
  })
})
