import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { leerBls } from './bls.ts'

// RF-04 · C16.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   leerBls(html: string, url: string, evento: 'cpi' | 'nfp'): { date_utc: string; event: string; source_url: string }[]
//   (una fila por publicación; date_utc = AAAA-MM-DD sin hora)
// Las páginas se arman aquí con la estructura publicada del BLS (calendario de publicaciones; fechas inventadas).
const URL_CPI = 'https://www.bls.gov/schedule/news_release/cpi.htm'
const URL_EMPSIT = 'https://www.bls.gov/schedule/news_release/empsit.htm'

const fila = (referencia: string, fecha: string, hora: string): string =>
  `<tr><th scope="row">${referencia}</th><td>${fecha}</td><td>${hora}</td></tr>`
const tabla = (filas: string): string =>
  `<html><body><table class="release-list"><thead><tr><th>Reference Month</th><th>Release Date</th><th>Release Time</th></tr></thead><tbody>${filas}</tbody></table></body></html>`

const CPI = tabla(
  fila('December 2023', 'Jan. 11, 2024', '08:30 AM') +
    fila('January 2024', 'Feb. 13, 2024', '08:30 AM') +
    fila('August 2024', 'Sept. 11, 2024', '08:30 AM') +
    fila('October 2024', 'Nov. 13, 2024', '08:30 AM'),
)
const EMPSIT = tabla(
  fila('January 2024', 'Feb. 2, 2024', '08:30 AM') +
    fila('February 2024', 'Mar. 8, 2024', '08:30 AM') +
    fila('August 2024', 'Sept. 6, 2024', '08:30 AM'),
)
const fechas = (filas: { date_utc: string }[]): string[] => filas.map((f) => f.date_utc).sort()

describe('bls · lector de páginas', () => {
  it('C16 · publicaciones de CPI y NFP', () => {
    const cpi = leerBls(CPI, URL_CPI, 'cpi')
    const nfp = leerBls(EMPSIT, URL_EMPSIT, 'nfp')
    expect(fechas(cpi)).toEqual(['2024-01-11', '2024-02-13', '2024-09-11', '2024-11-13'])
    expect(fechas(nfp)).toEqual(['2024-02-02', '2024-03-08', '2024-09-06'])
    for (const f of [...cpi, ...nfp]) {
      expect(f.date_utc).toMatch(/^\d{4}-\d{2}-\d{2}$/) // sin hora (RNF-07)
      expect(f.event.trim()).not.toBe('')
      expect(f.source_url.startsWith('https://www.bls.gov/')).toBe(true)
    }
    expect(cpi.every((f) => f.source_url === URL_CPI)).toBe(true)
    expect(nfp.every((f) => f.source_url === URL_EMPSIT)).toBe(true)
    expect(cpi[0]?.event).not.toBe(nfp[0]?.event)
  })

  it('C16 · los fixtures de página del repo los lee el mismo lector', () => {
    const carpeta = join(dirname(fileURLToPath(import.meta.url)), '..', 'datos', '__fixtures__', 'eventos')
    const cpi = leerBls(readFileSync(join(carpeta, 'bls-cpi.htm'), 'utf8'), URL_CPI, 'cpi')
    const nfp = leerBls(readFileSync(join(carpeta, 'bls-empsit.htm'), 'utf8'), URL_EMPSIT, 'nfp')
    expect(cpi.length).toBeGreaterThanOrEqual(1)
    expect(nfp.length).toBeGreaterThanOrEqual(1)
    for (const f of [...cpi, ...nfp]) expect(f.date_utc).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
