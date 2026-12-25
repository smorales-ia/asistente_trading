import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

// RF-32 · C9 (historial), C13 y C16. Contrato: `VistaSenalesEnVivo({ activas, historial, activos, falloRealtime })`.
vi.mock('../../lib/supabase/servidor.ts', () => ({ crearClienteServidor: async () => ({}), exigirSesion: async () => ({}) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('@supabase/ssr', () => ({ createBrowserClient: () => ({}), createServerClient: () => ({}) }))

import { VistaSenalesEnVivo } from './senales-en-vivo.tsx'

const AQUI = dirname(fileURLToPath(import.meta.url))
const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

const A = {
  id: '00000000-0000-4000-8000-000000000001', activo_id: 'xauusd', lado: 'largo', estado: 'nueva', entrada: 4088.5,
  stop: 4021, objetivo: 4223.5, pasos: 6, riesgo_real_pct: 0.95, vence_en: '2026-03-04T22:00:00Z',
  creado_en: '2026-03-03T22:01:00Z', validaciones: [{ regla: 'mismo_activo', resultado: 'ok' }], explicacion: null,
  llm_rechazado: false, motivo_rechazo: null,
}
const R = { ...A, id: '00000000-0000-4000-8000-000000000002', activo_id: 'ndx', lado: 'corto', estado: 'rechazada', motivo_rechazo: 'cluster_lleno', creado_en: '2026-03-04T10:00:00Z' }
const ACTIVOS = {
  xauusd: { id: 'xauusd', nombre: 'Oro (XAU/USD)', paso: 0.1, instrumento_vivo: 'XAUUSD' },
  ndx: { id: 'ndx', nombre: 'Nasdaq 100', paso: 1, instrumento_vivo: null },
}
const vista = (activas: unknown[], historial: unknown[], falloRealtime = false): string =>
  renderToStaticMarkup(createElement(VistaSenalesEnVivo as never, { activas, historial, activos: ACTIVOS, falloRealtime } as never))

describe('RF-32 · lista en vivo', () => {
  it('C9 · historial sin botones', () => {
    const html = vista([], [{ ...A, estado: 'vencida' }])
    expect(dec(html)).toContain('vencida')
    expect(html).not.toContain('<button')
    expect(html).not.toContain('name="precio_real"')
  })

  it('C13 · historial de hoy con motivo', () => {
    const t = dec(vista([], [R]))
    expect(t).toContain('No hay señales activas.')
    const i = t.indexOf('Historial de hoy')
    expect(i).toBeGreaterThanOrEqual(0)
    expect(t.slice(i)).toContain('07:00 · NASDAQ 100 · corto · rechazada · cluster_lleno')
    const vacio = dec(vista([], []))
    expect(vacio).toContain('Hoy no hay otras señales.')
    expect(vacio).not.toContain('NASDAQ 100')
  })

  it('C16 · Realtime caído muestra el canónico', () => {
    const caido = vista([A], [], true)
    expect(caido).toContain('role="alert"')
    expect(dec(caido)).toContain(CANONICO)
    expect(dec(caido)).toContain('SEÑAL · ORO (XAU/USD) · largo')
    const bien = vista([A], [], false)
    expect(bien).not.toContain('role="alert"')
    expect(dec(bien)).toContain('SEÑAL · ORO (XAU/USD) · largo')
    const fuente = readFileSync(join(AQUI, 'senales-en-vivo.tsx'), 'utf8')
    expect(fuente).toMatch(/^['"]use client['"]/)
    for (const x of ['suscribirSenales(', 'crearClienteNavegador(', 'aplicarCambio(']) expect(fuente).toContain(x)
  })
})
