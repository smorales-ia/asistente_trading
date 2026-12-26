// RF-24 · Edge Function `guardian` (C9 a C13). La base es un mock en memoria; sin red.
// Contrato que fija este test:
//   correrGuardian(db, ahora: Date)
//   manejarPeticion(req: Request, { clave, db, ahora: Date }) → Promise<Response>; el 200 trae el resumen en la raíz
//   db.iniciarJob(job) → Promise<id>
//   db.posicionesGuardian() → Promise<filas[]>  (la forma de `posicion()`, de abajo)
//   db.registrarEvaluacion({ posicion_id, dia, regla, accion, datos }) → Promise<boolean>  (true = fila nueva)
//   db.terminarJob(id, { estado, detalle }) → Promise<void>
import { describe, expect, it, vi } from 'vitest'
import { correrGuardian, manejarPeticion } from './guardian.ts'

const JOB = '33333333-3333-3333-3333-333333333333'
const POSICION = '44444444-4444-4444-4444-444444444444'
const OTRA = '55555555-5555-5555-5555-555555555555'
const CLAVE = 'clave-de-prueba-no-real'
const AHORA = new Date('2026-03-17T21:10:00Z')
const TEXTO_INTERNO = 'fallo interno de prueba'
const RESUMEN_C9 = { posiciones: 1, evaluadas: 1, nuevas: 1, omitidas_mercado_cerrado: 0, sin_vela: 0, errores: 0 }
const HORARIO = { dias: [1, 2, 3, 4, 5], feriados: ['2026-12-25'] }

function velas(hasta: string) {
  const out: { ts: string; high: number; low: number; close: number; ema50: number }[] = []
  for (let ms = Date.parse('2026-03-02T00:00:00Z'); ms <= Date.parse(`${hasta}T00:00:00Z`); ms += 86_400_000) {
    const d = new Date(ms)
    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue
    out.push({ ts: `${d.toISOString().slice(0, 10)}T21:00:05Z`, high: 104, low: 96, close: 101, ema50: 98 })
  }
  return out
}

const posicion = (extra: Record<string, unknown> = {}) => ({
  id: POSICION,
  activo_id: 'xauusd',
  lado: 'largo',
  estrategia_id: 'E5',
  variante_gestion: 'sin_be',
  timeframe: '1d',
  entrada_real: 100,
  stop_inicial: 95,
  stop_actual: 95,
  abierta_en: '2026-03-02T20:30:00Z',
  horario_mercado: null,
  velas: velas('2026-03-17'),
  ...extra,
})

function base(posiciones: unknown[] | Error = [posicion()], esNueva = true) {
  return {
    iniciarJob: vi.fn(async (_job: string) => JOB),
    posicionesGuardian: vi.fn(async (): Promise<never[]> => {
      if (posiciones instanceof Error) throw posiciones
      return structuredClone(posiciones) as never[]
    }),
    registrarEvaluacion: vi.fn(async (_evaluacion: unknown) => esNueva),
    terminarJob: vi.fn(async (_id: string, _cierre: { estado: string; detalle: unknown }) => {}),
  }
}

/** Afirma que el job se cerró exactamente una vez y devuelve con qué. */
function cierre(db: ReturnType<typeof base>): { estado: string; detalle: unknown } {
  expect(db.terminarJob).toHaveBeenCalledTimes(1)
  const [id, datos] = db.terminarJob.mock.calls[0] ?? []
  expect(id).toBe(JOB)
  return datos as { estado: string; detalle: unknown }
}

const pedido = (autorizacion?: string): Request =>
  new Request('http://localhost/functions/v1/guardian', {
    method: 'POST',
    headers: autorizacion === undefined ? {} : { authorization: autorizacion },
  })

describe('RF-24 · correrGuardian', () => {
  it('C9 · día 15 registra t15 y cierra el job en ok', async () => {
    const db = base()
    await correrGuardian(db, AHORA)

    expect(db.iniciarJob).toHaveBeenCalledTimes(1)
    expect(db.iniciarJob).toHaveBeenCalledWith('guardian')
    expect(db.iniciarJob.mock.invocationCallOrder[0]).toBeLessThan(db.posicionesGuardian.mock.invocationCallOrder[0] as number)
    expect(db.registrarEvaluacion).toHaveBeenCalledTimes(1)
    expect(db.registrarEvaluacion.mock.calls[0]?.[0]).toMatchObject({
      posicion_id: POSICION,
      dia: '2026-03-17',
      regla: 't15',
      accion: 'cerrar',
      datos: { dias: 15, r_flotante: 0.2, activo_id: 'xauusd', lado: 'largo' },
    })
    expect(cierre(db)).toEqual({ estado: 'ok', detalle: RESUMEN_C9 })
  })

  it('C9 · una evaluación que ya existía no cuenta como nueva', async () => {
    const db = base([posicion()], false)
    await correrGuardian(db, AHORA)
    expect(db.registrarEvaluacion).toHaveBeenCalledTimes(1)
    expect(cierre(db)).toEqual({ estado: 'ok', detalle: { ...RESUMEN_C9, nuevas: 0 } })
  })

  it('C9 · sin regla cumplida igual registra la evaluación «ninguna»', async () => {
    const db = base([posicion({ velas: velas('2026-03-09') })])
    await correrGuardian(db, new Date('2026-03-09T21:10:00Z'))
    expect(db.registrarEvaluacion).toHaveBeenCalledTimes(1)
    expect(db.registrarEvaluacion.mock.calls[0]?.[0]).toMatchObject({
      posicion_id: POSICION,
      dia: '2026-03-09',
      regla: 'ninguna',
      accion: 'ninguna',
    })
  })

  it('C10 · mercado cerrado no corre; sin vela de hoy no evalúa', async () => {
    const cerrado = base([posicion({ horario_mercado: HORARIO })])
    await correrGuardian(cerrado, new Date('2026-12-25T22:10:00Z'))
    expect(cerrado.registrarEvaluacion).not.toHaveBeenCalled()
    expect(cierre(cerrado)).toMatchObject({
      estado: 'omitido',
      detalle: { posiciones: 1, evaluadas: 0, omitidas_mercado_cerrado: 1 },
    })

    const sinVela = base([posicion({ horario_mercado: HORARIO, velas: velas('2026-03-16') })])
    await correrGuardian(sinVela, AHORA)
    expect(sinVela.registrarEvaluacion).not.toHaveBeenCalled()
    expect(cierre(sinVela)).toMatchObject({
      estado: 'ok',
      detalle: { posiciones: 1, evaluadas: 0, sin_vela: 1, omitidas_mercado_cerrado: 0 },
    })
  })

  it('C10 · un horario mal formado cuenta como error y no frena las demás posiciones', async () => {
    const db = base([posicion({ id: OTRA, horario_mercado: { dias: 'lunes' } }), posicion()])
    await correrGuardian(db, AHORA).catch(() => undefined)
    expect(db.registrarEvaluacion).toHaveBeenCalledTimes(1)
    expect(db.registrarEvaluacion.mock.calls[0]?.[0]).toMatchObject({ posicion_id: POSICION })
    expect(cierre(db)).toMatchObject({ estado: 'error', detalle: { posiciones: 2, evaluadas: 1, errores: 1 } })
  })

  it('C11 · un fallo deja jobs_runs en error sin el texto interno', async () => {
    const db = base(new Error(TEXTO_INTERNO))
    await correrGuardian(db, AHORA).catch(() => undefined)
    const datos = cierre(db)
    expect(datos.estado).toBe('error')
    expect(JSON.stringify(datos)).not.toContain(TEXTO_INTERNO)
    expect(db.registrarEvaluacion).not.toHaveBeenCalled()
  })
})

describe('RF-24 · manejarPeticion', () => {
  it('C12 · solo el service role lanza el guardián', async () => {
    const db = base()
    for (const autorizacion of [undefined, 'Bearer otra-clave']) {
      const r = await manejarPeticion(pedido(autorizacion), { clave: CLAVE, db, ahora: AHORA })
      expect(r.status).toBe(401)
      const texto = await r.text()
      expect(texto).toBe('{"error":"no_autorizado"}')
      expect(texto).not.toContain(CLAVE)
    }
    for (const llamada of Object.values(db)) expect(llamada).not.toHaveBeenCalled()

    const r = await manejarPeticion(pedido(`Bearer ${CLAVE}`), { clave: CLAVE, db, ahora: AHORA })
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject(RESUMEN_C9)
    expect(db.registrarEvaluacion).toHaveBeenCalledTimes(1)
  })

  it('C13 · error sin detalle técnico', async () => {
    const db = base(new Error(TEXTO_INTERNO))
    const r = await manejarPeticion(pedido(`Bearer ${CLAVE}`), { clave: CLAVE, db, ahora: AHORA })
    expect(r.status).toBe(500)
    expect(await r.text()).toBe('{"error":"guardian_fallo"}')
  })
})
