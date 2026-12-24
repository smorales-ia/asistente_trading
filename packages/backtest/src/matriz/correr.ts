// `pnpm backtest correr --bloque <bloque>` (RF-10 · RN-24 a RN-31 · Spec §3.3): arma el plan del bloque, lo valida antes
// de simular nada, corre cada corrida con `radar-core` y deja `results/<run_id>/` y `results/summary.csv`.
//   - Bloques: base, gestion, veto, sesgo, robustez, no_vistos, portafolio y prueba (RN-26). `guardian` es Fase 3.
//   - `sesgo` no corre (S7): la Spec no dice cómo filtra el sesgo una señal; el filtro no se adopta.
//   - Requisitos: veto ← gestion; robustez ← veto; no_vistos ← robustez; portafolio y prueba ← no_vistos (solo si hay
//     combinaciones vivas: sin vivas no hay nada que correr y termina en 0).
//   - `prueba` (S13): variables → pre-registro vigente firmado, sin correr y con el mismo hash → vivas, plan y validación →
//     marca atómica de `oos_corrido` → simulación. Fuera de `prueba`, la orden no consulta la base.
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { clasificarBacktest } from 'radar-core'
import type { ContextoClasificacion, Criterios, FilaClasificable, Timeframe, Vela } from 'radar-core'
import { leerConfiguracion } from '../config.ts'
import { cargarEventosMacro } from '../eventos/cargar.ts'
import { hashPrereg, type Resultado } from '../prereg.ts'
import { correrCorrida, type DescarteTope, type Embudo, type ResultadoCorrida } from './corrida.ts'
import {
  diagnosticoDiseno,
  type FnClasificar,
  varianteGestionElegida,
  vetoElegido,
  vivasTrasDiseno,
  vivasTrasNoVistos,
  vivasTrasRobustez,
  type Vivas,
} from './elecciones.ts'
import { archivoVelas, rangoArchivo } from './entrada.ts'
import { comprobarVigente, conexionDesdeEntorno, marcarOosCorrido, type ConexionBase } from './oos.ts'
import { BLOQUES, type Bloque, type ContextoPlan, type CorridaPlan, planDeBloque, type Yaml } from './plan.ts'
import { escribirCorrida } from './salida.ts'

export interface OpcionesCorrer {
  /** Lo que sigue a `correr` (`['--bloque', 'base']`). */
  argv: readonly string[]
  /** Raíz del paquete: `config/`, `data/velas/`, `events/` y `results/`. */
  raiz: string
  env: Readonly<Record<string, string | undefined>>
  fetch: typeof fetch
  /**
   * Una corrida del plan; por defecto `correrCorrida` con las estrategias, el motor y las métricas de radar-core. El tipo
   * admite también el doble sin tipar de un test (`ReturnType<typeof vi.fn>`, que Vitest declara además construible).
   */
  simular?: FnSimular | (new (...args: never[]) => unknown)
  /** La clasificación de RF-11; por defecto `clasificarBacktest` de radar-core. */
  clasificar?: FnClasificar
}

export type FnSimular = (corrida: CorridaPlan) => ResultadoCorrida | Promise<ResultadoCorrida>

/** Campos de `instruments.yaml` que una corrida necesita no nulos (RF-05; `tasa_corto` solo si permite corto). */
const CAMPOS_INSTRUMENTO = ['clase', 'valor_por_paso', 'margen_pct', 'costo_por_operacion', 'tasa_largo'] as const

const fallo = (mensaje: string, codigo = 1): Resultado => ({ codigo, stdout: '', stderr: `correr: ${mensaje}\n` })
const listo = (mensaje: string): Resultado => ({ codigo: 0, stdout: `correr: ${mensaje}\n`, stderr: '' })

const clasificarCore: FnClasificar = (fila, criterios, contexto: ContextoClasificacion) =>
  clasificarBacktest(fila as FilaClasificable, criterios as unknown as Criterios, contexto)

function leerBloque(argv: readonly string[]): string | null {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string
    if (a === '--bloque') return argv[i + 1] ?? null
    if (a.startsWith('--bloque=')) return a.slice('--bloque='.length)
  }
  return null
}

const esBloque = (b: string | null): b is Bloque => b !== null && (BLOQUES as readonly string[]).includes(b)

/** ¿Hay en `results/` alguna corrida del bloque? */
function hayBloque(results: string, bloque: string): boolean {
  if (!existsSync(results)) return false
  return readdirSync(results).some((n) => n.startsWith(`${bloque}-`) && existsSync(join(results, n, 'metrics.json')))
}

const hayVivas = (v: Vivas): boolean => Object.values(v).some((x) => x.length > 0)

/** Validación previa (C13, C29): archivos de velas, campos de los instrumentos y eventos del veto. */
function validar(raiz: string, plan: readonly CorridaPlan[], instruments: Yaml, params: Yaml): string[] {
  const problemas: string[] = []
  const anotar = (p: string): void => {
    if (!problemas.includes(p)) problemas.push(p)
  }
  const activos = (instruments['activos'] ?? {}) as Record<string, Yaml | null>
  for (const c of plan)
    for (const x of c.combinaciones) {
      const pedir = (tf: Timeframe): void => {
        if (!existsSync(join(raiz, archivoVelas(x.activo, tf)))) anotar(`falta ${archivoVelas(x.activo, tf)}`)
      }
      pedir(x.timeframe)
      if (x.timeframe === '4h') pedir('1d')
      const y = activos[x.activo]
      if (y === null || y === undefined || typeof y !== 'object') {
        anotar(`instruments.yaml: no existe el activo ${x.activo}`)
        continue
      }
      const campos: string[] = [...CAMPOS_INSTRUMENTO]
      if (y['permite_corto'] === true) campos.push('tasa_corto')
      for (const k of campos) if (y[k] === null || y[k] === undefined) anotar(`instruments.yaml: ${x.activo}.${k} es nulo o falta`)
    }
  if (plan.some((c) => c.veto_macro)) {
    const eventos = ((params['veto_macro'] ?? {}) as Yaml)['eventos']
    if (!Array.isArray(eventos)) anotar('params.yaml: falta veto_macro.eventos')
    else
      for (const e of eventos as string[]) {
        try {
          cargarEventosMacro(join(raiz, 'events'), [e])
        } catch (err) {
          anotar(`events/${(err as Error).message}: sin fechas el veto macro no se puede probar (RN-13)`)
        }
      }
  }
  return problemas
}

/** Contexto del plan para los bloques que dependen de los anteriores; `null` + mensaje si falta un requisito. */
type Preparacion = { ok: true; ctx: ContextoPlan } | { ok: false; resultado: Resultado }

function preparar(bloque: Bloque, raiz: string, params: Yaml, criterios: Yaml, clasificar: FnClasificar): Preparacion {
  const results = join(raiz, 'results')
  const falta = (requisito: string): Preparacion => ({
    ok: false,
    resultado: fallo(`el bloque ${bloque} necesita el bloque ${requisito} en results/ y no está; corre antes \`correr --bloque ${requisito}\``),
  })
  const sinVivas = (tras: string, detalle: readonly string[] = []): Preparacion => ({
    ok: false,
    resultado: listo(
      `bloque ${bloque} sin correr: ninguna combinación viva tras ${tras}; no hay nada que simular${bloque === 'prueba' ? ' y no se marcó oos_corrido' : ''}` +
        detalle.map((l) => `\ncorrer: ${l}`).join(''),
    ),
  })
  if (bloque === 'base' || bloque === 'gestion' || bloque === 'sesgo') return { ok: true, ctx: {} }
  if (!hayBloque(results, 'gestion')) return falta('gestion')
  const variantesGestion = varianteGestionElegida(results, params)
  if (bloque === 'veto') return { ok: true, ctx: { variantesGestion } }
  if (!hayBloque(results, 'veto')) return falta('veto')
  const deps = { results, params, criterios, clasificar }
  const ctxBase = {
    variantesGestion,
    vetoElegido: vetoElegido(results),
    variantesRobustez: ((criterios['robustez'] ?? {}) as Yaml)['variantes'] as number,
  }
  let vivas = vivasTrasDiseno(deps)
  if (!hayVivas(vivas)) return sinVivas('el diseño', diagnosticoDiseno(deps))
  if (bloque === 'robustez') return { ok: true, ctx: { ...ctxBase, vivas } }
  if (!hayBloque(results, 'robustez')) return falta('robustez')
  vivas = vivasTrasRobustez(deps, vivas)
  if (!hayVivas(vivas)) return sinVivas('la robustez')
  const rangoVelas = (activo: string, tf: Timeframe): readonly [string, string] => rangoArchivo(raiz, activo, tf)
  if (bloque === 'no_vistos') return { ok: true, ctx: { ...ctxBase, vivas, rangoVelas } }
  if (!hayBloque(results, 'no_vistos')) return falta('no_vistos')
  vivas = vivasTrasNoVistos(deps, vivas)
  if (!hayVivas(vivas)) return sinVivas('los no vistos')
  return { ok: true, ctx: { ...ctxBase, vivas } }
}

export async function ejecutarCorrer(o: OpcionesCorrer): Promise<Resultado> {
  const bloque = leerBloque(o.argv)
  if (!esBloque(bloque))
    return fallo(`--bloque debe ser uno de: ${BLOQUES.join(', ')} (recibí «${bloque ?? ''}»; guardian es de la Fase 3)`, 2)
  if (bloque === 'sesgo')
    return listo(
      'bloque sesgo sin correr: sin regla de filtro en la Spec (D-01 da las fórmulas del sesgo, no cómo filtra una señal); el filtro de sesgo no se adopta (S7)',
    )

  let cfg: ReturnType<typeof leerConfiguracion>
  try {
    cfg = leerConfiguracion(join(o.raiz, 'config'))
  } catch (e) {
    return fallo(`no se pudo leer config/ (${(e as Error).message})`)
  }
  const { params, criteria: criterios, instruments } = cfg

  // `prueba` (S13): primero las variables y el pre-registro vigente.
  let conexion: ConexionBase | null = null
  let preregistroId: string | null = null
  if (bloque === 'prueba') {
    const c = conexionDesdeEntorno(o.env, o.fetch)
    if (!c.ok) return fallo(`prueba: ${c.mensaje}`)
    conexion = c.valor
    let hash: string
    try {
      hash = await hashPrereg(join(o.raiz, 'config'))
    } catch (e) {
      return fallo(`prueba: no se pudo calcular el hash del pre-registro (${(e as Error).message})`)
    }
    const v = await comprobarVigente(conexion, hash)
    if (!v.ok) return fallo(`prueba: ${v.mensaje}; no se corrió nada`)
    preregistroId = v.valor.id
  }

  let plan: CorridaPlan[]
  try {
    const p = preparar(bloque, o.raiz, params, criterios, o.clasificar ?? clasificarCore)
    if (!p.ok) return p.resultado
    plan = planDeBloque(bloque, params, p.ctx)
  } catch (e) {
    return fallo(`${(e as Error).message}; no se corrió nada`)
  }

  const problemas = validar(o.raiz, plan, instruments, params)
  if (problemas.length)
    return fallo(`bloque ${bloque}: no se corrió nada; falta lo siguiente:\n- ${problemas.join('\n- ')}`)

  if (conexion !== null && preregistroId !== null) {
    const m = await marcarOosCorrido(conexion, preregistroId)
    if (!m.ok) return fallo(`prueba: ${m.mensaje}; no se corrió nada`)
  }

  const cache = new Map<string, Vela[]>()
  const simular: FnSimular =
    (o.simular as FnSimular | undefined) ?? ((c: CorridaPlan) => correrCorrida(c, { raiz: o.raiz, params, instruments, cache }))
  mkdirSync(join(o.raiz, 'results'), { recursive: true })
  let hechas = 0
  const topes = new Map<string, DescarteTope>()
  const embudo: Embudo = { senales: 0, motivos: {}, operaciones: 0 }
  // Por estrategia además del total: E1 opera 20 veces más que E2, y el embudo agregado no podía decir si a E2 le
  // filtran las señales o si casi no las genera (ADR-008 §Lo que queda por responder).
  const porEstrategia = new Map<string, Embudo>()
  try {
    for (const corrida of plan) {
      const resultado = await simular(corrida)
      if (resultado.embudo !== undefined) {
        embudo.senales += resultado.embudo.senales
        embudo.operaciones += resultado.embudo.operaciones
        for (const [k, n] of Object.entries(resultado.embudo.motivos)) embudo.motivos[k] = (embudo.motivos[k] ?? 0) + n
        const e = porEstrategia.get(corrida.estrategia_id) ?? { senales: 0, motivos: {}, operaciones: 0 }
        e.senales += resultado.embudo.senales
        e.operaciones += resultado.embudo.operaciones
        for (const [k, n] of Object.entries(resultado.embudo.motivos)) e.motivos[k] = (e.motivos[k] ?? 0) + n
        porEstrategia.set(corrida.estrategia_id, e)
      }
      for (const t of resultado.tope ?? []) {
        const k = `${t.activo}-${t.timeframe}`
        const y = topes.get(k)
        topes.set(k, y === undefined ? { ...t } : { ...y, con_tope: y.con_tope + t.con_tope, sin_tope: y.sin_tope + t.sin_tope })
      }
      await escribirCorrida(o.raiz, corrida, resultado, params)
      hechas++
    }
  } catch (e) {
    return fallo(`bloque ${bloque}: falló la corrida ${plan[hechas]?.codigo ?? ''} (${(e as Error).message}); quedaron ${hechas} de ${plan.length}`)
  }
  return listo(
    `bloque ${bloque}: ${hechas} corridas en results/ y results/summary.csv al día` +
      [...diagnosticoTope(topes), ...diagnosticoEmbudo(embudo), ...diagnosticoPorEstrategia(porEstrategia)]
        .map((l) => `\ncorrer: ${l}`)
        .join(''),
  )
}

/**
 * Qué costó el tope de stop de RN-07 en el bloque, por combinación
 * ([ADR-007](../../../../docs/brain/decisiones/ADR-007-el-tope-de-stop-duplica-a-rn-03.md)). Las señales que el
 * tope descarta hoy desaparecen sin dejar rastro, así que ningún informe decía cuántas eran. Esto solo las cuenta:
 * lo que se simuló es lo de siempre.
 */
export function diagnosticoTope(topes: ReadonlyMap<string, DescarteTope>): string[] {
  const conTope = [...topes.values()].filter((t) => t.pct !== null)
  if (conTope.length === 0) return []
  const total = conTope.reduce((a, t) => ({ con: a.con + t.con_tope, sin: a.sin + t.sin_tope }), { con: 0, sin: 0 })
  const pct = (parte: number, todo: number): string => (todo === 0 ? 'n/d' : `${((parte / todo) * 100).toFixed(0)} %`)
  const filas = conTope
    .slice()
    .sort((a, b) => a.sin_tope - b.sin_tope || a.activo.localeCompare(b.activo))
    .map((t) =>
      `tope de stop: ${t.activo}-${t.timeframe} (tope ${t.pct} %) dejó pasar ${t.con_tope} de ${t.sin_tope} señales` +
      ` (${pct(t.con_tope, t.sin_tope)}); descartó ${t.sin_tope - t.con_tope}`,
    )
  return [
    ...filas,
    `tope de stop: en total dejó pasar ${total.con} de ${total.sin} (${pct(total.con, total.sin)}); descartó ${total.sin - total.con}.` +
      ' RN-03 ya acota el riesgo por tamaño, así que una descartada no era necesariamente inejecutable (ADR-007)',
  ]
}

/** Nombre en castellano de cada motivo del motor, para que el log se lea sin abrir el código. */
const MOTIVOS: Record<string, string> = {
  orden_vencida: 'la orden venció sin que el precio tocara el nivel (RN-06)',
  posicion_abierta: 'ya había una posición abierta en ese activo',
  sin_corto: 'era corto y el activo no lo permite (RN-14)',
  max_posiciones: 'ya había 3 posiciones abiertas (RN-04)',
  cluster: 'ya había una posición en el mismo clúster (RN-04)',
  riesgo_abierto: 'el riesgo abierto más 1 % pasaba de 3 % (RN-04)',
  riesgo_usd: 'el riesgo neto en dirección USD pasaba de 2 % (RN-04)',
  nocional: 'el nocional total pasaba de 3 veces el capital (RN-04)',
  margen_portafolio: 'el margen usado pasaba de 30 % del capital (RN-04)',
  escalera_revision: 'la escalera estaba en revisión por drawdown de 10 % (RN-02)',
  escalera_sin_entradas_mes: 'sin entradas el resto del mes por drawdown de 6-8 % (RN-02)',
  pausa_semana: 'semana de pausa por 5 pérdidas seguidas (RN-02)',
  semana_menos_3: 'la semana iba en −3 % (RN-02)',
  tope_diario: 'ya había 2 entradas ese día (RN-02)',
  tope_semanal: 'ya había 4 entradas esa semana (RN-02)',
  viernes: 'era viernes y el activo no abre posiciones (RN-12)',
  veto_macro: 'estaba dentro de las 24 h de un evento macro (RN-13)',
  fin_de_semana_riesgo: 'el riesgo cruzando el fin de semana pasaba de 2 % (RN-12)',
  riesgo_fuera_de_rango: 'el tamaño en pasos dejaba el riesgo real fuera de 0,7-1,1 % (RN-03)',
  margen: 'el margen pasaba de 25 % del capital libre (RN-03)',
}

/**
 * Cuántas señales nace cada estrategia y cuántas llegan a operación, con sus tres mayores filtros. Responde la
 * pregunta que el embudo agregado no podía: si una estrategia opera poco porque le filtran las señales o porque
 * casi no las genera ([ADR-008](../../../../docs/brain/decisiones/ADR-008-la-revision-no-tiene-salida.md)).
 */
export function diagnosticoPorEstrategia(m: ReadonlyMap<string, Embudo>): string[] {
  if (m.size === 0) return []
  const total = [...m.values()].reduce((a, e) => a + e.senales, 0)
  if (total === 0) return []
  return [...m.entries()]
    .sort(([a, x], [b, y]) => y.senales - x.senales || a.localeCompare(b))
    .map(([id, e]) => {
      const share = ((e.senales / total) * 100).toFixed(1)
      const paso = e.senales === 0 ? '0.0' : ((e.operaciones / e.senales) * 100).toFixed(1)
      const top = Object.entries(e.motivos)
        .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
        .slice(0, 3)
        .map(([k, n]) => `${MOTIVOS[k] ?? k} ${((n / e.senales) * 100).toFixed(1)} %`)
        .join('; ')
      return `embudo por estrategia: ${id}: ${e.senales} señales (${share} % del bloque) → ${e.operaciones} operaciones (${paso} %)${top === '' ? '' : ` · pierde en: ${top}`}`
    })
}

/**
 * Dónde se perdieron las señales del bloque, de mayor a menor. El motor ya traía estos motivos y el backtest los
 * tiraba, así que ningún informe podía decir por qué una estrategia operaba poco.
 */
export function diagnosticoEmbudo(e: Embudo): string[] {
  if (e.senales === 0) return []
  const pct = (n: number): string => `${((n / e.senales) * 100).toFixed(1)} %`
  const filas = Object.entries(e.motivos)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([k, n]) => `embudo: ${n} (${pct(n)}) · ${MOTIVOS[k] ?? k}`)
  return [
    `embudo: de ${e.senales} señales que pasaron el tope, ${e.operaciones} llegaron a operación (${pct(e.operaciones)})`,
    ...filas,
  ]
}
