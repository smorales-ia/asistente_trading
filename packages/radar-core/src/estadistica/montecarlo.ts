// Monte Carlo de una corrida (RF-08 · RN-27 · RN-26 «1.000 remuestreos» · S9): DD P95 por permutación (Fisher–Yates) y
// PF P5 por bootstrap con reemplazo, cada uno con su propio `crearAzar(semilla)`, así cada cifra se reproduce sola
// (RNF-02). No modifica la lista recibida.
import { crearAzar } from './azar.ts'
import { percentil } from './percentil.ts'

/**
 * Drawdown máximo en % (magnitud positiva, S5): máximo de (pico − capital) ÷ pico × 100 sobre el capital cerrado tras
 * cada operación, desde el capital inicial.
 */
export function drawdownMaxPct(resultados: readonly number[], capitalInicial: number): number {
  let capital = capitalInicial
  let pico = capitalInicial
  let maximo = 0
  for (const r of resultados) {
    capital += r
    if (capital > pico) pico = capital
    const dd = ((pico - capital) / pico) * 100
    if (dd > maximo) maximo = dd
  }
  return maximo
}

/** Σ ganadoras ÷ |Σ perdedoras| en USD (S3); +∞ si no hay perdedoras (S8). */
export function profitFactorBruto(resultados: readonly number[]): number {
  let ganado = 0
  let perdido = 0
  for (const r of resultados) {
    if (r > 0) ganado += r
    else if (r < 0) perdido -= r
  }
  return perdido === 0 ? Number.POSITIVE_INFINITY : ganado / perdido
}

export interface ResultadoMontecarlo {
  mc_dd_p95: number | null
  mc_pf_p5: number | null
}

/** `remuestreos` permutaciones y `remuestreos` muestras bootstrap de `resultados` (USD), con la semilla recibida. */
export function montecarlo(
  resultados: readonly number[],
  opciones: { capital_inicial: number; semilla: number; remuestreos: number },
): ResultadoMontecarlo {
  const n = resultados.length
  const { capital_inicial, semilla, remuestreos } = opciones
  if (n === 0 || remuestreos < 1) return { mc_dd_p95: null, mc_pf_p5: null }

  const azarDd = crearAzar(semilla)
  const dds: number[] = []
  for (let r = 0; r < remuestreos; r++) {
    const p = resultados.slice()
    for (let i = n - 1; i >= 1; i--) {
      const j = Math.floor(azarDd() * (i + 1))
      const t = p[i] as number
      p[i] = p[j] as number
      p[j] = t
    }
    dds.push(drawdownMaxPct(p, capital_inicial))
  }

  const azarPf = crearAzar(semilla)
  const pfs: number[] = []
  const muestra = new Array<number>(n)
  for (let r = 0; r < remuestreos; r++) {
    for (let i = 0; i < n; i++) muestra[i] = resultados[Math.floor(azarPf() * n)] as number
    pfs.push(profitFactorBruto(muestra))
  }

  const pf5 = percentil(pfs, 0.05)
  return { mc_dd_p95: percentil(dds, 0.95), mc_pf_p5: Number.isFinite(pf5) ? pf5 : null }
}
