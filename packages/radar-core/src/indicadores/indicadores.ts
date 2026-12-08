// Indicadores con semilla Pine v6 (RF-01 · RN-18 · Spec §5.1).
// Funciones puras sobre arreglos: no modifican la entrada, devuelven un arreglo del mismo largo y ponen `NaN` donde el
// indicador aún no tiene valor (el `na` de Pine). Semillas:
//   - EMA: α = 2/(n+1), sembrada con la SMA de las primeras n velas (primer valor en el índice n − 1).
//   - RMA de Wilder: α = 1/n, sembrada con la SMA (primer valor en n − 1). RSI y ATR la usan.
//   - RSI: la primera diferencia existe desde el índice 1, así que su primer valor está en el índice n.
//   - ATR: `tr[0] = high − low`; después, el máximo entre high − low, |high − cierre anterior| y |low − cierre anterior|.
//   - Bollinger: media = SMA; desviación poblacional (ddof = 0).

export interface Bandas {
  media: number[]
  superior: number[]
  inferior: number[]
}

function validarLargo(n: number): void {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`largo inválido: ${n} (debe ser un entero ≥ 1)`)
}

function vacio(largo: number): number[] {
  return new Array<number>(largo).fill(Number.NaN)
}

/** Media de `valores[desde .. desde + n − 1]`. */
function mediaVentana(valores: readonly number[], desde: number, n: number): number {
  let suma = 0
  for (let j = desde; j < desde + n; j++) suma += valores[j] as number
  return suma / n
}

/** Media móvil simple (`ta.sma`): primer valor en el índice n − 1. */
export function sma(valores: readonly number[], n: number): number[] {
  validarLargo(n)
  const out = vacio(valores.length)
  for (let i = n - 1; i < valores.length; i++) out[i] = mediaVentana(valores, i - n + 1, n)
  return out
}

/** Media exponencial con factor `alfa`, sembrada con la SMA de las primeras n posiciones desde `inicio`. */
function suavizado(valores: readonly number[], n: number, alfa: number, inicio: number): number[] {
  const out = vacio(valores.length)
  const semilla = inicio + n - 1
  if (semilla >= valores.length) return out
  let previo = mediaVentana(valores, inicio, n)
  out[semilla] = previo
  for (let i = semilla + 1; i < valores.length; i++) {
    previo = alfa * (valores[i] as number) + (1 - alfa) * previo
    out[i] = previo
  }
  return out
}

/** Media exponencial (`ta.ema`): α = 2/(n+1), semilla SMA (RN-18). */
export function ema(valores: readonly number[], n: number): number[] {
  validarLargo(n)
  return suavizado(valores, n, 2 / (n + 1), 0)
}

/** Media móvil de Wilder (`ta.rma`): α = 1/n, semilla SMA (RN-18). */
export function rma(valores: readonly number[], n: number): number[] {
  validarLargo(n)
  return suavizado(valores, n, 1 / n, 0)
}

/** Índice de fuerza relativa (`ta.rsi`): RMA de Wilder de subidas y bajadas; primer valor en el índice n. */
export function rsi(cierres: readonly number[], n: number): number[] {
  validarLargo(n)
  const largo = cierres.length
  const subidas = vacio(largo)
  const bajadas = vacio(largo)
  for (let i = 1; i < largo; i++) {
    const d = (cierres[i] as number) - (cierres[i - 1] as number)
    subidas[i] = Math.max(d, 0)
    bajadas[i] = Math.max(-d, 0)
  }
  const up = suavizado(subidas, n, 1 / n, 1)
  const down = suavizado(bajadas, n, 1 / n, 1)
  const out = vacio(largo)
  for (let i = n; i < largo; i++) {
    const u = up[i] as number
    const dn = down[i] as number
    out[i] = dn === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / dn)
  }
  return out
}

/** Rango verdadero promedio (`ta.atr`): RMA de Wilder del rango verdadero, con `tr[0] = high − low`. */
export function atr(altos: readonly number[], bajos: readonly number[], cierres: readonly number[], n: number): number[] {
  validarLargo(n)
  const largo = cierres.length
  if (altos.length !== largo || bajos.length !== largo)
    throw new RangeError('altos, bajos y cierres deben tener el mismo largo')
  const tr = vacio(largo)
  for (let i = 0; i < largo; i++) {
    const h = altos[i] as number
    const l = bajos[i] as number
    if (i === 0) tr[i] = h - l
    else {
      const c = cierres[i - 1] as number
      tr[i] = Math.max(h - l, Math.abs(h - c), Math.abs(l - c))
    }
  }
  return suavizado(tr, n, 1 / n, 0)
}

/** Bandas de Bollinger (`ta.bb`): SMA ± `mult` desviaciones poblacionales. */
export function bollinger(cierres: readonly number[], n: number, mult: number): Bandas {
  validarLargo(n)
  const largo = cierres.length
  const media = sma(cierres, n)
  const superior = vacio(largo)
  const inferior = vacio(largo)
  for (let i = n - 1; i < largo; i++) {
    const m = media[i] as number
    let suma = 0
    for (let j = i - n + 1; j <= i; j++) {
      const d = (cierres[j] as number) - m
      suma += d * d
    }
    const desvio = Math.sqrt(suma / n)
    superior[i] = m + mult * desvio
    inferior[i] = m - mult * desvio
  }
  return { media, superior, inferior }
}
