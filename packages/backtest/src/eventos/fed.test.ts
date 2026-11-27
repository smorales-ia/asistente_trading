import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { leerFed } from './fed.ts'

// RF-04 · C15.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   leerFed(html: string, url: string): { date_utc: string; event: string; source_url: string }[]
//   (una fila por reunión; date_utc = último día de la reunión; source_url = la `url` recibida)
// Las páginas se arman aquí con la estructura publicada del Fed (fechas inventadas); los fixtures de
// `src/datos/__fixtures__/eventos/` los escribe quien construye, imitando esa misma estructura.
const URL_CALENDARIO = 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'
const URL_2008 = 'https://www.federalreserve.gov/monetarypolicy/fomchistorical2008.htm'

const reunion = (mes: string, dias: string): string =>
  `<div class="row fomc-meeting"><div class="fomc-meeting__month col-xs-5 col-sm-3 col-md-2"><strong>${mes}</strong></div>` +
  `<div class="fomc-meeting__date col-xs-4 col-sm-9 col-md-10 font-weight-bold">${dias}</div></div>`
const panel = (anio: number, reuniones: string): string =>
  `<div class="panel panel-default"><div class="panel-heading"><h4><a id="${anio}">${anio} FOMC Meetings</a></h4></div>${reuniones}</div>`

const CALENDARIO =
  `<html><body>` +
  panel(2025, reunion('January', '28-29') + reunion('March', '18-19') + reunion('May', '6-7*')) +
  panel(2024, reunion('January', '30-31') + reunion('March', '19-20*') + reunion('April/May', '30-1')) +
  `</body></html>`

const historica = (titulo: string): string =>
  `<div class="panel panel-default"><div class="panel-heading"><h5 class="panel-heading panel-heading--shaded">${titulo}</h5></div>` +
  `<div class="panel-body"><a href="/monetarypolicy/fomcminutes.htm">Minutes</a></div></div>`
const HISTORICA_2008 =
  `<html><body>` +
  historica('January 22 Meeting (unscheduled) - 2008') +
  historica('January 29-30 Meeting - 2008') +
  historica('March 18 Meeting - 2008') +
  historica('April 29-30 Meeting - 2008') +
  `</body></html>`

const fechas = (filas: { date_utc: string }[]): string[] => filas.map((f) => f.date_utc).sort()

describe('fed · lector de páginas', () => {
  it('C15 · reuniones del Fed con las no programadas', () => {
    const cal = leerFed(CALENDARIO, URL_CALENDARIO)
    expect(fechas(cal)).toEqual(['2024-01-31', '2024-03-20', '2024-05-01', '2025-01-29', '2025-03-19', '2025-05-07'])
    const hist = leerFed(HISTORICA_2008, URL_2008)
    // incluye la reunión no programada del 22 de enero
    expect(fechas(hist)).toEqual(['2008-01-22', '2008-01-30', '2008-03-18', '2008-04-30'])

    for (const fila of [...cal, ...hist]) {
      expect(fila.date_utc).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(fila.event.trim()).not.toBe('')
      expect(fila.source_url.startsWith('https://www.federalreserve.gov/')).toBe(true)
    }
    expect(cal.every((f) => f.source_url === URL_CALENDARIO)).toBe(true)
    expect(hist.every((f) => f.source_url === URL_2008)).toBe(true)
  })

  it('C15 · los fixtures de página del repo los lee el mismo lector', () => {
    const carpeta = join(dirname(fileURLToPath(import.meta.url)), '..', 'datos', '__fixtures__', 'eventos')
    const cal = leerFed(readFileSync(join(carpeta, 'fomccalendars.htm'), 'utf8'), URL_CALENDARIO)
    const hist = leerFed(readFileSync(join(carpeta, 'fomchistorical2008.htm'), 'utf8'), URL_2008)
    expect(cal.length).toBeGreaterThanOrEqual(1)
    expect(hist.length).toBeGreaterThanOrEqual(2)
    expect(hist.every((f) => f.date_utc.startsWith('2008-'))).toBe(true)
    for (const fila of [...cal, ...hist]) expect(fila.date_utc).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
