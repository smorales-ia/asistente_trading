import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { compararFixtures } from './comparar.ts'

// RF-14 · C11 y C12.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   compararFixtures({ raizBacktest, raizRadarCore }): { pares: number; diferencias: string[] }
//     Empareja <raizBacktest>/fixtures/*.csv con su espejo JSON de <raizRadarCore>/fixtures/ (series/ para
//     `*_indicadores.csv`, `<e>/` para `*_trades.csv`), el CSV manda; excluye las filas con warmup=1 de las series.
//     Cada diferencia es un texto que nombra el archivo, la fila (ts_utc o trade_id), la columna, el valor del CSV
//     y el del JSON, y dice «manda el CSV»; un CSV sin JSON, un JSON sin CSV o un JSON con otro número de filas
//     también devuelven una diferencia que nombra el archivo.
const AQUI = dirname(fileURLToPath(import.meta.url))
const REPO_BACKTEST = join(AQUI, '..', '..')
const REPO_CORE = join(AQUI, '..', '..', '..', 'radar-core')
const SERIE = 'xauusd_1d_indicadores'
const TRADES = 'e1_xauusd_1d_trades'
const COLS_SERIE = 'ts_utc,open,high,low,close,volume,ema20,ema50,ema200,rsi14,atr14,bb_mid,bb_up,bb_lo,warmup'.split(',')
const COLS_TRADES = 'trade_id,side,signal_ts,r_net,params_hash'.split(',')

function filasSerie(n: number): string[][] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(2010, 0, 1) + i * 86400000).toISOString().replace('.000Z', 'Z')
    return [d, '100', '101', '99', String(100 + i * 0.5), '1000', String(1.5 + i), '', '3.25', '50', '2', '100', '101', '99', i < 2000 ? '1' : '0']
  })
}
const filasTrades = (): string[][] => [
  ['t1', 'long', '2020-01-01T00:00:00Z', '1.5', 'c'.repeat(64)],
  ['t2', 'short', '2020-01-02T00:00:00Z', '-1', 'c'.repeat(64)],
  ['t3', 'long', '2020-01-03T00:00:00Z', '', 'c'.repeat(64)],
]
const csv = (cols: string[], filas: string[][]): string => `${[cols.join(','), ...filas.map((f) => f.join(','))].join('\n')}\n`
/** Reglas de C6 del espejo JSON. */
const aJson = (cols: string[], filas: string[][]): Record<string, unknown>[] =>
  filas.map((f) => Object.fromEntries(cols.map((k, i) => [k, f[i] === '' ? null : /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(f[i] ?? '') ? Number(f[i]) : (f[i] ?? '')])))

function crear(): { back: string; core: string; serie: Record<string, unknown>[]; trades: Record<string, unknown>[] } {
  const base = mkdtempSync(join(tmpdir(), 'comparar-'))
  const back = join(base, 'backtest')
  const core = join(base, 'radar-core')
  for (const d of [join(back, 'fixtures'), join(core, 'fixtures', 'series'), join(core, 'fixtures', 'e1')]) mkdirSync(d, { recursive: true })
  const fs = filasSerie(2010)
  const ft = filasTrades()
  writeFileSync(join(back, 'fixtures', `${SERIE}.csv`), csv(COLS_SERIE, fs))
  writeFileSync(join(back, 'fixtures', `${TRADES}.csv`), csv(COLS_TRADES, ft))
  const serie = aJson(COLS_SERIE, fs)
  const trades = aJson(COLS_TRADES, ft)
  writeFileSync(join(core, 'fixtures', 'series', `${SERIE}.json`), JSON.stringify(serie))
  writeFileSync(join(core, 'fixtures', 'e1', `${TRADES}.json`), JSON.stringify(trades))
  return { back, core, serie, trades }
}
const comparar = (e: { back: string; core: string }) => compararFixtures({ raizBacktest: e.back, raizRadarCore: e.core })
const escribirSerie = (e: { core: string }, v: unknown) => writeFileSync(join(e.core, 'fixtures', 'series', `${SERIE}.json`), JSON.stringify(v))
const escribirTrades = (e: { core: string }, v: unknown) => writeFileSync(join(e.core, 'fixtures', 'e1', `${TRADES}.json`), JSON.stringify(v))

describe('equivalencia · comparador CSV ↔ JSON', () => {
  it('C11 · el comparador detecta diferencias y excluye el warmup', () => {
    // (a) sin cambios
    const a = crear()
    const base = comparar(a)
    expect(base.diferencias).toEqual([])
    expect(base.pares).toBe(2)

    // (b) ema20 de la fila 2.005 cambiado en el JSON
    const b = crear()
    const filaB = b.serie[2004] as Record<string, unknown>
    filaB['ema20'] = 999.5
    escribirSerie(b, b.serie)
    const dB = comparar(b).diferencias
    expect(dB).toHaveLength(1)
    expect(dB[0]).toContain(SERIE)
    expect(dB[0]).toContain(String(filaB['ts_utc']))
    expect(dB[0]).toContain('ema20')
    expect(dB[0]).toContain('2005.5')
    expect(dB[0]).toContain('999.5')
    expect(dB[0]).toContain('manda el CSV')

    // (c) ema20 de la fila 10 (warmup 1) cambiado: sin diferencias
    const c = crear()
    ;(c.serie[9] as Record<string, unknown>)['ema20'] = 999.5
    escribirSerie(c, c.serie)
    expect(comparar(c).diferencias).toEqual([])

    // (d) r_net de una operación cambiado
    const d = crear()
    ;(d.trades[1] as Record<string, unknown>)['r_net'] = 7.25
    escribirTrades(d, d.trades)
    const dD = comparar(d).diferencias
    expect(dD).toHaveLength(1)
    expect(dD[0]).toContain(TRADES)
    expect(dD[0]).toContain('t2')
    expect(dD[0]).toContain('r_net')

    // (e) una fila menos en el JSON
    const e1 = crear()
    escribirTrades(e1, e1.trades.slice(0, 2))
    const dE1 = comparar(e1).diferencias
    expect(dE1.length).toBeGreaterThan(0)
    expect(dE1.join('\n')).toContain(TRADES)

    // (e) un CSV sin su JSON
    const e2 = crear()
    writeFileSync(join(e2.back, 'fixtures', 'e2_spx_4h_trades.csv'), csv(COLS_TRADES, filasTrades()))
    const dE2 = comparar(e2).diferencias
    expect(dE2.length).toBeGreaterThan(0)
    expect(dE2.join('\n')).toContain('e2_spx_4h_trades')

    // (e) un JSON sin su CSV
    const e3 = crear()
    mkdirSync(join(e3.core, 'fixtures', 'e3'), { recursive: true })
    writeFileSync(join(e3.core, 'fixtures', 'e3', 'e3_dax_1d_trades.json'), JSON.stringify(aJson(COLS_TRADES, filasTrades())))
    const dE3 = comparar(e3).diferencias
    expect(dE3.length).toBeGreaterThan(0)
    expect(dE3.join('\n')).toContain('e3_dax_1d_trades')
  })

  it('C12 · los fixtures del repo: CSV y JSON iguales', () => {
    const r = compararFixtures({ raizBacktest: REPO_BACKTEST, raizRadarCore: REPO_CORE })
    console.info(`fixtures del repo: ${r.pares} pares`)
    expect(r.diferencias, r.diferencias.join('\n')).toEqual([])
  })
})
