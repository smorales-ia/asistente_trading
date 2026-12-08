// CSV canónico de Spec §7.5 (RF-03 S8): UTF-8, coma, punto decimal, ISO-8601 UTC, una fila por línea y salto final.
// Velas: `ts_utc,open,high,low,close,volume` (ts_utc = apertura de la vela). Series (FRED): `date_utc,value`.

export const ENCABEZADO_VELAS = 'ts_utc,open,high,low,close,volume'
export const ENCABEZADO_SERIE = 'date_utc,value'

export interface Vela {
  ts_utc: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface Dato {
  date_utc: string
  /** `null` = día sin dato (se guarda con la celda vacía). */
  value: number | null
}

/** Instante en ISO-8601 UTC sin milisegundos cuando son cero (`2024-01-01T00:00:00Z`). */
export function isoUtc(ms: number): string {
  return new Date(ms).toISOString().replace('.000Z', 'Z')
}

/** Número con punto decimal y sin notación exponencial. */
export function numero(n: number): string {
  if (!Number.isFinite(n)) throw new Error(`número no finito: ${n}`)
  const s = String(n)
  if (!/e/i.test(s)) return s
  return n.toFixed(20).replace(/0+$/, '').replace(/\.$/, '')
}

export function escribirVelas(velas: readonly Vela[]): string {
  const filas = velas.map((v) =>
    [v.ts_utc, numero(v.open), numero(v.high), numero(v.low), numero(v.close), numero(v.volume)].join(','),
  )
  return [ENCABEZADO_VELAS, ...filas].join('\n') + '\n'
}

export function escribirSerie(datos: readonly Dato[]): string {
  const filas = datos.map((d) => `${d.date_utc},${d.value === null ? '' : numero(d.value)}`)
  return [ENCABEZADO_SERIE, ...filas].join('\n') + '\n'
}

const lineas = (texto: string): string[] => texto.split('\n').map((l) => l.replace(/\r$/, '')).filter((l) => l !== '')

/** Lee un CSV de velas canónico. `nombre` va en el mensaje de error. */
export function leerVelas(texto: string, nombre: string): Vela[] {
  const [encabezado, ...filas] = lineas(texto)
  if (encabezado !== ENCABEZADO_VELAS) throw new Error(`${nombre}: encabezado distinto de «${ENCABEZADO_VELAS}»`)
  return filas.map((fila, i) => {
    const c = fila.split(',')
    const nums = c.slice(1).map(Number)
    if (c.length !== 6 || nums.some((x) => !Number.isFinite(x)))
      throw new Error(`${nombre}: fila ${i + 2} mal formada`)
    const [open, high, low, close, volume] = nums as [number, number, number, number, number]
    return { ts_utc: c[0] as string, open, high, low, close, volume }
  })
}

/** Lee un CSV de serie canónico (`date_utc,value`). */
export function leerSerie(texto: string, nombre: string): Dato[] {
  const [encabezado, ...filas] = lineas(texto)
  if (encabezado !== ENCABEZADO_SERIE) throw new Error(`${nombre}: encabezado distinto de «${ENCABEZADO_SERIE}»`)
  return filas.map((fila, i) => {
    const c = fila.split(',')
    const valor = c[1] === '' ? null : Number(c[1])
    if (c.length !== 2 || (valor !== null && !Number.isFinite(valor))) throw new Error(`${nombre}: fila ${i + 2} mal formada`)
    return { date_utc: c[0] as string, value: valor }
  })
}
