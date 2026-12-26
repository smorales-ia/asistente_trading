import { describe, expect, it } from 'vitest'
import { etiquetaCombinacion, etiquetaMes, mesElegido, mesValido } from './metricas.ts'

// RF-34 · C11. `mesElegido(meses, mes)` recibe el parámetro tal como llega de la URL (`AAAA-MM`).
const valido = mesValido as unknown as (m: string | undefined) => string | null
const elegido = mesElegido as unknown as (meses: string[], m: string | undefined) => string
const mes = etiquetaMes as unknown as (m: string) => string
const combinacion = etiquetaCombinacion as unknown as (c: unknown) => string

describe('RF-34 · métricas puras', () => {
  it('C11 · mes elegido y etiquetas', () => {
    expect(['2026-10', '2026-13', '2026-1', 'abc', undefined].map(valido)).toEqual(['2026-10-01', null, null, null, null])
    const meses = ['2026-11-01', '2026-10-01']
    expect(elegido(meses, '2026-10')).toBe('2026-10-01')
    expect(elegido(meses, '2026-09')).toBe('2026-09-01')
    expect(elegido(meses, undefined)).toBe('2026-11-01')
    expect(mes('2026-11-01')).toBe('noviembre de 2026')
    expect(combinacion({ estrategia_id: 'E5', activo_id: 'xauusd', timeframe: '1d' })).toBe('E5 · xauusd · 1d')
  })
})
