// `pnpm backtest fixtures` (RF-14 · Spec §3.3 · §7.5 · RNF-01 · RNF-02): fixtures de equivalencia para la Tanda 2.
//   1. Lee las combinaciones activas de la base (un solo GET de solo lectura, `decision=eq.activa`): «estrategia
//      aprobada» = estrategia con al menos una combinación activa (S1). Sin ninguna, termina sin escribir nada.
//   2. Por combinación activa, las 20 operaciones con `signal_ts` más reciente (desempate: `trade_id`) de la corrida
//      `veto` de `results/` con su misma estrategia, `variante_gestion` y `veto_macro` (S2, S3), con las columnas de
//      §7.5 y cada celda copiada tal cual → `fixtures/<e>_<activo>_<tf>_trades.csv`.
//   3. Por par activo × timeframe de esas combinaciones, la serie completa de indicadores calculada con radar-core
//      (RF-01) desde `data/velas/<activo>_<tf>.csv`, con `warmup` = 1 en las primeras 2.000 velas (S4) →
//      `fixtures/<activo>_<tf>_indicadores.csv`.
//   4. Espejo JSON de cada CSV en `<radar-core>/fixtures/<e>/` y `<radar-core>/fixtures/series/` (S5).
// Valida todo antes de escribir: si algo falla termina con código 1 sin escribir ningún archivo. Nunca borra. Nunca
// imprime la clave ni el cuerpo de una respuesta de la base (RNF-06).
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { atr, bollinger, ema, rsi } from 'radar-core'
import { leerVelas } from '../datos/csv.ts'
import type { Resultado } from '../prereg.ts'
import { archivoVelas } from '../matriz/entrada.ts'
import { COLUMNAS_TRADES } from '../matriz/salida.ts'
import { csvAEspejo, textoEspejo } from './comparar.ts'

export interface OpcionesFixtures {
  /** Raíz de `packages/backtest`: lee `results/` y `data/velas/`, escribe `fixtures/`. */
  raizBacktest: string
  /** Raíz de `packages/radar-core`: escribe `fixtures/series/` y `fixtures/<e>/`. */
  raizRadarCore: string
  env: Readonly<Record<string, string | undefined>>
  fetch: typeof fetch
}

const VARIABLES = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'] as const
const COLUMNAS_COMBINACION = ['estrategia_id', 'activo_id', 'timeframe', 'params_hash', 'variante_gestion', 'veto_macro'] as const
/** Columnas de operaciones de §7.5 (de `trade_id` a `params_hash`, sin `activo` ni `timeframe`). */
const COLUMNAS_OPERACIONES = COLUMNAS_TRADES.slice(2)
const ENCABEZADO_SERIE = ['ts_utc', 'open', 'high', 'low', 'close', 'volume', 'ema20', 'ema50', 'ema200', 'rsi14', 'atr14', 'bb_mid', 'bb_up', 'bb_lo', 'warmup']
const OPERACIONES = 20
const VELAS_WARMUP = 2000

const fallo = (mensaje: string): Resultado => ({ codigo: 1, stdout: '', stderr: `fixtures: ${mensaje}; no se escribió ningún archivo\n` })

interface Combinacion {
  estrategia_id: string
  activo_id: string
  timeframe: string
  params_hash: string
  variante_gestion: string
  veto_macro: boolean
}

interface Archivo {
  ruta: string
  texto: string
}

/** Valida una fila de la base; devuelve el problema como texto. */
function combinacion(fila: unknown, i: number): Combinacion | string {
  if (fila === null || typeof fila !== 'object' || Array.isArray(fila)) return `la fila ${i + 1} de combinaciones no es un objeto`
  const f = fila as Record<string, unknown>
  for (const col of COLUMNAS_COMBINACION)
    if (f[col] === null || f[col] === undefined || f[col] === '') return `la combinación activa ${i + 1} viene sin ${col}`
  const e = String(f['estrategia_id'])
  const a = String(f['activo_id'])
  const tf = String(f['timeframe'])
  if (!/^E\d+$/.test(e) || !/^[a-z0-9]+$/.test(a) || (tf !== '1d' && tf !== '4h') || typeof f['veto_macro'] !== 'boolean')
    return `la combinación activa ${i + 1} trae una estrategia, un activo, un timeframe o un veto_macro inválido`
  return { estrategia_id: e, activo_id: a, timeframe: tf, params_hash: String(f['params_hash']), variante_gestion: String(f['variante_gestion']), veto_macro: f['veto_macro'] }
}

interface CorridaVeto {
  codigo: string
  metrics: Record<string, unknown>
}

/** Corridas `veto` de `results/` (carpetas con `metrics.json` y `periodo` = veto), en orden de nombre. */
function corridasVeto(results: string): CorridaVeto[] {
  if (!existsSync(results)) return []
  const out: CorridaVeto[] = []
  for (const codigo of readdirSync(results).sort()) {
    const ruta = join(results, codigo, 'metrics.json')
    if (!statSync(join(results, codigo)).isDirectory() || !existsSync(ruta)) continue
    const m = JSON.parse(readFileSync(ruta, 'utf8')) as Record<string, unknown>
    if (m['periodo'] === 'veto') out.push({ codigo, metrics: m })
  }
  return out
}

const comparar = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** CSV de las 20 operaciones más recientes de una combinación (C5); lanza un error con el problema (C7). */
function operaciones(results: string, c: Combinacion, vetos: readonly CorridaVeto[]): string {
  const ident = `${c.estrategia_id} ${c.activo_id} ${c.timeframe}`
  const candidatas = vetos.filter(
    (v) =>
      v.metrics['estrategia_id'] === c.estrategia_id &&
      v.metrics['variante_gestion'] === c.variante_gestion &&
      v.metrics['veto_macro'] === c.veto_macro,
  )
  const config = `variante_gestion ${c.variante_gestion} y veto_macro ${String(c.veto_macro)}`
  if (candidatas.length === 0) throw new Error(`${c.estrategia_id}: no hay ninguna corrida veto en results/ con ${config}`)
  if (candidatas.length > 1)
    throw new Error(`${c.estrategia_id}: hay ${candidatas.length} corridas veto con ${config} (${candidatas.map((v) => v.codigo).join(', ')})`)
  const corrida = candidatas[0] as CorridaVeto
  const hash = corrida.metrics['params_hash']
  if (hash !== c.params_hash)
    throw new Error(`${ident}: el params_hash de ${corrida.codigo} (${String(hash)}) no es el de la combinación (${c.params_hash})`)
  const ruta = join(results, corrida.codigo, 'trades.csv')
  if (!existsSync(ruta)) throw new Error(`${ident}: falta results/${corrida.codigo}/trades.csv`)
  const [cabecera, ...filas] = readFileSync(ruta, 'utf8').split('\n').map((l) => l.replace(/\r$/, '')).filter((l) => l !== '')
  const columnas = (cabecera ?? '').split(',')
  const indices = ['activo', 'timeframe', ...COLUMNAS_OPERACIONES].map((col) => columnas.indexOf(col))
  if (indices.some((i) => i < 0)) throw new Error(`${ident}: results/${corrida.codigo}/trades.csv no trae las columnas de §7.5`)
  const [iActivo, iTf, ...iOps] = indices as number[]
  const iSignal = columnas.indexOf('signal_ts')
  const iTrade = columnas.indexOf('trade_id')
  const propias = filas
    .map((f) => f.split(','))
    .filter((celdas) => celdas[iActivo as number] === c.activo_id && celdas[iTf as number] === c.timeframe)
  if (propias.length < OPERACIONES)
    throw new Error(`${ident}: results/${corrida.codigo}/trades.csv tiene ${propias.length} operaciones; se necesitan ${OPERACIONES}`)
  const elegidas = propias
    .sort((a, b) => comparar(a[iSignal] ?? '', b[iSignal] ?? '') || comparar(a[iTrade] ?? '', b[iTrade] ?? ''))
    .slice(-OPERACIONES)
  return `${[COLUMNAS_OPERACIONES.join(','), ...elegidas.map((celdas) => iOps.map((i) => celdas[i] ?? '').join(','))].join('\n')}\n`
}

const celda = (n: number | undefined): string => (n === undefined || !Number.isFinite(n) ? '' : String(n))

/** CSV de la serie completa de indicadores de un par (C8), calculada con radar-core. */
function serie(raizBacktest: string, activo: string, timeframe: string): string {
  const nombre = archivoVelas(activo, timeframe as '1d' | '4h')
  const ruta = join(raizBacktest, nombre)
  if (!existsSync(ruta)) throw new Error(`falta ${nombre}`)
  const velas = leerVelas(readFileSync(ruta, 'utf8'), nombre)
  const cierres = velas.map((v) => v.close)
  const ind = {
    ema20: ema(cierres, 20),
    ema50: ema(cierres, 50),
    ema200: ema(cierres, 200),
    rsi14: rsi(cierres, 14),
    atr14: atr(velas.map((v) => v.high), velas.map((v) => v.low), cierres, 14),
    bb: bollinger(cierres, 20, 2),
  }
  const filas = velas.map((v, i) =>
    [
      v.ts_utc, String(v.open), String(v.high), String(v.low), String(v.close), String(v.volume),
      celda(ind.ema20[i]), celda(ind.ema50[i]), celda(ind.ema200[i]), celda(ind.rsi14[i]), celda(ind.atr14[i]),
      celda(ind.bb.media[i]), celda(ind.bb.superior[i]), celda(ind.bb.inferior[i]),
      i < VELAS_WARMUP ? '1' : '0',
    ].join(','),
  )
  return `${[ENCABEZADO_SERIE.join(','), ...filas].join('\n')}\n`
}

export async function ejecutarFixtures(opciones: OpcionesFixtures): Promise<Resultado> {
  const faltan = VARIABLES.filter((v) => !opciones.env[v])
  if (faltan.length) return fallo(`faltan las variables de entorno ${faltan.join(' y ')}`)
  const url = String(opciones.env['SUPABASE_URL']).replace(/\/+$/, '')
  const clave = String(opciones.env['SUPABASE_SECRET_KEY'])

  // 1. combinaciones activas (solo lectura)
  let filas: unknown
  try {
    const r = await opciones.fetch(`${url}/rest/v1/combinaciones?select=${COLUMNAS_COMBINACION.join(',')}&decision=eq.activa`, {
      headers: { apikey: clave, Authorization: `Bearer ${clave}`, Accept: 'application/json' },
    })
    if (!r.ok) return fallo(`la base respondió ${r.status} al leer combinaciones`)
    filas = await r.json()
  } catch {
    return fallo('no se pudo leer combinaciones en la base')
  }
  if (!Array.isArray(filas)) return fallo('la base no devolvió una lista de combinaciones')
  if (filas.length === 0)
    return { codigo: 0, stdout: 'fixtures: ninguna estrategia aprobada (sin combinaciones activas); no se escribió ningún archivo\n', stderr: '' }

  const combinaciones: Combinacion[] = []
  for (const [i, f] of filas.entries()) {
    const c = combinacion(f, i)
    if (typeof c === 'string') return fallo(c)
    if (!combinaciones.some((x) => x.estrategia_id === c.estrategia_id && x.activo_id === c.activo_id && x.timeframe === c.timeframe))
      combinaciones.push(c)
  }
  combinaciones.sort((a, b) => comparar(a.estrategia_id, b.estrategia_id) || comparar(a.activo_id, b.activo_id) || comparar(a.timeframe, b.timeframe))

  // 2 y 3. todo en memoria antes de escribir
  const dirCsv = join(opciones.raizBacktest, 'fixtures')
  const dirJson = join(opciones.raizRadarCore, 'fixtures')
  const archivos: Archivo[] = []
  const agregar = (csvNombre: string, carpetaJson: string, texto: string): void => {
    archivos.push({ ruta: join(dirCsv, `${csvNombre}.csv`), texto })
    archivos.push({ ruta: join(dirJson, carpetaJson, `${csvNombre}.json`), texto: textoEspejo(csvAEspejo(texto)) })
  }
  try {
    const results = join(opciones.raizBacktest, 'results')
    const vetos = corridasVeto(results)
    for (const c of combinaciones) {
      const e = c.estrategia_id.toLowerCase()
      agregar(`${e}_${c.activo_id}_${c.timeframe}_trades`, e, operaciones(results, c, vetos))
    }
    const pares = [...new Set(combinaciones.map((c) => `${c.activo_id}_${c.timeframe}`))].sort()
    for (const par of pares) {
      const i = par.lastIndexOf('_')
      agregar(`${par}_indicadores`, 'series', serie(opciones.raizBacktest, par.slice(0, i), par.slice(i + 1)))
    }
  } catch (err) {
    return fallo((err as Error).message)
  }

  // 4. escritura (CSV y espejo JSON)
  for (const a of archivos) {
    mkdirSync(dirname(a.ruta), { recursive: true })
    writeFileSync(a.ruta, a.texto)
  }
  const estrategias = [...new Set(combinaciones.map((c) => c.estrategia_id))]
  return {
    codigo: 0,
    stdout: `fixtures: ${combinaciones.length} combinaciones activas de ${estrategias.join(', ')}; ${archivos.length} archivos en fixtures/\n`,
    stderr: '',
  }
}
