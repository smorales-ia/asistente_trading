// RF-27 · C3 (tarea 152 · Spec §4.6 RF-27 P3): las incoherencias se guardan con la explicación y no avisan. Base y Claude
// son mocks; sin red; datos inventados. Verde de entrada: la premisa se midió en la spec §2.
import { describe, expect, it, vi } from 'vitest'
import { PROMPT_EXPLICACION_V1 } from '../../../packages/radar-core/src/redactor/explicacion.ts'
import { manejarPeticion } from './redactar.ts'

const CLAVE = 'clave-de-prueba-no-real'
const SENAL_ID = '22222222-2222-2222-2222-222222222222'
const PROMPT_ID = '33333333-3333-3333-3333-333333333333'
const JOB = '99999999-9999-9999-9999-999999999999'
const INCOHERENCIA = 'El stop queda sobre la entrada en una compra.'
const SENAL = {
  id: SENAL_ID, estado: 'notificada', lado: 'largo', entrada: 2002, stop: 1972, objetivo: 2062, pasos: 16,
  riesgo_real_pct: 0.96, margen_pct: 3.2032, prompt_id: null, explicacion: null,
}
const SALIDA = {
  linea_1: 'Señal de compra con entrada en 2.002 (orden buy-stop).',
  linea_2: 'Stop en 1.972 y objetivo en 2.062.',
  linea_3: 'Tamaño de 16 pasos.',
  linea_4: 'Riesgo real de 0,96 % del capital.',
  linea_5: 'Margen usado de 3,2 % del capital.',
  incoherencias: [INCOHERENCIA],
}

describe('RF-27 · redactar con incoherencias', () => {
  it('RF-27 · C3 · las incoherencias se guardan con la explicación y no avisan', async () => {
    const llamadas: string[] = []
    const metodos = {
      iniciarJob: vi.fn(async (_job: string, _detalle: unknown) => JOB),
      leerSenal: vi.fn(async (_id: string) => structuredClone(SENAL)),
      promptActivo: vi.fn(async () => ({ id: PROMPT_ID, ...PROMPT_EXPLICACION_V1, activo: true })),
      guardarExplicacion: vi.fn(async (_id: string, _explicacion: unknown, _prompt: string, _rechazado: boolean) => true),
      terminarJob: vi.fn(async (_id: string, _cierre: { estado: string; detalle: unknown }) => {}),
    }
    const db = new Proxy(metodos, {
      get: (destino, nombre) => {
        llamadas.push(String(nombre))
        return Reflect.get(destino, nombre) as unknown
      },
    })
    const claude = { crear: vi.fn(async (_params: unknown) => ({ content: [{ type: 'text', text: JSON.stringify(SALIDA) }] })) }
    const req = new Request('http://localhost/functions/v1/redactar', {
      method: 'POST',
      headers: { authorization: `Bearer ${CLAVE}` },
      body: JSON.stringify({ senal_id: SENAL_ID }),
    })

    const res = await manejarPeticion(req, { clave: CLAVE, db: db as never, claude: claude as never })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ resultado: 'explicada' })
    expect(metodos.guardarExplicacion).toHaveBeenCalledTimes(1)
    expect(metodos.guardarExplicacion).toHaveBeenCalledWith(SENAL_ID, SALIDA, PROMPT_ID, false)
    const guardada = metodos.guardarExplicacion.mock.calls[0]![1] as Record<string, unknown>
    expect(Object.keys(guardada).sort()).toEqual(['incoherencias', 'linea_1', 'linea_2', 'linea_3', 'linea_4', 'linea_5'])
    expect(guardada['incoherencias']).toEqual([INCOHERENCIA])
    expect(metodos.terminarJob).toHaveBeenCalledTimes(1)
    expect(metodos.terminarJob).toHaveBeenCalledWith(JOB, { estado: 'ok', detalle: { senal_id: SENAL_ID, resultado: 'explicada' } })
    expect([...new Set(llamadas)].sort()).toEqual(['guardarExplicacion', 'iniciarJob', 'leerSenal', 'promptActivo', 'terminarJob'])
  })
})
