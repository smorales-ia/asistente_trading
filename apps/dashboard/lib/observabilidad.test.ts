// RF-37 C21: filtro de Sentry del servidor del dashboard (misma regla que el de las Edge Functions, C6).
import { describe, expect, it } from 'vitest'
import { limpiarEvento } from './observabilidad'

describe('RF-37 · Sentry del dashboard', () => {
  it('RF-37 · C21 · Sentry del dashboard sin payloads ni secretos', () => {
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
})
