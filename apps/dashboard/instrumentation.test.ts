// RF-37 C22: Sentry de servidor del dashboard. `@sentry/nextjs` simulado: nada sale a la red.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const sentry = vi.hoisted(() => ({ init: vi.fn(), captureRequestError: vi.fn() }))
vi.mock('@sentry/nextjs', () => sentry)

const DSN = 'https://publica@o0.ingest.invalid/1'

async function registrar(dsn: string, runtime: string, entorno: string | undefined) {
  vi.resetModules()
  sentry.init.mockClear()
  vi.stubEnv('SENTRY_DSN', dsn)
  vi.stubEnv('NEXT_RUNTIME', runtime)
  vi.stubEnv('VERCEL_ENV', entorno)
  const modulo = await import('./instrumentation')
  const filtro = await import('./lib/observabilidad')
  await modulo.register()
  return { modulo, limpiarEvento: filtro.limpiarEvento }
}

beforeEach(() => {
  sentry.init.mockClear()
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('RF-37 · instrumentation', () => {
  it('RF-37 · C22 · Sentry de servidor solo con DSN', async () => {
    for (const runtime of ['nodejs', 'edge']) {
      const { limpiarEvento } = await registrar(DSN, runtime, 'preview')
      expect(sentry.init).toHaveBeenCalledTimes(1)
      const opciones = sentry.init.mock.calls[0]?.[0] as Record<string, unknown>
      expect(opciones).toMatchObject({ dsn: DSN, environment: 'preview', sendDefaultPii: false, tracesSampleRate: 0 })
      expect(opciones['beforeSend']).toBe(limpiarEvento)
    }

    await registrar(DSN, 'nodejs', undefined)
    expect(sentry.init).toHaveBeenCalledTimes(1)
    expect((sentry.init.mock.calls[0]?.[0] as Record<string, unknown>)['environment']).toBe('development')

    const { modulo } = await registrar('', 'nodejs', 'preview')
    expect(sentry.init).not.toHaveBeenCalled()
    expect(modulo.onRequestError).toBe(sentry.captureRequestError)
  })
})
