// Señales del radar en pantalla (RF-32 · Spec §4.3 · §6.3 `senales` · §8.3 Señales): lectura con la sesión del usuario
// (clave `publishable`, RLS), el cambio que llega por Realtime y la suscripción al canal privado. Solo lee y ordena: los
// estados los cambia la base (`decidir_senal`, `vencer_senales`); aquí no se decide nada (Spec §1.5 regla 10).
import type { SupabaseClient } from '@supabase/supabase-js'

/** Una validación de `detectar` (RF-23): la clave es `regla`, como `ValidacionDetectar` de radar-core (S3). */
export interface ValidacionSenal {
  regla: string
  resultado: string
  [clave: string]: unknown
}

/** Las 5 líneas que guarda `redactar` (RF-27 S5). */
export interface ExplicacionSenal {
  linea_1: string
  linea_2: string
  linea_3: string
  linea_4: string
  linea_5: string
  incoherencias?: unknown[]
}

export interface Senal {
  id: string
  activo_id: string | null
  lado: string
  estado: string
  entrada: number | null
  stop: number | null
  objetivo: number | null
  pasos: number | null
  riesgo_real_pct: number | null
  vence_en: string | null
  creado_en: string
  validaciones: ValidacionSenal[] | null
  explicacion: ExplicacionSenal | null
  llm_rechazado: boolean
  motivo_rechazo: string | null
}

export interface ActivoSenal {
  id: string
  nombre: string
  paso: number | null
  /** Unidad del paso («oz», «BTC»; Spec §4.6 RF-29 P3): la tarjeta la muestra junto a las unidades. */
  paso_unidad?: string | null
  instrumento_vivo: string | null
  /** Broker del gráfico (`OANDA`, `BINANCE`; Spec §4.6 INT-1 P1): sin él no se pinta el gráfico. */
  broker?: string | null
}

export interface EstadoSenales {
  activas: Senal[]
  historial: Senal[]
}

export interface DatosSenales extends EstadoSenales {
  activos: Record<string, ActivoSenal>
}

/** Evento de `postgres_changes` (lo que entrega Realtime). */
export interface CambioSenal {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE' | string
  new: Partial<Senal> | Record<string, unknown>
  old: Partial<Senal> | Record<string, unknown>
}

/** Estados en que una señal todavía se puede decidir (Spec §6.3). */
export const ESTADOS_ACTIVOS = ['nueva', 'notificada'] as const

const COLUMNAS =
  'id, activo_id, lado, estado, entrada, stop, objetivo, pasos, riesgo_real_pct, vence_en, creado_en, validaciones, explicacion, llm_rechazado, motivo_rechazo'

export type ClienteLecturaSenales = Pick<SupabaseClient, 'from'>
export type ClienteRealtime = Pick<SupabaseClient, 'channel' | 'removeChannel'>

function partes(instante: number, zona: string): { y: number; m: number; d: number; h: number; min: number; s: number } {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: zona,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  })
  const p: Record<string, number> = {}
  for (const x of f.formatToParts(new Date(instante))) if (x.type !== 'literal') p[x.type] = Number(x.value)
  return { y: p['year'] ?? 0, m: p['month'] ?? 1, d: p['day'] ?? 1, h: p['hour'] ?? 0, min: p['minute'] ?? 0, s: p['second'] ?? 0 }
}

/** Minutos que la zona está corrida respecto de UTC en ese instante (Chile: −180 en verano, −240 en invierno). */
function desfase(instante: number, zona: string): number {
  const p = partes(instante, zona)
  return (Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - instante) / 60_000
}

/** Instante UTC de las 00:00 en Chile del día de `ahora` (S8), corrido `dias` días calendario (para los rangos de 7 días). */
export function inicioDelDiaEnChile(ahora: Date, dias = 0): string {
  const zona = 'America/Santiago'
  const p = partes(ahora.getTime(), zona)
  const medianoche = Date.UTC(p.y, p.m - 1, p.d + dias)
  let t = medianoche - desfase(medianoche, zona) * 60_000
  t = medianoche - desfase(t, zona) * 60_000
  return new Date(t).toISOString()
}

/** Activas (de la más nueva a la más vieja), historial de hoy en Chile y los activos por id. Lanza si una lectura falla. */
export async function cargarSenales(cliente: ClienteLecturaSenales, ahora: Date): Promise<DatosSenales> {
  const inicio = inicioDelDiaEnChile(ahora)
  const [activas, historial, activos] = await Promise.all([
    cliente.from('senales').select(COLUMNAS).in('estado', [...ESTADOS_ACTIVOS]).order('creado_en', { ascending: false }),
    cliente
      .from('senales')
      .select(COLUMNAS)
      .not('estado', 'in', `(${ESTADOS_ACTIVOS.join(',')})`)
      .gte('creado_en', inicio)
      .order('creado_en', { ascending: false }),
    cliente.from('activos').select('id, nombre, paso, paso_unidad, instrumento_vivo, broker'),
  ])
  if (activas.error || historial.error || activos.error) throw new Error('No se pudieron leer las señales')
  const porId: Record<string, ActivoSenal> = {}
  for (const a of (activos.data ?? []) as unknown as ActivoSenal[]) porId[a.id] = a
  return {
    activas: (activas.data ?? []) as unknown as Senal[],
    historial: (historial.data ?? []) as unknown as Senal[],
    activos: porId,
  }
}

const masNuevaPrimero = (a: Senal, b: Senal): number => (a.creado_en < b.creado_en ? 1 : a.creado_en > b.creado_en ? -1 : 0)

/** Aplica un cambio de Realtime sin mutar la entrada (C14): la señal sale de donde estaba y entra a las activas o, si es
 *  de hoy, al historial, según el estado que le puso la base. Un DELETE no cambia nada (la base no borra señales). */
export function aplicarCambio(estado: EstadoSenales, cambio: CambioSenal, inicio: string): EstadoSenales {
  if (cambio.eventType !== 'INSERT' && cambio.eventType !== 'UPDATE') return estado
  const fila = cambio.new as Senal
  if (!fila || typeof fila.id !== 'string') return estado
  const activas = estado.activas.filter((s) => s.id !== fila.id)
  const historial = estado.historial.filter((s) => s.id !== fila.id)
  if ((ESTADOS_ACTIVOS as readonly string[]).includes(fila.estado)) activas.push(fila)
  else if (typeof fila.creado_en === 'string' && new Date(fila.creado_en).getTime() >= new Date(inicio).getTime()) historial.push(fila)
  return { activas: activas.sort(masNuevaPrimero), historial: historial.sort(masNuevaPrimero) }
}

/** Se suscribe al canal privado de `senales` (Spec §6.1: `private: true`). Devuelve la función que lo cierra. */
export function suscribirSenales(
  cliente: ClienteRealtime,
  alCambiar: (cambio: CambioSenal) => void,
  alFallar: () => void,
): () => void {
  const canal = cliente.channel('radar-senales', { config: { private: true } })
  canal
    .on('postgres_changes' as never, { event: '*', schema: 'public', table: 'senales' } as never, (cambio: CambioSenal) => alCambiar(cambio))
    .subscribe((estado: string) => {
      if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT') alFallar()
    })
  return () => {
    void cliente.removeChannel(canal)
  }
}

/** «a de b» validaciones con la misma regla que la plantilla 🟢 (RF-29 S9): cuentan `ok` y `no_aplica`. */
export function resumenValidaciones(validaciones: readonly ValidacionSenal[] | null | undefined): { buenas: number; total: number } {
  const lista = Array.isArray(validaciones) ? validaciones : []
  return { buenas: lista.filter((v) => v?.resultado === 'ok' || v?.resultado === 'no_aplica').length, total: lista.length }
}
