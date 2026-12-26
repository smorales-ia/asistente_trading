// `pnpm radar paridad --pine <csv>` (RF-30 · RNF-01 · RN-18 · Spec §7.5): compara lo que el Pine de E5 calculó en
// TradingView (CSV de «Export chart data…» o filas de Pine Logs) con los fixtures del backtest de radar-core:
//   - indicadores: las filas del CSV desde la 2.001 cuya `time` es el `ts_utc` de una fila de la serie con `warmup` = 0,
//     con error relativo ≤ 1e-6 en ema20, ema50, ema200, rsi14 y atr14 (S5: el Pine siembra en otra vela);
//   - señal: de las operaciones del fixture, las que tienen en el CSV (por `t` = `signal_ts`) la misma dirección deben
//     ser ≥ 90 % (S6);
//   - hi y lo de las operaciones con señal exacta, contra el tramo de E5 que sale de la serie con `maximoPrevio` y
//     `minimoPrevio` de radar-core y la ventana de `params.yaml` (S1).
// Código 0 si todo pasa, 1 si algo falla o faltan los fixtures, 2 si la orden está mal dada. Solo lee archivos
// locales: ni red ni escrituras (DE-12).
import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { maximoPrevio, minimoPrevio, type Vela } from 'radar-core'
import { leerConfiguracion } from '../config.ts'
import type { Resultado } from '../prereg.ts'

export interface OpcionesParidad {
  argv: readonly string[]
  /** Raíz de `packages/radar-core`: lee `fixtures/series/` y `fixtures/e5/`. */
  raizRadarCore: string
}

const INDICADORES = ['ema20', 'ema50', 'ema200', 'rsi14', 'atr14'] as const
const COLUMNAS = ['time', 't', ...INDICADORES, 'senal', 'hi', 'lo'] as const
const COLUMNAS_SERIE = ['ts_utc', 'high', 'low', ...INDICADORES, 'warmup'] as const
const COLUMNAS_TRADES = ['trade_id', 'side', 'signal_ts'] as const
/** Las primeras 2.000 filas del CSV no se comparan en indicadores (S5, igual que `warmup` en los fixtures). */
const FILAS_WARMUP = 2000
const TOLERANCIA = 1e-6
/** Señal exacta ≥ 90 %: `exactas / total ≥ 9 / 10`, en enteros. */
const MINIMO = { num: 9, den: 10 }
/** Un `time` entero menor que esto son segundos Unix; mayor, milisegundos (S4). */
const LIMITE_SEGUNDOS = 100_000_000_000
const MAX_DETALLE = 10
const NOMBRE = /^([a-z]\d+)_([a-z0-9]+)_([a-z0-9]+)(?![a-z0-9])[^/\\]*\.csv$/
const ENTERO_O_DECIMAL = /^-?\d+(\.\d+)?$/
const USO = 'uso: pnpm radar paridad --pine <estrategia>_<activo>_<tf>…csv'

const malDada = (mensaje: string): Resultado => ({ codigo: 2, stdout: '', stderr: `paridad: ${mensaje}\n${USO}\n` })
const fallo = (mensaje: string): Resultado => ({ codigo: 1, stdout: '', stderr: `paridad: ${mensaje}\n` })

/** Instante en milisegundos de una celda `time` o `t` (S4): segundos o milisegundos Unix, o ISO-8601. */
export function instante(celda: string): number {
  const c = celda.trim()
  if (ENTERO_O_DECIMAL.test(c)) {
    const n = Number(c)
    return Math.round(n < LIMITE_SEGUNDOS ? n * 1000 : n)
  }
  return c === '' ? Number.NaN : Date.parse(c)
}

/** Número de una celda del CSV (`NaN` si está vacía o no es un número, como el `NaN` que exporta TradingView). */
const numero = (celda: string | undefined): number => {
  const c = (celda ?? '').trim()
  return c === '' ? Number.NaN : Number(c)
}

const limpiar = (celda: string): string => celda.trim().replace(/^"(.*)"$/, '$1').trim()

interface FilaPine {
  time: number
  t: number
  valores: Record<(typeof INDICADORES)[number] | 'senal' | 'hi' | 'lo', number>
}

/** Filas del CSV del Pine; devuelve el problema como texto si falta una columna. */
function leerCsv(texto: string): FilaPine[] | string {
  const lineas = texto.split('\n').map((l) => l.replace(/\r$/, '')).filter((l) => l.trim() !== '')
  const [cabecera, ...filas] = lineas
  const columnas = (cabecera ?? '').split(',').map(limpiar)
  const faltan = COLUMNAS.filter((c) => !columnas.includes(c))
  if (faltan.length)
    return `al CSV le faltan las columnas ${faltan.join(', ')} (se esperan ${COLUMNAS.join(', ')}, con el título de cada plot() del Pine)`
  const idx = Object.fromEntries(COLUMNAS.map((c) => [c, columnas.indexOf(c)])) as Record<(typeof COLUMNAS)[number], number>
  return filas.map((linea) => {
    const celdas = linea.split(',').map(limpiar)
    const valores = {} as FilaPine['valores']
    for (const c of [...INDICADORES, 'senal', 'hi', 'lo'] as const) valores[c] = numero(celdas[idx[c]])
    return { time: instante(celdas[idx.time] ?? ''), t: instante(celdas[idx.t] ?? ''), valores }
  })
}

type Objeto = Record<string, unknown>

/** Filas de un fixture JSON con las columnas pedidas; lanza un error con el problema. */
function leerFixture(ruta: string, nombre: string, columnas: readonly string[]): Objeto[] {
  const valor: unknown = JSON.parse(readFileSync(ruta, 'utf8'))
  if (!Array.isArray(valor) || valor.length === 0) throw new Error(`${nombre} no es una lista de filas`)
  return valor.map((f: unknown, i) => {
    if (f === null || typeof f !== 'object' || Array.isArray(f)) throw new Error(`${nombre}: la fila ${i + 1} no es un objeto`)
    const o = f as Objeto
    const falta = columnas.find((c) => !(c in o))
    if (falta !== undefined) throw new Error(`${nombre}: la fila ${i + 1} no trae la columna ${falta}`)
    return o
  })
}

const finito = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Number.NaN)

/** Error relativo contra el valor del fixture (que manda); `Infinity` si alguno no es un número. */
function errorRelativo(pine: number, fixture: number): number {
  if (!Number.isFinite(pine) || !Number.isFinite(fixture)) return Number.POSITIVE_INFINITY
  const d = Math.abs(pine - fixture)
  if (d === 0) return 0
  return fixture === 0 ? Number.POSITIVE_INFINITY : d / Math.abs(fixture)
}

const mostrar = (n: number): string => (Number.isFinite(n) ? String(n) : 'sin valor')
const porcentaje = (a: number, b: number): string => (b === 0 ? '0,0' : ((a / b) * 100).toFixed(1).replace('.', ','))

/** Hasta `MAX_DETALLE` líneas con sangría, y cuántas quedan. */
function detalle(lineas: readonly string[]): string[] {
  const out = lineas.slice(0, MAX_DETALLE).map((l) => `  - ${l}`)
  if (lineas.length > MAX_DETALLE) out.push(`  - … y ${lineas.length - MAX_DETALLE} más`)
  return out
}

export function ejecutarParidad(opciones: OpcionesParidad): Promise<Resultado> {
  try {
    return Promise.resolve(paridad(opciones))
  } catch (e) {
    return Promise.resolve(fallo((e as Error).message))
  }
}

function paridad({ argv, raizRadarCore }: OpcionesParidad): Resultado {
  // 1. La orden: `--pine <csv>` y nada más.
  let rutaCsv: string | undefined
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string
    if (a === '--pine' && argv[i + 1] !== undefined && !String(argv[i + 1]).startsWith('--')) rutaCsv = argv[++i]
    else if (a !== '--pine') return malDada(`opción desconocida «${a}»; válida: --pine <csv>`)
  }
  if (rutaCsv === undefined || rutaCsv === '') return malDada('falta --pine <csv>')

  const archivo = basename(rutaCsv).toLowerCase()
  const m = NOMBRE.exec(archivo)
  if (!m)
    return malDada(`el nombre del CSV debe empezar con <estrategia>_<activo>_<tf> (por ejemplo e5_xauusd_1d_pine.csv), y es «${basename(rutaCsv)}»`)
  const [, estrategia, activo, tf] = m as unknown as [string, string, string, string]
  if (estrategia !== 'e5') return malDada(`por ahora hay Pine solo E5 (Spec §3.6), y el CSV es de ${estrategia.toUpperCase()}`)
  if (tf !== '1d' && tf !== '4h') return malDada(`el timeframe del CSV es «${tf}»; E5 corre solo en 1d o en 4h`)

  // Una ruta relativa se lee desde donde corre la orden (pnpm la corre en la raíz del repo, S4).
  const ruta = resolve(rutaCsv)
  if (!existsSync(ruta) || !statSync(ruta).isFile()) return malDada(`no existe el archivo ${rutaCsv}`)
  const csv = leerCsv(readFileSync(ruta, 'utf8'))
  if (typeof csv === 'string') return malDada(csv)

  // 2. Los fixtures de radar-core (los genera `pnpm backtest fixtures`, RF-14).
  const ident = `E5 ${activo} ${tf}`
  const nombreSerie = `series/${activo}_${tf}_indicadores.json`
  const nombreTrades = `e5/e5_${activo}_${tf}_trades.json`
  const rutaSerie = join(raizRadarCore, 'fixtures', nombreSerie)
  const rutaTrades = join(raizRadarCore, 'fixtures', nombreTrades)
  const faltan = [nombreSerie, nombreTrades].filter((_, i) => !existsSync(i === 0 ? rutaSerie : rutaTrades))
  if (faltan.length)
    return fallo(
      `faltan los fixtures de ${ident} en radar-core (fixtures/${faltan.join(' y fixtures/')}). Se generan con ` +
        '`pnpm backtest fixtures` en Actions o en el PC, nunca en la nube (RT-12)',
    )
  const serie = leerFixture(rutaSerie, nombreSerie, COLUMNAS_SERIE)
  const trades = leerFixture(rutaTrades, nombreTrades, COLUMNAS_TRADES)

  const e5 = (leerConfiguracion().params['e5'] ?? {}) as { ventana_velas?: Partial<Record<'1d' | '4h', unknown>> }
  const ventana = e5.ventana_velas?.[tf]
  if (typeof ventana !== 'number' || !Number.isInteger(ventana) || ventana < 1)
    return fallo(`params.yaml no trae e5.ventana_velas.${tf} como un entero positivo`)

  const tsSerie = serie.map((f) => Date.parse(String(f['ts_utc'])))
  const indiceSerie = new Map<number, number>()
  tsSerie.forEach((ms, j) => {
    if (Number.isFinite(ms) && !indiceSerie.has(ms)) indiceSerie.set(ms, j)
  })

  // 3. Indicadores tras el warmup.
  let comparadas = 0
  const fueraIndicadores: string[] = []
  csv.forEach((fila, i) => {
    if (i < FILAS_WARMUP) return
    const j = indiceSerie.get(fila.time)
    if (j === undefined) return
    const ref = serie[j] as Objeto
    if (ref['warmup'] !== 0) return
    comparadas++
    for (const ind of INDICADORES) {
      const err = errorRelativo(fila.valores[ind], finito(ref[ind]))
      if (err > TOLERANCIA)
        fueraIndicadores.push(
          `ts_utc ${String(ref['ts_utc'])} · ${ind}: Pine ${mostrar(fila.valores[ind])}, fixture ${mostrar(finito(ref[ind]))}` +
            (Number.isFinite(err) ? ` (error relativo ${err.toExponential(1)})` : ''),
        )
    }
  })

  // 4. Señal exacta por operación y 5. hi/lo de las exactas.
  const porT = new Map<number, FilaPine>()
  for (const fila of csv) if (Number.isFinite(fila.t) && !porT.has(fila.t)) porT.set(fila.t, fila)
  const velas: Vela[] = serie.map((f) => ({
    // `maximoPrevio` y `minimoPrevio` solo leen `high` y `low`.
    tiempoCierreUtc: '',
    open: Number.NaN,
    high: finito(f['high']),
    low: finito(f['low']),
    close: Number.NaN,
    cierreDiario: false,
  }))
  let exactas = 0
  let conHiLo = 0
  const sinSenal: string[] = []
  const fueraHiLo: string[] = []
  for (const op of trades) {
    const id = `trade_id ${String(op['trade_id'])}`
    const lado = op['side'] === 'largo' ? 1 : op['side'] === 'corto' ? -1 : 0
    const ms = Date.parse(String(op['signal_ts']))
    const fila = porT.get(ms)
    if (fila === undefined) {
      sinSenal.push(`${id} (${String(op['signal_ts'])}): el CSV no trae la vela con t = signal_ts`)
      continue
    }
    if (lado === 0 || fila.valores.senal !== lado) {
      sinSenal.push(`${id} (${String(op['signal_ts'])}): fixture ${String(op['side'])}, Pine senal ${mostrar(fila.valores.senal)}`)
      continue
    }
    exactas++
    conHiLo++
    // La vela de la señal: la última de la serie que abre antes de `signal_ts` (su cierre).
    let j = -1
    for (let k = 0; k < tsSerie.length; k++) if ((tsSerie[k] as number) < ms) j = k
    const techo = j < 0 ? Number.NaN : maximoPrevio(velas, j, ventana)
    const piso = j < 0 ? Number.NaN : minimoPrevio(velas, j, ventana)
    const v = velas[j]
    const esperado = {
      hi: lado === 1 ? (v?.high ?? Number.NaN) : piso,
      lo: lado === 1 ? techo : (v?.low ?? Number.NaN),
    }
    for (const c of ['hi', 'lo'] as const) {
      if (errorRelativo(fila.valores[c], esperado[c]) > TOLERANCIA)
        fueraHiLo.push(`${id} · ${c}: Pine ${mostrar(fila.valores[c])}, tramo de E5 en la serie ${mostrar(esperado[c])}`)
    }
  }

  // 6. Resultado.
  const total = trades.length
  const okIndicadores = comparadas > 0 && fueraIndicadores.length === 0
  const okSenal = total > 0 && exactas * MINIMO.den >= total * MINIMO.num
  const okHiLo = fueraHiLo.length === 0
  const lineas = [
    `paridad ${ident}: ${archivo} contra fixtures/${nombreSerie} y fixtures/${nombreTrades} (ventana ${ventana})`,
    `indicadores: ${comparadas} velas comparadas tras el warmup (${INDICADORES.join(', ')}; error relativo ≤ 1e-6) · ` +
      `${fueraIndicadores.length} fuera de tolerancia${comparadas === 0 ? ' · ninguna fila del CSV calza con la serie' : ''}`,
    ...detalle(fueraIndicadores),
    `señal: ${exactas}/${total} operaciones con la misma dirección (${porcentaje(exactas, total)} %; mínimo 90 %)`,
    ...detalle(sinSenal),
    `hi/lo: ${conHiLo} operaciones con hi/lo comparadas contra el tramo de E5 de la serie · ${fueraHiLo.length} distintas`,
    ...detalle(fueraHiLo),
    `paridad ${ident}: ${okIndicadores && okSenal && okHiLo ? 'PASA' : 'FALLA'}`,
  ]
  return { codigo: okIndicadores && okSenal && okHiLo ? 0 : 1, stdout: `${lineas.join('\n')}\n`, stderr: '' }
}
