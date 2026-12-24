import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { e1, e2, e3 } from 'radar-core'
import { ESTRATEGIAS } from './matriz/plan.ts'
import { CARPETA_CONFIG, leerConfiguracion } from './config.ts'
import spxJson from '../../radar-core/fixtures/indicadores/spx.json'

// RF-09 · C17: `params.yaml` alimenta las estrategias. (La parte del hash de `prereg.md` es un comando:
// `pnpm backtest prereg --solo-archivo && git diff --exit-code -- packages/backtest/config/prereg.md`.)
const P_MANO: any = {
  e1: { ema: [20, 50, 200], rsi_periodo: 14, rsi_largo: [40, 55], rsi_corto: [45, 60], tramo_max_velas: 5, extension_atr: 1 },
  e2: {
    ema_tendencia: 200,
    ema_extension: 20,
    ruptura_velas: { '1d': 20, '4h': 120 },
    expansion_atr: 1.2,
    extension_atr: 2,
    sesion_4h_utc: ['07:00', '21:00'],
  },
  e3: {
    ema: [50, 200],
    rsi_periodo: 14,
    bollinger: { periodo: 20, desvios: 2 },
    rsi_sobreventa: 30,
    rsi_sobrecompra: 70,
    sin_tendencia_atr: 1.0,
    pendiente_ema50_velas: 10,
    pendiente_ema50_atr: 0.5,
    salida_velas: 15,
  },
  entrada: { offset_atr: 0.1 },
  stop: { atr_periodo: 14, atr_mult: 1.5 },
  objetivo: { r: 2, e3_min_r: 1 },
}

describe('RF-09 · params.yaml y estrategias', () => {
  it('C17 · params.yaml alimenta las estrategias', () => {
    const params = leerConfiguracion().params as any
    // Sin ema_extension ni extension_atr en e2 desde v1.2.4 (RN-21): el filtro de extensión se retiró.
    expect(params.e2.ema_extension).toBeUndefined()
    expect(params.e2.extension_atr).toBeUndefined()
    expect(params.e1.extension_atr).toBe(1) // E1 sí lo conserva: ahí la EMA20 es la premisa del pullback
    expect(params.e3.ema).toEqual([50, 200])
    expect(params.e3.rsi_periodo).toBe(14)

    const lineas = readFileSync(join(CARPETA_CONFIG, 'params.yaml'), 'utf8').split('\n')
    const conCita = (patron: RegExp, cita: RegExp): void => {
      const l = lineas.find((x) => patron.test(x))
      expect(l, `línea ${patron}`).toBeDefined()
      expect(cita.test(l as string), `cita en ${l}`).toBe(true)
    }
    conCita(/^\s+ema_tendencia:/, /RN-21/) // e2.ema_extension se retiró en v1.2.4
    conCita(/^\s+ema:\s*\[50,\s*200\]/, /RN-2[12]/)
    expect(lineas.some((l) => /rsi_periodo:\s*14/.test(l) && /RN-22/.test(l))).toBe(true)

    const velas = (spxJson as unknown as { velas: { t: string; open: number; high: number; low: number; close: number }[] }).velas.map((x) => ({
      tiempoCierreUtc: x.t,
      open: x.open,
      high: x.high,
      low: x.low,
      close: x.close,
      cierreDiario: true,
    }))
    const spx = { id: 'spx', stopTopePct: 2.5 }
    for (const f of [e1, e2, e3] as ((...a: any[]) => unknown)[]) {
      expect(f(velas, params, spx, '1d')).toEqual(f(velas, P_MANO, spx, '1d'))
    }
  })
})

// Coherencia entre el código y la base (lección de la corrida 51337127520, 23-dic-2026): E4 entró a `ESTRATEGIAS` y
// a `params.yaml`, el bloque base simuló sus 9.668 señales, y la corrida murió al subir con «no existe la fila E4 en
// la base». `subir` valida el catálogo contra params.yaml (§6.2), así que agregar una estrategia al código sin su
// migración rompe la corrida DESPUÉS de simular, que es la forma más cara de enterarse.
describe('el catálogo de la base no puede quedarse atrás del código', () => {
  it('cada estrategia de ESTRATEGIAS tiene su fila en supabase/migrations/', () => {
    const raizRepo = join(CARPETA_CONFIG, '..', '..', '..')
    const carpeta = join(raizRepo, 'supabase', 'migrations')
    const sql = readdirSync(carpeta)
      .filter((f) => f.endsWith('.sql'))
      .map((f) => readFileSync(join(carpeta, f), 'utf8'))
      .join('\n')
    const sinFila = ESTRATEGIAS.filter((e) => !new RegExp(`\\('${e}',`).test(sql))
    expect(sinFila, `estrategias sin fila en una migración: ${sinFila.join(', ')}`).toEqual([])
  })

  it('cada estrategia de ESTRATEGIAS tiene su bloque de parámetros en params.yaml', () => {
    const yaml = readFileSync(join(CARPETA_CONFIG, 'params.yaml'), 'utf8')
    const sinBloque = ESTRATEGIAS.filter((e) => !new RegExp(`^${e.toLowerCase()}:`, 'm').test(yaml))
    expect(sinBloque, `estrategias sin bloque en params.yaml: ${sinBloque.join(', ')}`).toEqual([])
  })
})
