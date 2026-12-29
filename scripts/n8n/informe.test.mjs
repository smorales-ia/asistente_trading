// RF-31 C11 a C15: bloque puro de RD-informe. Sin red ni Claude, con datos inventados.
import { describe, expect, it } from 'vitest'
import { armarLote, armarNotificacionInforme, estadoLote, leerResultado, mesAnterior } from './informe.mjs'

const FILAS = [{ combinacion_id: 'c-1', operaciones: 9, profit_factor: 1.2 }]
const linea = (tipo) =>
  JSON.stringify({
    custom_id: 'informe-2026-12',
    result: { type: tipo, message: { content: [{ type: 'text', text: 'Narrativa de prueba' }] } },
  })

describe('RF-31 · RD-informe', () => {
  it('RF-31 · C11 · mes anterior al día 1', () => {
    expect(mesAnterior('2027-01-01T10:00:00Z')).toBe('2026-12')
    expect(mesAnterior('2026-03-01T10:00:00Z')).toBe('2026-02')
  })

  it('RF-31 · C12 · lote de Claude Batch solo con las métricas', () => {
    const { requests } = armarLote(FILAS, { system: 'Instrucciones de prueba', mes: '2026-12' })
    expect(requests).toHaveLength(1)
    expect(requests[0].custom_id).toBe('informe-2026-12')
    expect(requests[0].params.model).toBe('claude-sonnet-5-5')
    expect(requests[0].params.system).toBe('Instrucciones de prueba')
    expect(Number.isInteger(requests[0].params.max_tokens)).toBe(true)
    expect(requests[0].params.max_tokens).toBeGreaterThan(0)
    expect(requests[0].params.messages).toEqual([{ role: 'user', content: JSON.stringify(FILAS) }])
  })

  it('RF-31 · C13 · esperar hasta que el lote termine', () => {
    const entradas = [
      { processing_status: 'in_progress' },
      { processing_status: 'canceling' },
      { processing_status: 'ended' },
      {},
      null,
    ]
    expect(entradas.map((e) => estadoLote(e))).toEqual(['esperar', 'esperar', 'listo', 'error', 'error'])
  })

  it('RF-31 · C14 · narrativa del resultado o null', () => {
    expect(leerResultado(linea('succeeded'), 'informe-2026-12')).toBe('Narrativa de prueba')
    expect(leerResultado(linea('errored'), 'informe-2026-12')).toBeNull()
    expect(leerResultado(linea('succeeded'), 'informe-2026-11')).toBeNull()
    expect(leerResultado('esto no es JSON', 'informe-2026-12')).toBeNull()
  })

  it('RF-31 · C15 · notificación mensual, también sin narrativa', () => {
    const esperado = (narrativa) => ({
      tipo: 'informe',
      prioridad: 'normal',
      canal: 'email',
      payload: { mes: '2026-12', narrativa, metricas: FILAS, informe_ruta: 'informes/2026-12.md' },
    })
    for (const narrativa of [null, 'Narrativa de prueba']) {
      expect(armarNotificacionInforme({ mes: '2026-12', filas: FILAS, narrativa })).toEqual(esperado(narrativa))
    }
  })
})
