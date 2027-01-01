// Cierre de una posición real (RF-26 · RN-32 · Spec §4.3 · §6.3 · §6.4 · §7.7). TypeScript puro, sin dependencias
// (RT-01) y determinista (RNF-02): sin la hora del sistema ni azar. La misma fórmula vive en Postgres:
// `cerrar_posicion()` de 0014_radar_cerrar_posicion.sql; el fixture `fixtures/cierre/casos.json` ata las dos copias.
//
// Es la fórmula del backtest (`simular.ts`, `cerrar`): 1R = |entrada del plan − stop inicial| × pasos × valor por paso
// y R neto = resultado ÷ 1R. Lo simulado se reemplaza por lo real: el precio real ya trae el spread y el swap real
// reemplaza a la financiación (positivo = se pagó, negativo = abono, como `financiacion_usd`).
import type { Direccion } from './tipos.ts'
import { diaUtc } from './tipos.ts'

/** Motivo de cierre de `posiciones.motivo_cierre` (Spec §6.3). */
export type MotivoCierre = 'stop' | 'tp' | 'be' | 'trail' | 't15' | 't25' | 'ema50' | 'gap' | 'manual'

export const MOTIVOS_CIERRE: readonly MotivoCierre[] = ['stop', 'tp', 'be', 'trail', 't15', 't25', 'ema50', 'gap', 'manual']

/** Con orden en el broker: el nivel es el stop actual. */
const EN_EL_STOP: readonly MotivoCierre[] = ['stop', 'gap', 'be', 'trail']

/** Los datos de la posición y del cierre, con los nombres de la base (S2). Fechas ISO en UTC. */
export interface DatosCierre {
  lado: Direccion
  /** Entrada del plan (`senales.entrada`): el nivel de la orden de entrada. */
  entrada: number
  entrada_real: number
  stop_inicial: number
  stop_actual: number
  objetivo: number
  pasos: number
  valor_por_paso: number
  abierta_en: string
  precio: number
  motivo: MotivoCierre
  /** Positivo = se pagó; negativo = abono. */
  swap_usd: number
  cerrada_en: string
  /** Se ingresa a mano al cerrar mientras D-06 siga pendiente; `null` si no se ingresó. */
  dolar_observado: number | null
}

export interface ResultadoCierre {
  /** 1R en USD. */
  riesgoUsd: number
  /** El R que habría dado el plan sin costos (S4). */
  rPlanificado: number
  /** Resultado ÷ 1R (S3). */
  rReal: number
  /** Salida contra el nivel de la orden en R; positivo = peor que la orden; `null` en las salidas a mercado (S4). */
  slippageR: number | null
  /** (R planificado − R real) × 1R: deslizamientos de entrada y salida más el swap (S5). */
  costoTotalUsd: number
  /** Días calendario UTC entre la apertura y el cierre (S10). */
  dias: number
  resultadoUsd: number
  /** Resultado × dólar observado; `null` sin dólar (S6). */
  resultadoClp: number | null
}

function positivo(valor: number, nombre: string): void {
  if (!Number.isFinite(valor) || valor <= 0) throw new Error(`calcularCierre: ${nombre} debe ser mayor que 0 («${valor}»)`)
}

function finito(valor: number, nombre: string): void {
  if (!Number.isFinite(valor)) throw new Error(`calcularCierre: ${nombre} no es un número («${valor}»)`)
}

/** Sin −0: el mismo número en las dos copias (TS y plpgsql). */
const limpio = (x: number): number => (x === 0 ? 0 : x)

export function calcularCierre(datos: DatosCierre): ResultadoCierre {
  const d = datos
  if (d.lado !== 'largo' && d.lado !== 'corto') throw new Error(`calcularCierre: lado inválido «${String(d.lado)}»`)
  if (!MOTIVOS_CIERRE.includes(d.motivo)) throw new Error(`calcularCierre: motivo inválido «${String(d.motivo)}»`)
  positivo(d.entrada, 'la entrada del plan')
  positivo(d.entrada_real, 'la entrada real')
  positivo(d.precio, 'el precio de cierre')
  positivo(d.pasos, 'pasos')
  positivo(d.valor_por_paso, 'valor_por_paso')
  finito(d.stop_inicial, 'stop_inicial')
  finito(d.stop_actual, 'stop_actual')
  finito(d.objetivo, 'objetivo')
  finito(d.swap_usd, 'swap_usd')
  if (d.dolar_observado !== null) positivo(d.dolar_observado, 'dolar_observado')

  const distancia = Math.abs(d.entrada - d.stop_inicial)
  if (!(distancia > 0)) throw new Error('calcularCierre: el stop inicial es igual a la entrada del plan (1R = 0)')

  const abierta = Date.parse(d.abierta_en)
  const cerrada = Date.parse(d.cerrada_en)
  if (!Number.isFinite(abierta) || !Number.isFinite(cerrada)) throw new Error('calcularCierre: fecha inválida')
  if (cerrada < abierta) throw new Error('calcularCierre: cerrada_en es anterior a abierta_en')

  const sg = d.lado === 'largo' ? 1 : -1
  const riesgoUsd = distancia * d.pasos * d.valor_por_paso
  const resultadoUsd = sg * (d.precio - d.entrada_real) * d.pasos * d.valor_por_paso - d.swap_usd
  const rReal = resultadoUsd / riesgoUsd

  const nivel = EN_EL_STOP.includes(d.motivo) ? d.stop_actual : d.motivo === 'tp' ? d.objetivo : null
  const rPlanificado = (sg * ((nivel ?? d.precio) - d.entrada)) / distancia
  const slippageR = nivel === null ? null : limpio((sg * (nivel - d.precio)) / distancia)
  const costoTotalUsd = (rPlanificado - rReal) * riesgoUsd

  return {
    riesgoUsd,
    rPlanificado: limpio(rPlanificado),
    rReal: limpio(rReal),
    slippageR,
    costoTotalUsd: limpio(costoTotalUsd),
    dias: diaUtc(d.cerrada_en) - diaUtc(d.abierta_en),
    resultadoUsd: limpio(resultadoUsd),
    resultadoClp: d.dolar_observado === null ? null : limpio(resultadoUsd * d.dolar_observado),
  }
}
