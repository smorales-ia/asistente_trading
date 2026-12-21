// Lector de las páginas del Fed (RF-04 · Spec §7.1): el calendario vigente (`fomccalendars.htm`, paneles «AAAA FOMC
// Meetings» con `.fomc-meeting__month` y `.fomc-meeting__date`) y los históricos por año (`fomchistoricalAAAA.htm`,
// títulos «Mes d1-d2 Meeting - AAAA», con «(unscheduled)» en las no programadas). Una fila por reunión, con el último
// día (el del comunicado, RF-04 S5); las no programadas también entran. Una «notation vote» no es una reunión.
//
// El título del histórico se lee con la manga ancha a propósito (18-dic-2026, corrida 50346043229, que murió con
// «fomc.csv: faltan filas en los años 2020 (7 de 8)»): el Fed no titula igual una reunión ordinaria que una acción de
// emergencia, y lo que el lector no reconoce desaparece sin dejar rastro. Por eso ahora entran también «Conference
// Call» y «Videoconference Meeting», cualquier palabra entre el día y la palabra que nombra la reunión, el guion largo
// («–», «—») como separador del año, el orden «Mes d, AAAA» y los encabezados `<h3>` y `<h4>`, no solo `<h5>`.
// `titulosNoReconocidos` devuelve los encabezados que quedaron fuera: un año corto se diagnostica leyendo el log, sin
// tener que volver a bajar la página (desde la nube de la fábrica no se alcanza el Fed).
//
// Los tres títulos que faltaban (21-dic-2026, corrida desde el PC, «2020 (7 de 8)») resultaron ser «March 2
// (unscheduled) Meeting - 2020», «March 15 (unscheduled) Meeting - 2020» y «March 17-18 (cancelled) Meeting - 2020»:
// el paréntesis va ANTES de la palabra «Meeting», no después, que era la forma que se había supuesto. Con eso:
//   · Una reunión no programada (de emergencia) entra: ocurrió y movió el mercado, que es lo que el veto RN-13 evita.
//   · Una reunión **cancelada** NO entra (supuesto de esta sesión, RF-04 pide «todas las reuniones» y una que no se
//     hizo no es una reunión): vetar el 2020-03-18 sacaría del backtest un día operable en el que el Fed no dijo nada.
//     No desaparece en silencio: `titulosCancelados` la nombra en el log. Sergio corrige en la revisión si prefiere
//     que el día igual quede vetado.
// Con 2020 queda en 9 filas (7 programadas que se hicieron + 2 de emergencia), sobre el mínimo de 8 por año.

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

/**
 * Etiqueta de la fila. «unscheduled» solo cuenta si califica a ESTA reunión (va en un paréntesis o al final del
 * título): el histórico de 2020 titula la reunión cancelada de marzo nombrando a la que la reemplazó («canceled;
 * replaced by the March 15 unscheduled meeting»), y con una búsqueda en todo el texto esa fila salía «no programada».
 */
const evento = (texto: string): string => {
  // Un paréntesis califica al título lo mismo antes que después de la palabra «Meeting»: el Fed escribe «March 2
  // (unscheduled) Meeting» y también «January 22 Meeting (unscheduled)». Fuera del paréntesis solo vale lo que viene
  // después, porque «replaced by the March 15 unscheduled meeting» habla de OTRA reunión.
  const sufijo = texto.replace(/^.*?\b(?:meeting|conference call)\b/i, '')
  const enParentesis = /\([^)]*\bunscheduled\b[^)]*\)/i.test(texto)
  return enParentesis || /\bunscheduled\b/i.test(sufijo) ? 'FOMC (no programada)' : 'FOMC'
}

/**
 * `true` si el título dice que ESTA reunión no se hizo: «March 17-18 (cancelled) Meeting - 2020» o «March 17-18
 * Meeting (canceled; replaced by the March 15 unscheduled meeting) - 2020». No da fila: el veto de RN-13 tapa días en
 * que el Fed habla, y ese día no habló. El paréntesis califica al título; «unscheduled» suelto en el texto no.
 */
export const cancelada = (texto: string): boolean =>
  /\([^)]*\bcancel(?:l)?ed\b[^)]*\)/i.test(texto) ||
  /\bcancel(?:l)?ed\b/i.test(texto.replace(/^.*?\b(?:meeting|conference call)\b/i, ''))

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
      if (/notation vote/i.test(dias) || cancelada(dias)) continue
      // «29 - November 1»: el segundo mes puede venir escrito dentro del div de la fecha, no solo como «April/May»
      const m = /(\d{1,2})(?:\s*[-–—]\s*(?:([A-Za-z]+)\.?\s+)?(\d{1,2}))?/.exec(dias)
      if (!m) continue
      // «April/May 30-1»: el último día es del segundo mes solo si el tramo da la vuelta al mes
      const cruza = m[3] !== undefined && Number(m[3]) < Number(m[1])
      const mes = numeroMes(m[2] ?? (cruza ? meses[meses.length - 1] : meses[0]) ?? '')
      if (mes === null) continue
      const fecha = fechaIso(anio, mes, Number(m[3] ?? m[1]))
      if (fecha) filas.push({ date_utc: fecha, event: evento(dias), source_url: url })
    }
  })
  return filas
}

/** Cómo el Fed nombra una reunión en el título de su histórico: ordinaria, por videoconferencia o llamada. */
const REUNION = '(?:(?:\\([^)]*\\)|[A-Za-z]+)\\s+)*?(?:Meeting|Conference\\s+Call)'
/** «Mes[/Mes] d1[-[Mes] d2] [Palabras] Meeting|Conference Call [(lo que sea)] - AAAA» (el guion puede ser largo). */
const TITULO_HISTORICO = new RegExp(
  `^([A-Za-z]+)(?:/([A-Za-z]+))?\\.?\\s+(\\d{1,2})(?:\\s*[-–—]\\s*(?:([A-Za-z]+)\\.?\\s+)?(\\d{1,2}))?(?:,\\s*\\d{4})?\\s+${REUNION}\\b(.*?)[-–—]\\s*(\\d{4})$`,
)
/** El mismo título con el año adelante: «Conference Call - March 15, 2020». */
const TITULO_CON_ANIO_AL_FINAL = new RegExp(`^${REUNION}\\b[^A-Za-z0-9]*([A-Za-z]+)\\.?\\s+(\\d{1,2}),?\\s*(\\d{4})\\s*(\\(.*\\))?$`)
/** Encabezados donde el Fed pone esos títulos. Antes solo se miraba `<h5>`: un cambio de plantilla dejaba el año en 0. */
const ENCABEZADOS = /<h([345])[^>]*>([\s\S]*?)<\/h\1>/g

/** Una fila a partir de un título de encabezado del histórico; `null` si ese título no nombra una reunión. */
function deTitulo(texto: string, url: string): FilaEvento | null {
  if (/notation vote/i.test(texto) || cancelada(texto)) return null
  const m = TITULO_HISTORICO.exec(texto)
  if (m) {
    const cruza = m[5] !== undefined && Number(m[5]) < Number(m[3])
    const mes = numeroMes(m[4] ?? (cruza ? m[2] : undefined) ?? m[1] ?? '')
    if (mes === null) return null
    const fecha = fechaIso(Number(m[7]), mes, Number(m[5] ?? m[3]))
    return fecha === null ? null : { date_utc: fecha, event: evento(texto), source_url: url }
  }
  const c = TITULO_CON_ANIO_AL_FINAL.exec(texto)
  if (!c) return null
  const mes = numeroMes(c[1] ?? '')
  if (mes === null) return null
  const fecha = fechaIso(Number(c[3]), mes, Number(c[2]))
  return fecha === null ? null : { date_utc: fecha, event: evento(texto), source_url: url }
}

function delHistorico(html: string, url: string): FilaEvento[] {
  const filas: FilaEvento[] = []
  for (const h of html.matchAll(ENCABEZADOS)) {
    const fila = deTitulo(sinEtiquetas(h[2] ?? ''), url)
    if (fila) filas.push(fila)
  }
  return filas
}

/**
 * Encabezados de una página del Fed que el lector NO entendió, sin los que claramente no son reuniones. Va al log
 * cuando un año queda corto: es la única forma de ver qué trae la página desde donde no se la puede volver a bajar.
 */
export function titulosNoReconocidos(html: string): string[] {
  const fuera: string[] = []
  for (const h of html.matchAll(ENCABEZADOS)) {
    const texto = sinEtiquetas(h[2] ?? '')
    if (texto === '' || /notation vote/i.test(texto) || cancelada(texto)) continue
    if (!/\b(?:meeting|conference call|videoconference)\b/i.test(texto)) continue
    if (deTitulo(texto, '') === null) fuera.push(texto)
  }
  return [...new Set(fuera)]
}

/**
 * Las reuniones que la página marca como canceladas. El lector sí las entiende y a propósito no les da fila; van al
 * log para que un año corto se explique sin volver a bajar la página.
 */
export function titulosCancelados(html: string): string[] {
  const fuera: string[] = []
  for (const h of html.matchAll(ENCABEZADOS)) {
    const texto = sinEtiquetas(h[2] ?? '')
    if (texto !== '' && cancelada(texto)) fuera.push(texto)
  }
  return [...new Set(fuera)]
}

/** Reuniones del FOMC de una página del Fed (calendario vigente o histórico de un año), en orden de fecha. */
export function leerFed(html: string, url: string): FilaEvento[] {
  const filas = [...delCalendario(html, url), ...delHistorico(html, url)]
  const vistas = new Set<string>()
  return filas
    .filter((f) => (vistas.has(f.date_utc) ? false : (vistas.add(f.date_utc), true)))
    .sort((a, b) => (a.date_utc < b.date_utc ? -1 : a.date_utc > b.date_utc ? 1 : 0))
}
