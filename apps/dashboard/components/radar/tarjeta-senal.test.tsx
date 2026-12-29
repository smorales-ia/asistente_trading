import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { plantillaSenal } from '../../../../scripts/n8n/plantillas.ts'

// RF-32 · C5 a C11. Contrato: `VistaTarjetaSenal({ senal, activo, enVuelo, estado })` (sin estado; `enVuelo` = null |
// 'ejecutada' | 'ignorada'; `estado` = { estado: 'inicial' } | { estado: 'error', mensaje }; las demás props, opcionales).
vi.mock('../../lib/supabase/servidor.ts', () => ({ crearClienteServidor: async () => ({}), exigirSesion: async () => ({}) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import { VistaTarjetaSenal } from './tarjeta-senal.tsx'

const AQUI = dirname(fileURLToPath(import.meta.url))
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

const REGLAS = ['mismo_activo', 'viernes', 'veto_macro', 'direccion', 'escalera', 'tamano', 'portafolio']
const validaciones = (cambios: Record<string, string> = {}) =>
  REGLAS.map((regla) => ({ regla, resultado: cambios[regla] ?? (regla === 'veto_macro' ? 'no_aplica' : 'ok') }))
const A = {
  id: '00000000-0000-4000-8000-000000000001', activo_id: 'xauusd', lado: 'largo', estado: 'nueva', entrada: 4088.5,
  stop: 4021, objetivo: 4223.5, pasos: 6, riesgo_real_pct: 0.95, vence_en: '2026-03-04T22:00:00Z',
  creado_en: '2026-03-03T22:01:00Z', validaciones: validaciones(), explicacion: null as unknown, llm_rechazado: false,
  motivo_rechazo: null,
}
const ORO = { id: 'xauusd', nombre: 'Oro (XAU/USD)', paso: 0.1, instrumento_vivo: 'XAUUSD' }
const vista = (senal: Record<string, unknown> = A, extra: Record<string, unknown> = {}): string =>
  renderToStaticMarkup(createElement(VistaTarjetaSenal as never, { senal, activo: ORO, enVuelo: null, estado: { estado: 'inicial' }, ...extra } as never))

const botones = (html: string): string[] => html.match(/<button\b[\s\S]*?<\/button>/g) ?? []
const boton = (html: string, texto: string): string => botones(html).find((b) => dec(b).includes(texto)) ?? ''
const formularios = (html: string): string[] => html.match(/<form\b[\s\S]*?<\/form>/g) ?? []
const formulario = (html: string, decision: string): string => formularios(html).find((f) => f.includes(`value="${decision}"`)) ?? ''
const input = (html: string, name: string): string => new RegExp(`<input\\b[^>]*name="${name}"[^>]*>`).exec(html)?.[0] ?? ''
const apagado = (tag: string): boolean => / disabled=""/.test(/^<[^>]*>/.exec(tag)?.[0] ?? '')
const alto = (tag: string): boolean => /(^|\s)(min-)?h-11(\s|$)/.test(/class="([^"]*)"/.exec(/^<[^>]*>/.exec(tag)?.[0] ?? '')?.[1] ?? '')

describe('RF-32 · tarjeta de señal', () => {
  it('C5 · cabecera, cifras, vence y validaciones', () => {
    const html = vista()
    const t = dec(html)
    for (const x of [
      '🟢 SEÑAL · ORO (XAU/USD) · largo', 'Entrada 4.088,5 (buy-stop)', 'Stop 4.021,0', 'Objetivo 4.223,5',
      'Tamaño 6 pasos (0,6)', 'Riesgo real 0,95 %', 'Vence 04-03-2026 19:00 hora de Chile · 17:00 hora de Nueva York',
      'Validaciones: 7 de 7 ✓',
    ]) expect(t).toContain(x)
    const filas = REGLAS.map((r) => (r === 'veto_macro' ? '— veto_macro no aplica' : `✓ ${r} ok`))
    let desde = 0
    for (const f of filas) {
      const i = t.indexOf(f, desde)
      expect(i, f).toBeGreaterThanOrEqual(0)
      desde = i + f.length
    }
    const verde = [...html.matchAll(/<([a-z0-9]+)\b[^>]*class="[^"]*text-semaforo-verde[^"]*"[^>]*>([\s\S]*?)<\/\1>/g)]
    expect(verde.some((m) => dec(m[2]!).includes('SEÑAL'))).toBe(true)

    const corto = dec(vista({ ...A, lado: 'corto' }))
    expect(corto).toContain('🟢 SEÑAL · ORO (XAU/USD) · corto')
    expect(corto).toContain('(sell-stop)')
    const falla = dec(vista({ ...A, validaciones: validaciones({ portafolio: 'falla' }) }))
    expect(falla).toContain('✗ portafolio falla')
    expect(falla).toContain('Validaciones: 6 de 7')
  })

  it('C6 · explicación de Claude o plantilla', () => {
    const seccion = (s: Record<string, unknown>): string =>
      dec(/<section\b[^>]*aria-label="Explicación"[^>]*>[\s\S]*?<\/section>/.exec(vista(s))?.[0] ?? '')
    const lineas = ['uno', 'dos', 'tres', 'cuatro', 'cinco'].map((n) => `Línea ${n} de prueba`)
    const explicacion = { ...Object.fromEntries(lineas.map((l, i) => [`linea_${i + 1}`, l])), incoherencias: [] }
    const claude = seccion({ ...A, explicacion })
    for (const l of lineas) expect(claude).toContain(l)
    expect(claude).not.toContain('(buy-stop)')
    const plantilla = plantillaSenal({ senal: A, activo: ORO }).texto.split('\n')
    expect(plantilla).toHaveLength(4)
    for (const s of [A, { ...A, explicacion, llm_rechazado: true }]) {
      const t = seccion(s)
      for (const l of plantilla) expect(t).toContain(l)
      expect(t).toContain('Entrada 4.088,5 (buy-stop) · Stop 4.021,0 · Objetivo 4.223,5')
      expect(t).not.toContain('Línea uno de prueba')
    }
    const lib = join(AQUI, '..', '..', 'lib', 'radar')
    const fuentes = [join(AQUI, 'tarjeta-senal.tsx'), ...readdirSync(lib).filter((f) => !f.includes('.test.')).map((f) => join(lib, f))]
      .map((f) => readFileSync(f, 'utf8'))
    expect(fuentes.join('\n')).toMatch(/import\s*\{[^}]*plantillaSenal[^}]*\}\s*from\s*['"][^'"]*scripts\/n8n\/plantillas(\.ts)?['"]/)
    expect(fuentes[0]).not.toContain('(buy-stop) ·')
  })

  it('C7 · checklist de 5 puntos local', () => {
    const html = vista()
    const casillas = html.match(/<input\b[^>]*type="checkbox"[^>]*>/g) ?? []
    expect(casillas).toHaveLength(5)
    for (const c of casillas) expect(c).not.toMatch(/ (checked|name|form)=/)
    const rotulos = (html.match(/<label\b[\s\S]*?<\/label>/g) ?? []).filter((l) => l.includes('type="checkbox"')).map(dec)
    expect(rotulos).toEqual(['Activo', 'Dirección', 'Tamaño', 'Stop puesto', 'Objetivo puesto'])
    for (const f of formularios(html)) expect(f).not.toContain('type="checkbox"')
    for (const t of ['Ejecuté', 'Ignoré']) {
      expect(boton(html, t)).not.toBe('')
      expect(apagado(boton(html, t))).toBe(false)
    }
  })

  it('C8 · Regla D en Ejecuté e Ignoré', () => {
    const a = vista()
    const ej = formulario(a, 'ejecutada')
    const ig = formulario(a, 'ignorada')
    const precio = input(ej, 'precio_real')
    for (const x of ['type="number"', 'step="any"', 'required=""']) expect(precio).toContain(x)
    expect(dec(ej)).toContain('Precio real')
    expect(input(ig, 'motivo')).toContain('required=""')
    expect(dec(ig)).toContain('Motivo')
    for (const [f, d] of [[ej, 'ejecutada'], [ig, 'ignorada']] as const) {
      expect(input(f, 'senal_id')).toContain(`value="${A.id}"`)
      expect(input(f, 'senal_id')).toContain('type="hidden"')
      expect(input(f, 'decision')).toContain(`value="${d}"`)
      expect(input(f, 'decision')).toContain('type="hidden"')
    }
    expect(botones(a).map(dec)).toEqual(['Ejecuté', 'Ignoré'])
    for (const b of botones(a)) expect(apagado(b)).toBe(false)

    for (const [enVuelo, otro, decisionEnVuelo] of [['ejecutada', 'Ignoré', 'ejecutada'], ['ignorada', 'Ejecuté', 'ignorada']] as const) {
      const h = vista(A, { enVuelo })
      expect(botones(h)).toHaveLength(2)
      for (const b of botones(h)) expect(apagado(b)).toBe(true)
      expect(apagado(input(h, 'precio_real'))).toBe(true)
      expect(apagado(input(h, 'motivo'))).toBe(true)
      const pulsado = botones(formulario(h, decisionEnVuelo))[0] ?? ''
      expect(pulsado).toMatch(/<svg[^>]*data-icon="inline-start"/)
      expect(pulsado).toContain('animate-spin')
      expect(dec(pulsado)).toBe('Guardando…')
      expect(boton(h, otro)).not.toBe('')
      expect(dec(boton(h, otro))).toBe(otro)
    }
    const d = vista(A, { estado: { estado: 'error', mensaje: CANONICO } })
    expect(d).toContain('role="alert"')
    expect(dec(d)).toContain(CANONICO)
  })

  it('C9 · una señal vencida no muestra botones', () => {
    const html = vista({ ...A, estado: 'vencida' })
    expect(dec(html)).toContain('SEÑAL · ORO (XAU/USD) · largo')
    expect(botones(html).filter((b) => /Ejecuté|Ignoré/.test(b))).toEqual([])
    expect(html).not.toContain('name="precio_real"')
    expect(html).not.toContain('name="motivo"')
  })

  it('C10 · resultado por toast', () => {
    const fuente = readFileSync(join(AQUI, 'tarjeta-senal.tsx'), 'utf8')
    for (const x of ['useActionState', 'toast.success(', 'toast.error(', 'Registramos la señal como ejecutada.', 'Registramos la señal como ignorada.']) {
      expect(fuente).toContain(x)
    }
    expect(fuente).toMatch(/^['"]use client['"]/)
  })

  it('C11 · toques de 44 px', () => {
    const html = vista()
    const visibles = formularios(html).flatMap((f) => f.match(/<input\b[^>]*>/g) ?? []).filter((i) => !i.includes('type="hidden"'))
    const rotulos = (html.match(/<label\b[\s\S]*?<\/label>/g) ?? []).filter((l) => l.includes('type="checkbox"'))
    expect(botones(html)).toHaveLength(2)
    expect(visibles).toHaveLength(2)
    expect(rotulos).toHaveLength(5)
    for (const x of [...botones(html), ...visibles, ...rotulos]) expect(alto(x), x).toBe(true)
  })
})
