export const ZONA_CHILE = 'America/Santiago'
export const ZONA_NY = 'America/New_York'

export const MENSAJE_ERROR_RED = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'

const MENOS = '\u2212'

export function formatoNumero(
  valor: number,
  decimales = 1,
  { signo = false }: { signo?: boolean } = {},
): string {
  const redondeado = Math.abs(valor).toFixed(decimales)
  const esCero = Number(redondeado) === 0
  const [entero, fraccion] = redondeado.split('.')
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const cuerpo = fraccion ? `${conMiles},${fraccion}` : conMiles
  if (esCero) return cuerpo
  if (valor < 0) return `${MENOS}${cuerpo}`
  return signo ? `+${cuerpo}` : cuerpo
}

export function formatoPct(valor: number, decimales = 1, opciones?: { signo?: boolean }) {
  return `${formatoNumero(valor, decimales, opciones)} %`
}

export function formatoR(valor: number, decimales = 1) {
  return `${formatoNumero(valor, decimales, { signo: true })}R`
}

export function decimalesDePrecio(precio: number) {
  if (precio < 10) return 4
  return 1
}

/** Acepta "4.090,5", "4090,5" o "4090.5". */
export function parsearNumeroChileno(texto: string): number {
  const limpio = texto.trim().replace(/\s/g, '')
  if (!limpio) return Number.NaN
  const normalizado = limpio.includes(',')
    ? limpio.replace(/\./g, '').replace(',', '.')
    : limpio
  return Number(normalizado)
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']

function partes(fecha: Date, zona: string) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: zona,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  })
  const p = Object.fromEntries(fmt.formatToParts(fecha).map((x) => [x.type, x.value]))
  return {
    anio: Number(p.year),
    mes: Number(p.month),
    dia: Number(p.day),
    hora: Number(p.hour),
    minuto: Number(p.minute),
  }
}

export function formatoFecha(fecha: Date | string, zona = ZONA_CHILE) {
  const p = partes(new Date(fecha), zona)
  return `${p.dia} ${MESES[p.mes - 1]} ${p.anio}`
}

export function formatoHora(fecha: Date | string, zona = ZONA_CHILE) {
  const p = partes(new Date(fecha), zona)
  return `${String(p.hora).padStart(2, '0')}:${String(p.minuto).padStart(2, '0')}`
}

/** "19:00 (17:00 NY)" para cierres de mercado. */
export function formatoHoraCierre(fecha: Date | string) {
  return `${formatoHora(fecha, ZONA_CHILE)} (${formatoHora(fecha, ZONA_NY)} NY)`
}

export function minutosDelDia(fecha: Date, zona: string) {
  const p = partes(fecha, zona)
  return p.hora * 60 + p.minuto
}

export function formatoDuracion(minutos: number) {
  const total = Math.max(0, Math.round(minutos))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

/** El mercado diario cierra a las 17:00 NY (19:00 Chile en horario de verano). */
export function proximoCierre(ahora: Date) {
  const minutosNy = minutosDelDia(ahora, ZONA_NY)
  let faltan = 17 * 60 - minutosNy
  if (faltan <= 0) faltan += 24 * 60
  const base = new Date(ahora)
  base.setSeconds(0, 0)
  return { fecha: new Date(base.getTime() + faltan * 60_000), minutos: faltan }
}

export const VENTANA_INICIO = 21 * 60 + 5
export const VENTANA_FIN = 21 * 60 + 40

export function estadoVentana(ahora: Date) {
  const min = minutosDelDia(ahora, ZONA_CHILE)
  if (min >= VENTANA_INICIO && min < VENTANA_FIN) {
    return { abierta: true as const, minutos: VENTANA_FIN - min }
  }
  const faltan = (VENTANA_INICIO - min + 24 * 60) % (24 * 60)
  return { abierta: false as const, minutos: faltan }
}

export function esperar(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}
