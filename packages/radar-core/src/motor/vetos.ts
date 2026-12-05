// Frenos de entrada de RF-07: veto macro (RN-13), sin llenados el viernes en índices, oro y plata, y riesgo abierto en CFD
// cruzando el fin de semana ≤ 2 % (RN-12). Funciones puras: el tiempo y los eventos los da quien llama (RNF-02).
import { diaSemana, diaUtc, type Clase, type EventoMacro } from './tipos.ts'

const MS_HORA = 3_600_000
const MS_DIA = 86_400_000
const EPS = 1e-9

/**
 * `true` si algún evento cae en la ventana del veto: un evento con fecha E ocupa el día UTC entero
 * `[E 00:00Z, E+1 00:00Z)` y veta si `tiempoSenalUtc + horasPrevias ≥ E 00:00Z` y `tiempoSenalUtc < E+1 00:00Z` (S3).
 */
export function vetoMacro(tiempoSenalUtc: string, eventos: readonly EventoMacro[], horasPrevias: number): boolean {
  const t = Date.parse(tiempoSenalUtc)
  if (!Number.isFinite(t)) throw new Error(`vetoMacro: fecha inválida «${tiempoSenalUtc}»`)
  return eventos.some((e) => {
    const inicio = diaUtc(`${e.fechaUtc}T00:00:00Z`) * MS_DIA
    return t + horasPrevias * MS_HORA >= inicio && t < inicio + MS_DIA
  })
}

/** `true` si la clase es `indice`, `oro` o `plata` y la fecha UTC del cierre de la vela es viernes (S1 · RN-12). */
export function bloqueaViernes(clase: Clase, tiempoCierreVelaUtc: string): boolean {
  return (clase === 'indice' || clase === 'oro' || clase === 'plata') && diaSemana(diaUtc(tiempoCierreVelaUtc)) === 5
}

/** Los instrumentos de OANDA son CFD; la cripto es spot (RN-14 · RT-11 · S5). */
export function esCfd(clase: Clase): boolean {
  return clase !== 'cripto'
}

/** Riesgo abierto en CFD, en % del capital, con el stop actual: BE aporta 0 y un stop a favor no resta (RN-04 · S6). */
export function riesgoAbiertoCfd(posiciones: readonly { clase: Clase; riesgoPct: number }[]): number {
  return posiciones.reduce((s, p) => (esCfd(p.clase) ? s + Math.max(0, p.riesgoPct) : s), 0)
}

/** `true` si la clase no es CFD o si el riesgo abierto en CFD más el real de la nueva queda ≤ el máximo (S6, S7). */
export function cabeEnFinDeSemana(riesgoAbiertoCfdPct: number, riesgoNuevaPct: number, clase: Clase, riesgoMaxPct: number): boolean {
  return !esCfd(clase) || riesgoAbiertoCfdPct + riesgoNuevaPct <= riesgoMaxPct + EPS
}
