import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

// RF-36 · C17 y C18. Contrato: `VistaFormularioParametros({ vigente, borrador, motivo, emergencia, pendiente, estado })`
// (`vigente` = el contenido vigente o null; los manejadores de cambio, opcionales).
vi.mock('../../lib/supabase/servidor.ts', () => ({ crearClienteServidor: async () => ({}), exigirSesion: async () => ({}) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import { VistaFormularioParametros } from './formulario-parametros.tsx'

const AQUI = dirname(fileURLToPath(import.meta.url))
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const BORRADOR = '{"riesgo": {"base_pct": 0.75}}'
const TEXTO_FORMATO = 'El borrador tiene un error de formato. Revisa comas, comillas y llaves.'
const vista = (extra: Record<string, unknown> = {}): string =>
  renderToStaticMarkup(createElement(VistaFormularioParametros as never, {
    vigente: { riesgo: { base_pct: 1 } }, borrador: BORRADOR, motivo: '', emergencia: false, pendiente: false, estado: { estado: 'inicial' }, ...extra,
  } as never))
const boton = (h: string): string => /<button\b[\s\S]*?<\/button>/.exec(h)?.[0] ?? ''
const apagado = (tag: string): boolean => / disabled=""/.test(/^<[^>]*>/.exec(tag)?.[0] ?? '')
const campos = (h: string): string[] => [
  /<textarea\b[^>]*name="contenido"[^>]*>/.exec(h)?.[0] ?? '',
  /<input\b[^>]*name="motivo"[^>]*>/.exec(h)?.[0] ?? '',
  /<input\b[^>]*name="emergencia"[^>]*>/.exec(h)?.[0] ?? '',
]

describe('RF-36 · formulario de parámetros', () => {
  it('C17 · diff en vivo del borrador', () => {
    const a = vista()
    expect(dec(a)).toContain('Cambios frente a la vigente')
    const ths = [...a.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) => dec(m[1]!))
    expect(ths).toEqual(['Campo', 'Vigente', 'Borrador'])
    const filas = (a.match(/<tr\b[\s\S]*?<\/tr>/g) ?? []).map((r) => [...r.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => dec(m[1]!)))
    expect(filas).toContainEqual(['riesgo.base_pct', '1', '0.75'])
    expect(dec(vista({ borrador: '{"riesgo": {"base_pct": 1}}' }))).toContain('Sin cambios frente a la vigente.')
    const c = vista({ borrador: '{riesgo' })
    expect(dec(c)).toContain(TEXTO_FORMATO)
    expect(dec(c)).not.toContain(['El borrador no es', ' un JSON válido.'].join(''))
    expect(apagado(boton(c))).toBe(true)
    expect(dec(a)).not.toContain(TEXTO_FORMATO)
  })

  it('C18 · Regla D en Publicar versión', () => {
    const a = vista({ pendiente: true })
    expect(apagado(boton(a))).toBe(true)
    expect(boton(a)).toMatch(/<svg[^>]*data-icon="inline-start"/)
    expect(boton(a)).toContain('animate-spin')
    expect(dec(boton(a))).toBe('Publicando…')
    for (const c of campos(a)) expect(apagado(c), c).toBe(true)
    const b = vista()
    expect(dec(boton(b))).toBe('Publicar versión')
    expect(apagado(boton(b))).toBe(false)
    for (const c of campos(b)) {
      expect(c).not.toBe('')
      expect(apagado(c), c).toBe(false)
    }
    const e = vista({ estado: { estado: 'error', mensaje: CANONICO } })
    expect(e).toContain('role="alert"')
    expect(dec(e)).toContain(CANONICO)
    const f = readFileSync(join(AQUI, 'formulario-parametros.tsx'), 'utf8')
    for (const x of ['useActionState', 'toast.success(', 'toast.error(']) expect(f).toContain(x)
    expect(f).toMatch(/import\s*\{[^}]*Textarea[^}]*\}\s*from\s*['"]\.\.\/ui\/textarea(\.tsx)?['"]/)
  })

  it('RF-36 · C12 · aviso de una versión por mes', () => {
    const mensaje = 'Ya publicaste una versión este mes. Si es una emergencia, marca Emergencia y escribe el motivo.'
    const h = vista({ estado: { estado: 'error', mensaje } })
    const alerta = /<([a-z]+)\b[^>]*role="alert"[^>]*>([\s\S]*?)<\/\1>/.exec(h)?.[2] ?? ''
    expect(dec(alerta)).toBe(mensaje)
    expect(dec(boton(h))).toBe('Publicar versión')
    expect(apagado(boton(h))).toBe(false)
  })

  it('RF-36 · C13 · motivo obligatorio en una línea', () => {
    const b = vista({ motivo: '' })
    const motivo = campos(b)[1]!
    expect(motivo).toContain('type="text"')
    expect(motivo).toContain('required=""')
    expect(b).not.toMatch(/<textarea\b[^>]*name="motivo"/)
    expect(dec(b)).toContain('Motivo')
    expect(apagado(campos(vista({ pendiente: true }))[1]!)).toBe(true)
  })
})
