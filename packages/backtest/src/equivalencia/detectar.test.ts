// RF-23 · C13 (RNF-01): con cada operación de los fixtures de E5 (RF-14 · Spec §7.5), `detectarSenal` da la misma entrada,
// stop, objetivo y tamaño que el backtest. Los fixtures se generan en Actions o en el PC (RT-12): sin ellos el caso de
// los archivos reales queda omitido y el caso hecho a mano recorre la misma comparación. Sin red.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { calcularTamano, detectarSenal, ESCALONES_PCT } from 'radar-core'
import { describe, expect, it } from 'vitest'
import { leerConfiguracion } from '../config.ts'
import { armarInstrumento } from '../matriz/entrada.ts'

type Fila = Record<string, number | string | null>
interface Resultado {
  tipo: string
  entrada: number
  stop: number
  objetivo: number
  pasos: number
  riesgo_real_pct: number
}
const detectar = detectarSenal as unknown as (e: Record<string, unknown>) => Resultado

const FIXTURES = fileURLToPath(new URL('../../../radar-core/fixtures/', import.meta.url))
const { params, instruments } = leerConfiguracion()
const P = params as unknown as { e5: { ventana_velas: Record<string, number> } }

const cerca = (real: number, esperado: number, que: string): void =>
  expect(Math.abs(real - esperado) / Math.abs(esperado), que).toBeLessThanOrEqual(1e-6)

function comparar(activo: string, tf: '1d' | '4h', op: Fila, serie: readonly Fila[]): void {
  const id = `${activo} ${tf} ${String(op['trade_id'])}`
  const i = serie.findIndex((v) => Date.parse(String(v['ts_utc'])) === Date.parse(String(op['signal_ts'])))
  const n = P.e5.ventana_velas[tf] as number
  expect(i, `${id}: la vela de señal está en la serie con ${n} previas`).toBeGreaterThanOrEqual(n)
  const vela = serie[i] as Fila
  const previas = serie.slice(i - n, i)
  const largo = op['side'] === 'largo'
  const aviso = {
    s: op['side'],
    t: op['signal_ts'],
    c: vela['close'],
    hi: largo ? vela['high'] : Math.min(...previas.map((v) => Number(v['low']))),
    lo: largo ? Math.max(...previas.map((v) => Number(v['high']))) : vela['low'],
    atr14: vela['atr14'],
  }
  const instrumento = armarInstrumento(activo, instruments, params)
  const pasos = Number(op['steps'])
  const riesgoPct = Number(op['risk_pct'])
  const distancia = Math.abs(Number(op['entry_level']) - Number(op['stop_level']))
  const capital = (pasos * distancia * instrumento.valorPorPaso * 100) / riesgoPct
  const escalon = ESCALONES_PCT.find(
    (e) =>
      e > 0 &&
      calcularTamano({
        capital, riesgoPct: e, distancia, valorPorPaso: instrumento.valorPorPaso,
        precio: Number(op['entry_level']), margenPct: instrumento.margenPct, margenUsadoUsd: 0,
      }).pasos === pasos,
  )
  expect(escalon, `${id}: algún escalón da ${pasos} pasos`).toBeDefined()
  const e = escalon as number
  // La escalera parte en 1 %: con capital × escalón, ese 1 % es el escalón del capital real.
  const r = detectar({
    aviso,
    timeframe: tf,
    instrumento,
    instrumentoEstrategia: { id: activo, stopTopePct: instrumento.stopTopePct },
    params,
    capitalBase: capital * e,
    cierres: [],
    llenados: [],
    posiciones: [],
    senalesPendientes: [],
    vetoMacro: false,
    eventosMacro: [],
    horasPreviasVeto: 24,
    riesgoMaxFinDeSemanaPct: 2,
  })
  expect(r.tipo, id).toBe('senal')
  cerca(r.entrada, Number(op['entry_level']), `${id}: entrada`)
  cerca(r.stop, Number(op['stop_level']), `${id}: stop`)
  cerca(r.objetivo, Number(op['tp_level']), `${id}: objetivo`)
  expect(r.pasos, `${id}: pasos`).toBe(pasos)
  cerca(r.riesgo_real_pct * e, riesgoPct, `${id}: riesgo`)
}

const carpeta = `${FIXTURES}e5/`
const archivos = existsSync(carpeta) ? readdirSync(carpeta).filter((n) => /^e5_[a-z0-9]+_(1d|4h)_trades\.json$/.test(n)) : []
const leer = (ruta: string): Fila[] => JSON.parse(readFileSync(ruta, 'utf8')) as Fila[]

describe('RF-23 · equivalencia de detectarSenal con el backtest', () => {
  it('C13 · caso hecho a mano: misma entrada, stop, objetivo y tamaño', () => {
    const serie: Fila[] = Array.from({ length: 253 }, (_, i) => {
      const ts = new Date(Date.UTC(2025, 5, 24, 22) + i * 86_400_000).toISOString()
      return i < 252
        ? { ts_utc: ts, high: 1990, low: 1950, close: 1970, atr14: 20 }
        : { ts_utc: ts, high: 2000, low: 1985, close: 1995, atr14: 20 }
    })
    const senal = String((serie[252] as Fila)['ts_utc'])
    expect(senal).toBe('2026-03-03T22:00:00.000Z')
    const { valorPorPaso } = armarInstrumento('xauusd', instruments, params)
    const pasos = Math.floor(50 / (30 * valorPorPaso) + 1e-9)
    const op: Fila = {
      trade_id: 'a-mano', side: 'largo', signal_ts: senal, entry_level: 2002, stop_level: 1972, tp_level: 2062,
      steps: pasos, risk_pct: ((pasos * 30 * valorPorPaso) / 5000) * 100,
    }
    comparar('xauusd', '1d', op, serie)
  })

  if (archivos.length === 0) {
    it.skip('C13 · sin fixtures de E5 en el repo (RT-12: se generan en Actions o en el PC)', () => {})
  } else {
    it('C13 · los 20 fixtures de E5: misma entrada, stop, objetivo y tamaño', () => {
      for (const nombre of archivos) {
        const [, activo, tf] = /^e5_([a-z0-9]+)_(1d|4h)_trades\.json$/.exec(nombre) as RegExpExecArray
        const ops = leer(`${carpeta}${nombre}`)
        expect(ops, nombre).toHaveLength(20)
        const serie = leer(`${FIXTURES}series/${activo}_${tf}_indicadores.json`)
        for (const op of ops) comparar(activo as string, tf as '1d' | '4h', op, serie)
      }
    })
  }
})
