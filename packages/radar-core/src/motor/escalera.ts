// Escalera de riesgo (RF-05 · RN-02): escalón por drawdown del capital cerrado, subida de escalón, rachas de pérdidas,
// semana a −3 % y topes de entradas. Estado solo en memoria; el tiempo lo da quien llama (RNF-02).
// Supuestos de la spec: S7 (límites de banda en la banda más baja; «resto del mes» = hasta el día 1 del mes UTC
// siguiente; subir = volver bajo el umbral con ≥ 5 cerradas en el escalón, de a un escalón; pausa de 7 días desde el
// cierre de la 5.ª pérdida), S8 (DD 8–10 % como la banda 6–8 %; ≥ 10 % → 0 hasta el final) y S14 (día = fecha UTC,
// semana = lunes a domingo UTC; los topes cuentan los llenados ya ocurridos).
import { diaUtc, lunesDe, primerDiaMesSiguiente } from './tipos.ts'

/** Riesgo por escalón (índice = banda): DD < 4 % · 4–6 % · 6–10 % · ≥ 10 %. */
export const ESCALONES_PCT = [1, 0.75, 0.5, 0] as const
const UMBRALES_DD_PCT = [4, 6, 10] as const
export const CERRADAS_PARA_SUBIR = 5
export const RACHA = { perdidasReduccion: 3, riesgoReducidoPct: 0.5, gananciasParaVolver: 2, perdidasPausa: 5, pausaDias: 7 } as const
export const TOPES = { entradasPorDia: 2, entradasPorSemana: 4, semanaPerdidaMaxPct: -3 } as const
const EPS = 1e-9

export interface Cierre {
  tiempoCierreUtc: string
  resultadoUsd: number
  rNeto: number
}

export type MotivoEscalera = 'escalera_revision' | 'escalera_sin_entradas_mes' | 'pausa_semana' | 'semana_menos_3' | 'tope_diario' | 'tope_semanal'
export type EvaluacionEntrada = { permitida: true } | { permitida: false; motivo: MotivoEscalera }

/**
 * Qué hace la escalera al caer en el escalón de revisión (DD ≥ 10 %, riesgo 0).
 *
 * - `detener` (por defecto): se queda ahí hasta el final de la serie. Es lo que RN-02 pide **en vivo**, donde la
 *   revisión la hace Sergio y el sistema no debe reanudar solo.
 * - `reanudar`: pasa el resto del mes sin entradas (como el escalón de 0,5 % de RN-02, S7) y vuelve al escalón de
 *   0,5 % midiendo el drawdown desde el capital de ese momento, como si la revisión concluyera en seguir con el
 *   riesgo mínimo. Solo para el **backtest**: sin esto la corrida se apaga el día que toca −10 % y los años
 *   siguientes no se miden ([ADR-008](../../../../docs/brain/decisiones/ADR-008-la-revision-no-tiene-salida.md)).
 *
 * No cambia los umbrales ni los escalones de RN-02: solo si el último es definitivo.
 */
export type PoliticaRevision = 'detener' | 'reanudar'

export interface Escalera {
  registrarCierre(c: Cierre): void
  registrarLlenado(tiempoUtc: string): void
  riesgoPct(): number
  evaluarEntrada(tiempoUtc: string): EvaluacionEntrada
  capitalCerrado(): number
}

function bandaDe(ddPct: number): number {
  let banda = 0
  for (const u of UMBRALES_DD_PCT) if (ddPct >= u - EPS) banda++
  return banda
}

export function crearEscalera(capitalInicial: number, alRevisar: PoliticaRevision = 'detener'): Escalera {
  let capital = capitalInicial
  let pico = capitalInicial
  let escalon = 0
  let cerradasEnEscalon = 0
  let sinEntradasHasta: number | null = null
  let perdidasSeguidas = 0
  let gananciasSeguidas = 0
  let rachaActiva = false
  let pausaHasta: number | null = null
  const cierres: { dia: number; resultado: number }[] = []
  const llenados: number[] = []

  return {
    registrarCierre(c) {
      const dia = diaUtc(c.tiempoCierreUtc)
      capital += c.resultadoUsd
      pico = Math.max(pico, capital)
      cierres.push({ dia, resultado: c.resultadoUsd })
      const banda = bandaDe(pico > 0 ? ((pico - capital) / pico) * 100 : 100)
      if (escalon === ESCALONES_PCT.length - 1) {
        // revisión: no se sube nunca dentro de la serie (S8)
      } else if (banda > escalon) {
        escalon = banda
        cerradasEnEscalon = 0
        if (ESCALONES_PCT[escalon] === 0.5) sinEntradasHasta = primerDiaMesSiguiente(dia)
      } else {
        cerradasEnEscalon++
        if (banda < escalon && cerradasEnEscalon >= CERRADAS_PARA_SUBIR) {
          escalon--
          cerradasEnEscalon = 0
        }
      }
      // ADR-008: con `reanudar`, la revisión no es definitiva. Va después del bloque de arriba para tomar también el
      // cierre que la provoca: ese pasa por `banda > escalon`, y sin esto la corrida quedaría apagada igual.
      if (escalon === ESCALONES_PCT.length - 1 && alRevisar === 'reanudar') {
        escalon = ESCALONES_PCT.indexOf(0.5)
        cerradasEnEscalon = 0
        pico = capital
        sinEntradasHasta = primerDiaMesSiguiente(dia)
      }
      if (c.rNeto < 0) {
        perdidasSeguidas++
        gananciasSeguidas = 0
        if (perdidasSeguidas >= RACHA.perdidasReduccion) rachaActiva = true
        if (perdidasSeguidas >= RACHA.perdidasPausa) pausaHasta = dia + RACHA.pausaDias
      } else if (c.rNeto > 0) {
        gananciasSeguidas++
        perdidasSeguidas = 0
        if (rachaActiva && gananciasSeguidas >= RACHA.gananciasParaVolver) rachaActiva = false
      } else {
        perdidasSeguidas = 0
        gananciasSeguidas = 0
      }
    },

    registrarLlenado(tiempoUtc) {
      llenados.push(diaUtc(tiempoUtc))
    },

    riesgoPct() {
      const r = ESCALONES_PCT[escalon] as number
      return rachaActiva ? Math.min(r, RACHA.riesgoReducidoPct) : r
    },

    evaluarEntrada(tiempoUtc) {
      const dia = diaUtc(tiempoUtc)
      if (ESCALONES_PCT[escalon] === 0) return { permitida: false, motivo: 'escalera_revision' }
      if (sinEntradasHasta !== null && dia < sinEntradasHasta) return { permitida: false, motivo: 'escalera_sin_entradas_mes' }
      if (pausaHasta !== null && dia < pausaHasta) return { permitida: false, motivo: 'pausa_semana' }
      const lunes = lunesDe(dia)
      let antes = capitalInicial
      let semana = 0
      for (const x of cierres) {
        if (x.dia < lunes) antes += x.resultado
        else if (x.dia < lunes + 7) semana += x.resultado
      }
      if (antes > 0 && (semana / antes) * 100 <= TOPES.semanaPerdidaMaxPct + EPS) return { permitida: false, motivo: 'semana_menos_3' }
      if (llenados.filter((d) => d === dia).length >= TOPES.entradasPorDia) return { permitida: false, motivo: 'tope_diario' }
      if (llenados.filter((d) => d >= lunes && d < lunes + 7).length >= TOPES.entradasPorSemana)
        return { permitida: false, motivo: 'tope_semanal' }
      return { permitida: true }
    },

    capitalCerrado() {
      return capital
    },
  }
}
