import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { numero } from '../../../scripts/n8n/plantillas.ts'
import { decimalesPrecio, fechaSola, horaDeChile, horaDeNuevaYork, precio } from './formato.ts'

// Tanda 152 · RF-32 · C3 (Spec §4.6 RF-32 P3): un solo formato de precios, el del correo.
describe('Tanda 152 · RF-32 · un solo formato de precios', () => {
  it('RF-32 · C3 · precio es numero de las plantillas', () => {
    for (const n of [4021, 1.09, 0.95, 64250, -1.5, 0]) {
      for (const d of [0, 1, 2, 3, 5]) expect(precio(n, d), `${n} con ${d}`).toBe(numero(n, d))
    }
    expect(precio(null, 2)).toBe('—')
    const fuente = readFileSync(new URL('./formato.ts', import.meta.url), 'utf8')
    expect(fuente).toContain('scripts/n8n/plantillas')
    expect(fuente).not.toContain('minimumFractionDigits: decimales')
  })
})

// RF-17 · C15. `horaDeChile(iso)` devuelve fecha `dd-mm-aaaa` y hora `HH:mm` en America/Santiago; `null` o una fecha
// inválida dan «—». Contrato: `horaDeChile(iso: string | null | undefined): string`.
describe('RF-17 · hora de Chile', () => {
  it('C15 · hora de Chile con cambio de horario', () => {
    const verano = horaDeChile('2026-11-27T15:30:00Z')
    expect(verano).toContain('27-11-2026')
    expect(verano).toContain('12:30')
    const invierno = horaDeChile('2026-07-15T15:30:00Z')
    expect(invierno).toContain('15-07-2026')
    expect(invierno).toContain('11:30')
    expect(horaDeChile(null)).toBe('—')
    expect(horaDeChile('no-es-fecha')).toBe('—')
  })
})

describe('RF-32 · precios y hora del símbolo', () => {
  it('C19 · precios y hora de Nueva York', () => {
    expect(decimalesPrecio([4088.5, 4021, 4223.5])).toBe(1)
    expect(decimalesPrecio([1.105, 1.09, 1.135])).toBe(3)
    expect(decimalesPrecio([1.123456, 1, 1])).toBe(5)
    expect(decimalesPrecio([4000, 4100, 4300])).toBe(1)
    expect(precio(4021, 1)).toBe('4.021,0')
    expect(precio(1.09, 3)).toBe('1,090')
    expect(precio(null, 2)).toBe('—')
    expect(horaDeNuevaYork('2026-03-04T22:00:00Z')).toBe('17:00')
    expect(horaDeNuevaYork('2026-07-01T21:00:00Z')).toBe('17:00')
    expect(horaDeNuevaYork(null)).toBe('—')
  })
})

describe('RF-35 · hora de NY y fecha sola', () => {
  it('C8 · hora de NY y fecha sola', () => {
    expect(horaDeNuevaYork('2026-03-02T22:00:00Z')).toBe('17:00')
    expect(horaDeNuevaYork('2026-03-09T21:00:00Z')).toBe('17:00')
    for (const x of [null, '', 'x']) expect(horaDeNuevaYork(x)).toBe('—')
    expect(fechaSola('2026-12-28')).toBe('28-12-2026')
    expect(fechaSola(null)).toBe('—')
    expect(fechaSola('28/12/2026')).toBe('—')
  })
})
