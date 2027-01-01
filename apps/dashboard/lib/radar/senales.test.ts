import { describe, expect, it, vi } from 'vitest'
import { aplicarCambio, cargarSenales, inicioDelDiaEnChile, suscribirSenales } from './senales.ts'

// RF-32 · C3, C14 y C15. Contratos: `inicioDelDiaEnChile(ahora: Date): string`; `cargarSenales(cliente, ahora: Date)` →
// `{ activas, historial, activos }` (activos = objeto por id); `aplicarCambio({ activas, historial }, evento, inicio)` con
// el evento de postgres_changes (`{ eventType, new, old }`); `suscribirSenales(cliente, alCambiar, alFallar)` → cierre.
type Senal = Record<string, unknown> & { id: string }
interface Estado { activas: Senal[]; historial: Senal[] }
const cargar = cargarSenales as unknown as (c: unknown, ahora: Date) => Promise<Estado & { activos: Record<string, unknown> }>
const inicioDia = inicioDelDiaEnChile as unknown as (ahora: Date) => string
const aplicar = aplicarCambio as unknown as (e: Estado, evento: unknown, inicio: string) => Estado
const suscribir = suscribirSenales as unknown as (c: unknown, alCambiar: unknown, alFallar: unknown) => () => void

const AHORA = new Date('2026-03-04T12:00:00Z')
const INICIO = '2026-03-04T03:00:00.000Z'
const A: Senal = { id: '00000000-0000-4000-8000-000000000001', activo_id: 'xauusd', lado: 'largo', estado: 'nueva', creado_en: '2026-03-03T22:01:00Z', explicacion: null }
const R: Senal = { id: '00000000-0000-4000-8000-000000000002', activo_id: 'ndx', lado: 'corto', estado: 'rechazada', motivo_rechazo: 'cluster_lleno', creado_en: '2026-03-04T10:00:00Z' }
const ACTIVOS = [
  { id: 'xauusd', nombre: 'Oro (XAU/USD)', paso: 0.1, paso_unidad: 'oz', instrumento_vivo: 'XAUUSD', broker: 'OANDA' },
  { id: 'ndx', nombre: 'Nasdaq 100', paso: 1, paso_unidad: null, instrumento_vivo: null, broker: null },
]

type Llamada = [string, ...unknown[]]
function doble(tablaConError?: (tabla: string, ll: Llamada[]) => boolean) {
  const consultas: { tabla: string; ll: Llamada[] }[] = []
  const from = (tabla: string) => {
    const c = { tabla, ll: [] as Llamada[] }
    consultas.push(c)
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'in', 'not', 'gte', 'order']) {
      q[m] = (...a: unknown[]) => {
        c.ll.push([m, ...a])
        return q
      }
    }
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => {
      const data = tabla === 'activos' ? ACTIVOS : c.ll.some((l) => l[0] === 'gte') ? [R] : [A]
      const resp = tablaConError?.(tabla, c.ll) ? { data: null, error: { message: 'x' } } : { data, error: null }
      return Promise.resolve(resp).then(ok, ko)
    }
    return q
  }
  return { cliente: { from }, consultas }
}

describe('Tanda 152 · RF-32 · activos con unidad y broker', () => {
  it('RF-32 · C9 · los activos traen unidad del paso y broker', async () => {
    const d = doble()
    const escrituras = { insert: vi.fn(), update: vi.fn(), upsert: vi.fn(), delete: vi.fn(), rpc: vi.fn() }
    const cliente = { ...escrituras, from: (tabla: string) => Object.assign(d.cliente.from(tabla), escrituras) }
    const r = await cargar(cliente, AHORA)
    const activos = d.consultas.filter((c) => c.tabla === 'activos')
    expect(activos).toHaveLength(1)
    const select = String(activos[0]!.ll.find((l) => l[0] === 'select')?.[1])
    expect(select).toContain('paso_unidad')
    expect(select).toContain('broker')
    expect(r.activos['xauusd']).toMatchObject({ paso_unidad: 'oz', broker: 'OANDA' })
    for (const f of Object.values(escrituras)) expect(f).not.toHaveBeenCalled()
  })
})

describe('RF-32 · lectura y Realtime de señales', () => {
  it('C3 · cargarSenales lee activas, historial de hoy y activos', async () => {
    expect(inicioDia(AHORA)).toBe(INICIO)
    const d = doble()
    const r = await cargar(d.cliente, AHORA)
    const senales = d.consultas.filter((c) => c.tabla === 'senales')
    expect(senales).toHaveLength(2)
    const activas = senales.find((c) => c.ll.some((l) => l[0] === 'in'))!
    expect(activas.ll).toContainEqual(['in', 'estado', ['nueva', 'notificada']])
    expect(activas.ll).toContainEqual(['order', 'creado_en', { ascending: false }])
    const hist = senales.find((c) => c.ll.some((l) => l[0] === 'gte'))!
    expect(hist.ll).toContainEqual(['gte', 'creado_en', INICIO])
    const no = JSON.stringify(hist.ll.filter((l) => l[0] === 'not'))
    for (const t of ['estado', 'nueva', 'notificada']) expect(no).toContain(t)
    expect(d.consultas.filter((c) => c.tabla === 'activos')).toHaveLength(1)
    expect(r.activas).toEqual([A])
    expect(r.historial).toEqual([R])
    expect(r.activos).toEqual({ xauusd: ACTIVOS[0], ndx: ACTIVOS[1] })

    const fallos: ((t: string, ll: Llamada[]) => boolean)[] = [
      (t) => t === 'activos',
      (t, ll) => t === 'senales' && ll.some((l) => l[0] === 'in'),
      (t, ll) => t === 'senales' && ll.some((l) => l[0] === 'gte'),
    ]
    for (const f of fallos) await expect(cargar(doble(f).cliente, AHORA)).rejects.toThrow()
  })

  it('C14 · la fila aparece sin recargar', () => {
    const base: Estado = { activas: [A], historial: [] }
    const copia = structuredClone(base)
    const nueva: Senal = { ...A, id: 'n', activo_id: 'ndx', creado_en: '2026-03-04T11:00:00Z' }
    const a = aplicar(base, { eventType: 'INSERT', new: nueva, old: {} }, INICIO)
    expect(a.activas).toEqual([nueva, A])
    const explicacion = { linea_1: '1', linea_2: '2', linea_3: '3', linea_4: '4', linea_5: '5', incoherencias: [] }
    const b = aplicar(base, { eventType: 'UPDATE', new: { ...A, explicacion }, old: {} }, INICIO)
    expect(b.activas).toHaveLength(1)
    expect(b.activas[0]!['explicacion']).toEqual(explicacion)
    const c = aplicar(base, { eventType: 'UPDATE', new: { ...A, estado: 'vencida' }, old: {} }, INICIO)
    expect(c.activas).toEqual([])
    expect(c.historial).toEqual([])
    const d = aplicar(base, { eventType: 'INSERT', new: R, old: {} }, INICIO)
    expect(d.historial).toEqual([R])
    expect(d.activas).toEqual([A])
    const e = aplicar(d, { eventType: 'INSERT', new: R, old: {} }, INICIO)
    expect(e.historial).toEqual([R])
    const aa = aplicar(a, { eventType: 'INSERT', new: nueva, old: {} }, INICIO)
    expect(aa.activas).toHaveLength(2)
    const f = aplicar(base, { eventType: 'DELETE', new: {}, old: { id: A.id } }, INICIO)
    expect(f).toEqual(copia)
    expect(base).toEqual(copia)
  })

  it('C15 · canal privado de senales', () => {
    let alEvento: (e: unknown) => void = () => {}
    let alEstado: (s: string) => void = () => {}
    const canal: Record<string, unknown> = {}
    const on = vi.fn((_t: string, _f: unknown, cb: (e: unknown) => void) => {
      alEvento = cb
      return canal
    })
    const subscribe = vi.fn((cb: (s: string) => void) => {
      alEstado = cb
      return canal
    })
    Object.assign(canal, { on, subscribe })
    const channel = vi.fn(() => canal)
    const removeChannel = vi.fn()
    const alCambiar = vi.fn()
    const alFallar = vi.fn()
    const cerrar = suscribir({ channel, removeChannel }, alCambiar, alFallar)
    expect(channel).toHaveBeenCalledTimes(1)
    expect((channel.mock.calls[0] as unknown[])[1]).toEqual({ config: { private: true } })
    expect(on.mock.calls[0]![0]).toBe('postgres_changes')
    expect(on.mock.calls[0]![1]).toEqual({ event: '*', schema: 'public', table: 'senales' })
    const evento = { eventType: 'INSERT', new: A, old: {} }
    alEvento(evento)
    expect(alCambiar).toHaveBeenCalledWith(evento)
    expect(subscribe).toHaveBeenCalledTimes(1)
    alEstado('SUBSCRIBED')
    expect(alFallar).not.toHaveBeenCalled()
    alEstado('CHANNEL_ERROR')
    alEstado('TIMED_OUT')
    expect(alFallar).toHaveBeenCalledTimes(2)
    cerrar()
    expect(removeChannel).toHaveBeenCalledWith(canal)
  })
})
