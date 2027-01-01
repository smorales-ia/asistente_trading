// RF-37 C7: `jobs_runs` por PostgREST con el service role. `fetch` simulado: sin red.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearRegistroJobs } from './jobs.ts'

const url = 'http://localhost:54321'
const clave = 'clave-de-prueba-no-real'
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/

const simulado = (responder: () => Promise<Response>) =>
  vi.fn((_direccion: string | URL | Request, _init?: RequestInit) => responder())

afterEach(() => {
  vi.restoreAllMocks()
})

describe('RF-37 · registro de jobs', () => {
  it('RF-37 · C7 · jobs_runs por PostgREST con el service role', async () => {
    const fetch = simulado(async () => new Response(null, { status: 204 }))
    fetch.mockImplementationOnce(async () => new Response('[{"id":"j-1"}]', { status: 201 }))
    const registro = crearRegistroJobs({ url, clave, fetch: fetch as unknown as typeof globalThis.fetch })
    expect(await registro.empezar('ingest')).toBe('j-1')
    await registro.terminar('j-1', 'ok', { http: 200 })
    expect(fetch).toHaveBeenCalledTimes(2)

    const llamada = (i: number) => {
      const [direccion, init] = fetch.mock.calls[i] ?? []
      return {
        direccion: String(direccion),
        metodo: init?.method,
        cabeceras: new Headers(init?.headers),
        cuerpo: JSON.parse(String(init?.body)) as Record<string, unknown>,
      }
    }
    const alta = llamada(0)
    expect(alta.direccion).toBe(`${url}/rest/v1/jobs_runs`)
    expect(alta.metodo).toBe('POST')
    expect(alta.cabeceras.get('apikey')).toBe(clave)
    expect(alta.cabeceras.get('authorization')).toBe(`Bearer ${clave}`)
    expect(alta.cabeceras.get('prefer')).toBe('return=representation')
    expect(Object.keys(alta.cuerpo).sort()).toEqual(['inicio', 'job'])
    expect(alta.cuerpo['job']).toBe('ingest')
    expect(alta.cuerpo['inicio']).toMatch(ISO)

    const cierre = llamada(1)
    expect(cierre.direccion).toBe(`${url}/rest/v1/jobs_runs?id=eq.j-1`)
    expect(cierre.metodo).toBe('PATCH')
    expect(cierre.cabeceras.get('apikey')).toBe(clave)
    expect(cierre.cabeceras.get('authorization')).toBe(`Bearer ${clave}`)
    expect(Object.keys(cierre.cuerpo).sort()).toEqual(['detalle', 'estado', 'fin'])
    expect(cierre.cuerpo).toMatchObject({ estado: 'ok', detalle: { http: 200 } })
    expect(cierre.cuerpo['fin']).toMatch(ISO)
  })

  it('RF-37 · C7 · si PostgREST falla no lanza ni escribe la clave o el detalle en el log', async () => {
    const espias = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    )
    const fallas = [
      async (): Promise<Response> => {
        throw new Error('detalle-interno-db')
      },
      async () => new Response('detalle-interno-db', { status: 500 }),
    ]
    for (const falla of fallas) {
      const fetch = simulado(falla)
      const registro = crearRegistroJobs({ url, clave, fetch: fetch as unknown as typeof globalThis.fetch })
      await expect(registro.empezar('ingest')).resolves.toBeNull()
      await expect(registro.terminar('j-1', 'ok', { http: 200 })).resolves.toBeUndefined()
      expect(fetch).toHaveBeenCalledTimes(2)
    }
    for (const argumento of espias.flatMap((e) => e.mock.calls).flat()) {
      for (const texto of [String(argumento), String(JSON.stringify(argumento))]) {
        expect(texto).not.toContain(clave)
        expect(texto).not.toContain('detalle-interno-db')
      }
    }
  })
})
