// Financiación (RF-05 · RN-16): nocional × tasa / 365 × días. Los días son los cierres de sesión que la posición
// cruza abierta desde la fecha UTC del llenado hasta la de la salida, sin contar la de salida (supuesto S5): de lunes a
// viernes, con el viernes × 3 en índices y el miércoles × 3 en oro, plata (S19) y forex, así una semana completa suma
// 7 días calendario; la cripto (spot, 24/7) cuenta cada día calendario × 1. Tasa negativa = abono; tasa 0 = sin cargo.
import { diaSemana, diaUtc, type Clase } from './tipos.ts'

export interface Financiacion {
  clase: Clase
  nocional: number
  /** % anual (como `instruments.yaml`). */
  tasaPct: number
  llenadoUtc: string
  salidaUtc: string
}

/** Días de financiación (con el día triple) entre la fecha de llenado y la de salida. */
export function diasFinanciacion(clase: Clase, llenadoUtc: string, salidaUtc: string): number {
  const desde = diaUtc(llenadoUtc)
  const hasta = diaUtc(salidaUtc)
  let dias = 0
  for (let d = desde; d < hasta; d++) {
    if (clase === 'cripto') {
      dias += 1
      continue
    }
    const s = diaSemana(d)
    if (s === 0 || s === 6) continue
    const triple = clase === 'indice' ? s === 5 : s === 3
    dias += triple ? 3 : 1
  }
  return dias
}

/** Financiación en USD: positiva = se paga; negativa = abono. */
export function financiacionUsd(f: Financiacion): number {
  const dias = diasFinanciacion(f.clase, f.llenadoUtc, f.salidaUtc)
  if (dias === 0 || f.tasaPct === 0) return 0
  return ((Math.abs(f.nocional) * f.tasaPct) / 100 / 365) * dias
}
