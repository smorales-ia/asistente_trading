// Lector de las páginas del Fed (RF-04 · Spec §7.1): el calendario vigente (`fomccalendars.htm`, paneles «AAAA FOMC
// Meetings» con `.fomc-meeting__month` y `.fomc-meeting__date`) y los históricos por año (`fomchistoricalAAAA.htm`,
// títulos «Mes d1-d2 Meeting - AAAA», con «(unscheduled)» en las no programadas). Una fila por reunión, con el último
// día (el del comunicado, RF-04 S5); las no programadas también entran. Una «notation vote» no es una reunión.

export interface FilaEvento {
  date_utc: string
  event: string
  source_url: string
}

const MESES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

export const sinEtiquetas = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

/** Número de mes (1–12) de un nombre en inglés, completo o abreviado; `null` si no lo es. */
export function numeroMes(nombre: string): number | null {
  const i = MESES.indexOf(nombre.trim().slice(0, 3).toLowerCase())
  return i < 0 ? null : i + 1
}

/** `AAAA-MM-DD` si la fecha existe; si no, `null`. */
export function fechaIso(anio: number, mes: number, dia: number): string | null {
  const d = new Date(Date.UTC(anio, mes - 1, dia))
  if (d.getUTCFullYear() !== anio || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null
  return d.toISOString().slice(0, 10)
}

const evento = (texto: string): string => (/unscheduled/i.test(texto) ? 'FOMC (no programada)' : 'FOMC')

function delCalendario(html: string, url: string): FilaEvento[] {
  const filas: FilaEvento[] = []
  const anios = [...html.matchAll(/(\d{4})\s+FOMC\s+Meetings/g)]
  anios.forEach((a, i) => {
    const anio = Number(a[1])
    const tramo = html.slice(a.index, anios[i + 1]?.index ?? html.length)
    const reuniones = tramo.matchAll(
      /class="[^"]*fomc-meeting__month[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<div[^>]*class="[^"]*fomc-meeting__date[^"]*"[^>]*>([\s\S]*?)<\/div>/g,
    )
    for (const r of reuniones) {
      const meses = sinEtiquetas(r[1] ?? '').split('/')
      const dias = sinEtiquetas(r[2] ?? '')
      if (/notation vote/i.test(dias)) continue
      const m = /(\d{1,2})(?:\s*-\s*(\d{1,2}))?/.exec(dias)
      if (!m) continue
      // «April/May 30-1»: el último día es del segundo mes solo si el tramo da la vuelta al mes
      const cruza = m[2] !== undefined && Number(m[2]) < Number(m[1])
      const mes = numeroMes((cruza ? meses[meses.length - 1] : meses[0]) ?? '')
      if (mes === null) continue
      const fecha = fechaIso(anio, mes, Number(m[2] ?? m[1]))
      if (fecha) filas.push({ date_utc: fecha, event: evento(dias), source_url: url })
    }
  })
  return filas
}

const TITULO_HISTORICO =
  /^([A-Za-z]+)(?:\/([A-Za-z]+))?\.?\s+(\d{1,2})(?:\s*-\s*(?:([A-Za-z]+)\.?\s+)?(\d{1,2}))?\s+Meeting\b(.*?)-\s*(\d{4})$/

function delHistorico(html: string, url: string): FilaEvento[] {
  const filas: FilaEvento[] = []
  for (const h of html.matchAll(/<h5[^>]*>([\s\S]*?)<\/h5>/g)) {
    const texto = sinEtiquetas(h[1] ?? '')
    const m = TITULO_HISTORICO.exec(texto)
    if (!m) continue
    const cruza = m[5] !== undefined && Number(m[5]) < Number(m[3])
    const mes = numeroMes(m[4] ?? (cruza ? m[2] : undefined) ?? m[1] ?? '')
    if (mes === null) continue
    const fecha = fechaIso(Number(m[7]), mes, Number(m[5] ?? m[3]))
    if (fecha) filas.push({ date_utc: fecha, event: evento(texto), source_url: url })
  }
  return filas
}

/** Reuniones del FOMC de una página del Fed (calendario vigente o histórico de un año), en orden de fecha. */
export function leerFed(html: string, url: string): FilaEvento[] {
  const filas = [...delCalendario(html, url), ...delHistorico(html, url)]
  const vistas = new Set<string>()
  return filas
    .filter((f) => (vistas.has(f.date_utc) ? false : (vistas.add(f.date_utc), true)))
    .sort((a, b) => (a.date_utc < b.date_utc ? -1 : a.date_utc > b.date_utc ? 1 : 0))
}
