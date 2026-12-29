// RF-23 · `detectarSenal`: la decisión del radar cuando llega el aviso de cierre de vela (Spec §4.3 RF-23 · §4.2 Flujo B).
// Función pura y determinista (RNF-02): el aviso ya leído y el estado del radar entran como datos, sin reloj ni azar.
// No hay fórmulas nuevas: niveles con `nivelesE5` (el mismo código de la señal de E5), escalera con `crearEscalera`
// (política `detener`, la de vivo), tamaño con `calcularTamano` y portafolio con `evaluarPortafolio`. Las validaciones
// de RN-34 a RN-39 van en el orden de `simular` (`decidir`) del backtest (spec RF-23 S3): lo que se opera es lo que se
// backtesteó (Spec §1.5 regla 2). La primera que falla deja la señal `rechazada`; las siguientes quedan `no_evaluada`.
import { nivelesE5 } from '../estrategias/e5.ts'
import type { InstrumentoEstrategia, ParamsEstrategias, Timeframe } from '../estrategias/tipos.ts'
import { crearEscalera, type Cierre, type Escalera } from '../motor/escalera.ts'
import { evaluarPortafolio, permiteDireccion, type PosicionPortafolio } from '../motor/portafolio.ts'
import { calcularTamano } from '../motor/tamano.ts'
import { diaSemana, diaUtc, type Direccion, type Instrumento } from '../motor/tipos.ts'
import { bloqueaViernes, vetoMacro } from '../motor/vetos.ts'

const MS_HORA = 3_600_000

/** Campos del aviso del Pine que usa la detección (RF-30). `t` = cierre de la vela en ISO-8601 UTC. */
export interface AvisoRadar {
  s: 'largo' | 'corto' | 'ninguna'
  t: string
  c?: number
  /** Extremos del tramo de la ruptura (spec RF-23 S1). */
  hi: number
  lo: number
  atr14: number
}

/** Posición abierta (`abierta`, `breakeven` o `reducida`) con su stop actual (RN-04). */
export interface PosicionRadar {
  instrumento: Instrumento
  direccion: Direccion
  entradaReal: number
  stopActual: number
  pasos: number
  abiertaEn: string
}

/** Señal `nueva` o `notificada` aún no vencida: cuenta como orden colocada con su riesgo planificado (spec RF-23 S6). */
export interface SenalPendienteRadar {
  instrumento: Instrumento
  direccion: Direccion
  entrada: number
  stop: number
  pasos: number
}

/** Evento de `eventos_macro`: fecha UTC `AAAA-MM-DD` e impacto; cuentan los de impacto `alto` (spec RF-23 S10). */
export interface EventoMacroRadar {
  fechaUtc: string
  impacto: string | null
  evento?: string
}

export interface EntradaDetectar {
  aviso: AvisoRadar
  timeframe: Timeframe
  instrumento: Instrumento
  instrumentoEstrategia: InstrumentoEstrategia
  params: Pick<ParamsEstrategias, 'entrada' | 'stop' | 'objetivo'>
  /** Capital base de `parametros` vigente (`capital.base_usd`): la escalera parte de aquí (spec RF-23 S4). */
  capitalBase: number
  /** Cierres de las posiciones cerradas, en cualquier orden. */
  cierres: readonly Cierre[]
  /** Instantes de llenado de todas las posiciones (también las abiertas), en cualquier orden. */
  llenados: readonly string[]
  posiciones: readonly PosicionRadar[]
  senalesPendientes: readonly SenalPendienteRadar[]
  /** `combinaciones.veto_macro`. */
  vetoMacro: boolean
  eventosMacro: readonly EventoMacroRadar[]
  horasPreviasVeto: number
  riesgoMaxFinDeSemanaPct: number
}

export type ReglaValidacion = 'mismo_activo' | 'viernes' | 'veto_macro' | 'direccion' | 'escalera' | 'tamano' | 'portafolio'
export type ResultadoValidacion = 'ok' | 'falla' | 'no_aplica' | 'no_evaluada'

export interface ValidacionDetectar {
  regla: ReglaValidacion
  resultado: ResultadoValidacion
  detalle?: { motivo: string }
}

export interface SenalDetectada {
  tipo: 'senal'
  estado: 'nueva' | 'rechazada'
  lado: Direccion
  entrada: number
  stop: number
  objetivo: number
  /** `null` si la señal se rechazó antes de calcular el tamaño. */
  pasos: number | null
  riesgo_real_pct: number | null
  margen_pct: number | null
  vence_en: string
  motivo_rechazo: string | null
  validaciones: ValidacionDetectar[]
  /** Capital cerrado y riesgo del escalón con que se decidió (para el `input_snapshot`). */
  capital_usd: number
  riesgo_escalon_pct: number
}

export type ResultadoDetectar = { tipo: 'ninguna' } | { tipo: 'sin_senal_core' } | SenalDetectada

const REGLAS: readonly ReglaValidacion[] = ['mismo_activo', 'viernes', 'veto_macro', 'direccion', 'escalera', 'tamano', 'portafolio']

function instanteMs(iso: string, que: string): number {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) throw new Error(`detectarSenal: ${que} inválida «${iso}»`)
  return ms
}

const MS_DIA = 24 * MS_HORA
/** Fin de la ventana única de RN-41 (21:05–21:40 de Chile), en milisegundos desde la medianoche local. */
const FIN_VENTANA_CHILE_MS = 21 * MS_HORA + 40 * 60_000

/** Reloj de pared de Chile (`America/Santiago`, con su horario de verano) con `Intl`, sin dependencias (RT-01). */
const RELOJ_CHILE = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Santiago',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

/** La hora de Chile del instante `ms`, escrita como si fuera UTC (milisegundos), para operar con días locales. */
function paredChile(ms: number): number {
  const p: Record<string, number> = {}
  for (const parte of RELOJ_CHILE.formatToParts(new Date(ms))) p[parte.type] = Number(parte.value)
  const n = (k: string): number => p[k] ?? Number.NaN
  const pared = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'))
  if (!Number.isFinite(pared)) throw new Error('detectarSenal: no se pudo leer la hora de Chile')
  return pared
}

/** Diferencia (ms) entre la hora de Chile y UTC en el instante `ms` (−3 h en verano, −4 h en invierno). */
function desfaseChile(ms: number): number {
  return paredChile(ms) - Math.floor(ms / 1000) * 1000
}

/**
 * Fin de la próxima ventana (D-13 · RN-41 · spec RF-23 S2): el primer 21:40:00 de Chile estrictamente posterior a `t`,
 * en UTC. Las 21:40 nunca caen en un cambio de hora de Chile (ocurren a medianoche).
 */
function finProximaVentana(ms: number): number {
  const local = Math.floor(paredChile(ms) / MS_DIA) * MS_DIA + FIN_VENTANA_CHILE_MS
  const aUtc = (pared: number): number => pared - desfaseChile(pared - desfaseChile(pared))
  const hoy = aUtc(local)
  return hoy > ms ? hoy : aUtc(local + MS_DIA)
}

/**
 * Vencimiento de la señal (spec RF-23 S5 · Tanda 3 RF-23 P4): 4h → fin de la próxima ventana de RN-41 (21:40 de Chile,
 * D-13); 1d → cierre de la vela siguiente, `t` + 24 h, salvo una vela de viernes en un activo que no es cripto, que
 * vence al cierre del lunes (`t` + 72 h, RN-37). En 1d, sin feriados ni cambio de hora (P6).
 */
export function venceEn(t: string, timeframe: Timeframe, clase: Instrumento['clase']): string {
  const ms = instanteMs(t, 'hora del aviso')
  if (timeframe === '4h') return new Date(finProximaVentana(ms)).toISOString()
  const horas = diaSemana(diaUtc(t)) === 5 && clase !== 'cripto' ? 72 : 24
  return new Date(ms + horas * MS_HORA).toISOString()
}

/** Riesgo actual en % del capital con el stop actual; BE aporta 0 (RN-04 · spec RF-23 S6). */
function riesgoPosicionPct(p: PosicionRadar, capital: number): number {
  const sg = p.direccion === 'largo' ? 1 : -1
  return ((Math.max(0, sg * (p.entradaReal - p.stopActual)) * p.pasos * p.instrumento.valorPorPaso) / capital) * 100
}

/** Posiciones abiertas y órdenes pendientes con la forma de `evaluarPortafolio` (como `cartera` de `simular`). */
function cartera(e: EntradaDetectar, capital: number): PosicionPortafolio[] {
  const out: PosicionPortafolio[] = []
  for (const p of e.posiciones) {
    out.push({
      instrumento: p.instrumento,
      direccion: p.direccion,
      riesgoPct: riesgoPosicionPct(p, capital),
      nocional: p.pasos * p.instrumento.valorPorPaso * p.entradaReal,
    })
  }
  for (const o of e.senalesPendientes) {
    const riesgoUsd = o.pasos * Math.abs(o.entrada - o.stop) * o.instrumento.valorPorPaso
    out.push({
      instrumento: o.instrumento,
      direccion: o.direccion,
      riesgoPct: (riesgoUsd / capital) * 100,
      nocional: o.pasos * o.instrumento.valorPorPaso * o.entrada,
    })
  }
  return out
}

/**
 * Escalera reconstruida con cierres y llenados en orden de tiempo; a la misma hora, primero el cierre (como `simular`).
 * La usan `detectarSenal` y `estadoSemana` (Tanda 3 · RF-31): una sola escalera para el radar (RNF-01).
 */
export function reconstruirEscalera(e: Pick<EntradaDetectar, 'capitalBase' | 'cierres' | 'llenados'>): Escalera {
  const escalera = crearEscalera(e.capitalBase, 'detener')
  const hechos: { ms: number; orden: number; aplicar: () => void }[] = []
  for (const c of e.cierres) hechos.push({ ms: instanteMs(c.tiempoCierreUtc, 'fecha de cierre'), orden: 0, aplicar: () => escalera.registrarCierre(c) })
  for (const t of e.llenados) hechos.push({ ms: instanteMs(t, 'fecha de llenado'), orden: 1, aplicar: () => escalera.registrarLlenado(t) })
  hechos.sort((a, b) => a.ms - b.ms || a.orden - b.orden)
  for (const h of hechos) h.aplicar()
  return escalera
}

/** Decide la señal del aviso con el estado del radar. Ver el contrato de entrada y salida en los tipos de arriba. */
export function detectarSenal(e: EntradaDetectar): ResultadoDetectar {
  const { aviso, instrumento } = e
  if (aviso.s === 'ninguna') return { tipo: 'ninguna' }
  if (aviso.s !== 'largo' && aviso.s !== 'corto') throw new Error(`detectarSenal: señal desconocida «${String(aviso.s)}»`)
  const lado: Direccion = aviso.s
  const t = aviso.t
  instanteMs(t, 'hora del aviso')

  const niveles = nivelesE5({
    direccion: lado,
    hi: aviso.hi,
    lo: aviso.lo,
    atr: aviso.atr14,
    params: e.params,
    instrumento: e.instrumentoEstrategia,
  })
  if (niveles === null) return { tipo: 'sin_senal_core' }

  const vence = venceEn(t, e.timeframe, instrumento.clase)
  const escalera = reconstruirEscalera(e)
  const capital = escalera.capitalCerrado()
  const riesgoEscalon = escalera.riesgoPct()

  const validaciones: ValidacionDetectar[] = []
  // `as` para que TypeScript no fije el tipo en `null`: los cambian las funciones de abajo.
  let motivo = null as string | null
  let pasos = null as number | null
  let riesgoReal = null as number | null
  let margen = null as number | null

  /** Anota el resultado de una regla; devuelve `true` si la señal sigue en pie. */
  const anotar = (regla: ReglaValidacion, resultado: ResultadoValidacion, motivoRechazo?: string, detalle?: string): boolean => {
    const v: ValidacionDetectar = { regla, resultado }
    if (resultado === 'falla') {
      motivo = motivoRechazo ?? regla
      v.detalle = { motivo: detalle ?? motivo }
    }
    validaciones.push(v)
    return resultado !== 'falla'
  }

  const evaluar = (): void => {
    // 1 · mismo activo (RN-04): una posición abierta o una orden colocada en el activo.
    const ocupado =
      e.posiciones.some((p) => p.instrumento.id === instrumento.id) ||
      e.senalesPendientes.some((o) => o.instrumento.id === instrumento.id)
    if (!anotar('mismo_activo', ocupado ? 'falla' : 'ok', 'posicion_abierta')) return

    // 2 · viernes (RN-37 · RN-12): la orden se llenaría en la vela siguiente; en índices, oro y plata no se llena el viernes.
    // Mira el cierre de la vela de llenado, como `simular` (Spec §1.5 regla 2): en 4h es `t` + 4 h (la vigencia es el fin
    // de la ventana de Chile, otra cosa); en 1d coincide con la vigencia.
    const llenado = e.timeframe === '4h' ? new Date(instanteMs(t, 'hora del aviso') + 4 * MS_HORA).toISOString() : vence
    if (!anotar('viernes', bloqueaViernes(instrumento.clase, llenado) ? 'falla' : 'ok', 'viernes')) return

    // 3 · veto macro (RN-34 · RN-13): solo si la combinación lo tiene activo.
    if (!e.vetoMacro) anotar('veto_macro', 'no_aplica')
    else {
      const altos = e.eventosMacro
        .filter((x) => x.impacto === 'alto')
        .map((x) => ({ fechaUtc: x.fechaUtc, evento: x.evento ?? '' }))
      if (!anotar('veto_macro', vetoMacro(t, altos, e.horasPreviasVeto) ? 'falla' : 'ok', 'veto_macro')) return
    }

    // 4 · dirección (RN-14): BTC solo largos.
    if (!anotar('direccion', permiteDireccion(instrumento, lado) ? 'ok' : 'falla', 'sin_corto')) return

    // 5 · escalera (RN-39 · RN-02): revisión, mes sin entradas, pausa, semana a −3 % y topes de entradas.
    const ev = escalera.evaluarEntrada(t)
    if (!anotar('escalera', ev.permitida ? 'ok' : 'falla', ev.permitida ? undefined : ev.motivo)) return

    // 6 · tamaño (RN-38 · RN-03): ejecutable con los pasos del broker.
    const posiciones = cartera(e, capital)
    const margenUsadoUsd = posiciones.reduce((m, p) => m + (Math.abs(p.nocional) * p.instrumento.margenPct) / 100, 0)
    const tam = calcularTamano({
      capital,
      riesgoPct: riesgoEscalon,
      distancia: Math.abs(niveles.nivel - niveles.stop),
      valorPorPaso: instrumento.valorPorPaso,
      precio: niveles.nivel,
      margenPct: instrumento.margenPct,
      margenUsadoUsd,
    })
    pasos = tam.pasos
    riesgoReal = tam.riesgoRealPct
    margen = capital > 0 ? (tam.margenUsd / capital) * 100 : 0
    if (!anotar('tamano', tam.ejecutable ? 'ok' : 'falla', 'no_ejecutable', tam.motivo ?? 'riesgo_fuera_de_rango')) return

    // 7 · portafolio (RN-35 · RN-36 · RN-37): posiciones, clúster, riesgo abierto y en USD, nocional, margen y fin de semana.
    const port = evaluarPortafolio({
      capital,
      posiciones,
      nueva: { instrumento, direccion: lado, riesgoPct: tam.riesgoRealPct, nocional: tam.nocional },
      riesgoMaxFinDeSemanaPct: e.riesgoMaxFinDeSemanaPct,
    })
    if (port.ok) anotar('portafolio', 'ok')
    else anotar('portafolio', 'falla', port.motivo.startsWith('cluster_') ? 'cluster_lleno' : port.motivo, port.motivo)
  }
  evaluar()
  for (const regla of REGLAS.slice(validaciones.length)) validaciones.push({ regla, resultado: 'no_evaluada' })

  return {
    tipo: 'senal',
    estado: motivo === null ? 'nueva' : 'rechazada',
    lado,
    entrada: niveles.nivel,
    stop: niveles.stop,
    objetivo: niveles.objetivo,
    pasos,
    riesgo_real_pct: riesgoReal,
    margen_pct: margen,
    vence_en: vence,
    motivo_rechazo: motivo,
    validaciones,
    capital_usd: capital,
    riesgo_escalon_pct: riesgoEscalon,
  }
}
