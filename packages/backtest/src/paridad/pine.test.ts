import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ejecutarParidad } from './pine.ts'

// RF-30 · C6 a C12 (`pnpm radar paridad --pine <csv>`). Contrato de la spec:
//   ejecutarParidad({ argv, raizRadarCore }) → Resultado { codigo, stdout, stderr }
// Todos los datos son inventados (§5) y se escriben en una carpeta temporal.
const DIA = 86_400_000
const T0 = Date.parse('2016-01-04T22:00:00.000Z')
const N = 2300
const NOMBRE = 'e5_xauusd_1d_pine.csv'
const COLUMNAS_CSV = ['time', 't', 'ema20', 'ema50', 'ema200', 'rsi14', 'atr14', 'senal', 'hi', 'lo'] as const
type Columna = (typeof COLUMNAS_CSV)[number]
type Fila = Record<Columna, number | string>

const ts = (i: number): string => new Date(T0 + i * DIA).toISOString()
/** Vela (índice `i`) de la operación `trade_id`. */
const vela = (tradeId: number): number => 2279 + tradeId
const lado = (tradeId: number): 'largo' | 'corto' => (tradeId % 2 === 1 ? 'largo' : 'corto')
const IDS = Array.from({ length: 20 }, (_, k) => k + 1)

function serie(): Record<string, number | string>[] {
  return Array.from({ length: N }, (_, i) => ({
    ts_utc: ts(i), open: 95 + i, high: 100 + i, low: 90 + i, close: 95 + i, volume: 0,
    ema20: 1000 + i, ema50: 2000 + i, ema200: 3000 + i, rsi14: 50, atr14: 5,
    bb_mid: 0, bb_up: 0, bb_lo: 0, warmup: i < 2000 ? 1 : 0,
  }))
}

function operaciones(): Record<string, number | string>[] {
  return IDS.map((id) => ({
    trade_id: id, side: lado(id), signal_ts: new Date(T0 + (vela(id) + 1) * DIA).toISOString(),
    tramo_len: 1, tramo_high: 1, tramo_low: 1, ema20: 1, ema50: 1, ema200: 1, rsi14: 50, atr14: 5,
    entry_level: 1, stop_level: 1, tp_level: 1, fill_ts: ts(vela(id)), fill_price: 1, gap_fill: 'false',
    exit_ts: ts(vela(id)), exit_price: 1, exit_reason: 'tp', days_held: 1, steps: 1, risk_pct: 1,
    cost_spread_r: 0, cost_funding_r: 0, r_gross: 1, r_net: 1, params_hash: 'c'.repeat(64),
  }))
}

function filasBase(): Fila[] {
  const porVela = new Map(IDS.map((id) => [vela(id), lado(id)]))
  return Array.from({ length: N }, (_, i) => {
    const s = porVela.get(i)
    return {
      time: T0 + i * DIA, t: T0 + (i + 1) * DIA,
      ema20: 1000 + i, ema50: 2000 + i, ema200: 3000 + i, rsi14: 50, atr14: 5,
      senal: s === 'largo' ? 1 : s === 'corto' ? -1 : 0,
      hi: s === 'corto' ? i - 162 : 100 + i,
      lo: s === 'largo' ? 99 + i : 90 + i,
    }
  })
}

const csv = (filas: readonly Fila[], columnas: readonly Columna[] = COLUMNAS_CSV): string =>
  `${[columnas.join(','), ...filas.map((f) => columnas.map((c) => f[c]).join(','))].join('\n')}\n`

let raiz = ''
let red: ReturnType<typeof vi.fn>

const rutaBase = (): string => join(raiz, NOMBRE)
const json = (valor: unknown): string => `${JSON.stringify(valor)}\n`

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'paridad-'))
  mkdirSync(join(raiz, 'fixtures', 'series'), { recursive: true })
  mkdirSync(join(raiz, 'fixtures', 'e5'), { recursive: true })
  writeFileSync(join(raiz, 'fixtures', 'series', 'xauusd_1d_indicadores.json'), json(serie()))
  writeFileSync(join(raiz, 'fixtures', 'e5', 'e5_xauusd_1d_trades.json'), json(operaciones()))
  writeFileSync(rutaBase(), csv(filasBase()))
  red = vi.fn(() => Promise.reject(new Error('sin red en los tests')))
  vi.stubGlobal('fetch', red)
})

afterEach(() => {
  vi.unstubAllGlobals()
  rmSync(raiz, { recursive: true, force: true })
})

const correr = async (argv: string[] = ['--pine', rutaBase()], raizRadarCore: string = raiz) =>
  await ejecutarParidad({ argv, raizRadarCore })

/** Reescribe el CSV base con un cambio sobre sus filas y corre la paridad. */
async function correrCon(cambio: (filas: Fila[]) => Fila[] | void) {
  const filas = filasBase()
  writeFileSync(rutaBase(), csv(cambio(filas) ?? filas))
  return correr()
}

const fila = (filas: Fila[], i: number): Fila => filas[i] as Fila
const escalar = (i: number, col: Columna, factor: number) => (filas: Fila[]): void => {
  fila(filas, i)[col] = Number(fila(filas, i)[col]) * factor
}
const ultimaLinea = (texto: string): string => texto.trimEnd().split('\n').at(-1) ?? ''

describe('RF-30 · paridad del Pine de E5 con los fixtures', () => {
  it('C6 · el CSV del Pine calza con los fixtures → PASA', async () => {
    const r = await correr()
    expect(r.codigo, r.stdout + r.stderr).toBe(0)
    expect(r.stdout).toContain('300 velas comparadas')
    expect(r.stdout).toContain('20/20')
    expect(r.stdout).toContain('20 operaciones con hi/lo')
    expect(ultimaLinea(r.stdout)).toBe('paridad E5 xauusd 1d: PASA')
    expect(red).not.toHaveBeenCalled()
  })

  it('C7 · indicador fuera de 1e-6 tras el warmup → FALLA', async () => {
    const fuera = await correrCon(escalar(2150, 'ema50', 1.000002))
    expect(fuera.codigo).toBe(1)
    expect(fuera.stdout + fuera.stderr).toContain('ema50')
    expect(fuera.stdout + fuera.stderr).toContain('2021-11-23T22:00:00.000Z')
    expect(ultimaLinea(fuera.stdout)).toBe('paridad E5 xauusd 1d: FALLA')

    expect((await correrCon(escalar(2150, 'ema50', 1.0000005))).codigo).toBe(0)
    expect((await correrCon((filas) => { fila(filas, 10)['ema200'] = 0 })).codigo).toBe(0)

    // Los cinco indicadores se miran, y el corte es la fila 2.001 (índice 2.000).
    for (const col of ['ema20', 'ema50', 'ema200', 'rsi14', 'atr14'] as const) {
      const r = await correrCon(escalar(2150, col, 1.000002))
      expect(r.codigo, col).toBe(1)
      expect(r.stdout + r.stderr).toContain(col)
    }
    expect((await correrCon(escalar(2000, 'ema20', 1.000002))).codigo).toBe(1)
    expect((await correrCon(escalar(1999, 'ema20', 1.000002))).codigo).toBe(0)
  })

  it('C8 · señal exacta ≥ 90 % de las operaciones (RNF-01)', async () => {
    const sinSenal = (ids: number[]) => (filas: Fila[]): void => {
      for (const id of ids) fila(filas, vela(id))['senal'] = 0
    }
    const dos = await correrCon(sinSenal([1, 2]))
    expect(dos.codigo, dos.stdout + dos.stderr).toBe(0)
    expect(dos.stdout).toContain('18/20')

    const tres = await correrCon(sinSenal([1, 2, 3]))
    expect(tres.codigo).toBe(1)
    expect(tres.stdout).toContain('17/20')

    const sinFilas = await correrCon((filas) => {
      const fuera = new Set([1, 2, 3].map(vela))
      return filas.filter((_, i) => !fuera.has(i))
    })
    expect(sinFilas.codigo).toBe(1)
    expect(sinFilas.stdout).toContain('17/20')

    const alReves = await correrCon((filas) => {
      for (const id of [1, 2, 3]) fila(filas, vela(id))['senal'] = lado(id) === 'largo' ? -1 : 1
    })
    expect(alReves.codigo).toBe(1)
    expect(alReves.stdout).toContain('17/20')
  })

  it('C9 · hi/lo del Pine contra el tramo de E5 de la serie', async () => {
    const subirLo = (filas: Fila[]): void => {
      fila(filas, vela(1))['lo'] = Number(fila(filas, vela(1))['lo']) + 0.01
    }
    const largo = await correrCon(subirLo)
    expect(largo.codigo).toBe(1)
    expect(largo.stdout + largo.stderr).toMatch(/trade_id 1(?!\d)/)
    expect(largo.stdout + largo.stderr).toMatch(/\blo\b/)

    const corto = await correrCon((filas) => {
      fila(filas, vela(2))['hi'] = Number(fila(filas, vela(2))['hi']) + 0.01
    })
    expect(corto.codigo).toBe(1)
    expect(corto.stdout + corto.stderr).toMatch(/trade_id 2(?!\d)/)
    expect(corto.stdout + corto.stderr).toMatch(/\bhi\b/)

    const sinComparar = await correrCon((filas) => {
      subirLo(filas)
      fila(filas, vela(1))['senal'] = 0
    })
    expect(sinComparar.codigo, sinComparar.stdout + sinComparar.stderr).toBe(0)
    expect(sinComparar.stdout).toContain('19 operaciones con hi/lo')
  })

  it('C10 · orden mal dada o sin fixtures', async () => {
    const otroNombre = join(raiz, 'pine.csv')
    const otraEstrategia = join(raiz, 'e1_xauusd_1d_pine.csv')
    writeFileSync(otroNombre, csv(filasBase()))
    writeFileSync(otraEstrategia, csv(filasBase()))
    const vacia = join(raiz, 'vacia')
    mkdirSync(vacia)

    const casos: { argv: string[]; codigo: number; textos: string[]; core?: string }[] = [
      { argv: [], codigo: 2, textos: ['paridad: falta --pine <csv>'] },
      { argv: ['--pine', join(raiz, 'no_esta', NOMBRE)], codigo: 2, textos: ['no existe'] },
      { argv: ['--pine', otroNombre], codigo: 2, textos: ['<estrategia>_<activo>_<tf>'] },
      { argv: ['--pine', otraEstrategia], codigo: 2, textos: ['solo E5'] },
      { argv: ['--pine', rutaBase()], codigo: 1, textos: ['faltan los fixtures', 'RT-12'], core: vacia },
    ]
    for (const c of casos) {
      const r = await correr(c.argv, c.core ?? raiz)
      expect(r.codigo, c.textos.join(' ')).toBe(c.codigo)
      for (const t of c.textos) expect(r.stderr).toContain(t)
      expect(r.stderr).not.toContain('    at ')
    }

    writeFileSync(rutaBase(), csv(filasBase(), COLUMNAS_CSV.filter((c) => c !== 'senal')))
    const sinColumna = await correr()
    expect(sinColumna.codigo).toBe(2)
    expect(sinColumna.stderr).toContain('senal')
    expect(sinColumna.stderr).not.toContain('    at ')
  })

  it('C11 · time en milisegundos, segundos o ISO', async () => {
    const enMs = await correr()
    const enSegundos = await correrCon((filas) => {
      for (const f of filas) f['time'] = Number(f['time']) / 1000
    })
    const enIso = await correrCon((filas) => {
      filas.forEach((f, i) => (f['time'] = ts(i)))
    })
    for (const r of [enSegundos, enIso]) {
      expect(r.codigo, r.stdout + r.stderr).toBe(0)
      expect(r.stdout).toBe(enMs.stdout)
    }
  })

  it('C12 · determinista y solo lectura', async () => {
    const foto = (): [string, string][] =>
      (readdirSync(raiz, { recursive: true }) as string[])
        .filter((n) => statSync(join(raiz, n)).isFile())
        .sort()
        .map((n) => [n, readFileSync(join(raiz, n), 'utf8')])
    const antes = foto()
    const uno = await correr()
    const dos = await correr()
    expect(dos).toStrictEqual(uno)
    expect(uno.codigo).toBe(0)
    expect(foto()).toStrictEqual(antes)
    expect(red).not.toHaveBeenCalled()
  })
})
