// Plan de cada bloque de la matriz (RF-10 · RN-24 · RN-26 · Spec §5.3 · §5.4): función pura que arma las corridas de un
// bloque con su `codigo` (= `run_id` = `backtests.codigo`, S6), su periodo y sus fechas, leídas de `params.periodos`
// (C31: ninguna fecha escrita aquí). No lee archivos: lo que depende de `results/` (variante elegida, veto, vivas) y de
// `data/velas/` (rango de los no vistos) llega en `ctx`. Lanza `Error` si `params` no trae lo que el bloque necesita.
import type { Estrategia, Timeframe } from 'radar-core'
import { ORIGEN } from '../velas/origen.ts'

export type Yaml = Record<string, unknown>

export const BLOQUES = ['base', 'gestion', 'veto', 'sesgo', 'robustez', 'no_vistos', 'portafolio', 'prueba'] as const
export type Bloque = (typeof BLOQUES)[number]

export type Periodo = 'diseno' | 'gestion' | 'veto' | 'sesgo' | 'robustez' | 'no_visto' | 'prueba' | 'portafolio'

/** Las 3 estrategias (RN-26). */
export const ESTRATEGIAS: readonly Estrategia[] = ['E1', 'E2', 'E3', 'E4', 'E5']
/** Los 5 activos del diseño (S1: los de Spec §6.2 con `no_visto = false`; RN-24, RN-26). */
export const ACTIVOS_DISENO = ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt'] as const
/** Los 4 no vistos (RN-24). */
export const ACTIVOS_NO_VISTOS = ['dax', 'usdjpy', 'ethusdt', 'xagusd'] as const
export const TIMEFRAMES: readonly Timeframe[] = ['1d', '4h']
/** El activo con su propio período de diseño (RN-24: BTC 2017–2021, `periodos.diseno_btc`). */
const ACTIVO_DISENO_BTC = 'btcusdt'
/** Una variante de robustez se aleja a lo más 20 % de su valor base (RN-26, RN-28). */
const ROBUSTEZ_MAX = 0.2
const AGRUPADO = 'agrupado'

export interface Combinacion {
  activo: string
  timeframe: Timeframe
  fecha_inicio: string
  fecha_fin: string
}

export interface CorridaPlan {
  codigo: string
  estrategia_id: Estrategia
  /** `agrupado` en las corridas que juntan varias combinaciones (S3). */
  activo_id: string
  timeframe: Timeframe | 'agrupado'
  periodo: Periodo
  variante: string
  variante_gestion: string
  veto_macro: boolean
  fecha_inicio: string
  fecha_fin: string
  combinaciones: Combinacion[]
  /** Solo en `robustez`: los parámetros de `params.yaml` con la ruta de la variante cambiada (C9). */
  params?: Yaml
}

export interface ContextoPlan {
  /** Variante de gestión elegida por estrategia (RN-09, C4). */
  variantesGestion?: Readonly<Record<string, string>>
  /** Veto macro elegido por estrategia (RN-13, C5). */
  vetoElegido?: Readonly<Record<string, boolean>>
  /** Combinaciones vivas por estrategia (`'spx-1d'`, S8–S10). */
  vivas?: Readonly<Record<string, readonly string[]>>
  /** Primera y última fecha (AAAA-MM-DD) del archivo de velas de un activo (no vistos: todo el histórico, RN-24). */
  rangoVelas?: (activo: string, timeframe: Timeframe) => readonly [string, string]
  /** Cantidad de variantes de robustez exigida (`criteria.yaml` → `robustez.variantes`; por defecto 6). */
  variantesRobustez?: number
}

const minusculas = (e: Estrategia): string => e.toLowerCase()

function mapa(valor: unknown, ruta: string): Yaml {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) throw new Error(`params.yaml: falta ${ruta}`)
  return valor as Yaml
}

function rango(params: Yaml, clave: string): readonly [string, string] {
  const r = mapa(params['periodos'], 'periodos')[clave]
  const fecha = /^\d{4}-\d{2}-\d{2}$/
  if (!Array.isArray(r) || r.length !== 2 || !r.every((f) => typeof f === 'string' && fecha.test(f)))
    throw new Error(`params.yaml: periodos.${clave} debe ser [AAAA-MM-DD, AAAA-MM-DD]`)
  return [r[0] as string, r[1] as string]
}

/** Fechas de diseño de un activo (RN-24). */
function fechasDiseno(params: Yaml, activo: string): readonly [string, string] {
  return rango(params, activo === ACTIVO_DISENO_BTC ? 'diseno_btc' : 'diseno')
}

function diaSiguiente(fecha: string): string {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10)
}

/** Prueba (S5): desde el mayor entre el inicio de `periodos.prueba` y el día siguiente al fin del diseño del activo. */
function fechasPrueba(params: Yaml, activo: string): readonly [string, string] {
  const [ini, fin] = rango(params, 'prueba')
  const tras = diaSiguiente(fechasDiseno(params, activo)[1])
  return [tras > ini ? tras : ini, fin]
}

function variantesGestion(params: Yaml): string[] {
  const v = mapa(params['gestion'], 'gestion')['variantes']
  if (!Array.isArray(v) || v.length === 0 || !v.every((x) => typeof x === 'string'))
    throw new Error('params.yaml: gestion.variantes debe ser una lista de variantes (RN-09)')
  return v as string[]
}

const gestionDe = (params: Yaml, ctx: ContextoPlan, e: Estrategia): string =>
  ctx.variantesGestion?.[e] ?? (variantesGestion(params)[0] as string)
const vetoDe = (ctx: ContextoPlan, e: Estrategia): boolean => ctx.vetoElegido?.[e] ?? true

function vivasDe(ctx: ContextoPlan, e: Estrategia): { activo: string; timeframe: Timeframe }[] {
  return (ctx.vivas?.[e] ?? []).map((par) => {
    const i = par.lastIndexOf('-')
    const timeframe = par.slice(i + 1)
    if (i <= 0 || (timeframe !== '1d' && timeframe !== '4h')) throw new Error(`plan: combinación viva mal formada «${par}»`)
    return { activo: par.slice(0, i), timeframe }
  })
}

function combinacionDiseno(params: Yaml, activo: string, timeframe: Timeframe): Combinacion {
  const [fecha_inicio, fecha_fin] = fechasDiseno(params, activo)
  return { activo, timeframe, fecha_inicio, fecha_fin }
}

/** Las combinaciones de diseño: solo las que `velas` construye (`ORIGEN`); spx y ndx, solo en diario (Spec §7.1 · D-11 · #29). */
const todasDiseno = (params: Yaml): Combinacion[] =>
  ACTIVOS_DISENO.flatMap((a) =>
    TIMEFRAMES.filter((tf) => ORIGEN[a]?.[tf] !== undefined).map((tf) => combinacionDiseno(params, a, tf)),
  )

function una(
  bloque: string,
  e: Estrategia,
  c: Combinacion,
  periodo: Periodo,
  variante: string,
  variante_gestion: string,
  veto_macro: boolean,
): CorridaPlan {
  return {
    codigo: `${bloque}-${minusculas(e)}-${c.activo}-${c.timeframe}-${variante}`.toLowerCase(),
    estrategia_id: e,
    activo_id: c.activo,
    timeframe: c.timeframe,
    periodo,
    variante,
    variante_gestion,
    veto_macro,
    fecha_inicio: c.fecha_inicio,
    fecha_fin: c.fecha_fin,
    combinaciones: [c],
  }
}

function agrupada(
  bloque: string,
  e: Estrategia,
  combinaciones: Combinacion[],
  periodo: Periodo,
  variante: string,
  variante_gestion: string,
  veto_macro: boolean,
): CorridaPlan {
  const inicios = combinaciones.map((c) => c.fecha_inicio).sort()
  const fines = combinaciones.map((c) => c.fecha_fin).sort()
  return {
    codigo: `${bloque}-${minusculas(e)}-${AGRUPADO}-${AGRUPADO}-${variante}`.toLowerCase(),
    estrategia_id: e,
    activo_id: AGRUPADO,
    timeframe: AGRUPADO,
    periodo,
    variante,
    variante_gestion,
    veto_macro,
    fecha_inicio: inicios[0] as string,
    fecha_fin: fines[fines.length - 1] as string,
    combinaciones,
  }
}

/** Valor de `ruta` (`e1.ema.0`) dentro de `obj`, o `undefined`. */
function leerRuta(obj: unknown, partes: readonly string[]): unknown {
  let nodo: unknown = obj
  for (const p of partes) {
    if (nodo === null || typeof nodo !== 'object') return undefined
    nodo = (nodo as Record<string, unknown>)[p]
  }
  return nodo
}

interface VarianteRobustez {
  ruta: string
  valor: number
}

/** Las variantes de robustez declaradas en el pre-registro (S9): N pares `{ ruta, valor }` a ≤ 20 % del valor base. */
function variantesRobustez(params: Yaml, n: number): VarianteRobustez[] {
  const nombre = 'params.robustez.variantes'
  const r = params['robustez']
  const lista = r !== null && typeof r === 'object' && !Array.isArray(r) ? (r as Yaml)['variantes'] : undefined
  if (!Array.isArray(lista))
    throw new Error(`${nombre}: falta en params.yaml; el pre-registro debe declarar las ${n} variantes ±20 % (RN-26, RN-28, S9)`)
  if (lista.length !== n) throw new Error(`${nombre}: trae ${lista.length} variantes y criteria.yaml exige ${n} (robustez.variantes)`)
  return lista.map((v, k) => {
    const ruta = v !== null && typeof v === 'object' ? (v as Yaml)['ruta'] : undefined
    const valor = v !== null && typeof v === 'object' ? (v as Yaml)['valor'] : undefined
    if (typeof ruta !== 'string' || typeof valor !== 'number' || !Number.isFinite(valor))
      throw new Error(`${nombre}: la entrada ${k + 1} debe ser { ruta, valor } con un valor numérico`)
    const base = leerRuta(params, ruta.split('.'))
    if (typeof base !== 'number' || !Number.isFinite(base))
      throw new Error(`${nombre}: la ruta «${ruta}» (entrada ${k + 1}) no es un número de params.yaml`)
    if (Math.abs(valor - base) > ROBUSTEZ_MAX * Math.abs(base) + 1e-12)
      throw new Error(`${nombre}: la entrada ${k + 1} («${ruta}» = ${valor}) se aleja más de 20 % de su valor base ${base}`)
    return { ruta, valor }
  })
}

function conVariante(params: Yaml, v: VarianteRobustez): Yaml {
  const copia = structuredClone(params)
  const partes = v.ruta.split('.')
  const padre = leerRuta(copia, partes.slice(0, -1)) as Record<string, unknown>
  padre[partes[partes.length - 1] as string] = v.valor
  return copia
}

/** Corridas del bloque pedido (RN-26). `sesgo` no tiene plan (S7). */
export function planDeBloque(bloque: string, params: Yaml, ctx: ContextoPlan = {}): CorridaPlan[] {
  switch (bloque) {
    case 'base':
      // S2: gestión `sin_be` (la que no agrega nada) y veto macro activo.
      return ESTRATEGIAS.flatMap((e) =>
        todasDiseno(params).map((c) => una('base', e, c, 'diseno', 'base', 'sin_be', true)),
      )
    case 'gestion':
      return ESTRATEGIAS.flatMap((e) =>
        variantesGestion(params).map((v) => agrupada('gestion', e, todasDiseno(params), 'gestion', v, v, true)),
      )
    case 'veto':
      return ESTRATEGIAS.flatMap((e) =>
        (['con', 'sin'] as const).map((v) =>
          agrupada('veto', e, todasDiseno(params), 'veto', v, gestionDe(params, ctx, e), v === 'con'),
        ),
      )
    case 'sesgo':
      return []
    case 'robustez': {
      const variantes = variantesRobustez(params, ctx.variantesRobustez ?? 6)
      return ESTRATEGIAS.flatMap((e) =>
        vivasDe(ctx, e).flatMap(({ activo, timeframe }) =>
          variantes.map((v, k) => ({
            ...una('robustez', e, combinacionDiseno(params, activo, timeframe), 'robustez', `r${k + 1}`, gestionDe(params, ctx, e), vetoDe(ctx, e)),
            params: conVariante(params, v),
          })),
        ),
      )
    }
    case 'no_vistos': {
      const rangoVelas = ctx.rangoVelas
      if (rangoVelas === undefined) throw new Error('plan no_vistos: falta el rango de velas de los no vistos')
      return ESTRATEGIAS.flatMap((e) => {
        const tfs = TIMEFRAMES.filter((tf) => vivasDe(ctx, e).some((x) => x.timeframe === tf))
        return ACTIVOS_NO_VISTOS.flatMap((activo) =>
          tfs.map((timeframe) => {
            const [fecha_inicio, fecha_fin] = rangoVelas(activo, timeframe)
            const c = { activo, timeframe, fecha_inicio, fecha_fin }
            return una('no_vistos', e, c, 'no_visto', gestionDe(params, ctx, e), gestionDe(params, ctx, e), vetoDe(ctx, e))
          }),
        )
      })
    }
    case 'portafolio':
      return ESTRATEGIAS.flatMap((e) => {
        const vivas = vivasDe(ctx, e)
        if (vivas.length === 0) return []
        const combos = vivas.map((x) => combinacionDiseno(params, x.activo, x.timeframe))
        const g = gestionDe(params, ctx, e)
        return [agrupada('portafolio', e, combos, 'portafolio', g, g, vetoDe(ctx, e))]
      })
    case 'prueba':
      // RN-29 (v1.2.7): el juicio del fuera de muestra es sobre la corrida AGRUPADA por estrategia (las vivas juntas, como
      // el diseño en `veto`); las corridas por combinación informan el PF por activo (RN-30) y no se juzgan solas.
      return ESTRATEGIAS.flatMap((e) => {
        const combos = vivasDe(ctx, e).map(({ activo, timeframe }) => {
          const [fecha_inicio, fecha_fin] = fechasPrueba(params, activo)
          return { activo, timeframe, fecha_inicio, fecha_fin }
        })
        if (combos.length === 0) return []
        const g = gestionDe(params, ctx, e)
        return [
          ...combos.map((c) => una('prueba', e, c, 'prueba', g, g, vetoDe(ctx, e))),
          agrupada('prueba', e, combos, 'prueba', g, g, vetoDe(ctx, e)),
        ]
      })
    default:
      throw new Error(`plan: bloque desconocido «${bloque}»; válidos: ${BLOQUES.join(', ')}`)
  }
}
