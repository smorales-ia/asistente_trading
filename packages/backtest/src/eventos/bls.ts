// Lector de las páginas del BLS (RF-04 · Spec §7.1): CPI (`cpi.htm`) y «Employment Situation» = NFP (`empsit.htm`).
// Entiende las dos formas publicadas: el calendario (`table.release-list`, filas «Mes AAAA | Fecha | Hora», con la
// fecha como «Jan. 11, 2024» o «Sept. 11, 2024») y el archivo de publicaciones (enlaces
// `…/cpi_MMDDAAAA.htm` o `…/empsit_MMDDAAAA.htm`). Una fila por publicación, solo con la fecha (sin hora, RNF-07).
import { fechaIso, numeroMes, sinEtiquetas, type FilaEvento } from './fed.ts'

export type EventoBls = 'cpi' | 'nfp'

const NOMBRE: Record<EventoBls, string> = { cpi: 'CPI', nfp: 'NFP' }
/** Prefijo de los archivos de publicación del BLS. */
export const PREFIJO_BLS: Record<EventoBls, string> = { cpi: 'cpi', nfp: 'empsit' }

const FECHA = /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),\s*(\d{4})$/

function delCalendario(html: string): string[] {
  const fechas: string[] = []
  for (const tr of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    for (const celda of (tr[1] ?? '').matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)) {
      const m = FECHA.exec(sinEtiquetas(celda[1] ?? ''))
      const mes = m ? numeroMes(m[1] ?? '') : null
      if (!m || mes === null) continue
      const fecha = fechaIso(Number(m[3]), mes, Number(m[2]))
      if (fecha) fechas.push(fecha)
      break
    }
  }
  return fechas
}

function delArchivo(html: string, evento: EventoBls): string[] {
  const fechas: string[] = []
  const patron = new RegExp(`(?:^|[/"'])${PREFIJO_BLS[evento]}_(\\d{2})(\\d{2})(\\d{4})\\.(?:htm|pdf)`, 'g')
  for (const m of html.matchAll(patron)) {
    const fecha = fechaIso(Number(m[3]), Number(m[1]), Number(m[2]))
    if (fecha) fechas.push(fecha)
  }
  return fechas
}

/** Publicaciones de CPI o NFP de una página del BLS, en orden de fecha. */
export function leerBls(html: string, url: string, evento: EventoBls): FilaEvento[] {
  const fechas = [...new Set([...delCalendario(html), ...delArchivo(html, evento)])].sort()
  return fechas.map((date_utc) => ({ date_utc, event: NOMBRE[evento], source_url: url }))
}
