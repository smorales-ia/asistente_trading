// Piezas puras de las pantallas Corridas y Detalle de corrida (RF-15 · Spec §3.2 · §6.2): filtros válidos, el CSV de
// `summary.csv`, la lectura del CSV de operaciones, las partes de un `motivo` y la ruta en el bucket. Solo dan forma
// a lo que la base ya decidió (la clasificación es de `clasificar_backtest()`, RF-11): aquí no se evalúa ningún
// criterio.

/** Dominios de `backtests` (Spec §6.2). */
export const TIMEFRAMES = ['1d', '4h'] as const
export const PERIODOS = ['diseno', 'gestion', 'veto', 'sesgo', 'robustez', 'no_visto', 'prueba', 'portafolio', 'guardian'] as const
export const CLASIFICACIONES = ['aprobada', 'descartada'] as const

export const BUCKET_BACKTESTS = 'backtests'
/** Duración de las URL firmadas de Storage (S7). */
export const SEGUNDOS_URL_FIRMADA = 300

export interface Filtros {
  estrategia?: string
  activo?: string
  timeframe?: string
  periodo?: string
  variante?: string
  clasificacion?: string
}

/** Filtro de la URL → columna de `backtests`, en el orden en que se muestran y se pasan a `summary.csv`. */
export const COLUMNA_DE_FILTRO = {
  estrategia: 'estrategia_id',
  activo: 'activo_id',
  timeframe: 'timeframe',
  periodo: 'periodo',
  variante: 'variante',
  clasificacion: 'clasificacion',
} as const satisfies Record<keyof Filtros, string>

const NOMBRES_FILTRO = Object.keys(COLUMNA_DE_FILTRO) as (keyof Filtros)[]
const DOMINIOS: Partial<Record<keyof Filtros, readonly string[]>> = {
  timeframe: TIMEFRAMES,
  periodo: PERIODOS,
  clasificacion: CLASIFICACIONES,
}

type Parametros = URLSearchParams | Record<string, string | string[] | undefined>

function valor(p: Parametros, nombre: string): string | undefined {
  const v = p instanceof URLSearchParams ? p.get(nombre) : p[nombre]
  const texto = Array.isArray(v) ? v[0] : v
  return typeof texto === 'string' ? texto : undefined
}

/** Solo los filtros con un valor válido: los de dominio cerrado deben estar en §6.2; los de texto, de 1 a 64 caracteres. */
export function filtrosValidos(p: Parametros): Filtros {
  const out: Filtros = {}
  for (const nombre of NOMBRES_FILTRO) {
    const v = valor(p, nombre)
    if (v === undefined || v === '') continue
    const dominio = DOMINIOS[nombre]
    if (dominio ? dominio.includes(v) : v.length <= 64) out[nombre] = v
  }
  return out
}

/** Pares (columna, valor) de los filtros presentes, en el orden de `COLUMNA_DE_FILTRO`. */
export function igualdades(f: Filtros): [string, string][] {
  const out: [string, string][] = []
  for (const nombre of NOMBRES_FILTRO) {
    const v = f[nombre]
    if (v !== undefined) out.push([COLUMNA_DE_FILTRO[nombre], v])
  }
  return out
}

/** Enlace a `summary.csv` con los mismos filtros de la pantalla. */
export function enlaceSummary(f: Filtros): string {
  const qs = new URLSearchParams()
  for (const nombre of NOMBRES_FILTRO) {
    const v = f[nombre]
    if (v !== undefined) qs.set(nombre, v)
  }
  const texto = qs.toString()
  return texto ? `/backtest/summary.csv?${texto}` : '/backtest/summary.csv'
}

/** Columnas de `summary.csv`: las de `backtests` (§6.2) sin `id`, `preregistro_id`, `csv_url`, `curva_url`, `metrics` ni `creado_en` (S5). */
export const COLUMNAS_SUMMARY = [
  'codigo', 'estrategia_id', 'activo_id', 'timeframe', 'periodo', 'variante', 'params_hash', 'fecha_inicio', 'fecha_fin',
  'operaciones', 'saltadas_por_tamano', 'profit_factor', 'retorno_neto_pct', 'drawdown_max_pct', 'acierto_pct',
  'ratio_promedio', 'expectativa_r', 't_stat', 'peor_anio_pct', 'mayor_ganadora_pct', 'racha_perdedora',
  'costo_promedio_r', 'dias_promedio', 'mc_dd_p95', 'mc_pf_p5', 'clasificacion', 'motivo', 'criterios_version',
] as const

function campoCsv(v: unknown): string {
  let texto: string
  if (v === null || v === undefined) texto = ''
  else if (Array.isArray(v)) texto = v.map((x) => String(x)).join(' | ')
  else if (typeof v === 'object') texto = JSON.stringify(v)
  else texto = String(v)
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
}

/** Texto de `summary.csv`: encabezado y una línea por corrida, en el orden recibido. */
export function csvSummary(filas: readonly Record<string, unknown>[]): string {
  const lineas = [COLUMNAS_SUMMARY.join(',')]
  for (const f of filas) lineas.push(COLUMNAS_SUMMARY.map((c) => campoCsv(f[c])).join(','))
  return `${lineas.join('\n')}\n`
}

/** Lee un CSV (comillas dobles, comas y saltos de línea dentro de comillas). Un texto vacío da encabezado y filas vacíos. */
export function leerCsv(texto: string): { encabezado: string[]; filas: string[][] } {
  const registros: string[][] = []
  let registro: string[] = []
  let campo = ''
  let entreComillas = false
  let hayAlgo = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (entreComillas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          campo += '"'
          i++
        } else entreComillas = false
      } else campo += c
      continue
    }
    if (c === '"') {
      entreComillas = true
      hayAlgo = true
    } else if (c === ',') {
      registro.push(campo)
      campo = ''
      hayAlgo = true
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++
      if (hayAlgo || campo !== '') {
        registro.push(campo)
        registros.push(registro)
      }
      registro = []
      campo = ''
      hayAlgo = false
    } else {
      campo += c
      hayAlgo = true
    }
  }
  if (hayAlgo || campo !== '') {
    registro.push(campo)
    registros.push(registro)
  }
  const [encabezado = [], ...filas] = registros
  return { encabezado, filas }
}

/** Partes de un `motivo` con el formato de RF-11 (`<criterio>: valor <v>, umbral <op> <u>`); otro texto va entero como criterio. */
export function partesMotivo(motivo: string): { criterio: string; valor: string | null; umbral: string | null } {
  const m = /^(.+?): valor (.*), umbral (.+)$/.exec(motivo)
  return m ? { criterio: m[1] as string, valor: m[2] as string, umbral: m[3] as string } : { criterio: motivo, valor: null, umbral: null }
}

const PREFIJO_BUCKET = `/storage/v1/object/authenticated/${BUCKET_BACKTESTS}/`

/** Ruta dentro del bucket `backtests` desde `csv_url` o `curva_url` (RF-12); `null` si la URL no es de ese bucket. */
export function rutaEnBucket(url: string | null | undefined): string | null {
  if (typeof url !== 'string' || url === '') return null
  let pathname: string
  try {
    pathname = new URL(url).pathname
  } catch {
    return null
  }
  if (!pathname.startsWith(PREFIJO_BUCKET)) return null
  let segmentos: string[]
  try {
    segmentos = pathname.slice(PREFIJO_BUCKET.length).split('/').map((s) => decodeURIComponent(s))
  } catch {
    return null
  }
  if (segmentos.some((s) => s === '' || s === '.' || s === '..' || s.includes('/'))) return null
  return segmentos.join('/')
}
