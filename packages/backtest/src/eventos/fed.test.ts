import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { leerFed, titulosCancelados, titulosNoReconocidos } from './fed.ts'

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

// Formas de título que el Fed usa de verdad y que el lector perdía en silencio (corrida 50346043229: «2020 (7 de 8)»).
// Lo que se pierde no deja rastro en el CSV, así que cada forma tiene su caso y, al final, su gemelo: el título que
// NO es una reunión sigue afuera.
describe('fed · formas del título del histórico (RF-04 S5)', () => {
  const URL_2020 = 'https://www.federalreserve.gov/monetarypolicy/fomchistorical2020.htm'
  const una = (titulo: string, nivel = 5): string => `<div class="panel"><div class="panel-heading"><h${nivel}>${titulo}</h${nivel}></div></div>`
  const leer = (titulo: string, nivel = 5) => leerFed(`<html><body>${una(titulo, nivel)}</body></html>`, URL_2020)

  it.each([
    ['January 28-29 Meeting - 2020', '2020-01-29', 'FOMC'],
    ['March 15 Meeting (unscheduled) - 2020', '2020-03-15', 'FOMC (no programada)'],
    // una acción de emergencia no se titula «Meeting»
    ['Conference Call - March 15, 2020', '2020-03-15', 'FOMC'],
    ['March 15 Conference Call (unscheduled) - 2020', '2020-03-15', 'FOMC (no programada)'],
    ['March 15 Videoconference Meeting - 2020', '2020-03-15', 'FOMC'],
    // el Fed escribe el guion largo en algunas páginas
    ['April 28-29 Meeting – 2020', '2020-04-29', 'FOMC'],
    ['June 9-10 Meeting — 2020', '2020-06-10', 'FOMC'],

    // los tres títulos reales que faltaban en 2020: el paréntesis va ANTES de «Meeting», no después
    ['March 2 (unscheduled) Meeting - 2020', '2020-03-02', 'FOMC (no programada)'],
    ['March 15 (unscheduled) Meeting - 2020', '2020-03-15', 'FOMC (no programada)'],
    ['March 15 (unscheduled) Conference Call - 2020', '2020-03-15', 'FOMC (no programada)'],

    ['October 29 - November 1 Meeting - 2020', '2020-11-01', 'FOMC'],
    ['Sept. 15-16 Meeting - 2020', '2020-09-16', 'FOMC'],
  ])('entiende «%s»', (titulo, fecha, etiqueta) => {
    const filas = leer(titulo)
    expect(filas.map((f) => f.date_utc)).toEqual([fecha])
    expect(filas[0]?.event).toBe(etiqueta)
    expect(filas[0]?.source_url).toBe(URL_2020)
    expect(titulosNoReconocidos(`<html><body>${una(titulo)}</body></html>`)).toEqual([])
  })

  it.each([3, 4, 5])('lee el título en un <h%i>, no solo en <h5>', (nivel) => {
    expect(leer('July 28-29 Meeting - 2020', nivel).map((f) => f.date_utc)).toEqual(['2020-07-29'])
  })

  it.each(['Notation Vote - 2020', 'March 23 Notation Vote - 2020', 'Minutes of the Federal Open Market Committee', '2020 FOMC Materials'])(
    'deja afuera «%s», que no es una reunión',
    (titulo) => {
      expect(leer(titulo)).toEqual([])
    },
  )

  it('un título que no se entiende se puede ver en el log en vez de desaparecer', () => {
    const html = `<html><body>${una('March 15 Meeting - 2020')}${una('Unscheduled Meeting - March 15 - 2020')}${una('Notation Vote - 2020')}</body></html>`
    expect(leerFed(html, URL_2020).map((f) => f.date_utc)).toEqual(['2020-03-15'])
    // el que no se entendió sale nombrado; el que no es reunión no ensucia la lista
    expect(titulosNoReconocidos(html)).toEqual(['Unscheduled Meeting - March 15 - 2020'])
  })

  // Una reunión cancelada se entiende y a propósito NO da fila: vetar ese día sacaría del backtest un día operable en
  // el que el Fed no dijo nada (supuesto de RF-04, 21-dic-2026). Pero queda nombrada en el log, no desaparece.
  it.each([
    'March 17-18 (cancelled) Meeting - 2020',
    'March 17-18 (canceled) Meeting - 2020',
    'March 17-18 Meeting (canceled; replaced by the March 15 unscheduled meeting) - 2020',
  ])('no da fila por «%s», la reunión que no se hizo', (titulo) => {
    const html = `<html><body>${una(titulo)}</body></html>`
    expect(leerFed(html, URL_2020)).toEqual([])
    // ni se le echa la culpa al lector: no es un título que no entendió
    expect(titulosNoReconocidos(html)).toEqual([])
    expect(titulosCancelados(html)).toEqual([titulo])
  })

  it('los tres títulos de marzo de 2020 juntos dejan las dos de emergencia y ninguna cancelada', () => {
    const html =
      `<html><body>` +
      una('March 2 (unscheduled) Meeting - 2020') +
      una('March 15 (unscheduled) Meeting - 2020') +
      una('March 17-18 (cancelled) Meeting - 2020') +
      `</body></html>`
    expect(fechas(leerFed(html, URL_2020))).toEqual(['2020-03-02', '2020-03-15'])
    expect(titulosNoReconocidos(html)).toEqual([])
  })

  it('el calendario vigente también entiende el mes escrito en la fecha', () => {
    const html = `<html><body>${panel(2020, reunion('October', '29 - November 1') + reunion('March', '15 (unscheduled)') + reunion('March', '17-18 (cancelled)'))}</body></html>`
    const filas = leerFed(html, URL_CALENDARIO)
    expect(fechas(filas)).toEqual(['2020-03-15', '2020-11-01'])
    expect(filas.find((f) => f.date_utc === '2020-03-15')?.event).toBe('FOMC (no programada)')
  })
})
