// `pnpm backtest subir <run_id>` (RF-12 · RN-25 · RN-26 · Spec §6.2 · RNF-03): registra una corrida de `results/` en
// Supabase, en este orden y cortando al primer paso que falla:
//   1. valida el entorno (SUPABASE_URL, SUPABASE_SECRET_KEY), el run_id y la carpeta `results/<run_id>/`;
//   2. busca el pre-registro vigente (RN-25: cada corrida cuelga de uno);
//   3. sincroniza `estrategias.params_base` desde params.yaml y las columnas espejo de `activos` desde instruments.yaml;
//   4. sube `trades.csv` y la curva al bucket privado `backtests` bajo `<run_id>/` (x-upsert);
//   5. escribe la fila de `backtests` con upsert por la unicidad de §6.2, con `csv_url` y `curva_url`.
// La fila nunca lleva las columnas que fija el trigger de RF-11 al insertar. Todo por `fetch` (inyectable) a la API REST
// y a la de Storage. Nunca imprime la clave ni el cuerpo de una respuesta del servicio (RNF-06).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { leerConfiguracion, type Yaml } from './config.ts'
import type { Resultado } from './prereg.ts'

export interface OpcionesSubir {
  /** Lo que sigue a `subir` (`['<run_id>']`). */
  argv: readonly string[]
  /** Carpeta `results/` que contiene `<run_id>/`. */
  results: string
  /** Carpeta con params.yaml e instruments.yaml. */
  config: string
  env: Readonly<Record<string, string | undefined>>
  fetch: typeof fetch
}

const VARIABLES = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'] as const
const USO = 'uso: pnpm backtest subir <run_id> (el nombre de una carpeta de results/)'
const RUN_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const HASH = /^[0-9a-f]{64}$/
const AGRUPADO = 'agrupado'
const TIMEFRAMES = ['1d', '4h', AGRUPADO]
const IDENTIDAD = ['estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante'] as const
/** Curva de la corrida, en orden de preferencia (RF-10: PNG o SVG). */
const CURVAS: readonly { archivo: string; tipo: string }[] = [
  { archivo: 'equity.svg', tipo: 'image/svg+xml' },
  { archivo: 'curva.svg', tipo: 'image/svg+xml' },
  { archivo: 'curva.png', tipo: 'image/png' },
]
/** Columnas de `backtests` que salen tal cual de `metrics.json` (Spec §6.2); la que falta va como null. */
const COLUMNAS_METRICAS = [
  'fecha_inicio', 'fecha_fin', 'operaciones', 'saltadas_por_tamano', 'profit_factor', 'retorno_neto_pct',
  'drawdown_max_pct', 'acierto_pct', 'ratio_promedio', 'expectativa_r', 't_stat', 'peor_anio_pct',
  'mayor_ganadora_pct', 'racha_perdedora', 'costo_promedio_r', 'dias_promedio', 'mc_dd_p95', 'mc_pf_p5',
] as const
/** Columnas espejo de `activos` que salen de instruments.yaml con el mismo nombre (Spec §6.2 · §4.6 «Activos»);
 * `cluster` sale de params.yaml y `spread_costo` con su unidad, de `costo_por_operacion`. Nunca `instrumento_vivo` ni
 * `broker`: los carga la migración 0023 (tanda #152, RF-20). */
const ESPEJO_ACTIVOS = [
  'paso', 'valor_por_paso', 'minimo_nocional', 'margen_pct', 'permite_corto', 'session_close_utc', 'tasa_largo',
  'tasa_corto', 'tasa_revisada_el', 'tasa_fuente', 'no_visto', 'clase', 'stop_tope_pct', 'paso_unidad',
] as const
// El upsert resuelve por `codigo`, no por las seis columnas de `backtests_corrida_unica` (ADR-011). `backtests`
// tiene dos reglas de unicidad: `codigo` (una columna) y ese índice, que además incluye `params_hash`. Cuando los
// parámetros cambian —lo que pasa cada vez que se versionan, una vez al mes— el índice ve una corrida nueva y el
// INSERT choca con `codigo`, que no está en el `on_conflict`: Postgres no lo resuelve y PostgREST responde 409.
// Pasó en la corrida 51413661040 (23-dic-2026) al agregar E4 a params.yaml. Se resuelve por `codigo` porque todo el
// resto del sistema ya trata el código como la identidad de la corrida y ya sobrescribe lo anterior: la URL de la
// pantalla de detalle (`/backtest/corridas/[codigo]`, que consulta esperando una sola fila), las rutas del bucket
// (`<codigo>/trades.csv`, con x-upsert) y la carpeta `results/<codigo>/`.
const UNICIDAD = 'codigo'

const fallo = (stdout: string, mensaje: string): Resultado => ({ codigo: 1, stdout, stderr: `subir: ${mensaje}\n` })

const esMapa = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)

interface Corrida {
  run: string
  metrics: Record<string, unknown>
  trades: Buffer
  curva: { archivo: string; tipo: string; contenido: Buffer }
  paramsHash: string
}

/** Lee y valida `results/<run_id>/`. Devuelve el problema como texto si algo falta. */
function leerCorrida(results: string, run: string): Corrida | string {
  const carpeta = join(results, run)
  if (!existsSync(carpeta)) return `no existe la carpeta results/${run}/`
  const ruta = (a: string): string => join(carpeta, a)
  if (!existsSync(ruta('metrics.json'))) return `falta results/${run}/metrics.json`
  let metrics: unknown
  try {
    metrics = JSON.parse(readFileSync(ruta('metrics.json'), 'utf8'))
  } catch {
    return `results/${run}/metrics.json no es JSON válido`
  }
  if (!esMapa(metrics)) return `results/${run}/metrics.json debe ser un objeto`
  if (!existsSync(ruta('trades.csv'))) return `falta results/${run}/trades.csv`
  const curva = CURVAS.find((c) => existsSync(ruta(c.archivo)))
  if (!curva) return `falta la curva en results/${run}/ (equity.svg, curva.svg o curva.png)`
  if (!existsSync(ruta('params_hash.txt'))) return `falta results/${run}/params_hash.txt`
  const paramsHash = readFileSync(ruta('params_hash.txt'), 'utf8').trim()
  if (!HASH.test(paramsHash)) return `results/${run}/params_hash.txt: el params_hash debe tener 64 caracteres [0-9a-f]`
  for (const clave of IDENTIDAD) {
    const v = metrics[clave]
    if (typeof v !== 'string' || v === '') return `results/${run}/metrics.json: falta la clave ${clave}`
  }
  if (!TIMEFRAMES.includes(metrics['timeframe'] as string))
    return `results/${run}/metrics.json: timeframe «${String(metrics['timeframe'])}» no es 1d, 4h ni ${AGRUPADO}`
  return {
    run,
    metrics,
    trades: readFileSync(ruta('trades.csv')),
    curva: { ...curva, contenido: readFileSync(ruta(curva.archivo)) },
    paramsHash,
  }
}

const nulo = (v: unknown): unknown => (v === AGRUPADO ? null : v)

/** Cuerpo del upsert de `backtests` (Spec §6.2). */
function filaBacktest(c: Corrida, preregistroId: string, url: string): Record<string, unknown> {
  const m = c.metrics
  const fila: Record<string, unknown> = {
    codigo: c.run,
    estrategia_id: m['estrategia_id'],
    activo_id: nulo(m['activo_id']),
    timeframe: nulo(m['timeframe']),
    periodo: m['periodo'],
    variante: m['variante'],
  }
  for (const k of COLUMNAS_METRICAS) fila[k] = m[k] ?? null
  fila['params_hash'] = c.paramsHash
  fila['preregistro_id'] = preregistroId
  fila['metrics'] = m
  fila['csv_url'] = enlace(url, c.run, 'trades.csv')
  fila['curva_url'] = enlace(url, c.run, c.curva.archivo)
  return fila
}

const enlace = (url: string, run: string, archivo: string): string =>
  `${url}/storage/v1/object/authenticated/backtests/${run}/${archivo}`

/** Cuerpo del PATCH de cada activo: las columnas espejo y su clúster, si está en uno. */
function espejoActivos(instruments: Yaml, params: Yaml): { id: string; cuerpo: Record<string, unknown> }[] | string {
  const activos = instruments['activos']
  if (!esMapa(activos)) return 'instruments.yaml: falta el mapa «activos»'
  const portafolio = params['portafolio']
  const clusters = esMapa(portafolio) && esMapa(portafolio['clusters']) ? portafolio['clusters'] : {}
  return Object.entries(activos).map(([id, a]) => {
    const fuente = esMapa(a) ? a : {}
    const cuerpo: Record<string, unknown> = {}
    for (const k of ESPEJO_ACTIVOS) cuerpo[k] = fuente[k] ?? null
    // spread_costo = medio spread + slippage por lado (RN-15), con su unidad; sin el dato en el yaml va null.
    const costo = esMapa(fuente['costo_por_operacion']) ? fuente['costo_por_operacion'] : {}
    cuerpo['spread_costo'] = costo['valor'] ?? null
    cuerpo['spread_costo_unidad'] = costo['unidad'] ?? null
    for (const [nombre, lista] of Object.entries(clusters)) if (Array.isArray(lista) && lista.includes(id)) cuerpo['cluster'] = nombre
    return { id, cuerpo }
  })
}

export async function ejecutarSubir(opciones: OpcionesSubir): Promise<Resultado> {
  // 1. entorno, run_id y carpeta
  const faltan = VARIABLES.filter((v) => !opciones.env[v])
  if (faltan.length) return fallo('', `faltan las variables de entorno ${faltan.join(' y ')}; no se escribió nada`)
  const url = String(opciones.env['SUPABASE_URL']).replace(/\/+$/, '')
  const clave = String(opciones.env['SUPABASE_SECRET_KEY'])

  const run = opciones.argv[0] ?? ''
  if (opciones.argv.length !== 1 || !RUN_ID.test(run)) return fallo('', `run_id inválido «${run}»; ${USO}`)

  const corrida = leerCorrida(opciones.results, run)
  if (typeof corrida === 'string') return fallo('', `${corrida}; no se escribió nada`)

  let params: Yaml
  let instruments: Yaml
  try {
    const c = leerConfiguracion(opciones.config)
    params = c.params
    instruments = c.instruments
  } catch (e) {
    return fallo('', `no se pudo leer la configuración (${(e as Error).message}); no se escribió nada`)
  }
  const activos = espejoActivos(instruments, params)
  if (typeof activos === 'string') return fallo('', `${activos}; no se escribió nada`)
  const estrategias = Object.keys(params).filter((k) => /^e\d+$/.test(k))

  const cab = (extra: Record<string, string> = {}): Record<string, string> => ({
    apikey: clave,
    Authorization: `Bearer ${clave}`,
    ...extra,
  })
  let out = ''

  // 2. pre-registro vigente
  let preregistroId: string
  try {
    const r = await opciones.fetch(`${url}/rest/v1/preregistros?select=id&vigente=eq.true`, {
      method: 'GET',
      headers: cab({ Accept: 'application/json' }),
    })
    if (!r.ok) return fallo(out, `la base respondió ${r.status} al consultar el pre-registro vigente`)
    const filas: unknown = await r.json()
    const id = Array.isArray(filas) && esMapa(filas[0]) ? filas[0]['id'] : undefined
    if (typeof id !== 'string' || !id) return fallo(out, 'no hay un pre-registro vigente en la base (RN-25); no se subió nada')
    preregistroId = id
  } catch {
    return fallo(out, 'no se pudo consultar el pre-registro vigente en la base')
  }

  // 3. catálogos: espejo de los yaml
  const actualizar = async (tabla: string, id: string, cuerpo: Record<string, unknown>): Promise<string | null> => {
    try {
      const r = await opciones.fetch(`${url}/rest/v1/${tabla}?id=eq.${id}`, {
        method: 'PATCH',
        headers: cab({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify(cuerpo),
      })
      if (!r.ok) return `la base respondió ${r.status} al actualizar ${tabla} ${id}`
      const filas: unknown = await r.json()
      if (!Array.isArray(filas) || filas.length === 0) return `${tabla}: no existe la fila ${id} en la base; no se subió la corrida`
      return null
    } catch {
      return `no se pudo actualizar ${tabla} ${id} en la base`
    }
  }
  for (const e of estrategias) {
    const problema = await actualizar('estrategias', e.toUpperCase(), { params_base: params[e] })
    if (problema) return fallo(out, problema)
  }
  for (const a of activos) {
    const problema = await actualizar('activos', a.id, a.cuerpo)
    if (problema) return fallo(out, problema)
  }
  out += `subir: ${estrategias.length} estrategias y ${activos.length} activos sincronizados desde los yaml\n`

  // 4. Storage: CSV de operaciones y curva
  const archivos = [
    { archivo: 'trades.csv', tipo: 'text/csv', contenido: corrida.trades },
    corrida.curva,
  ]
  for (const a of archivos) {
    try {
      const r = await opciones.fetch(`${url}/storage/v1/object/backtests/${run}/${a.archivo}`, {
        method: 'POST',
        headers: cab({ 'Content-Type': a.tipo, 'x-upsert': 'true' }),
        body: new Uint8Array(a.contenido),
      })
      if (!r.ok) return fallo(out, `Storage respondió ${r.status} al subir ${run}/${a.archivo}; no se escribió la fila en backtests`)
    } catch {
      return fallo(out, `no se pudo subir ${run}/${a.archivo} a Storage; no se escribió la fila en backtests`)
    }
  }
  out += `subir: ${run}/trades.csv y ${run}/${corrida.curva.archivo} en el bucket backtests\n`

  // 5. fila de la corrida (upsert por la unicidad de §6.2: re-subir no duplica)
  try {
    const r = await opciones.fetch(`${url}/rest/v1/backtests?on_conflict=${UNICIDAD}`, {
      method: 'POST',
      headers: cab({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify(filaBacktest(corrida, preregistroId, url)),
    })
    if (!r.ok) return fallo(out, `la base respondió ${r.status} al escribir la fila en backtests`)
  } catch {
    return fallo(out, 'no se pudo escribir la fila en backtests')
  }
  out += `subir: fila ${run} registrada en backtests\n`
  return { codigo: 0, stdout: out, stderr: '' }
}
