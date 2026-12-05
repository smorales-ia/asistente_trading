// Percentil con interpolación lineal de hoja de cálculo (PERCENTIL.INC · PERCENTILE.INC; RF-08 · S2).
// Acepta +∞ (un remuestreo de bootstrap sin perdedoras, S8): si el percentil lo toca, devuelve +∞.

const ascendente = (a: number, b: number): number => (a < b ? -1 : a > b ? 1 : 0)

/** Percentil `p` ∈ [0, 1] de `valores` (no los modifica): x[⌊h⌋] + (h − ⌊h⌋) × (x[⌊h⌋+1] − x[⌊h⌋]), h = (m − 1) × p. */
export function percentil(valores: readonly number[], p: number): number {
  if (valores.length === 0) throw new RangeError('percentil de una lista vacía')
  if (!(p >= 0 && p <= 1)) throw new RangeError(`percentil fuera de [0, 1]: ${p}`)
  const x = [...valores].sort(ascendente)
  const h = (x.length - 1) * p
  const k = Math.floor(h)
  const bajo = x[k] as number
  const frac = h - k
  if (frac === 0) return bajo
  const alto = x[k + 1] as number
  if (alto === bajo) return bajo
  return bajo + frac * (alto - bajo)
}
