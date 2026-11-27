// Apoyo común de E1, E2 y E3 (RF-09 · RN-06 · RN-07 · RN-08 · Spec §5.8). Funciones puras: no modifican la entrada.
import type { Direccion, Estrategia, Senal, Vela } from '../motor/tipos.ts'
import type { InstrumentoEstrategia, Serie } from './tipos.ts'

const MS_DIA = 86_400_000

/** `true` si todos los valores existen (sin `NaN` de calentamiento ni índices fuera de la serie). */
export function hayValores(...valores: (number | undefined)[]): boolean {
  return valores.every((v) => v !== undefined && Number.isFinite(v))
}

/** Valor de una serie en `i`, o `NaN` si no existe. */
export function en(serie: Serie, i: number): number {
  return i >= 0 && i < serie.length ? (serie[i] as number) : Number.NaN
}

/** Máximo de los `high` de las `n` velas anteriores a `i` (sin ella); `NaN` si no hay `n` velas previas. */
export function maximoPrevio(velas: readonly Vela[], i: number, n: number): number {
  if (n < 1 || i - n < 0) return Number.NaN
  let m = Number.NEGATIVE_INFINITY
  for (let k = i - n; k < i; k++) m = Math.max(m, (velas[k] as Vela).high)
  return m
}

/** Mínimo de los `low` de las `n` velas anteriores a `i` (sin ella); `NaN` si no hay `n` velas previas. */
export function minimoPrevio(velas: readonly Vela[], i: number, n: number): number {
  if (n < 1 || i - n < 0) return Number.NaN
  let m = Number.POSITIVE_INFINITY
  for (let k = i - n; k < i; k++) m = Math.min(m, (velas[k] as Vela).low)
  return m
}

/** Objetivo a `r` veces R desde el nivel (RN-08), con R = |nivel − stop|. */
export function objetivoEnR(direccion: Direccion, nivel: number, stop: number, r: number): number {
  const riesgo = Math.abs(nivel - stop)
  return direccion === 'largo' ? nivel + r * riesgo : nivel - r * riesgo
}

/** Tope de RN-07: `true` si |nivel − stop| ÷ nivel × 100 supera el tope del instrumento (con `null`, nunca). */
export function superaTope(instrumento: InstrumentoEstrategia, nivel: number, stop: number): boolean {
  if (instrumento.stopTopePct === null) return false
  return (Math.abs(nivel - stop) / nivel) * 100 > instrumento.stopTopePct
}

/** Minutos desde las 00:00 UTC del cierre de una vela. */
export function minutosUtc(iso: string): number {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) throw new Error(`fecha inválida: «${iso}»`)
  return (((ms % MS_DIA) + MS_DIA) % MS_DIA) / 60_000
}

/** «HH:MM» → minutos desde las 00:00. */
export function minutosDeHora(hhmm: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm)
  if (!m) throw new Error(`hora inválida: «${hhmm}» (se espera HH:MM)`)
  return Number(m[1]) * 60 + Number(m[2])
}

/** Arma la señal con la forma de `motor/tipos.ts`, o `null` si R no es positivo o supera el tope de RN-07. */
export function armarSenal(
  velas: readonly Vela[],
  i: number,
  estrategia: Estrategia,
  direccion: Direccion,
  nivel: number,
  stop: number,
  objetivo: number,
  instrumento: InstrumentoEstrategia,
  salidaMaxVelas: number | null,
): Senal | null {
  if (!hayValores(nivel, stop, objetivo) || !(Math.abs(nivel - stop) > 0)) return null
  if (superaTope(instrumento, nivel, stop)) return null
  return {
    estrategia,
    indice: i,
    tiempoCierreUtc: (velas[i] as Vela).tiempoCierreUtc,
    direccion,
    nivel,
    stop,
    objetivo,
    salidaEma50: estrategia !== 'E3',
    salidaMaxVelas,
  }
}

/**
 * Timeframe superior desplazado (Spec §5.8 · S7): a cada vela 4h le da el valor de `serie` en la última vela diaria
 * con cierre ≤ el cierre de la vela 4h, o `NaN` si no hay ninguna. Las dos listas van en orden de tiempo.
 */
export function alinearDiario(
  tiemposCierre: readonly string[],
  velasDiarias: readonly Pick<Vela, 'tiempoCierreUtc'>[],
  serie: Serie,
): number[] {
  const cierresDiarios = velasDiarias.map((v) => Date.parse(v.tiempoCierreUtc))
  const out: number[] = []
  let k = -1
  for (const t of tiemposCierre) {
    const ms = Date.parse(t)
    while (k + 1 < cierresDiarios.length && (cierresDiarios[k + 1] as number) <= ms) k++
    out.push(k >= 0 ? en(serie, k) : Number.NaN)
  }
  return out
}
