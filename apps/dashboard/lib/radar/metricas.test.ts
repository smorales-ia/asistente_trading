import { describe, expect, it } from 'vitest'
import { porcentaje } from '../formato.ts'
import * as metricas from './metricas.ts'
import { COLUMNAS_METRICAS, etiquetaCombinacion, etiquetaMes, mesElegido, mesValido } from './metricas.ts'

// Tanda 152 · RF-34 · C3 y C4: textos por fila de la caída y de la propuesta (RN-46).
const textos = metricas as unknown as Record<'textoCaida' | 'textoPropuesta', (fila: unknown) => string>
const base = {
  combinacion_id: '…c1', mes: '2026-11-01', operaciones: 0, profit_factor: null, drawdown_max_pct: null as number | null,
  expectativa_r: null, acierto_pct: null, ignoradas_ganadoras: null, salidas_regla_dura_al_objetivo: null,
  propuesta_pausa: false as boolean | null, motivo_pausa: null as string | null, operaciones_cerradas_total: null as number | null,
  estado_caida: null as string | null, drawdown_diseno_pct: null as number | null, umbral_caida_pct: null, empates_sin_resolver: null,
}

describe('Tanda 152 · RF-34 · textos de métricas', () => {
  it('RF-34 · C3 · la caída muestra su estado, nunca 0,0 %', () => {
    const casos: [string | null, number | null, string][] = [
      ['sin_datos', null, 'sin datos'],
      ['sin_datos', 0, 'sin datos'],
      ['insuficiente', 0, 'insuficiente'],
      ['insuficiente', 4.2, 'insuficiente'],
      ['medida', 7, porcentaje(7)],
      [null, 2.4, porcentaje(2.4)],
      ['medida', null, '—'],
    ]
    for (const [estado_caida, drawdown_max_pct, esperado] of casos) {
      expect(textos.textoCaida({ ...base, estado_caida, drawdown_max_pct }), `${estado_caida} ${drawdown_max_pct}`).toBe(esperado)
    }
    expect([...COLUMNAS_METRICAS]).toEqual([
      'combinacion_id', 'mes', 'operaciones', 'profit_factor', 'drawdown_max_pct', 'expectativa_r', 'acierto_pct',
      'ignoradas_ganadoras', 'salidas_regla_dura_al_objetivo', 'propuesta_pausa', 'motivo_pausa',
      'operaciones_cerradas_total', 'estado_caida', 'drawdown_diseno_pct', 'umbral_caida_pct', 'empates_sin_resolver',
    ])
  })

  it('RF-34 · C4 · propuesta de pausa por fila con su estado', () => {
    const casos: [Partial<typeof base>, string][] = [
      [{ propuesta_pausa: true, motivo_pausa: 'Caída 7,0 % sobre el umbral de 6,8 %', estado_caida: 'medida' }, 'Pausa propuesta: Caída 7,0 % sobre el umbral de 6,8 %'],
      [{ propuesta_pausa: true, motivo_pausa: null }, 'Pausa propuesta'],
      [{ estado_caida: 'sin_datos' }, 'Sin propuesta de pausa: caída sin datos'],
      [{ estado_caida: 'insuficiente', operaciones_cerradas_total: 3 }, 'Sin propuesta de pausa: caída insuficiente (3 operaciones cerradas)'],
      [{ estado_caida: 'insuficiente', operaciones_cerradas_total: 1 }, 'Sin propuesta de pausa: caída insuficiente (1 operación cerrada)'],
      [{ estado_caida: 'medida', drawdown_diseno_pct: null }, 'Sin propuesta de pausa: falta la corrida de diseño de referencia'],
      [{ estado_caida: 'medida', drawdown_diseno_pct: 6 }, 'Sin propuesta de pausa'],
      [{ propuesta_pausa: null, estado_caida: null }, 'Sin propuesta de pausa'],
    ]
    for (const [fila, esperado] of casos) {
      const r = textos.textoPropuesta({ ...base, ...fila })
      expect(r, JSON.stringify(fila)).toBe(esperado)
      expect(r).not.toMatch(/undefined|null|NaN/)
    }
  })
})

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
