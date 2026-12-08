// Cierre de sesión en UTC por fecha (RF-04 · RN-19): `session_close_utc` de `instruments.yaml` trae la hora UTC del
// cierre por temporada (`invierno`, `verano`); «verano» es el horario de verano de Nueva York, porque el cierre es
// 17:00 NY (RF-04 S6). Si rige se decide con `Intl` y la zona `America/New_York` (reglas de antes y desde 2007), sin
// dependencias nuevas.

export interface SesionUtc {
  invierno: string
  verano: string
}

export const FORMA_HORA = /^([01]\d|2[0-3]):[0-5]\d$/

const offsetNy = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' })

/** ¿Rige el horario de verano de Nueva York la tarde de `fecha` (AAAA-MM-DD; 20:00 UTC, después del cambio de las 2:00)? */
export function veranoNuevaYork(fecha: string): boolean {
  const instante = new Date(`${fecha}T20:00:00Z`)
  if (Number.isNaN(instante.getTime())) throw new Error(`fecha inválida «${fecha}»`)
  const zona = offsetNy.formatToParts(instante).find((p) => p.type === 'timeZoneName')?.value ?? ''
  return zona === 'GMT-4'
}

/** Instante UTC (`AAAA-MM-DDTHH:MM:SSZ`) del cierre de la sesión de `fecha`. */
export function cierreSesionUtc(sesion: SesionUtc, fecha: string): string {
  const hora = veranoNuevaYork(fecha) ? sesion.verano : sesion.invierno
  if (typeof hora !== 'string' || !FORMA_HORA.test(hora)) throw new Error(`session_close_utc mal formado («${String(hora)}»)`)
  return `${fecha}T${hora}:00Z`
}
