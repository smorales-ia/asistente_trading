import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

// RF-35 · C12. Contrato: `VistaBotonReintentar({ pendiente, error? })`.
vi.mock('../../lib/supabase/servidor.ts', () => ({ crearClienteServidor: async () => ({}), exigirSesion: async () => ({}) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import { VistaBotonReintentar } from './boton-reintentar.tsx'

const AQUI = dirname(fileURLToPath(import.meta.url))
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const vista = (props: Record<string, unknown>): string => renderToStaticMarkup(createElement(VistaBotonReintentar as never, props as never))
const boton = (h: string): string => /<button\b[\s\S]*?<\/button>/.exec(h)?.[0] ?? ''
const apagado = (h: string): boolean => / disabled=""/.test(/^<button\b[^>]*>/.exec(boton(h))?.[0] ?? '')

describe('RF-35 · botón Reintentar', () => {
  it('C12 · Regla D en Reintentar notificación', () => {
    const a = vista({ pendiente: true })
    expect(apagado(a)).toBe(true)
    expect(boton(a)).toMatch(/<svg[^>]*data-icon="inline-start"/)
    expect(boton(a)).toContain('animate-spin')
    expect(dec(boton(a))).toBe('Reintentando…')
    const b = vista({ pendiente: false })
    expect(dec(boton(b))).toBe('Reintentar notificación')
    expect(apagado(b)).toBe(false)
    const c = vista({ pendiente: false, error: CANONICO })
    expect(c).toContain('role="alert"')
    expect(dec(c)).toContain(CANONICO)
    expect(apagado(c)).toBe(false)
    const f = readFileSync(join(AQUI, 'boton-reintentar.tsx'), 'utf8')
    expect(f).toMatch(/^['"]use client['"]/)
    expect(f).toContain('toast.success(')
    expect(f).toContain('toast.error(')
  })
})
