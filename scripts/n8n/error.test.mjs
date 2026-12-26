// RF-31 C16 y C17: bloque puro de RD-error. Sin red, con datos inventados.
import { describe, expect, it } from 'vitest'
import { armarError } from './error.mjs'

describe('RF-31 · RD-error', () => {
  it('RF-31 · C16 · fila de error y push sin el mensaje del error', () => {
    const salida = armarError({
      execution: { id: '101', lastNodeExecuted: 'Leer métricas', error: { message: 'fallo con clave sk-ejemplo-no-real' } },
      workflow: { id: 'wf-1', name: 'RD-informe' },
    })
    expect(salida.job).toEqual({
      job: 'RD-error',
      estado: 'error',
      detalle: { workflow: 'RD-informe', nodo: 'Leer métricas', ejecucion_id: '101' },
    })
    expect(salida.push).toMatchObject({ priority: 2, retry: 60, expire: 7200 })
    expect(salida.push.title.startsWith('🔴 SISTEMA · ')).toBe(true)
    expect(salida.push.title).toContain('RD-informe')
    expect(salida.push.message).toContain('Leer métricas')
    for (const clave of ['token', 'user', 'callback']) expect(salida.push).not.toHaveProperty(clave)
    expect(JSON.stringify(salida)).not.toContain('sk-ejemplo-no-real')
    expect(JSON.stringify(salida)).not.toContain('fallo con clave')
  })

  it('RF-31 · C17 · falla del disparador sin ejecución', () => {
    const salida = armarError({
      trigger: { error: { message: 'x' }, mode: 'trigger' },
      workflow: { id: 'wf-2', name: 'RD-watchdog' },
    })
    expect(salida.job.detalle).toEqual({ workflow: 'RD-watchdog', nodo: null, ejecucion_id: null })
    expect(salida.push.title).toContain('RD-watchdog')
  })
})
