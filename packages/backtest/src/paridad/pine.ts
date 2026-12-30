// `pnpm radar paridad --pine <csv>` (RF-30 · RNF-01 · RN-18 · Spec §7.5), en dos partes (Spec §4.6 RF-30 P3 ·
// ADR-017): compara lo que el Pine de E5 calculó en TradingView (CSV de «Export chart data…» o filas de Pine Logs)
//   - indicadores: con radar-core calculado sobre las mismas velas del CSV (`high`, `low` y `close`, en el orden de
//     las filas); desde la fila 2.001, error relativo ≤ 1e-6 en ema20, ema50, ema200, rsi14 y atr14 (S3: el Pine
//     siembra en otra vela);
//   - señal: con los fixtures del backtest; de las operaciones, las que tienen en el CSV (por `t` = `signal_ts`) la
//     misma dirección deben ser ≥ 90 % (RNF-01);
//   - hi y lo de las operaciones con señal exacta, contra el tramo de E5 que sale de las velas del CSV con
//     `maximoPrevio` y `minimoPrevio` de radar-core y la ventana de `params.yaml` (S1).
// La diferencia de precios entre el CSV y la serie del backtest se informa en una línea y no decide el resultado.
// Código 0 si todo pasa, 1 si algo falla o faltan los fixtures, 2 si la orden está mal dada. Solo lee archivos
// locales: ni red ni escrituras (DE-12).
import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { atr, ema, maximoPrevio, minimoPrevio, rsi, type Vela } from 'radar-core'
import { leerConfiguracion } from '../config.ts'
import type { Resultado } from '../prereg.ts'

export interface OpcionesParidad {
  argv: readonly string[]
  /** Raíz de `packages/radar-core`: lee `fixtures/series/` y `fixtures/e5/`. */
  raizRadarCore: string
}

const INDICADORES = ['ema20', 'ema50', 'ema200', 'rsi14', 'atr14'] as const
const PRECIOS = ['high', 'low', 'close'] as const
const COLUMNAS = ['time', 't', ...PRECIOS, ...INDICADORES, 'senal', 'hi', 'lo'] as const
const VALORES = [...PRECIOS, ...INDICADORES, 'senal', 'hi', 'lo'] as const
/** La serie del backtest solo sirve para informar la diferencia de precios (S4). */
const COLUMNAS_SERIE = ['ts_utc', ...PRECIOS] as const
const COLUMNAS_TRADES = ['trade_id', 'side', 'signal_ts'] as const
/** Las primeras 2.000 filas del CSV no se comparan en indicadores (S3: radar-core siembra en la primera fila). */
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
  valores: Record<(typeof VALORES)[number], number>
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
    for (const c of VALORES) valores[c] = numero(celdas[idx[c]])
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

/** Error relativo contra el valor de referencia (que manda); `Infinity` si alguno no es un número. */
function errorRelativo(valor: number, referencia: number): number {
  if (!Number.isFinite(valor) || !Number.isFinite(referencia)) return Number.POSITIVE_INFINITY
  const d = Math.abs(valor - referencia)
  if (d === 0) return 0
  return referencia === 0 ? Number.POSITIVE_INFINITY : d / Math.abs(referencia)
}

const mostrar = (n: number): string => (Number.isFinite(n) ? String(n) : 'sin valor')
/** Fecha de la vela de una fila del CSV (su `time`), o su número de fila si `time` no es legible. */
const fecha = (fila: FilaPine, i: number): string => {
  const d = new Date(fila.time)
  return Number.isNaN(d.getTime()) ? `fila ${i + 2} del CSV` : `vela ${d.toISOString()}`
}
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

  // 3. Indicadores: radar-core sobre las velas del CSV, en el orden de las filas (P3, parte 1), tras el warmup.
  const high = csv.map((f) => f.valores.high)
  const low = csv.map((f) => f.valores.low)
  const close = csv.map((f) => f.valores.close)
  const deRadarCore: Record<(typeof INDICADORES)[number], number[]> = {
    ema20: ema(close, 20),
    ema50: ema(close, 50),
    ema200: ema(close, 200),
    rsi14: rsi(close, 14),
    atr14: atr(high, low, close, 14),
  }
  let comparadas = 0
  const fueraIndicadores: string[] = []
  csv.forEach((fila, i) => {
    if (i < FILAS_WARMUP) return
    comparadas++
    for (const ind of INDICADORES) {
      const esperado = deRadarCore[ind][i] ?? Number.NaN
      const err = errorRelativo(fila.valores[ind], esperado)
      if (err > TOLERANCIA)
        fueraIndicadores.push(
          `${fecha(fila, i)} · ${ind}: Pine ${mostrar(fila.valores[ind])}, radar-core ${mostrar(esperado)}` +
            (Number.isFinite(err) ? ` (error relativo ${err.toExponential(1)})` : ''),
        )
    }
  })

  // 4. Señal exacta por operación contra los fixtures (P3, parte 2) y 5. hi/lo de las exactas contra el tramo de E5
  //    sobre las velas del CSV (S1).
  const porT = new Map<number, number>()
  csv.forEach((fila, i) => {
    if (Number.isFinite(fila.t) && !porT.has(fila.t)) porT.set(fila.t, i)
  })
  const velas: Vela[] = csv.map((f) => ({
    // `maximoPrevio` y `minimoPrevio` solo leen `high` y `low`.
    tiempoCierreUtc: '',
    open: Number.NaN,
    high: f.valores.high,
    low: f.valores.low,
    close: f.valores.close,
    cierreDiario: false,
  }))
  let exactas = 0
  let conHiLo = 0
  let sinHistoria = 0
  const sinSenal: string[] = []
  const fueraHiLo: string[] = []
  for (const op of trades) {
    const id = `trade_id ${String(op['trade_id'])}`
    const lado = op['side'] === 'largo' ? 1 : op['side'] === 'corto' ? -1 : 0
    const ms = Date.parse(String(op['signal_ts']))
    const k = porT.get(ms)
    const fila = k === undefined ? undefined : csv[k]
    if (k === undefined || fila === undefined) {
      sinSenal.push(`${id} (${String(op['signal_ts'])}): el CSV no trae la vela con t = signal_ts`)
      continue
    }
    if (lado === 0 || fila.valores.senal !== lado) {
      sinSenal.push(`${id} (${String(op['signal_ts'])}): fixture ${String(op['side'])}, Pine senal ${mostrar(fila.valores.senal)}`)
      continue
    }
    exactas++
    // Sin `ventana` velas previas en el CSV (Pine Logs guarda una parte, S3) el tramo no se puede rehacer: no se juzga.
    if (k < ventana) {
      sinHistoria++
      continue
    }
    conHiLo++
    const techo = maximoPrevio(velas, k, ventana)
    const piso = minimoPrevio(velas, k, ventana)
    const esperado = {
      hi: lado === 1 ? fila.valores.high : piso,
      lo: lado === 1 ? techo : fila.valores.low,
    }
    for (const c of ['hi', 'lo'] as const) {
      if (errorRelativo(fila.valores[c], esperado[c]) > TOLERANCIA)
        fueraHiLo.push(`${id} · ${c}: Pine ${mostrar(fila.valores[c])}, tramo de E5 en las velas del CSV ${mostrar(esperado[c])}`)
    }
  }

  // 6. Precios contra el backtest: se informa y no decide (P3).
  const indiceSerie = new Map<number, Objeto>()
  for (const f of serie) {
    const ms = Date.parse(String(f['ts_utc']))
    if (Number.isFinite(ms) && !indiceSerie.has(ms)) indiceSerie.set(ms, f)
  }
  let calzan = 0
  let maxima = 0
  let sinValor = 0
  for (const fila of csv) {
    const ref = indiceSerie.get(fila.time)
    if (ref === undefined) continue
    calzan++
    for (const p of PRECIOS) {
      const err = errorRelativo(fila.valores[p], finito(ref[p]))
      if (Number.isFinite(err)) maxima = Math.max(maxima, err)
      else sinValor++
    }
  }
  const precios =
    calzan === 0
      ? 'ninguna vela del CSV calza por fecha con la serie del backtest'
      : `${calzan} velas con la misma fecha · diferencia relativa máxima en high, low y close ${maxima.toExponential(1)}` +
        (sinValor > 0 ? ` · ${sinValor} precios sin valor` : '')

  // 7. Resultado.
  const total = trades.length
  const okIndicadores = comparadas > 0 && fueraIndicadores.length === 0
  const okSenal = total > 0 && exactas * MINIMO.den >= total * MINIMO.num
  const okHiLo = fueraHiLo.length === 0
  const lineas = [
    `paridad ${ident}: ${archivo} contra radar-core, fixtures/${nombreTrades} (señal) y fixtures/${nombreSerie} ` +
      `(precios) · ventana ${ventana}`,
    `indicadores: ${comparadas} velas comparadas tras el warmup contra radar-core sobre las velas del CSV ` +
      `(${INDICADORES.join(', ')}; error relativo ≤ 1e-6) · ${fueraIndicadores.length} fuera de tolerancia` +
      (comparadas === 0 ? ` · el CSV necesita más de 2.000 velas para comparar los indicadores` : ''),
    ...detalle(fueraIndicadores),
    `señal: ${exactas}/${total} operaciones con la misma dirección (${porcentaje(exactas, total)} %; mínimo 90 %)`,
    ...detalle(sinSenal),
    `hi/lo: ${conHiLo} operaciones con hi/lo comparadas contra el tramo de E5 de las velas del CSV · ${fueraHiLo.length} distintas` +
      (sinHistoria > 0 ? ` · ${sinHistoria} sin historia suficiente en el CSV (no se comparan)` : ''),
    ...detalle(fueraHiLo),
    `precios contra el backtest: ${precios} (se informa, no decide)`,
    `paridad ${ident}: ${okIndicadores && okSenal && okHiLo ? 'PASA' : 'FALLA'}`,
  ]
  return { codigo: okIndicadores && okSenal && okHiLo ? 0 : 1, stdout: `${lineas.join('\n')}\n`, stderr: '' }
}
