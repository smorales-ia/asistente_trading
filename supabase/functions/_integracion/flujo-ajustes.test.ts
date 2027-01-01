// INT-1 · Integración de la Tanda 3 (tarea 152): lo que construyeron los bloques 1 a 6, junto. `instruments.yaml` →
// `detectar`, aviso del Pine → `ingest` → `detectar` → 🟢, guardián → 🟠 y foto de `semana` → correo. La base, `fetch` y
// los servicios van simulados (RT-08) y los datos son inventados. Los casos se llaman «INT-1 T3 · Cn».
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { leerConfiguracion } from '../../../packages/backtest/src/config.ts'
import { plantillaSemana, renderizar } from '../../../scripts/n8n/plantillas.ts'
import { armarNotificacionSemana } from '../../../scripts/n8n/semana.mjs'
import { type Db, procesarEvento } from '../detectar/procesar.ts'
import { correrGuardian } from '../guardian/guardian.ts'
import { crearIngest, type FilaEvento, type Insertar } from '../ingest/ingest.ts'
import { manejarPeticion as manejarSemana } from '../semana/semana.ts'

type Fila = Record<string, unknown>

const EVENTO = '11111111-1111-1111-1111-111111111111'
const COMBINACION = '22222222-2222-2222-2222-222222222222'
const SECRETO = 'k-prueba-123'
const IP = '52.89.214.238'
const VELA = '2026-03-03T22:00:00.000Z'

/** «Aviso P»: los 13 campos del Pine. */
const AVISO_P: Fila = {
  v: 1, s: 'largo', sym: 'XAUUSD', t: 1772575200000, c: 1995, ema20: 1980, ema50: 1960, ema200: 1900, rsi14: 55,
  atr14: 20, hi: 2000, lo: 1990, k: SECRETO,
}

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
  tasa_corto: 1, spread_costo: 0.5, no_visto: false, clase: 'oro', stop_tope_pct: 2.5, paso_unidad: 'oz',
}

/** El activo de RF-23 C11. */
const BTCUSDT: Fila = {
  id: 'btcusdt', nombre: 'btcusdt', instrumento_vivo: 'BTCUSDT', broker: 'broker de prueba', paso: 1,
  valor_por_paso: 0.00001, minimo_nocional: 0, margen_pct: 5, permite_corto: false, cluster: 'anti_usd', tasa_largo: 6,
  tasa_corto: 1, spread_costo: 0.5, no_visto: false, clase: 'cripto', stop_tope_pct: null,
}

const COMBO: Fila = {
  id: COMBINACION, estrategia_id: 'E5', activo_id: 'xauusd', timeframe: '1d', decision: 'activa',
  params_hash: 'hash-prueba', params: PARAMS, variante_gestion: 'sin_be', veto_macro: false,
}

/** Base en memoria de `procesarEvento` (la de la integración de la Tanda 2). */
function base(evento: FilaEvento, activos: Fila[], combinaciones: Fila[]) {
  const tablas: Record<string, Fila[]> = {
    eventos_webhook: [{ id: EVENTO, ...structuredClone(evento), procesado_en: null }],
    activos,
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
  return { db, tablas, ordenes, de }
}

/** Aviso → `ingest` (desde una IP de TradingView) → fila guardada → `procesarEvento`. */
async function puntaAPunta(aviso: Fila, activos: Fila[], combinaciones: Fila[]) {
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
  const fila = guardadas[0] as FilaEvento
  const m = base(fila, activos, combinaciones)
  const resultado = await procesarEvento(EVENTO, m.db)
  return { m, fila, respuesta, resultado }
}

/** La única señal insertada; falla aquí, con el motivo del job, si `detectar` no la creó. */
function senalDe(m: ReturnType<typeof base>): Fila {
  expect(
    m.de('insert', 'senales'),
    `detectar no creó la señal: ${JSON.stringify(m.tablas['jobs_runs']?.[0]?.['detalle'])}`,
  ).toHaveLength(1)
  return m.tablas['senales']?.[0] as Fila
}

/** El 🟢 con la forma de `tomar_notificacion()` de una señal (RF-29 C4). */
function verde(senal: Fila, activo: { nombre: string; paso: number; unidad: string }): string[] {
  return renderizar({
    id: 'aviso-de-prueba',
    tipo: 'senal',
    payload: { senal_id: senal['id'] },
    datos: {
      senal: {
        lado: senal['lado'], entrada: senal['entrada'], stop: senal['stop'], objetivo: senal['objetivo'],
        pasos: senal['pasos'], riesgo_real_pct: senal['riesgo_real_pct'], vence_en: senal['vence_en'],
        validaciones: senal['validaciones'],
      },
      activo,
    },
  }).texto.split('\n')
}

const instante = (v: unknown): number => new Date(String(v)).getTime()

beforeEach(() => {
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('Tanda 3 · INT-1 · el aviso de punta a punta', () => {
  it('INT-1 T3 · C1 · lo que subir copia es lo que detectar acepta', () => {
    const { instruments } = leerConfiguracion()
    const activos = (instruments as { activos: Record<string, Fila> }).activos
    expect(Object.keys(activos)).toHaveLength(9)
    for (const [id, a] of Object.entries(activos)) {
      expect(['indice', 'oro', 'plata', 'forex', 'cripto'], id).toContain(a['clase'])
      if (a['stop_tope_pct'] === null) expect(a['clase'], id).toBe('cripto')
      else {
        expect(typeof a['stop_tope_pct'], id).toBe('number')
        expect(a['stop_tope_pct'] as number, id).toBeGreaterThan(0)
      }
      expect(typeof a['paso_unidad'], id).toBe('string')
      expect(a['paso_unidad'], id).not.toBe('')
    }
    expect(activos['xauusd']).toMatchObject({ clase: 'oro', stop_tope_pct: 2.5, paso_unidad: 'oz' })
    expect(activos['btcusdt']).toMatchObject({ clase: 'cripto', stop_tope_pct: null, paso_unidad: 'BTC' })
  })

  it('INT-1 T3 · C2 · el aviso deja la señal y el latido', async () => {
    const { m, fila, respuesta, resultado } = await puntaAPunta(AVISO_P, [XAUUSD], [COMBO])

    expect(respuesta.status).toBe(200)
    expect(fila.alert_name).toBe('largo')
    expect(fila.symbol).toBe('XAUUSD')
    expect(resultado.status).toBe(200)

    const s = senalDe(m)
    expect(s).toMatchObject({
      evento_id: EVENTO, combinacion_id: COMBINACION, activo_id: 'xauusd', estado: 'nueva', lado: 'largo',
    })
    expect(s['entrada']).toBeCloseTo(2002, 9)
    expect(s['stop']).toBeCloseTo(1972, 9)
    expect(s['objetivo']).toBeCloseTo(2062, 9)
    expect(s['pasos']).toBeCloseTo(16, 9)
    expect(instante(s['vence_en'])).toBe(instante('2026-03-04T22:00:00Z'))

    const avisos = m.de('insert', 'notificaciones').map((x) => x.args[1] as Fila)
    expect(avisos.map((a) => a['canal']).sort()).toEqual(['email', 'pushover'])
    for (const a of avisos) expect(a).toMatchObject({ tipo: 'senal', estado: 'pendiente', payload: { senal_id: s['id'] } })

    const latidos = m.de('upsert', 'alertas_tv')
    expect(latidos).toHaveLength(1)
    const latido = latidos[0]?.args[1] as Fila
    expect(latido).toMatchObject({ activo_id: 'xauusd', alert_name: 'e5_xauusd_1d' })
    expect(instante(latido['ultimo_latido'])).toBe(instante(VELA))

    expect(m.de('insert', 'jobs_runs')).toHaveLength(1)
    expect(m.tablas['jobs_runs']?.[0]).toMatchObject({ job: 'detectar', estado: 'ok' })
    expect(JSON.stringify(m.ordenes)).not.toContain(SECRETO)
  })

  it('INT-1 T3 · C3 · la señal arma el 🟢 con el activo corto y la unidad', async () => {
    const oro = await puntaAPunta(AVISO_P, [XAUUSD], [COMBO])
    const lineas = verde(senalDe(oro.m), { nombre: 'Oro (XAU/USD)', paso: 0.1, unidad: 'oz' })
    expect(lineas[0]).toBe('🟢 SEÑAL · ORO · largo')
    expect(lineas[1]).toBe('Entrada 2.002,0 (buy-stop) · Stop 1.972,0 · Objetivo 2.062,0')
    expect(lineas[2]?.startsWith('Tamaño 16 pasos (1,6 oz)'), lineas[2]).toBe(true)
    expect(lineas[3]?.startsWith('Validaciones: '), lineas[3]).toBe(true)

    const btc = await puntaAPunta(
      { s: 'largo', sym: 'BTCUSDT', t: 1768435200000, hi: 60000, lo: 59000, c: 59900, atr14: 1000, v: 1, k: SECRETO },
      [BTCUSDT],
      [{ ...COMBO, activo_id: 'btcusdt', timeframe: '4h' }],
    )
    const senal = senalDe(btc.m)
    expect(senal).toMatchObject({ activo_id: 'btcusdt', estado: 'nueva' })
    expect(instante(senal['vence_en'])).toBe(instante('2026-01-15T00:40:00Z'))
    const verdeBtc = verde(senal, { nombre: 'Bitcoin (spot, solo largos)', paso: 0.001, unidad: 'BTC' })
    expect(verdeBtc[0]).toBe('🟢 SEÑAL · BITCOIN · largo')
  })
})

describe('Tanda 3 · INT-1 · el guardián y la semana hasta su texto', () => {
  it('INT-1 T3 · C4 · el BE que guarda el guardián llega al 🟠', async () => {
    const vela = (fecha: string, cambios: Fila = {}): Fila => ({
      ts: `${fecha}T22:00:05Z`, cierre: `${fecha}T22:00:00Z`, high: 104, low: 96, close: 101, ema50: 98, atr14: 1.5,
      ...cambios,
    })
    // La fila de RF-24 C7 (`be_1r`, costos de oro).
    const posicion: Fila = {
      id: '44444444-4444-4444-4444-444444444444', activo_id: 'xauusd', lado: 'largo', estrategia_id: 'E5',
      variante_gestion: 'be_1r', timeframe: '1d', entrada_real: 100, stop_inicial: 95, stop_actual: 95, pasos: 2,
      abierta_en: '2026-03-02T21:30:00Z', horario_mercado: null, clase: 'oro', costo_valor: 0.3, costo_unidad: 'usd',
      tasa_largo: 3.65, tasa_corto: 3.65, valor_por_paso: 1,
      velas: [vela('2026-03-02'), vela('2026-03-03'), vela('2026-03-04', { high: 105, close: 102 })],
    }
    const db = {
      iniciarJob: vi.fn(async (_job: string) => 'job-de-prueba'),
      posicionesGuardian: vi.fn(async () => structuredClone([posicion])),
      registrarEvaluacion: vi.fn(async (_evaluacion: unknown) => true),
      terminarJob: vi.fn(async (_id: string, _cierre: unknown) => {}),
    }
    await correrGuardian(db, new Date('2026-03-04T22:10:00Z'))
    expect(db.registrarEvaluacion).toHaveBeenCalledTimes(1)
    const e = db.registrarEvaluacion.mock.calls[0]?.[0] as { regla: string; accion: string; datos: Fila }

    const lineas = renderizar({
      id: 'aviso-de-prueba',
      tipo: 'cerrar',
      payload: { accion: e.accion, regla: e.regla, dias: e.datos['dias'] },
      datos: {
        posicion: { lado: 'largo', abierta_en: '2026-03-02T21:30:00Z' },
        activo: { nombre: 'Oro (XAU/USD)' },
        evaluacion: e.datos,
      },
    }).texto.split('\n')
    expect(lineas[0]?.startsWith('🟠 MOVER STOP · ORO · día '), lineas[0]).toBe(true)
    expect(lineas[2]).toContain('financiación estimada ')
    expect(lineas[2]?.endsWith('Acción: mover el stop a BE (100,62) en tu ventana'), lineas[2]).toBe(true)
    expect(lineas.join('\n')).not.toContain('CERRAR')
  })

  it('INT-1 T3 · C5 · la foto de semana llega al correo con la caída', async () => {
    const ahora = new Date('2026-12-27T22:30:00Z')
    const cerrada = (abierta: string, cerradaEn: string, resultado: number, r: number): Fila => ({
      estado: 'cerrada', abierta_en: abierta, cerrada_en: cerradaEn, resultado_usd: resultado, r_real: r,
    })
    // Los datos de RF-31 C4.
    const posiciones: Fila[] = [
      cerrada('2026-11-02T21:10:00Z', '2026-11-05T21:00:00Z', 200, 0.8),
      cerrada('2026-11-10T21:10:00Z', '2026-11-12T21:00:00Z', -300, -1),
      cerrada('2026-11-17T21:10:00Z', '2026-11-19T21:00:00Z', -150, -0.5),
      { estado: 'abierta', abierta_en: '2026-12-01T21:10:00Z', cerrada_en: null, resultado_usd: null, r_real: null },
    ]
    const db = {
      parametrosVigentes: vi.fn(async () => ({ version: 1, contenido: { capital: { base_usd: 5000 } } })),
      posiciones: vi.fn(async () => posiciones),
      guardarSemana: vi.fn(async (_fila: unknown) => {}),
    }
    const clave = 'clave-de-prueba-no-real'
    const pedido = new Request('http://localhost/functions/v1/semana', {
      method: 'POST', headers: { authorization: `Bearer ${clave}` }, body: '{}',
    })
    const respuesta = await manejarSemana(pedido, { clave, db, ahora })
    expect(respuesta.status).toBe(200)
    const cuerpo = (await respuesta.json()) as Fila

    const { payload } = armarNotificacionSemana({
      ahora, eventos: [], parametrosSemana: cuerpo, posicionesAbiertas: [], alertas: [],
    })
    expect(db.guardarSemana).toHaveBeenCalledTimes(1)
    expect(payload.lunes).toBe('2026-12-28')
    expect(cuerpo['semana']).toBe(payload.lunes)
    expect(db.guardarSemana.mock.calls[0]?.[0]).toMatchObject({ semana: payload.lunes })

    const correo = plantillaSemana(payload).texto
    expect(correo.split('\n')[1]).toBe('Escalón de riesgo 0,50 % · caída 8,7 %')
    expect(correo).not.toContain('drawdown')
  })
})

describe('Tanda 3 · INT-1 · choques entre specs', () => {
  // RF-39 · P2: cada Edge Function se llama sin JWT y valida ella misma quién la llama (`detectar` no tenía dueño, S3).
  it('INT-1 T3 · C14 · cada Edge Function fija verify_jwt = false en config.toml', () => {
    const funciones = new URL('../', import.meta.url)
    const nombres = readdirSync(funciones)
      .filter((d) => existsSync(new URL(`${d}/index.ts`, funciones)))
      .sort()
    expect(nombres).toEqual(['detectar', 'guardian', 'ingest', 'ingest-pushover', 'redactar', 'semana'])

    const toml = readFileSync(new URL('../../config.toml', import.meta.url), 'utf8')
    const secciones = new Map(
      toml
        .split(/^(?=\[)/m)
        .map((bloque) => [/^\[functions\.([^\]]+)\]/.exec(bloque)?.[1], bloque] as const)
        .filter((par): par is readonly [string, string] => par[0] !== undefined),
    )
    expect([...secciones.keys()].sort()).toEqual(nombres)
    for (const [nombre, bloque] of secciones) expect(bloque, nombre).toMatch(/^verify_jwt = false$/m)
  })
})
