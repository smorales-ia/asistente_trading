// Formato de números y fechas de la consola (RF-15 S14 · RF-16 S13 · RF-17 S5 · RNF-07): una sola implementación
// para todas las pantallas. Números con `Intl.NumberFormat('es-CL')`; un valor que falta se muestra «—». La base
// guarda todo en UTC; en pantalla, la hora de Chile (America/Santiago, con su cambio de horario).

export const SIN_DATO = '—'

const hastaDos = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 })
const dosFijos = new Intl.NumberFormat('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const entero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 })

const esNumero = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/** Número con hasta 2 decimales, sin ceros de relleno («1,1», «30», «1.234»). */
export function numero(n: number | null | undefined): string {
  return esNumero(n) ? hastaDos.format(n) : SIN_DATO
}

/** Porcentaje (el número ya viene en %): «12,3 %». */
export function porcentaje(n: number | null | undefined): string {
  return esNumero(n) ? `${hastaDos.format(n)} %` : SIN_DATO
}

/** Número con 2 decimales fijos salvo los enteros («2,50», «3»): la matriz de combinaciones (RF-16 S13). */
export function numeroFijo(n: number | null | undefined): string {
  if (!esNumero(n)) return SIN_DATO
  return Number.isInteger(n) ? entero.format(n) : dosFijos.format(n)
}

/** Porcentaje con 2 decimales fijos salvo los enteros: «20,50 %». */
export function porcentajeFijo(n: number | null | undefined): string {
  return esNumero(n) ? `${numeroFijo(n)} %` : SIN_DATO
}

const fechaHoraChile = new Intl.DateTimeFormat('es-CL', {
  timeZone: 'America/Santiago',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Fecha y hora de Chile de un instante UTC: «27-11-2026 12:30». Sin fecha válida, «—». */
export function horaDeChile(iso: string | null | undefined): string {
  if (typeof iso !== 'string' || iso === '') return SIN_DATO
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return SIN_DATO
  const partes: Record<string, string> = {}
  for (const p of fechaHoraChile.formatToParts(fecha)) partes[p.type] = p.value
  return `${partes['day']}-${partes['month']}-${partes['year']} ${partes['hour']}:${partes['minute']}`
}
