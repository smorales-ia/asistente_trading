import { describe, expect, it, vi } from 'vitest'
import { MAX_INTENTOS, pedirConReintentos } from './http.ts'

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
