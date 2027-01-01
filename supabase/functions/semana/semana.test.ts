// Tarea 152 · RF-31 · Edge Function `semana` (C4 a C6). La base es un mock en memoria; sin red, datos inventados.
//   manejarPeticion(req, { clave, db, ahora })
//   db.parametrosVigentes() → fila de `parametros` con vigente = true, o null
//   db.posiciones() → filas de `posiciones`
//   db.guardarSemana(fila) → el único insert, en `parametros_semana`
import { describe, expect, it, vi } from 'vitest'
import { manejarPeticion } from './semana.ts'

const CLAVE = 'clave-de-prueba-no-real'
/** Domingo 27-dic-2026, 19:30 de Chile. */
const AHORA = new Date('2026-12-27T22:30:00Z')
const DETALLE = 'detalle-interno-de-prueba'
const PARAMETROS = { version: 1, contenido: { capital: { base_usd: 5000 } } }

const cerrada = (abierta: string, cerradaEn: string, resultado: number, r: number) => ({
  estado: 'cerrada',
  abierta_en: abierta,
  cerrada_en: cerradaEn,
  resultado_usd: resultado,
  r_real: r,
})

const POSICIONES = [
  cerrada('2026-11-02T21:10:00Z', '2026-11-05T21:00:00Z', 200, 0.8),
  cerrada('2026-11-10T21:10:00Z', '2026-11-12T21:00:00Z', -300, -1),
  cerrada('2026-11-17T21:10:00Z', '2026-11-19T21:00:00Z', -150, -0.5),
  { estado: 'abierta', abierta_en: '2026-12-01T21:10:00Z', cerrada_en: null, resultado_usd: null, r_real: null },
]

function base(parametros: unknown = PARAMETROS, posiciones: unknown[] | Error = POSICIONES) {
  return {
    parametrosVigentes: vi.fn(async () => structuredClone(parametros) as never),
    posiciones: vi.fn(async (): Promise<never[]> => {
      if (posiciones instanceof Error) throw posiciones
      return structuredClone(posiciones) as never[]
    }),
    guardarSemana: vi.fn(async (_fila: unknown) => {}),
  }
}

const pedido = (autorizacion?: string): Request =>
  new Request('http://localhost/functions/v1/semana', {
    method: 'POST',
    headers: autorizacion === undefined ? {} : { authorization: autorizacion },
    body: '{}',
  })

describe('Tanda 3 · RF-31 · semana', () => {
  it('RF-31 · C4 · calcula con radar-core y guarda la foto de la semana', async () => {
    const noLlenada = {
      ...cerrada('2026-11-24T21:10:00Z', '2026-11-25T21:00:00Z', 0, 0),
      resultado_usd: null,
      motivo_cierre: 'no_llenada',
    }
    for (const posiciones of [POSICIONES, [...POSICIONES, noLlenada]]) {
      const db = base(PARAMETROS, posiciones)
      const r = await manejarPeticion(pedido(`Bearer ${CLAVE}`), { clave: CLAVE, db, ahora: AHORA })
      expect(r.status).toBe(200)
      const cuerpo = (await r.json()) as Record<string, unknown>
      expect(cuerpo).toEqual({ semana: '2026-12-28', escalon_riesgo_pct: 0.5, drawdown_pct: expect.closeTo(8.653846, 5) })
      expect(db.guardarSemana).toHaveBeenCalledTimes(1)
      expect(db.guardarSemana.mock.calls[0]?.[0]).toEqual({
        semana: '2026-12-28',
        escalon_riesgo_pct: 0.5,
        drawdown_pct: cuerpo['drawdown_pct'],
        sesgo: null,
      })
    }
  })

  it('RF-31 · C5 · solo con la clave del service role', async () => {
    const db = base()
    for (const autorizacion of ['Bearer otra-clave', undefined]) {
      const r = await manejarPeticion(pedido(autorizacion), { clave: CLAVE, db, ahora: AHORA })
      expect(r.status).toBe(401)
      expect(await r.text()).toBe('{"error":"no_autorizado"}')
    }
    const sinClave = await manejarPeticion(pedido(`Bearer ${CLAVE}`), { clave: '', db, ahora: AHORA })
    expect(sinClave.status).toBe(500)
    expect(await sinClave.text()).toBe('{"error":"semana_fallo"}')
    for (const llamada of Object.values(db)) expect(llamada).not.toHaveBeenCalled()
  })

  it('RF-31 · C6 · sin parámetros o con un fallo no guarda nada', async () => {
    const casos = [
      base(null),
      base({ contenido: { capital: {} } }),
      base(PARAMETROS, new Error(`PostgREST respondió 500 ${DETALLE}`)),
    ]
    for (const [i, db] of casos.entries()) {
      const r = await manejarPeticion(pedido(`Bearer ${CLAVE}`), { clave: CLAVE, db, ahora: AHORA })
      expect(r.status, `caso ${i}`).toBe(500)
      expect(await r.text(), `caso ${i}`).toBe('{"error":"semana_fallo"}')
      expect(db.guardarSemana, `caso ${i}`).not.toHaveBeenCalled()
    }
  })
})
