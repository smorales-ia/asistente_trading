import { describe, expect, it } from 'vitest'
import { COLUMNAS_CSV_CONTADOR, csvContador, decimalChile, fechaDeChile } from './journal.ts'

// RF-34 · C7 y C8. Tanda 152 · RF-34 · C1: seis columnas (Spec §4.6 RF-34 P2).
const csv = csvContador as unknown as (filas: unknown[]) => string
const dec = decimalChile as unknown as (n: number | null) => string
const fecha = fechaDeChile as unknown as (s: string | null) => string

describe('RF-34 · CSV del contador', () => {
  it('C7 · CSV del contador para Excel en Chile', () => {
    const salida = csv([
      { cerrada_en: '2026-03-09T02:00:00Z', activo_id: 'xauusd', resultado_usd: -43.5, dolar_observado: 950, resultado_clp: -41325, swap_usd: 2.5 },
      { cerrada_en: '2026-07-15T21:30:00Z', activo_id: 'eurusd', resultado_usd: 1234.5, dolar_observado: null, resultado_clp: null, swap_usd: -1.2 },
    ])
    for (const l of salida.split('\r\n').slice(1, -1)) expect(l).toMatch(/^\d{2}-\d{2}-\d{4};[a-z]*;-?\d+,\d{2};(\d+,\d{2})?;(-?\d+,\d{2})?;-?\d+,\d{2}$/)
  })

  it('RF-34 · C1 · CSV con activo, CLP y el swap pagado', () => {
    const encabezado = '\uFEFFFecha;Activo;Resultado USD;Dólar observado;Resultado CLP;Swap pagado USD (ya descontado del resultado)\r\n'
    const salida = csv([
      { cerrada_en: '2026-03-09T02:00:00Z', activo_id: 'xauusd', resultado_usd: -43.5, dolar_observado: 950, resultado_clp: -41325, swap_usd: 2.5 },
      { cerrada_en: '2026-07-15T21:30:00Z', activo_id: 'eurusd', resultado_usd: 1234.5, dolar_observado: null, resultado_clp: null, swap_usd: -1.2 },
    ])
    expect(salida).toBe(`${encabezado}08-03-2026;xauusd;-43,50;950,00;-41325,00;2,50\r\n15-07-2026;eurusd;1234,50;;;-1,20\r\n`)
    expect(csv([])).toBe(encabezado)
    const sinActivo = csv([{ cerrada_en: '2026-03-09T02:00:00Z', activo_id: null, resultado_usd: 1, dolar_observado: 1, resultado_clp: 1, swap_usd: 0 }])
    expect(sinActivo.split('\r\n')[1]!.split(';')[1]).toBe('')
    for (const l of [...salida.split('\r\n'), ...sinActivo.split('\r\n')].filter((x) => x !== '')) expect(l.split(';'), l).toHaveLength(6)
    expect([...COLUMNAS_CSV_CONTADOR]).toEqual(['cerrada_en', 'activo_id', 'resultado_usd', 'dolar_observado', 'resultado_clp', 'swap_usd'])
  })

  it('C8 · decimales con coma y fecha de Chile', () => {
    expect([0, -0.001, 12, 0.125, null].map(dec)).toEqual(['0,00', '0,00', '12,00', '0,13', ''])
    expect(['2026-12-31T23:30:00Z', '2027-01-01T03:30:00Z', null, 'no-es-fecha'].map(fecha)).toEqual(['31-12-2026', '01-01-2027', '', ''])
  })
})
