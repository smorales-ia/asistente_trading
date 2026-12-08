import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'

// RF-15 · C23 (Regla D en Entrar) y C25 (grep: useActionState, toast y Toaster).
// Contrato: `VistaFormularioEntrar({ pendiente, estado })` es la vista sin estado del formulario («use client» en el archivo).
import { VistaFormularioEntrar } from './formulario-entrar.tsx'
import { renderToStaticMarkup } from 'react-dom/server'

const AQUI = dirname(fileURLToPath(import.meta.url))
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const dec = (s: string): string => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const vista = (pendiente: boolean, estado: Record<string, unknown>): string =>
  renderToStaticMarkup(createElement(VistaFormularioEntrar as never, { pendiente, estado } as never))

describe('RF-15 · formulario Entrar', () => {
  it('C23 · Regla D en Entrar', () => {
    // (a) en vuelo
    const a = vista(true, { estado: 'inicial' })
    const boton = /<button[\s\S]*?<\/button>/.exec(a)![0]
    expect(/<button[^>]*disabled/.test(boton)).toBe(true)
    expect(boton).toMatch(/<svg[^>]*data-icon="inline-start"/)
    expect(boton).toContain('animate-spin')
    expect(dec(boton)).toContain('Enviando…')
    expect(/<input[^>]*name="correo"[^>]*>/.exec(a)![0]).toContain('disabled')
    // (b) reposo
    const b = vista(false, { estado: 'inicial' })
    const boton2 = /<button[\s\S]*?<\/button>/.exec(b)![0]
    expect(dec(boton2)).toBe('Enviar enlace')
    expect(/<button[^>]*disabled/.test(boton2)).toBe(false)
    const input = /<input[^>]*name="correo"[^>]*>/.exec(b)![0]
    expect(input).toContain('type="email"')
    expect(input).toContain('required')
    expect(input).not.toContain('disabled')
    // (c) error
    const c = vista(false, { estado: 'error', mensaje: CANONICO })
    expect(c).toContain('role="alert"')
    expect(dec(c)).toContain(CANONICO)
    // (d) enviado
    expect(dec(vista(false, { estado: 'enviado' }))).toContain('Te enviamos un enlace a tu correo. Ábrelo en este navegador para entrar.')
  })

  it('C25 · useActionState, toast y Toaster', () => {
    const formulario = readFileSync(join(AQUI, 'formulario-entrar.tsx'), 'utf8')
    expect((formulario.match(/useActionState/g) ?? []).length).toBeGreaterThanOrEqual(1)
    expect((formulario.match(/toast\.(success|error)\(/g) ?? []).length).toBeGreaterThanOrEqual(2)
    expect((readFileSync(join(AQUI, '..', 'layout.tsx'), 'utf8').match(/<Toaster/g) ?? []).length).toBeGreaterThanOrEqual(1)
  })
})
