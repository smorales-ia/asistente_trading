// Formato de números y fechas de la consola (RF-15 S14 · RF-16 S13 · RF-17 S5 · RNF-07): una sola implementación
// para todas las pantallas. Números con `Intl.NumberFormat('es-CL')`; un valor que falta se muestra «—». La base
// guarda todo en UTC; en pantalla, la hora de Chile (America/Santiago, con su cambio de horario).
import { numero as numeroPlantilla } from '../../../scripts/n8n/plantillas'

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

const horaNuevaYork = new Intl.DateTimeFormat('es-CL', {
  timeZone: 'America/New_York',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Hora del símbolo (Nueva York, con su horario de verano) de un instante UTC: «17:00» (RNF-07). Sin fecha válida, «—». */
export function horaDeNuevaYork(iso: string | null | undefined): string {
  if (typeof iso !== 'string' || iso === '') return SIN_DATO
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return SIN_DATO
  const partes: Record<string, string> = {}
  for (const p of horaNuevaYork.formatToParts(fecha)) partes[p.type] = p.value
  return `${partes['hour']}:${partes['minute']}`
}

/** Un dato que es solo fecha (`AAAA-MM-DD`) como «DD-MM-AAAA», sin pasar por zona horaria (RNF-07). Si no, «—». */
export function fechaSola(valor: string | null | undefined): string {
  const m = typeof valor === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor) : null
  return m ? `${m[3]}-${m[2]}-${m[1]}` : SIN_DATO
}

/** Decimales con que está escrito un número (4088.5 → 1, 4021 → 0, 1.105 → 3). */
export function decimalesDe(n: number): number {
  const s = String(n)
  if (s.includes('e-')) return Number(s.split('e-')[1] ?? 0)
  const punto = s.indexOf('.')
  return punto === -1 ? 0 : s.length - punto - 1
}

/** Decimales de los precios de una señal: los del más largo, entre 1 y 5. Es la segunda copia de la regla de la línea 2
 *  del 🟢 (`plantillaSenal`, que no la exporta); la prueba RF-32 · C3 de la tarjeta exige el mismo resultado (Spec §4.6
 *  RF-32 P3). */
export function decimalesPrecio(precios: readonly (number | null | undefined)[]): number {
  const escritos = precios.filter(esNumero).map(decimalesDe)
  return Math.min(5, Math.max(1, ...escritos))
}

/** Precio con `decimales` fijos: «4.021,0». Sin número, «—». Un solo formato de precios (Spec §4.6 RF-32 P3): es
 *  `numero()` de las plantillas del correo, no otra fórmula. */
export function precio(n: number | null | undefined, decimales: number): string {
  if (!esNumero(n)) return SIN_DATO
  return numeroPlantilla(n, decimales)
}
