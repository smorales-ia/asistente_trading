import { describe, expect, it, vi } from 'vitest'
import { cargarParametrosVigentes, diffParametros, leerBorrador } from './parametros.ts'

// RF-36 · C10 a C13.
const diff = diffParametros as unknown as (vigente: unknown, borrador: unknown) => unknown
const leer = leerBorrador as unknown as (t: string) => unknown
const cargar = cargarParametrosVigentes as unknown as (c: unknown) => Promise<unknown>

describe('RF-36 · parámetros puros y lectura', () => {
  it('C10 · diff por ruta: agrega, cambia y quita', () => {
    const vigente = { riesgo: { base_pct: 1 }, portafolio: { max: 3, clusters: ['a', 'b'] }, viejo: true }
    const borrador = { riesgo: { base_pct: 0.75 }, portafolio: { max: 3, clusters: ['a', 'c'] }, nuevo: 'si' }
    expect(diff(vigente, borrador)).toStrictEqual([
      { ruta: 'nuevo', tipo: 'agrega', antes: undefined, despues: 'si' },
      { ruta: 'portafolio.clusters', tipo: 'cambia', antes: ['a', 'b'], despues: ['a', 'c'] },
      { ruta: 'riesgo.base_pct', tipo: 'cambia', antes: 1, despues: 0.75 },
      { ruta: 'viejo', tipo: 'quita', antes: true, despues: undefined },
    ])
  })

  it('C11 · sin cambios y sin vigente', () => {
    expect(diff({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 })).toEqual([])
    expect(diff(null, { a: 1 })).toStrictEqual([{ ruta: 'a', tipo: 'agrega', antes: undefined, despues: 1 }])
  })

  it('C12 · el borrador debe ser un objeto JSON', () => {
    expect(leer('{"a": 1}')).toEqual({ ok: true, contenido: { a: 1 } })
    for (const t of ['{a: 1}', '[]', 'null', '3', '']) expect(leer(t), t).toEqual({ ok: false })
  })

  it('C13 · lectura de la versión vigente', async () => {
    const FILA = { version: 4, contenido: { riesgo: { base_pct: 1 } }, motivo: 'Versión de prueba', emergencia: false, creado_en: '2026-11-27T15:30:00Z' }
    const casos: [() => Promise<unknown>, unknown][] = [
      [async () => ({ data: FILA, error: null }), { estado: 'ok', vigente: FILA }],
      [async () => ({ data: null, error: null }), { estado: 'vacio' }],
      [async () => ({ data: null, error: { message: 'x' } }), { estado: 'error' }],
      [async () => Promise.reject(new Error('x')), { estado: 'error' }],
    ]
    for (const [respuesta, esperado] of casos) {
      const maybeSingle = vi.fn(respuesta)
      const eq = vi.fn(() => q)
      const q = { select: () => q, eq, maybeSingle }
      const from = vi.fn(() => q)
      expect(await cargar({ from })).toEqual(esperado)
      expect(from).toHaveBeenCalledWith('parametros')
      expect(eq).toHaveBeenCalledWith('vigente', true)
      expect(maybeSingle).toHaveBeenCalledTimes(1)
    }
  })
})
