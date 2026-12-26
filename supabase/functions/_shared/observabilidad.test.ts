// RF-37 C1 a C6 y C9: envoltorio de las Edge Functions y filtro de Sentry. Sin red, sin Sentry y sin base.
//   conObservabilidad(manejar, { funcion, capturar, registrar?, esperarFondo? }) → (req: Request) => Promise<Response>
//   registrar = { empezar(job) → Promise<id | null>, terminar(id, estado, detalle) → Promise<void> }
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { conObservabilidad, limpiarEvento } from './observabilidad.ts'

const pedido = () => new Request('http://localhost/functions/v1/prueba', { method: 'POST', body: '{}' })
const fija = (status: number, cuerpo: string, headers: Record<string, string> = {}) =>
  async (_req: Request) => new Response(cuerpo, { status, headers })
const lanza = async (_req: Request): Promise<Response> => {
  throw new Error('fallo con 2650.5 y k-prueba-123')
}
const nunca = () => new Promise<never>(() => {})

async function antesDeUnSegundo(p: Promise<Response>): Promise<{ status: number; texto: string }> {
  let reloj: ReturnType<typeof setTimeout> | undefined
  const limite = new Promise<never>((_, no) => {
    reloj = setTimeout(() => no(new Error('la respuesta tardó más de 1 s')), 1000)
  })
  try {
    const r = await Promise.race([p, limite])
    return { status: r.status, texto: await r.text() }
  } finally {
    clearTimeout(reloj)
  }
}

/** Problemas de cada `<funciones>/<f>/index.ts` (`f` sin `_` inicial) que no queda envuelto ni con Sentry. */
function revisarFunciones(dir: string): string[] {
  const problemas: string[] = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const index = join(dir, e.name, 'index.ts')
    if (!e.isDirectory() || e.name.startsWith('_') || !existsSync(index)) continue
    const t = readFileSync(index, 'utf8')
    if (!t.includes('conObservabilidad(')) problemas.push(`${e.name}: sin conObservabilidad`)
    if (!/from\s+['"]\.\.\/_shared\/sentry\.ts['"]/.test(t)) problemas.push(`${e.name}: sin sentry`)
    if (['ingest', 'ingest-pushover'].includes(e.name) && !t.includes('crearRegistroJobs(')) {
      problemas.push(`${e.name}: sin crearRegistroJobs`)
    }
  }
  return problemas
}

describe('RF-37 · envoltorio', () => {
  it('RF-37 · C1 · la respuesta pasa sin cambios', async () => {
    const capturar = vi.fn()
    const ok = await conObservabilidad(fija(200, '{"ok":true}', { 'x-prueba': '1' }), { funcion: 'ingest', capturar })(pedido())
    expect(ok.status).toBe(200)
    expect(ok.headers.get('x-prueba')).toBe('1')
    expect(await ok.text()).toBe('{"ok":true}')
    const no = await conObservabilidad(fija(401, '{"ok":false}'), { funcion: 'ingest', capturar })(pedido())
    expect(no.status).toBe(401)
    expect(await no.text()).toBe('{"ok":false}')
    expect(capturar).not.toHaveBeenCalled()
  })

  it('RF-37 · C2 · un error lanzado va a Sentry y responde 500', async () => {
    const error = new Error('fallo con 2650.5 y k-prueba-123')
    const capturar = vi.fn()
    const r = await conObservabilidad(
      async () => {
        throw error
      },
      { funcion: 'detectar', capturar },
    )(pedido())
    expect(r.status).toBe(500)
    expect(await r.text()).toBe('{"ok":false}')
    await vi.waitFor(() => expect(capturar).toHaveBeenCalledTimes(1))
    expect(capturar.mock.calls[0]?.[0]).toBe(error)
    expect(capturar.mock.calls[0]?.[1]).toEqual({ funcion: 'detectar' })
  })

  it('RF-37 · C3 · una respuesta 5xx también va a Sentry', async () => {
    const capturar = vi.fn()
    const r = await conObservabilidad(fija(500, '{"error":"guardian_fallo"}'), { funcion: 'guardian', capturar })(pedido())
    expect(r.status).toBe(500)
    expect(await r.text()).toBe('{"error":"guardian_fallo"}')
    await vi.waitFor(() => expect(capturar).toHaveBeenCalledTimes(1))
    const [error, contexto] = capturar.mock.calls[0] ?? []
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('http_500')
    expect(contexto).toEqual({ funcion: 'guardian' })
  })

  it('RF-37 · C4 · jobs_runs al empezar y al terminar según el código', async () => {
    const casos = [
      { manejar: fija(200, ''), estado: 'ok', http: 200 },
      { manejar: fija(403, ''), estado: 'omitido', http: 403 },
      { manejar: fija(503, ''), estado: 'error', http: 503 },
      { manejar: lanza, estado: 'error', http: 500 },
    ]
    for (const c of casos) {
      const registrar = { empezar: vi.fn().mockResolvedValue('j-1'), terminar: vi.fn().mockResolvedValue(undefined) }
      const esperarFondo = vi.fn()
      await conObservabilidad(c.manejar, { funcion: 'ingest', capturar: vi.fn(), registrar, esperarFondo })(pedido())
      expect(esperarFondo).toHaveBeenCalled()
      for (const [promesa] of esperarFondo.mock.calls) expect(promesa).toBeInstanceOf(Promise)
      await Promise.all(esperarFondo.mock.calls.map(([promesa]) => promesa))
      expect(registrar.empezar).toHaveBeenCalledTimes(1)
      expect(registrar.empezar).toHaveBeenCalledWith('ingest')
      expect(registrar.terminar).toHaveBeenCalledTimes(1)
      expect(registrar.terminar).toHaveBeenCalledWith('j-1', c.estado, { http: c.http })
    }
  })

  it('RF-37 · C5 · el fondo nunca retrasa ni rompe la respuesta', async () => {
    const correr = (manejar: (r: Request) => Promise<Response>, opciones: Record<string, unknown>) =>
      antesDeUnSegundo(conObservabilidad(manejar, { funcion: 'ingest', capturar: vi.fn(), ...opciones })(pedido()))
    const bien = { status: 200, texto: '{"ok":true}' }
    const responde = fija(200, '{"ok":true}')

    expect(await correr(responde, { registrar: { empezar: nunca, terminar: nunca } })).toEqual(bien)

    const terminarB = vi.fn()
    const rechaza = { empezar: vi.fn().mockRejectedValue(new Error('x')), terminar: terminarB }
    const fondo: Promise<unknown>[] = []
    expect(await correr(responde, { registrar: rechaza, esperarFondo: (p: Promise<unknown>) => fondo.push(p) })).toEqual(bien)
    await Promise.allSettled(fondo)
    expect(terminarB).not.toHaveBeenCalled()

    const falla = {
      empezar: vi.fn().mockResolvedValue('j-1'),
      terminar: vi.fn(() => {
        throw new Error('x')
      }),
    }
    expect(await correr(responde, { registrar: falla })).toEqual(bien)

    expect(await correr(lanza, { capturar: nunca })).toEqual({ status: 500, texto: '{"ok":false}' })
  })

  it('RF-37 · C6 · Sentry sin payloads, secretos ni precios', () => {
    const evento = {
      event_id: 'e1',
      level: 'error',
      message: 'precio 2650.5',
      request: {
        url: 'https://x.invalid/radar?k=1',
        headers: { authorization: 'Bearer token-prueba' },
        data: '{"k":"secreto-prueba"}',
        cookies: 'a=b',
        query_string: 'k=1',
      },
      extra: { payload: { k: 'secreto-prueba' } },
      user: { email: 'persona@ejemplo.invalid', ip_address: '203.0.113.5' },
      breadcrumbs: [{ message: 'fetch secreto-prueba' }],
      contexts: { trace: { trace_id: 't' } },
      tags: { funcion: 'detectar', runtime: 'deno', simbolo: 'OANDA:XAUUSD' },
      exception: {
        values: [
          {
            type: 'Error',
            value: 'fallo con 2650.5',
            stacktrace: { frames: [{ filename: 'index.ts', function: 'f', lineno: 3, vars: { k: 'secreto-prueba' } }] },
          },
          { type: 'Error', value: 'http_500' },
        ],
      },
    }
    const limpio = (limpiarEvento as unknown as (e: unknown) => Record<string, unknown>)(evento)
    for (const clave of ['request', 'extra', 'user', 'breadcrumbs', 'contexts']) expect(limpio).not.toHaveProperty(clave)
    expect(limpio).toMatchObject({ event_id: 'e1', level: 'error', message: '[filtrado]' })
    expect(limpio['tags']).toEqual({ funcion: 'detectar', runtime: 'deno' })
    expect(limpio['exception']).toEqual({
      values: [
        {
          type: 'Error',
          value: '[filtrado]',
          stacktrace: { frames: [{ filename: 'index.ts', function: 'f', lineno: 3 }] },
        },
        { type: 'Error', value: 'http_500' },
      ],
    })
    const plano = JSON.stringify(limpio)
    for (const p of ['secreto-prueba', '2650.5', 'token-prueba', 'persona@', '203.0.113.5', 'XAUUSD']) {
      expect(plano).not.toContain(p)
    }
  })

  it('RF-37 · C9 · toda Edge Function lleva Sentry', () => {
    const funciones = fileURLToPath(new URL('../', import.meta.url))
    for (const f of ['ingest', 'ingest-pushover', 'detectar', 'guardian']) {
      expect(existsSync(join(funciones, f, 'index.ts')), f).toBe(true)
    }
    expect(revisarFunciones(funciones)).toEqual([])

    const temporal = mkdtempSync(join(tmpdir(), 'funciones-'))
    try {
      mkdirSync(join(temporal, 'nueva'))
      writeFileSync(join(temporal, 'nueva', 'index.ts'), 'Deno.serve(() => new Response())\n')
      expect(revisarFunciones(temporal).join(' · ')).toContain('nueva')
    } finally {
      rmSync(temporal, { recursive: true, force: true })
    }
  })
})
