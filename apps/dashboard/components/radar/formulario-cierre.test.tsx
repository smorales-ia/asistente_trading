import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

// RF-33 · C17 y C18. Contrato: `VistaFormularioCierre({ posicionId, pendiente, estado })`.
vi.mock('../../lib/supabase/servidor.ts', () => ({ crearClienteServidor: async () => ({}), exigirSesion: async () => ({}) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import { VistaFormularioCierre } from './formulario-cierre.tsx'

const AQUI = dirname(fileURLToPath(import.meta.url))
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const ID = '11111111-1111-4111-8111-111111111111'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const vista = (pendiente: boolean, estado: unknown = { estado: 'inicial' }): string =>
  renderToStaticMarkup(createElement(VistaFormularioCierre as never, { posicionId: ID, pendiente, estado } as never))
const boton = (h: string): string => /<button\b[\s\S]*?<\/button>/.exec(h)?.[0] ?? ''
const input = (h: string, name: string): string => new RegExp(`<input\\b[^>]*name="${name}"[^>]*>`).exec(h)?.[0] ?? ''
const apagado = (tag: string): boolean => / disabled=""/.test(/^<[^>]*>/.exec(tag)?.[0] ?? '')

describe('RF-33 · formulario Cerré', () => {
  it('C17 · Regla D y campos de Cerré', () => {
    const a = vista(true)
    expect(apagado(boton(a))).toBe(true)
    expect(boton(a)).toMatch(/<svg[^>]*data-icon="inline-start"/)
    expect(boton(a)).toContain('animate-spin')
    expect(dec(boton(a))).toBe('Guardando…')
    const campos = [...(a.match(/<input\b[^>]*>/g) ?? []), ...(a.match(/<select\b[^>]*>/g) ?? [])]
    expect(campos.length).toBeGreaterThanOrEqual(6)
    for (const c of campos) expect(apagado(c), c).toBe(true)

    const b = vista(false)
    expect(dec(boton(b))).toBe('Registrar cierre')
    expect(apagado(boton(b))).toBe(false)
    expect(input(b, 'posicion_id')).toContain('type="hidden"')
    expect(input(b, 'posicion_id')).toContain(`value="${ID}"`)
    for (const [name, tipo, requerido] of [['precio', 'number', true], ['swap_usd', 'number', true], ['captura_url', 'url', true], ['dolar_observado', 'number', false]] as const) {
      expect(input(b, name), name).toContain(`type="${tipo}"`)
      if (name !== 'captura_url') expect(input(b, name).includes('required=""'), name).toBe(requerido)
    }
    const t = dec(b)
    for (const x of ['Precio de cierre', 'Motivo', 'Swap (USD)', 'Captura (enlace)', 'Dólar observado (CLP)', 'Positivo si pagaste el swap; negativo si te lo abonaron.']) expect(t).toContain(x)
    const select = /<select\b[^>]*name="motivo"[^>]*>([\s\S]*?)<\/select>/.exec(b)?.[1] ?? ''
    const opciones = [...select.matchAll(/<option\b[^>]*value="([^"]+)"[^>]*>([\s\S]*?)<\/option>/g)].map((m) => [m[1], dec(m[2]!)])
    expect(opciones).toEqual([
      ['stop', 'Stop'], ['tp', 'Objetivo'], ['be', 'Breakeven (BE)'], ['trail', 'Trailing'], ['t15', 'Día 15 sin +1R'],
      ['t25', 'Día 25'], ['ema50', 'Cierre contra EMA50'], ['gap', 'Stop con gap'], ['manual', 'Manual'],
    ])
    const c = vista(false, { estado: 'error', mensaje: CANONICO })
    expect(c).toContain('role="alert"')
    expect(dec(c)).toContain(CANONICO)
  })

  it('C18 · useActionState y toast', () => {
    const f = readFileSync(join(AQUI, 'formulario-cierre.tsx'), 'utf8')
    expect(f).toMatch(/^['"]use client['"]/)
    for (const x of ['useActionState', 'toast.success(', 'toast.error(', 'Registramos el cierre de la posición.']) expect(f).toContain(x)
    expect(f).toMatch(/import\s*\{[^}]*cerrarPosicion[^}]*\}\s*from\s*['"][^'"]*app\/radar\/posiciones\/acciones(\.ts)?['"]/)
  })
})
