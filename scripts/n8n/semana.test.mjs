// RF-31 C8 a C10: bloque puro de RD-semana. Sin red, con datos inventados.
import { describe, expect, it } from 'vitest'
import { armarNotificacionSemana, lunesYSemana, parsearEventosMacro } from './semana.mjs'

const AHORA = '2026-12-27T22:30:00Z'
const CSV = [
  'fecha_utc,pais,evento,impacto,fuente',
  '2026-12-29T19:00:00Z,US,Evento Prueba A,alto,csv',
  '2027-01-04T22:29:59Z,US,Evento Prueba B,medio,csv',
  '2027-01-04T22:30:00Z,US,Evento Prueba C,alto,csv',
  '2026-12-20T13:30:00Z,US,Evento Prueba D,alto,csv',
  '2026-12-30,US',
].join('\n')
const FILAS = [
  { fecha_utc: '2026-12-29T19:00:00Z', pais: 'US', evento: 'Evento Prueba A', impacto: 'alto', fuente: 'csv' },
  { fecha_utc: '2027-01-04T22:29:59Z', pais: 'US', evento: 'Evento Prueba B', impacto: 'medio', fuente: 'csv' },
]

describe('RF-31 · RD-semana', () => {
  it('RF-31 · C8 · eventos de los próximos 8 días desde el CSV', () => {
    expect(parsearEventosMacro(CSV, AHORA)).toEqual({ filas: FILAS, descartadas: 3 })
  })

  it('RF-31 · C9 · número de semana ISO del lunes siguiente', () => {
    expect(lunesYSemana(AHORA)).toEqual({ lunes: '2026-12-28', semana: '53' })
    expect(lunesYSemana('2027-01-03T22:30:00Z')).toEqual({ lunes: '2027-01-04', semana: '01' })
  })

  it('RF-31 · C10 · notificación semanal con eventos, escalón, posiciones y alertas', () => {
    const salida = armarNotificacionSemana({
      ahora: AHORA,
      eventos: FILAS,
      parametrosSemana: { semana: '2026-12-28', escalon_riesgo_pct: 0.75, drawdown_pct: 4.5 },
      posicionesAbiertas: [{ id: 'p-1' }],
      alertas: [
        { alert_name: 'e5_xauusd_1d', vence_el: '2027-01-02T00:00:00Z' },
        { alert_name: 'e5_btcusdt_4h', vence_el: '2027-02-20T00:00:00Z' },
      ],
    })
    expect(salida).toEqual({
      tipo: 'semana',
      prioridad: 'normal',
      canal: 'email',
      payload: {
        semana: '53',
        lunes: '2026-12-28',
        eventos: FILAS,
        escalon_riesgo_pct: 0.75,
        drawdown_pct: 4.5,
        posiciones_abiertas: 1,
        alertas_por_expirar: ['e5_xauusd_1d'],
      },
    })
  })
})
