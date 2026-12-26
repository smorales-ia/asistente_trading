import { describe, expect, it } from 'vitest'
import { csvContador, decimalChile, fechaDeChile } from './journal.ts'

// RF-34 · C7 y C8.
const csv = csvContador as unknown as (filas: unknown[]) => string
const dec = decimalChile as unknown as (n: number | null) => string
const fecha = fechaDeChile as unknown as (s: string | null) => string

describe('RF-34 · CSV del contador', () => {
  it('C7 · CSV del contador para Excel en Chile', () => {
    const salida = csv([
      { cerrada_en: '2026-03-09T02:00:00Z', resultado_usd: -43.5, dolar_observado: 950, swap_usd: 2.5 },
      { cerrada_en: '2026-07-15T21:30:00Z', resultado_usd: 1234.5, dolar_observado: null, swap_usd: -1.2 },
    ])
    expect(salida).toBe('\uFEFFFecha;Resultado USD;Dólar observado;Swap USD\r\n08-03-2026;-43,50;950,00;2,50\r\n15-07-2026;1234,50;;-1,20\r\n')
    for (const l of salida.split('\r\n').slice(1, -1)) expect(l).toMatch(/^\d{2}-\d{2}-\d{4};-?\d+,\d{2};(\d+,\d{2})?;-?\d+,\d{2}$/)
    expect(csv([])).toBe('\uFEFFFecha;Resultado USD;Dólar observado;Swap USD\r\n')
  })

  it('C8 · decimales con coma y fecha de Chile', () => {
    expect([0, -0.001, 12, 0.125, null].map(dec)).toEqual(['0,00', '0,00', '12,00', '0,13', ''])
    expect(['2026-12-31T23:30:00Z', '2027-01-01T03:30:00Z', null, 'no-es-fecha'].map(fecha)).toEqual(['31-12-2026', '01-01-2027', '', ''])
  })
})
