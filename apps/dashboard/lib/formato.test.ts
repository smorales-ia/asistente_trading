import { describe, expect, it } from 'vitest'
import { horaDeChile } from './formato.ts'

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
