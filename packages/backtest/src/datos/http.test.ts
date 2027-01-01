import { describe, expect, it, vi } from 'vitest'
import { MAX_INTENTOS, pedirConReintentos, USER_AGENT } from './http.ts'

// RF-03 · C10 a C12.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   MAX_INTENTOS: number                       (≥ 3; intentos totales por URL)
//   pedirConReintentos(url, { fetch, sleep }, init?): Promise<Response>
//   sleep(ms) = espera inyectada; la espera crece de un reintento al siguiente.
const URL_PRUEBA = 'https://ejemplo.invalid/datos'
const respuesta = (status: number): Response => new Response(status === 200 ? 'ok' : null, { status })

describe('http · reintentos', () => {
  it('C10 · reintento con espera creciente', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(respuesta(503))
      .mockResolvedValueOnce(respuesta(503))
      .mockResolvedValueOnce(respuesta(200))
    const sleep = vi.fn(async (_ms: number) => {})
    const r = await pedirConReintentos(URL_PRUEBA, { fetch: f as unknown as typeof fetch, sleep })
    expect(r.status).toBe(200)
    expect(f).toHaveBeenCalledTimes(3)
    expect(sleep).toHaveBeenCalledTimes(2)
    const w1 = sleep.mock.calls[0]?.[0] as number
    const w2 = sleep.mock.calls[1]?.[0] as number
    expect(w1).toBeGreaterThan(0)
    expect(w1).toBeLessThan(w2)
  })

  it('C11 · se rinde tras MAX_INTENTOS', async () => {
    expect(MAX_INTENTOS).toBeGreaterThanOrEqual(2)
    const f = vi.fn(async () => respuesta(503))
    const sleep = vi.fn(async (_ms: number) => {})
    await expect(pedirConReintentos(URL_PRUEBA, { fetch: f as unknown as typeof fetch, sleep })).rejects.toThrow(/503/)
    expect(f).toHaveBeenCalledTimes(MAX_INTENTOS)
  })

  it('C12 · un 4xx no se reintenta', async () => {
    const f = vi.fn(async () => respuesta(404))
    const sleep = vi.fn(async (_ms: number) => {})
    await expect(pedirConReintentos(URL_PRUEBA, { fetch: f as unknown as typeof fetch, sleep })).rejects.toThrow()
    expect(f).toHaveBeenCalledTimes(1)
    expect(sleep).not.toHaveBeenCalled()
  })
})

// #46 · cuarto parámetro: reintentos con espera larga y Retry-After.
const OPCION = { intentos: 6, esperaBaseMs: 15000, esperaMaxMs: 300000 }
const con429 = (retryAfter?: string): Response =>
  new Response(null, { status: 429, headers: retryAfter === undefined ? {} : { 'Retry-After': retryAfter } })

describe('#46 · http · reintentos con opción', () => {
  it('C6 · 429 seguido: 6 intentos con 15 a 240 s', async () => {
    const f = vi.fn(async () => con429())
    const sleep = vi.fn(async (_ms: number) => {})
    await expect(
      pedirConReintentos(URL_PRUEBA, { fetch: f as unknown as typeof fetch, sleep }, undefined, OPCION),
    ).rejects.toThrow(/429.*tras 6 intentos/)
    expect(f).toHaveBeenCalledTimes(6)
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([15000, 30000, 60000, 120000, 240000])
  })

  it('C7 · Retry-After en segundos', async () => {
    const f = vi.fn().mockResolvedValueOnce(con429('90')).mockResolvedValueOnce(respuesta(200))
    const sleep = vi.fn(async (_ms: number) => {})
    const r = await pedirConReintentos(URL_PRUEBA, { fetch: f as unknown as typeof fetch, sleep }, undefined, OPCION)
    expect(r.status).toBe(200)
    expect(sleep).toHaveBeenCalledTimes(1)
    expect(sleep).toHaveBeenCalledWith(90000)
  })

  it('C8 · Retry-After bajo el calendario, sobre el tope o con fecha', async () => {
    const casos: [string, number][] = [
      ['5', 15000],
      ['100000', 300000],
      ['Wed, 21 Oct 2026 07:28:00 GMT', 15000],
    ]
    for (const [cabecera, esperado] of casos) {
      const f = vi.fn().mockResolvedValueOnce(con429(cabecera)).mockResolvedValueOnce(respuesta(200))
      const sleep = vi.fn(async (_ms: number) => {})
      await pedirConReintentos(URL_PRUEBA, { fetch: f as unknown as typeof fetch, sleep }, undefined, OPCION)
      expect(sleep).toHaveBeenCalledTimes(1)
      expect(sleep).toHaveBeenCalledWith(esperado)
    }
  })

  it('C9 · sin la opción, las esperas de siempre', async () => {
    const f = vi.fn(async () => con429('90'))
    const sleep = vi.fn(async (_ms: number) => {})
    await expect(pedirConReintentos(URL_PRUEBA, { fetch: f as unknown as typeof fetch, sleep })).rejects.toThrow(/tras 4 intentos/)
    expect(MAX_INTENTOS).toBe(4)
    expect(f).toHaveBeenCalledTimes(MAX_INTENTOS)
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([1000, 2000, 4000])
  })

  it('C10 · con la opción, un 404 no se reintenta', async () => {
    const f = vi.fn(async () => respuesta(404))
    const sleep = vi.fn(async (_ms: number) => {})
    await expect(
      pedirConReintentos(URL_PRUEBA, { fetch: f as unknown as typeof fetch, sleep }, undefined, OPCION),
    ).rejects.toThrow(/404/)
    expect(f).toHaveBeenCalledTimes(1)
    expect(sleep).not.toHaveBeenCalled()
  })
})

// El User-Agent de las descargas no puede declarar Linux: Yahoo responde 429 a todo pedido que lo diga, cualquiera sea
// la versión de Chrome (medido el 15-dic-2026; el detalle y los 12 pedidos están en el comentario de `USER_AGENT`).
describe('http · User-Agent', () => {
  it('no declara Linux ni X11', () => {
    expect(USER_AGENT).not.toMatch(/linux|x11/i)
  })

  it('declara un navegador de escritorio con su versión', () => {
    expect(USER_AGENT).toMatch(/^Mozilla\/5\.0 \(Windows NT [\d.]+; Win64; x64\) /)
    expect(USER_AGENT).toMatch(/Chrome\/\d+/)
  })
})
