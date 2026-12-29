// INT-1 · Integración de la Tanda 2 (tarea 132): el aviso del Pine de punta a punta. tv-sim → `ingest` → `detectar` →
// texto del aviso, con la base, `fetch` y los servicios simulados (RT-08). Todos los datos son inventados.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderizar } from '../../../scripts/n8n/plantillas.ts'
import { simular } from '../../../scripts/tv-sim.ts'
import { type Db, procesarEvento } from '../detectar/procesar.ts'
import { crearIngest, type FilaEvento, type Insertar } from '../ingest/ingest.ts'

type Fila = Record<string, unknown>

const EVENTO = '11111111-1111-1111-1111-111111111111'
const COMBINACION = '22222222-2222-2222-2222-222222222222'
const SECRETO = 'k-prueba-123'
const IP = '52.89.214.238'
const VELA = '2026-03-03T22:00:00.000Z'

/** «Aviso P» de la spec sin `k`: los 13 campos de RF-30 menos el secreto. */
const AVISO_SIN_K = {
  v: 1, s: 'largo', sym: 'XAUUSD', t: 1772575200000, c: 1995, ema20: 1980, ema50: 1960, ema200: 1900, rsi14: 55,
  atr14: 20, hi: 2000, lo: 1990,
}
const AVISO_P: Fila = { ...AVISO_SIN_K, k: SECRETO }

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

const XAUUSD: Fila = {
  id: 'xauusd', nombre: 'Oro (XAU/USD)', instrumento_vivo: 'XAUUSD', broker: 'broker de prueba', paso: 0.1,
  valor_por_paso: 0.1, minimo_nocional: 0, margen_pct: 5, permite_corto: true, cluster: 'anti_usd', tasa_largo: 6,
  tasa_corto: 1, spread_costo: 0.5, no_visto: false, clase: 'oro', stop_tope_pct: 2.5,
}

const COMBO: Fila = {
  id: COMBINACION, estrategia_id: 'E5', activo_id: 'xauusd', timeframe: '1d', decision: 'activa',
  params_hash: 'hash-prueba', params: PARAMS, variante_gestion: 'sin_be', veto_macro: false,
}

/** Base en memoria de `procesarEvento` (la de RF-23 §5, C14, con el activo de esta spec). */
function base(evento: FilaEvento, combinaciones: Fila[] = [COMBO]) {
  const tablas: Record<string, Fila[]> = {
    eventos_webhook: [{ id: EVENTO, ...structuredClone(evento), procesado_en: null }],
    activos: [XAUUSD],
    combinaciones,
    parametros: [{ version: 3, vigente: true, contenido: PARAMS }],
    posiciones: [],
    senales: [],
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
  const db: Db = {
    async select(tabla, filtros) {
      anotar('select', tabla, filtros)
      return structuredClone((tablas[tabla] ?? []).filter((f) => calza(f, filtros)))
    },
    async insert(tabla, fila) {
      anotar('insert', tabla, fila)
      const nueva = { id: `${tabla}-${++n}`, ...structuredClone(fila) }
      ;(tablas[tabla] ??= []).push(nueva)
      return nueva
    },
    async update(tabla, filtros, cambios) {
      anotar('update', tabla, filtros, cambios)
      for (const f of tablas[tabla] ?? []) if (calza(f, filtros)) Object.assign(f, cambios)
    },
    async upsert(tabla, fila, claves) {
      anotar('upsert', tabla, fila, claves)
    },
  }
  const de = (op: string, tabla: string) => ordenes.filter((x) => x.op === op && x.tabla === tabla)
  const insertadas = (tabla: string): Fila[] => de('insert', tabla).map((x) => x.args[1] as Fila)
  return { db, tablas, ordenes, de, insertadas }
}

/** Manda el aviso por `ingest` y devuelve la respuesta y la fila que habría guardado. */
async function porIngest(aviso: Fila) {
  const guardadas: FilaEvento[] = []
  const insertar = vi.fn<Insertar>(async (fila) => {
    guardadas.push(fila)
    return { error: null }
  })
  const manejar = crearIngest({ secreto: SECRETO, insertar })
  const respuesta = await manejar(
    new Request('http://localhost/functions/v1/ingest', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': IP },
      body: JSON.stringify(aviso),
    }),
  )
  expect(insertar).toHaveBeenCalledTimes(1)
  expect(guardadas).toHaveLength(1)
  return { respuesta, fila: guardadas[0] as FilaEvento }
}

/** El recorrido completo: aviso → `ingest` → fila guardada → `procesarEvento`. */
async function puntaAPunta(aviso: Fila = AVISO_P, combinaciones?: Fila[]) {
  const { respuesta, fila } = await porIngest(aviso)
  const m = base(fila, combinaciones)
  const resultado = await procesarEvento(EVENTO, m.db)
  return { m, fila, respuesta, resultado }
}

/** La única fila de `jobs_runs` del job `detectar`, tal como quedó. */
function job(m: ReturnType<typeof base>): Fila {
  expect(m.insertadas('jobs_runs')).toHaveLength(1)
  expect(m.insertadas('jobs_runs')[0]).toMatchObject({ job: 'detectar' })
  return m.tablas['jobs_runs']?.[0] as Fila
}

const instante = (v: unknown): number => new Date(String(v)).getTime()

/** La señal que dejó `detectar`; falla aquí, con el motivo del job, si no la creó. */
function senalDe(m: ReturnType<typeof base>): Fila {
  expect(
    m.insertadas('senales'),
    `detectar no creó la señal: ${JSON.stringify(m.tablas['jobs_runs']?.[0]?.['detalle'])}`,
  ).toHaveLength(1)
  return m.tablas['senales']?.[0] as Fila
}

beforeEach(() => {
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('INT-1 · el aviso de punta a punta', () => {
  it('C1 · el aviso del Pine llega a senales', async () => {
    const { m, fila, respuesta, resultado } = await puntaAPunta()

    expect(respuesta.status).toBe(200)
    expect(await respuesta.json()).toEqual({ ok: true })
    expect(fila.symbol).toBe('XAUUSD')
    expect(instante(fila.bar_time)).toBe(instante(VELA))
    expect(fila.payload).not.toHaveProperty('k')

    const s = senalDe(m)
    expect(resultado.status).toBe(200)
    expect(s).toMatchObject({
      evento_id: EVENTO, combinacion_id: COMBINACION, activo_id: 'xauusd', estado: 'nueva', lado: 'largo',
    })
    expect(s['entrada']).toBeCloseTo(2002, 9)
    expect(s['stop']).toBeCloseTo(1972, 9)
    expect(s['objetivo']).toBeCloseTo(2062, 9)
    expect(s['pasos']).toBeCloseTo(16, 9)
    expect(instante(s['vence_en'])).toBe(instante('2026-03-04T22:00:00Z'))

    const avisos = m.insertadas('notificaciones')
    expect(avisos.map((a) => a['canal']).sort()).toEqual(['email', 'pushover'])
    for (const a of avisos) expect(a).toMatchObject({ tipo: 'senal', estado: 'pendiente', payload: { senal_id: s['id'] } })

    const marcas = m.de('update', 'eventos_webhook')
    expect(marcas).toHaveLength(1)
    expect(marcas[0]?.args[1]).toEqual({ id: EVENTO })
    expect(m.tablas['eventos_webhook']?.[0]?.['procesado_en']).toBeTruthy()

    expect(m.ordenes.filter((x) => x.op !== 'select')[0]).toMatchObject({ op: 'insert', tabla: 'jobs_runs' })
    expect(job(m)['estado']).toBe('ok')
    expect(JSON.stringify(m.ordenes)).not.toContain(SECRETO)
  })

  it('C2 · tv-sim y su duplicado dejan una fila', async () => {
    const guardadas: FilaEvento[] = []
    const terna = (f: FilaEvento) => `${f.alert_name}|${f.symbol}|${f.bar_time}`
    const insertar = vi.fn<Insertar>(async (fila) => {
      if (guardadas.some((g) => terna(g) === terna(fila))) return { error: { code: '23505' } }
      guardadas.push(fila)
      return { error: null }
    })
    const manejar = crearIngest({ secreto: SECRETO, insertar })
    const estados: number[] = []
    const lineas: string[] = []
    const correr = (argv: string[]) =>
      simular({
        argv,
        env: { TV_SECRET: SECRETO },
        fetch: async (url, opciones) => {
          const r = await manejar(new Request(url, opciones))
          estados.push(r.status)
          return r
        },
        leer: async () => JSON.stringify(AVISO_SIN_K),
        escribir: (l) => lineas.push(l),
      })

    expect(await correr(['aviso.json', '--duplicado'])).toBe(0)
    expect(estados).toEqual([200, 200])
    expect(insertar).toHaveBeenCalledTimes(2)
    expect(terna(insertar.mock.calls[1]![0])).toBe(terna(insertar.mock.calls[0]![0]))
    expect(guardadas).toHaveLength(1)
    expect(guardadas[0]).toMatchObject({ symbol: 'XAUUSD' })
    expect(guardadas[0]?.payload).not.toHaveProperty('k')

    insertar.mockClear()
    estados.length = 0
    expect(await correr(['aviso.json', '--secreto-malo', '--esperar', '401'])).toBe(0)
    expect(estados).toEqual([401])
    expect(insertar).not.toHaveBeenCalled()

    expect(lineas.length).toBeGreaterThan(0)
    expect(lineas.join('\n')).not.toContain(SECRETO)
  })

  it('C3 · ninguna deja el latido que lee Sistema', async () => {
    const { m, resultado } = await puntaAPunta({ ...AVISO_P, s: 'ninguna' })
    const latidos = m.de('upsert', 'alertas_tv')
    expect(latidos, `sin latido: ${JSON.stringify(m.tablas['jobs_runs']?.[0]?.['detalle'])}`).toHaveLength(1)
    const latido = latidos[0]?.args[1] as Fila
    expect(latido).toMatchObject({ activo_id: 'xauusd', alert_name: 'e5_xauusd_1d' })
    expect(instante(latido['ultimo_latido'])).toBe(instante(VELA))
    expect(resultado.status).toBe(200)
    expect(m.de('insert', 'senales')).toHaveLength(0)
    expect(m.de('insert', 'notificaciones')).toHaveLength(0)
    expect(job(m)['estado']).toBe('ok')

    const descartada = await puntaAPunta(AVISO_P, [{ ...COMBO, decision: 'descartada' }])
    expect(descartada.m.de('insert', 'senales')).toHaveLength(0)
    expect(descartada.m.de('insert', 'notificaciones')).toHaveLength(0)
    expect(job(descartada.m)).toMatchObject({ estado: 'omitido', detalle: { motivo: 'combinacion_inactiva' } })
  })

  // Contrato entre `detectar` (RF-23) y `decidir_senal` (RF-25 S2): la base lee `input_snapshot ->> 'atr14'`, en el
  // primer nivel (0013_radar_decidir_senal.sql). C10 pide `atr_entrada = 20` en la posición.
  it('C10 · detectar deja atr14 donde lo lee decidir_senal', async () => {
    const { m } = await puntaAPunta()
    const snapshot = senalDe(m)['input_snapshot'] as Fila
    expect(snapshot['atr14']).toBe(20)
    expect(JSON.stringify(snapshot)).not.toContain(SECRETO)
  })
})

describe('INT-1 · los avisos hasta su texto', () => {
  it('C4 · la señal de detectar arma el 🟢 de §8.3', async () => {
    const { m } = await puntaAPunta()
    const s = senalDe(m)
    const aviso = m.tablas['notificaciones']?.[0] as Fila
    const mensaje = renderizar({
      id: String(aviso['id']),
      tipo: 'senal',
      payload: aviso['payload'] as Fila,
      datos: {
        senal: {
          lado: s['lado'], entrada: s['entrada'], stop: s['stop'], objetivo: s['objetivo'], pasos: s['pasos'],
          riesgo_real_pct: s['riesgo_real_pct'], vence_en: s['vence_en'], validaciones: s['validaciones'],
        },
        activo: { nombre: 'Oro (XAU/USD)', paso: 0.1 },
      },
    })
    const lineas = mensaje.texto.split('\n')
    expect(lineas[0]).toBe('🟢 SEÑAL · ORO (XAU/USD) · largo')
    expect(lineas[1]).toBe('Entrada 2.002,0 (buy-stop) · Stop 1.972,0 · Objetivo 2.062,0')
    expect(lineas[2]?.startsWith('Tamaño 16 pasos (1,6)'), lineas[2]).toBe(true)
    expect(lineas[3]?.startsWith('Validaciones: '), lineas[3]).toBe(true)
    expect(mensaje.asunto).toBe(lineas[0])
  })

  it('C5 · el 🟠 del guardián arma el texto de §8.3', () => {
    const mensaje = renderizar({
      id: 'aviso-de-prueba',
      tipo: 'cerrar',
      payload: { posicion_id: 'posicion-de-prueba', regla: 't15', accion: 'cerrar', dia: '2026-03-17', dias: 15 },
      datos: {
        posicion: { lado: 'largo', abierta_en: '2026-03-02T23:10:00Z' },
        activo: { nombre: 'Oro (XAU/USD)' },
        evaluacion: { dias: 15, r_flotante: 0.2 },
      },
    })
    expect(mensaje.texto.split('\n')).toEqual([
      '🟠 CERRAR · ORO (XAU/USD) · día 15',
      'Posición largo del 2 mar · Regla: 15 días sin tocar +1R',
      'Flotante +0,2R · Acción: cerrar a mercado en tu ventana',
    ])
  })
})
