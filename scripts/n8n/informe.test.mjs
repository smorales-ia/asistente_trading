// RF-31 C11 a C15: bloque puro de RD-informe. Sin red ni Claude, con datos inventados.
// Tarea 152 · RF-28 (C18 a C21): lote con salida estructurada, narrativa en JSON e informe en Storage.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as informe from './informe.mjs'
import { armarLote, armarNotificacionInforme, estadoLote, leerResultado, mesAnterior } from './informe.mjs'

const FILAS = [{ combinacion_id: 'c-1', operaciones: 9, profit_factor: 1.2 }]
// RF-28: el modelo responde el JSON del `schema_json` del prompt (`{ narrativa }`).
const linea = (tipo, text = JSON.stringify({ narrativa: 'Narrativa de prueba' })) =>
  JSON.stringify({
    custom_id: 'informe-2026-12',
    result: { type: tipo, message: { content: [{ type: 'text', text }] } },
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

const ESQUEMA = {
  type: 'object',
  properties: { narrativa: { type: 'string' } },
  required: ['narrativa'],
  additionalProperties: false,
}
const MARCO = 'RN-46 es un piso de seguridad, no un monitor; una cifra mensual mala no es un veredicto.'

const flujo = () =>
  JSON.parse(readFileSync(new URL('../../n8n/workflows/pruebas/RD-informe.json', import.meta.url), 'utf8'))
const nodo = (nombre) => flujo().nodes.find((n) => n.name === nombre)

/** Corre el nodo Code del JSON con los datos de los nodos anteriores; un nodo sin datos lanza, como en n8n. */
function correrNodo(nombre, datos) {
  const $ = (anterior) => {
    if (!(anterior in datos)) throw new Error(`sin datos de ${anterior}`)
    const items = [datos[anterior]].flat().map((json) => ({ json }))
    return { first: () => items[0], all: () => items }
  }
  return new Function('$', nodo(nombre).parameters.jsCode)($)[0].json
}

describe('Tanda 3 · RF-28 · RD-informe', () => {
  it('RF-28 · C18 · RD-informe lee el mes y no toca combinaciones ni parametros', () => {
    expect(nodo('Leer métricas').parameters.url).toContain('/rest/v1/metricas_mensuales?')
    expect(nodo('Leer métricas').parameters.url).toContain('mes=eq.{{ $json.mes }}-01')
    const select = /[?&]select=([^&]*)/.exec(nodo('Leer instrucciones').parameters.url)?.[1] ?? ''
    expect(select.split(',').sort()).toEqual(['schema_json', 'system'])
    const urls = flujo().nodes.map((n) => String(n.parameters.url ?? '')).filter((u) => u !== '')
    expect(urls.length).toBeGreaterThan(0)
    for (const url of urls) expect(url).not.toMatch(/\/rest\/v1\/(combinaciones|parametros)/)
  })

  it('RF-28 · C19 · lote con salida estructurada', () => {
    const { requests } = armarLote(FILAS, { system: 'Instrucciones de prueba', schema: ESQUEMA, mes: '2026-10' })
    expect(requests).toHaveLength(1)
    const { params } = requests[0]
    expect(params.model).toBe('claude-sonnet-5-5')
    expect(params.output_config).toEqual({ effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } })
    expect(params.messages).toEqual([{ role: 'user', content: JSON.stringify(FILAS) }])
    expect(params).not.toHaveProperty('temperature')
  })

  it('RF-28 · C19 · el nodo «Armar lote» pasa el schema_json del prompt', () => {
    const salida = correrNodo('Armar lote', {
      'Mes anterior': { mes: '2026-10' },
      'Leer métricas': FILAS,
      'Leer instrucciones': { system: 'Instrucciones de prueba', schema_json: ESQUEMA },
    })
    expect(salida.lote.requests[0].params.output_config).toEqual({
      effort: 'low',
      format: { type: 'json_schema', schema: ESQUEMA },
    })
  })

  it('RF-28 · C20 · narrativa del JSON o null', () => {
    const id = 'informe-2026-12'
    expect(leerResultado(linea('succeeded', '{"narrativa":"Texto de prueba"}'), id)).toBe('Texto de prueba')
    expect(leerResultado(linea('succeeded', 'esto no es JSON'), id)).toBeNull()
    expect(leerResultado(linea('errored', '{"narrativa":"Texto de prueba"}'), id)).toBeNull()
  })

  it('RF-28 · C21 · informe en Storage sin y con narrativa', () => {
    expect(informe.armarMarkdown, 'falta armarMarkdown en informe.mjs').toBeTypeOf('function')
    const sin = informe.armarMarkdown({ mes: '2026-10', filas: FILAS, narrativa: null }).split('\n')
    const con = informe.armarMarkdown({ mes: '2026-10', filas: FILAS, narrativa: 'Texto de prueba' }).split('\n')
    expect(sin).toContain('Sin narrativa este mes.')
    expect(con).toContain('Texto de prueba')
    expect(con).not.toContain('Sin narrativa este mes.')
    for (const lineas of [sin, con]) {
      expect(lineas).toContain(MARCO)
      expect(lineas).toContain('## Métricas')
      expect(lineas.slice(lineas.indexOf('## Métricas')).join('\n')).toContain('c-1')
    }
  })

  it('RF-28 · C21 · el nodo «Armar informe» guarda ese informe cuando Claude no responde', () => {
    // Sin «Bajar resultado»: el lote falló o no se creó.
    const salida = correrNodo('Armar informe', { 'Armar lote': { mes: '2026-10', filas: FILAS } })
    const lineas = salida.markdown.split('\n')
    expect(lineas).toContain('Sin narrativa este mes.')
    expect(lineas).toContain(MARCO)
    expect(lineas).toContain('## Métricas')
    expect(salida.fila.payload).toMatchObject({ mes: '2026-10', narrativa: null, metricas: FILAS })
  })
})
