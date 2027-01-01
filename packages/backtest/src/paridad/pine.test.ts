import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { atr, ema, rsi } from 'radar-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ejecutarParidad } from './pine.ts'

// RF-30 · C1 a C9 de la Tanda 3 (`pnpm radar paridad --pine <csv>`). Contrato de la spec:
//   ejecutarParidad({ argv, raizRadarCore }) → Resultado { codigo, stdout, stderr }
// Los indicadores y hi/lo del CSV se comparan con radar-core sobre las velas del CSV; la señal, con los fixtures;
// la diferencia de precios con el backtest se informa y no decide. Todos los datos son inventados (§5) y se escriben
// en una carpeta temporal.
const DIA = 86_400_000
const T0 = Date.parse('2016-01-04T22:00:00.000Z')
const N = 2300
const VENTANA = 252
const NOMBRE = 'e5_xauusd_1d_pine.csv'
const COLUMNAS_CSV = [
  'time', 't', 'high', 'low', 'close', 'ema20', 'ema50', 'ema200', 'rsi14', 'atr14', 'senal', 'hi', 'lo',
] as const
type Columna = (typeof COLUMNAS_CSV)[number]
type Fila = Record<Columna, number | string>
const INDICADORES = ['ema20', 'ema50', 'ema200', 'rsi14', 'atr14'] as const
/** Fecha de la vela `i` = 2.150. */
const FECHA_2150 = '2021-11-23T22:00:00.000Z'

const ts = (i: number): string => new Date(T0 + i * DIA).toISOString()
/** Vela (índice `i`) de la operación `trade_id`. */
const vela = (tradeId: number): number => 2279 + tradeId
const lado = (tradeId: number): 'largo' | 'corto' => (tradeId % 2 === 1 ? 'largo' : 'corto')
const IDS = Array.from({ length: 20 }, (_, k) => k + 1)

/** La serie del backtest: sus indicadores son valores que radar-core no da con esas velas. */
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

/** CSV del Pine sobre las velas de la serie por `factor`: indicadores de radar-core y tramo de E5 de esas velas. */
function filasBase(factor = 1): Fila[] {
  const high = Array.from({ length: N }, (_, i) => (100 + i) * factor)
  const low = Array.from({ length: N }, (_, i) => (90 + i) * factor)
  const close = Array.from({ length: N }, (_, i) => (95 + i) * factor)
  const columnas = {
    ema20: ema(close, 20),
    ema50: ema(close, 50),
    ema200: ema(close, 200),
    rsi14: rsi(close, 14),
    atr14: atr(high, low, close, 14),
  }
  const porVela = new Map(IDS.map((id) => [vela(id), lado(id)]))
  return Array.from({ length: N }, (_, i) => {
    const s = porVela.get(i)
    const h = high[i] as number
    const l = low[i] as number
    return {
      time: T0 + i * DIA, t: T0 + (i + 1) * DIA, high: h, low: l, close: close[i] as number,
      ema20: columnas.ema20[i] as number,
      ema50: columnas.ema50[i] as number,
      ema200: columnas.ema200[i] as number,
      rsi14: columnas.rsi14[i] as number,
      atr14: columnas.atr14[i] as number,
      senal: s === 'largo' ? 1 : s === 'corto' ? -1 : 0,
      hi: s === 'corto' ? Math.min(...low.slice(i - VENTANA, i)) : h,
      lo: s === 'largo' ? Math.max(...high.slice(i - VENTANA, i)) : l,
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

/** Reescribe el CSV (el base, o `filas`) con un cambio y corre la paridad. */
async function correrCon(cambio: (filas: Fila[]) => Fila[] | void, filas: Fila[] = filasBase()) {
  writeFileSync(rutaBase(), csv(cambio(filas) ?? filas))
  return correr()
}

const fila = (filas: Fila[], i: number): Fila => filas[i] as Fila
const escalar = (i: number, col: Columna, factor: number) => (filas: Fila[]): void => {
  fila(filas, i)[col] = Number(fila(filas, i)[col]) * factor
}
const ultimaLinea = (texto: string): string => texto.trimEnd().split('\n').at(-1) ?? ''
const lineaPrecios = (texto: string): string =>
  texto.split('\n').find((l) => l.startsWith('precios contra el backtest:')) ?? ''

describe('RF-30 · paridad del Pine de E5 en dos partes', () => {
  it('C1 · indicadores contra radar-core sobre las velas del CSV → PASA', async () => {
    const r = await correr()
    expect(r.codigo, r.stdout + r.stderr).toBe(0)
    expect(r.stdout).toContain('300 velas comparadas')
    expect(r.stdout).toContain('radar-core sobre las velas del CSV')
    expect(r.stdout).toContain('20/20')
    expect(r.stdout).toContain('20 operaciones con hi/lo')
    expect(ultimaLinea(r.stdout)).toBe('paridad E5 xauusd 1d: PASA')
    expect(red).not.toHaveBeenCalled()
  })

  it('C2 · indicador fuera de 1e-6 tras el warmup → FALLA', async () => {
    /** La línea del detalle que nombra la vela y el indicador. */
    const nombra = (texto: string, col: string): boolean =>
      texto.split('\n').some((l) => l.includes(FECHA_2150) && new RegExp(`\\b${col}\\b`).test(l))

    // Los cinco indicadores se miran.
    for (const col of INDICADORES) {
      const r = await correrCon(escalar(2150, col, 1.000002))
      expect(r.codigo, col).toBe(1)
      expect(nombra(r.stdout + r.stderr, col), `${col} en ${FECHA_2150}`).toBe(true)
      expect(ultimaLinea(r.stdout)).toBe('paridad E5 xauusd 1d: FALLA')
    }

    const dentro = await correrCon(escalar(2150, 'ema50', 1.0000005))
    expect(dentro.codigo, dentro.stdout + dentro.stderr).toBe(0)
    const enWarmup = await correrCon((filas) => { fila(filas, 10)['ema200'] = 0 })
    expect(enWarmup.codigo, enWarmup.stdout + enWarmup.stderr).toBe(0)

    // El corte es la fila 2.001 (índice 2.000).
    expect((await correrCon(escalar(2000, 'ema20', 1.000002))).codigo).toBe(1)
    const antes = await correrCon(escalar(1999, 'ema20', 1.000002))
    expect(antes.codigo, antes.stdout + antes.stderr).toBe(0)

    const corto = await correrCon((filas) => filas.slice(0, 2000))
    expect(corto.codigo).toBe(1)
    expect(corto.stdout).toMatch(/(?<!\d)0 velas comparadas/)
  })

  it('C3 · los indicadores del backtest ya no son la vara', async () => {
    const delBacktest = serie()
    const r = await correrCon((filas) => {
      filas.forEach((f, i) => {
        for (const col of INDICADORES) f[col] = (delBacktest[i] as Record<string, number>)[col] as number
      })
    })
    expect(r.codigo, r.stdout + r.stderr).toBe(1)
    expect(ultimaLinea(r.stdout)).toBe('paridad E5 xauusd 1d: FALLA')
  })

  it('C4 · la diferencia de precios con el backtest se informa y no decide', async () => {
    const iguales = lineaPrecios((await correr()).stdout)
    expect(iguales).toContain('2300 velas con la misma fecha')
    expect(iguales).toContain('diferencia relativa máxima en high, low y close 0.0e+0')
    expect(iguales).toContain('(se informa, no decide)')

    const escalado = await correrCon(() => {}, filasBase(1.01))
    expect(lineaPrecios(escalado.stdout)).toContain('1.0e-2')
    expect(escalado.codigo, escalado.stdout + escalado.stderr).toBe(0)
    expect(ultimaLinea(escalado.stdout)).toBe('paridad E5 xauusd 1d: PASA')

    const sinCalce = await correrCon((filas) => {
      for (const f of filas) f['time'] = Number(f['time']) + 3_600_000
    })
    expect(lineaPrecios(sinCalce.stdout)).toContain('ninguna vela del CSV calza por fecha con la serie del backtest')
    expect(sinCalce.codigo, sinCalce.stdout + sinCalce.stderr).toBe(0)
    expect(ultimaLinea(sinCalce.stdout)).toBe('paridad E5 xauusd 1d: PASA')
  })

  it('C5 · hi/lo contra el tramo de E5 sobre las velas del CSV', async () => {
    const subirLo = (filas: Fila[]): void => {
      fila(filas, vela(1))['lo'] = Number(fila(filas, vela(1))['lo']) + 0.01
    }
    const largo = await correrCon(subirLo)
    expect(largo.codigo).toBe(1)
    expect(largo.stdout + largo.stderr).toMatch(/trade_id 1(?!\d)[^\n]*\blo\b/)

    const corto = await correrCon((filas) => {
      fila(filas, vela(2))['hi'] = Number(fila(filas, vela(2))['hi']) + 0.01
    })
    expect(corto.codigo).toBe(1)
    expect(corto.stdout + corto.stderr).toMatch(/trade_id 2(?!\d)[^\n]*\bhi\b/)

    const sinComparar = await correrCon((filas) => {
      subirLo(filas)
      fila(filas, vela(1))['senal'] = 0
    })
    expect(sinComparar.codigo, sinComparar.stdout + sinComparar.stderr).toBe(0)
    expect(sinComparar.stdout).toContain('19 operaciones con hi/lo')

    // Velas escaladas con el hi/lo de la serie del backtest: el tramo esperado sale de las velas del CSV (S1).
    const deLaSerie = filasBase()
    const sinEscalar = await correrCon((filas) => {
      filas.forEach((f, i) => {
        f['hi'] = fila(deLaSerie, i)['hi']
        f['lo'] = fila(deLaSerie, i)['lo']
      })
    }, filasBase(1.01))
    expect(sinEscalar.codigo, sinEscalar.stdout + sinEscalar.stderr).toBe(1)
    expect(sinEscalar.stdout + sinEscalar.stderr).toMatch(/trade_id \d+[^\n]*\b(hi|lo)\b/)
  })

  it('C6 · señal exacta ≥ 90 % de las operaciones (RNF-01)', async () => {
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

  it('C7 · orden mal dada, columnas que faltan o sin fixtures', async () => {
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

    for (const falta of ['senal', 'close', 'high', 'low'] as const) {
      writeFileSync(rutaBase(), csv(filasBase(), COLUMNAS_CSV.filter((c) => c !== falta)))
      const r = await correr()
      expect(r.codigo, `sin la columna ${falta}`).toBe(2)
      expect(r.stderr).toContain(falta)
      expect(r.stderr).not.toContain('    at ')
    }
  })

  it('C8 · time en milisegundos, segundos o ISO', async () => {
    const enMs = await correr()
    expect(enMs.codigo, enMs.stdout + enMs.stderr).toBe(0)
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

  it('C9 · determinista y solo lectura', async () => {
    const foto = (): [string, string][] =>
      (readdirSync(raiz, { recursive: true }) as string[])
        .filter((n) => statSync(join(raiz, n)).isFile())
        .sort()
        .map((n) => [n, readFileSync(join(raiz, n), 'utf8')])
    const antes = foto()
    const uno = await correr()
    const dos = await correr()
    expect(dos).toStrictEqual(uno)
    expect(uno.codigo, uno.stdout + uno.stderr).toBe(0)
    expect(foto()).toStrictEqual(antes)
    expect(red).not.toHaveBeenCalled()
  })
})
