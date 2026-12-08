import { describe, expect, it } from 'vitest'
import { cierreSesionUtc } from './horario.ts'

// RF-04 · C1 y C2.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   cierreSesionUtc(sessionCloseUtc: { invierno: 'HH:MM'; verano: 'HH:MM' }, fecha: 'AAAA-MM-DD'): string  (ISO sin milisegundos, con Z)
const XAU = { invierno: '22:00', verano: '21:00' }
const cierres = (fechas: string[]): string[] => fechas.map((f) => cierreSesionUtc(XAU, f))

describe('horario · cierre de sesión', () => {
  it('C1 · invierno y verano de Nueva York desde 2007', () => {
    expect(cierres(['2024-01-15', '2024-07-15', '2024-03-08', '2024-03-11', '2024-11-01', '2024-11-04'])).toEqual([
      '2024-01-15T22:00:00Z',
      '2024-07-15T21:00:00Z',
      '2024-03-08T22:00:00Z',
      '2024-03-11T21:00:00Z',
      '2024-11-01T21:00:00Z',
      '2024-11-04T22:00:00Z',
    ])
  })

  it('C2 · reglas de horario de verano anteriores a 2007', () => {
    expect(cierres(['2006-03-20', '2006-04-03', '2006-10-27', '2006-10-30'])).toEqual([
      '2006-03-20T22:00:00Z',
      '2006-04-03T21:00:00Z',
      '2006-10-27T21:00:00Z',
      '2006-10-30T22:00:00Z',
    ])
  })
})
