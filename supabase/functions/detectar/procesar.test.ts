// RF-23 · Edge Function `detectar` (C14 a C21). La base es un mock en memoria; sin red.
// Contrato que fija este test: procesarEvento(eventoId, db) → Promise<{ status }>, con `db`:
//   select(tabla, filtros?) → Promise<filas[]>   filtros = { columna: valor } (igualdad) o { columna: [valores] } (alguno)
//   insert(tabla, fila)     → Promise<fila>      devuelve la fila con su `id`
//   update(tabla, filtros, cambios) → Promise<void>
//   upsert(tabla, fila, claves)     → Promise<void>   actualiza la fila que calza en `claves` o la inserta
// Las filas traen solo columnas del esquema (migraciones 0002, 0006 y 0012) y `parametros.contenido` la forma de
// params.yaml: la clase y el tope de stop de cada activo no están en la base.
import { describe, expect, it, vi } from 'vitest'
import { procesarEvento } from './procesar.ts'

type Fila = Record<string, unknown>
const EVENTO = '11111111-1111-1111-1111-111111111111'
const COMBINACION = '22222222-2222-2222-2222-222222222222'
const CLAVE = 'clave-de-prueba'
const AVISO = { s: 'largo', t: '2026-03-03T22:00:00Z', c: 1995, hi: 2000, lo: 1990, atr14: 20 }
const PAYLOAD = { ...AVISO, sym: 'XAUUSD', v: 1, k: CLAVE }

const PARAMS = {
  capital: { base_usd: 5000, minimo_usd: 3000 },
  entrada: { offset_atr: 0.1 },
  stop: { atr_periodo: 14, atr_mult: 1.5 },
  objetivo: { r: 2, e3_min_r: 1 },
  e5: { ventana_velas: { '1d': 252, '4h': 1512 } },
  portafolio: {
    clusters: { risk_on: ['spx', 'ndx', 'btcusdt'] },
    anti_usd_largos: ['eurusd', 'xauusd', 'spx', 'ndx', 'btcusdt'],
  },
  fin_de_semana: { riesgo_max_pct: 2 },
  veto_macro: { horas_previas: 24 },
}

const activo = (id: string, valor_por_paso: number, margen_pct: number): Fila => ({
  id, nombre: id, instrumento_vivo: id.toUpperCase(), broker: 'broker de prueba', paso: 1, valor_por_paso, minimo_nocional: 0,
  margen_pct, permite_corto: true, cluster: 'anti_usd', tasa_largo: 6, tasa_corto: 1, spread_costo: 0.5, no_visto: false,
})

const COMBO: Fila = {
  id: COMBINACION, estrategia_id: 'E5', activo_id: 'xauusd', timeframe: '1d', decision: 'activa', params_hash: 'hash-prueba',
  params: PARAMS, variante_gestion: 'sin_be', veto_macro: false,
}

/** La posición abierta de eurusd de C3. */
const EUR: Fila = {
  id: 'pos-eur', senal_id: 'senal-eur', activo_id: 'eurusd', lado: 'largo', estado: 'abierta', entrada_real: 1.1,
  stop_inicial: 1.095, stop_actual: 1.095, pasos: 1, abierta_en: '2026-03-02T22:30:00Z', cerrada_en: null,
  resultado_usd: null, r_real: null,
}

interface Opciones {
  payload?: Fila
  combinaciones?: Fila[]
  posiciones?: Fila[]
  senales?: Fila[]
  fallaEn?: string
}

function base(o: Opciones = {}) {
  const tablas: Record<string, Fila[]> = {
    eventos_webhook: [
      {
        id: EVENTO, alert_name: 'e5_xauusd_1d', symbol: 'XAUUSD', bar_time: '2026-03-03T22:00:00+00:00',
        payload: o.payload ?? PAYLOAD, procesado_en: null,
      },
    ],
    activos: [activo('xauusd', 0.1, 5), activo('eurusd', 1000, 3.33)],
    combinaciones: o.combinaciones ?? [COMBO],
    parametros: [{ version: 3, vigente: true, contenido: PARAMS }],
    posiciones: o.posiciones ?? [],
    senales: o.senales ?? [],
    eventos_macro: [],
    notificaciones: [],
    jobs_runs: [],
    alertas_tv: [],
  }
  const ordenes: { op: string; tabla: string; args: unknown[] }[] = []
  let n = 0
  const calza = (f: Fila, filtros: Fila = {}): boolean =>
    Object.entries(filtros).every(([c, v]) => (Array.isArray(v) ? v.includes(f[c]) : f[c] === v))
  const anotar = (op: string, tabla: string, ...args: unknown[]) =>
    ordenes.push({ op, tabla, args: structuredClone([tabla, ...args]) })
  const db = {
    select: vi.fn(async (tabla: string, filtros?: Fila): Promise<Fila[]> => {
      anotar('select', tabla, filtros)
      if (o.fallaEn === tabla) throw new Error('fallo de red')
      return structuredClone((tablas[tabla] ?? []).filter((f) => calza(f, filtros)))
    }),
    insert: vi.fn(async (tabla: string, fila: Fila): Promise<Fila> => {
      anotar('insert', tabla, fila)
      const nueva = { id: `${tabla}-${++n}`, ...structuredClone(fila) }
      ;(tablas[tabla] ??= []).push(nueva)
      return nueva
    }),
    update: vi.fn(async (tabla: string, filtros: Fila, cambios: Fila): Promise<void> => {
      anotar('update', tabla, filtros, cambios)
      for (const f of tablas[tabla] ?? []) if (calza(f, filtros)) Object.assign(f, cambios)
    }),
    upsert: vi.fn(async (tabla: string, fila: Fila, claves: unknown): Promise<void> => {
      anotar('upsert', tabla, fila, claves)
    }),
  }
  const escrituras = () => ordenes.filter((x) => x.op !== 'select')
  const de = (op: string, tabla: string) => ordenes.filter((x) => x.op === op && x.tabla === tabla)
  const filasInsertadas = (tabla: string): Fila[] => de('insert', tabla).map((x) => x.args[1] as Fila)
  return { db, tablas, ordenes, escrituras, de, filasInsertadas }
}

const procesar = procesarEvento as unknown as (id: string, db: unknown) => Promise<{ status: number }>

/** La fila de jobs_runs tal como quedó. */
function job(m: ReturnType<typeof base>): Fila {
  expect(m.filasInsertadas('jobs_runs')).toHaveLength(1)
  return m.tablas['jobs_runs']?.[0] as Fila
}

function tieneClave(v: unknown, clave: string): boolean {
  if (v === null || typeof v !== 'object') return false
  return Object.entries(v).some(([c, hijo]) => c === clave || tieneClave(hijo, clave))
}

const sinAvisos = (m: ReturnType<typeof base>): void => {
  expect(m.de('insert', 'senales')).toHaveLength(0)
  expect(m.de('insert', 'notificaciones')).toHaveLength(0)
}

async function correr(o: Opciones = {}) {
  const m = base(o)
  const r = await procesar(EVENTO, m.db)
  return { m, r }
}

describe('RF-23 · procesarEvento', () => {
  it('C14 · señal nueva: senales, dos notificaciones y procesado_en', async () => {
    const { m, r } = await correr()
    expect(r.status).toBe(200)
    const senales = m.filasInsertadas('senales')
    expect(senales).toHaveLength(1)
    const s = senales[0] as Fila
    expect(s).toMatchObject({
      evento_id: EVENTO, combinacion_id: COMBINACION, activo_id: 'xauusd', estrategia_id: 'E5', lado: 'largo',
      estado: 'nueva', pasos: 16, parametros_version: 3, params_hash: 'hash-prueba',
    })
    expect(s['entrada']).toBeCloseTo(2002, 9)
    expect(s['stop']).toBeCloseTo(1972, 9)
    expect(s['objetivo']).toBeCloseTo(2062, 9)
    expect(new Date(String(s['vence_en'])).toISOString()).toBe('2026-03-04T22:00:00.000Z')
    expect(s['validaciones']).toHaveLength(7)
    expect(s['input_snapshot']).toBeTruthy()

    const idSenal = m.tablas['senales']?.[0]?.['id']
    const avisos = m.filasInsertadas('notificaciones')
    expect(avisos.map((a) => a['canal']).sort()).toEqual(['email', 'pushover'])
    for (const a of avisos) {
      expect(a).toMatchObject({ tipo: 'senal', prioridad: 'normal', estado: 'pendiente', payload: { senal_id: idSenal } })
    }
    const marcas = m.de('update', 'eventos_webhook')
    expect(marcas).toHaveLength(1)
    expect(marcas[0]?.args[1]).toEqual({ id: EVENTO })
    expect((marcas[0]?.args[2] as Fila)['procesado_en']).toBeTruthy()
  })

  it('C15 · el secreto k no se guarda ni se registra', async () => {
    const espias = (['log', 'info', 'warn', 'error', 'debug'] as const).map((x) => vi.spyOn(console, x).mockImplementation(() => {}))
    const { m } = await correr()
    const snapshot = (m.filasInsertadas('senales')[0] as Fila)['input_snapshot']
    expect(snapshot).toBeTruthy()
    expect(tieneClave(snapshot, 'k')).toBe(false)
    const todos = JSON.stringify([m.ordenes, espias.flatMap((e) => e.mock.calls)])
    expect(todos).not.toContain(CLAVE)
    for (const e of espias) e.mockRestore()
  })

  it('C16 · ninguna → latido en alertas_tv', async () => {
    const { m, r } = await correr({ payload: { ...PAYLOAD, s: 'ninguna' } })
    expect(r.status).toBe(200)
    const latidos = m.de('upsert', 'alertas_tv')
    expect(latidos).toHaveLength(1)
    const fila = latidos[0]?.args[1] as Fila
    expect(fila).toMatchObject({ activo_id: 'xauusd', alert_name: 'e5_xauusd_1d', estado: 'sana' })
    expect(new Date(String(fila['ultimo_latido'])).toISOString()).toBe('2026-03-03T22:00:00.000Z')
    sinAvisos(m)
    expect(job(m)['estado']).toBe('ok')
  })

  it('C17 · combinación descartada → no se crea, combinacion_inactiva en jobs_runs', async () => {
    for (const combinaciones of [[{ ...COMBO, decision: 'descartada' }], []]) {
      const { m } = await correr({ combinaciones })
      sinAvisos(m)
      expect(job(m)).toMatchObject({ job: 'detectar', estado: 'omitido', detalle: { motivo: 'combinacion_inactiva' } })
    }
  })

  it('C18 · rechazada por clúster: se guarda y no se avisa', async () => {
    const { m } = await correr({ posiciones: [EUR] })
    const senales = m.filasInsertadas('senales')
    expect(senales).toHaveLength(1)
    expect(senales[0]).toMatchObject({ estado: 'rechazada', motivo_rechazo: 'cluster_lleno', evento_id: EVENTO })
    expect(m.de('insert', 'notificaciones')).toHaveLength(0)
  })

  it('C19 · evento repetido no duplica', async () => {
    const { m } = await correr({ senales: [{ id: 'senal-previa', evento_id: EVENTO, estado: 'nueva', activo_id: 'xauusd' }] })
    sinAvisos(m)
    expect(job(m)).toMatchObject({ estado: 'omitido', detalle: { motivo: 'ya_procesado' } })
  })

  it('C20 · falla de la base o payload inválido → error en jobs_runs y 500', async () => {
    const { t: _t, ...sinT } = PAYLOAD
    const casos: [Opciones, string | null][] = [[{ fallaEn: 'posiciones' }, null], [{ payload: sinT }, 'payload_invalido']]
    for (const [opciones, motivo] of casos) {
      const { m, r } = await correr(opciones)
      expect(r.status).toBe(500)
      sinAvisos(m)
      const j = job(m)
      expect(j['estado']).toBe('error')
      const detalle = JSON.stringify(j['detalle'] ?? null)
      expect(detalle).not.toContain(CLAVE)
      expect(detalle).not.toContain('"atr14"')
      if (motivo) expect(j['detalle']).toMatchObject({ motivo })
    }
  })

  it('C21 · jobs_runs al empezar y al terminar', async () => {
    const casos: [Opciones, string][] = [
      [{}, 'ok'],
      [{ payload: { ...PAYLOAD, s: 'ninguna' } }, 'ok'],
      [{ combinaciones: [] }, 'omitido'],
      [{ posiciones: [EUR] }, 'ok'],
      [{ senales: [{ id: 'senal-previa', evento_id: EVENTO }] }, 'omitido'],
      [{ fallaEn: 'posiciones' }, 'error'],
    ]
    for (const [opciones, estado] of casos) {
      const { m } = await correr(opciones)
      const escrituras = m.escrituras()
      const primera = escrituras[0]
      expect(primera).toMatchObject({ op: 'insert', tabla: 'jobs_runs' })
      expect(primera?.args[1]).toMatchObject({ job: 'detectar' })
      expect((primera?.args[1] as Fila)['inicio']).toBeTruthy()
      const ultima = escrituras.at(-1)
      expect(ultima).toMatchObject({ op: 'update', tabla: 'jobs_runs' })
      expect(ultima?.args[2]).toMatchObject({ estado })
      expect((ultima?.args[2] as Fila)['fin']).toBeTruthy()
      expect(m.de('update', 'senales')).toHaveLength(0)
      expect(m.de('update', 'posiciones')).toHaveLength(0)
    }
  })
})
