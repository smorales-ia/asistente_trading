import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

// RF-35 · C9 a C11. Contrato: `VistaSistema({ datos })`, con `datos` = lo que devuelve `leerSistema()`.
vi.mock('../../lib/supabase/servidor.ts', () => ({ crearClienteServidor: async () => ({}), exigirSesion: async () => ({}) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import { VistaSistema } from './vista-sistema.tsx'

const APP = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()
const VACIO = { alertas: [], jobs: [], fallidas: [], eventos: [], parametros: null }
const vista = (datos: Record<string, unknown>): string => renderToStaticMarkup(createElement(VistaSistema as never, { datos: { ...VACIO, ...datos } } as never))
const alerta = (activo: string, estado: string, extra: Record<string, unknown> = {}) => ({
  activo_id: activo, activo_nombre: activo, alert_name: `e5_${activo}_1d`, ultimo_latido: '2026-03-02T22:00:00Z', vence_el: '2026-04-30', estado, ...extra,
})
const filaDe = (html: string, clave: string): string => (html.match(/<(tr|li)\b[\s\S]*?<\/\1>/g) ?? []).find((f) => f.includes(clave)) ?? ''
function badge(fila: string, texto: string, color: string): void {
  expect(dec(fila)).toContain(texto)
  expect(fila).toContain(`text-semaforo-${color}`)
  expect(fila).toMatch(/<svg[^>]*aria-hidden="true"/)
}

describe('RF-35 · vista Sistema', () => {
  it('C9 · semáforo con texto e icono, no solo color', () => {
    const html = vista({ alertas: [alerta('xauusd', 'sin_latido'), alerta('eurusd', 'sana')] })
    const oro = filaDe(html, 'e5_xauusd_1d')
    badge(oro, 'Sin latido', 'rojo')
    for (const x of ['02-03-2026 19:00', 'NY 17:00', '30-04-2026']) expect(dec(oro)).toContain(x)
    badge(filaDe(html, 'e5_eurusd_1d'), 'Sana', 'verde')
    badge(filaDe(vista({ alertas: [alerta('xauusd', 'por_expirar')] }), 'e5_xauusd_1d'), 'Por expirar', 'ambar')
    badge(filaDe(vista({ alertas: [alerta('xauusd', 'expirada')] }), 'e5_xauusd_1d'), 'Expirada', 'rojo')
    expect(dec(vista({}))).toContain('Sin alertas registradas.')
  })

  it('C10 · jobs del día, fallidas, calendario y parámetros', () => {
    const job = { job: 'detectar', inicio: '2026-12-23T22:10:05Z', fin: null, estado: 'error' }
    const html = vista({
      jobs: [job],
      fallidas: [{ id: '33333333-3333-3333-3333-333333333333', tipo: 'senal', prioridad: 'normal', canal: 'email', intentos: 3 }],
      eventos: [{ fecha_utc: '2026-12-23T13:30:00Z', pais: 'US', evento: 'IPC', impacto: 'alto' }],
      parametros: { version: 3, contenido: { riesgo_pct: 1 }, motivo: 'Revisión mensual', creado_en: '2026-12-01T12:00:00Z' },
    })
    const t = dec(html)
    let desde = 0
    for (const titulo of ['Alertas de TradingView', 'Ejecuciones de hoy', 'Notificaciones fallidas', 'Calendario macro · 7 días', 'Parámetros vigentes']) {
      const i = t.indexOf(titulo, desde)
      expect(i, titulo).toBeGreaterThanOrEqual(0)
      desde = i + titulo.length
    }
    const fila = filaDe(html, 'detectar')
    for (const x of ['23-12-2026 19:10', 'Error', '—']) expect(dec(fila)).toContain(x)
    expect(fila).toContain('text-semaforo-rojo')
    for (const x of ['Señal', 'Email', 'Normal', '23-12-2026 10:30 (NY 08:30)', 'US', 'IPC', 'alto', 'Versión 3 · desde 01-12-2026 09:00', 'Revisión mensual']) expect(t).toContain(x)
    expect(t).toMatch(/\b3\b/)
    expect((html.match(/<button\b[\s\S]*?<\/button>/g) ?? []).map(dec)).toEqual(['Reintentar notificación'])
    expect(dec(/<pre\b[^>]*>([\s\S]*?)<\/pre>/.exec(html)?.[1] ?? '')).toContain('"riesgo_pct": 1')
    const ok = filaDe(vista({ jobs: [{ ...job, estado: 'ok' }] }), 'detectar')
    expect(dec(ok)).toContain('OK')
    expect(ok).toContain('text-semaforo-verde')
    expect(dec(filaDe(vista({ jobs: [{ ...job, estado: 'omitido' }] }), 'detectar'))).toContain('Omitido')
  })

  it('C11 · vacíos, sin Radix ni hex ni cliente', () => {
    const html = vista({})
    for (const x of ['Sin alertas registradas.', 'Sin ejecuciones hoy.', 'Sin notificaciones fallidas.', 'Sin eventos en los próximos 7 días.', 'Sin parámetros vigentes.']) expect(dec(html)).toContain(x)
    expect(html).not.toContain('<button')
    const prohibido = new RegExp([['@radix', '-ui'].join(''), ['as', 'Child'].join(''), '#[0-9A-Fa-f]{6}'].join('|'))
    for (const a of ['components/radar/semaforo-alerta.tsx', 'components/radar/vista-sistema.tsx', 'components/radar/boton-reintentar.tsx', 'app/radar/sistema/acciones.ts', 'app/radar/sistema/page.tsx', 'lib/radar/sistema.ts']) {
      expect(readFileSync(join(APP, a), 'utf8'), a).not.toMatch(prohibido)
    }
    for (const a of ['components/radar/vista-sistema.tsx', 'app/radar/sistema/page.tsx']) expect(readFileSync(join(APP, a), 'utf8'), a).not.toContain('use client')
  })
})
