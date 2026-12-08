import { describe, expect, it } from 'vitest'
import { financiacionUsd } from './financiacion.ts'

// RF-05 · C9 a C11 (RN-16).
// Contrato de la API que fija este test (la spec no nombra la función):
//   financiacionUsd({ clase, nocional, tasaPct, llenadoUtc, salidaUtc }): number
//       nocional × tasaPct / 100 / 365 × días; días = cierres de sesión que la posición cruza abierta entre la fecha
//       UTC del llenado y la de la salida (sin contar la de salida), con el viernes × 3 en `indice` y el miércoles × 3
//       en `oro`, `plata` y `forex`; tasa negativa = abono; mismo día = 0
const t = (fecha: string): string => `${fecha}T21:00:00Z`

describe('RF-05 · financiación', () => {
  it('C9 · triple viernes en índices', () => {
    const f = financiacionUsd({
      clase: 'indice',
      nocional: 10000,
      tasaPct: 6.39,
      llenadoUtc: t('2025-03-03'),
      salidaUtc: t('2025-03-10'),
    })
    expect(f).toBeCloseTo(12.254795, 6)
  })

  it('C10 · triple miércoles en oro, plata y forex', () => {
    const base = { nocional: 10000, llenadoUtc: t('2025-03-04'), salidaUtc: t('2025-03-06') }
    expect(financiacionUsd({ ...base, clase: 'oro', tasaPct: 6 })).toBeCloseTo(6.575342, 6)
    expect(financiacionUsd({ ...base, clase: 'plata', tasaPct: 6 })).toBeCloseTo(6.575342, 6)
    expect(financiacionUsd({ ...base, clase: 'forex', tasaPct: 6 })).toBeCloseTo(6.575342, 6)
    expect(financiacionUsd({ ...base, clase: 'indice', tasaPct: 6.39 })).toBeCloseTo(3.50137, 6)
  })

  it('C11 · tasa negativa, cero y mismo día', () => {
    const abono = financiacionUsd({
      clase: 'indice',
      nocional: 10000,
      tasaPct: -1.39,
      llenadoUtc: t('2025-03-04'),
      salidaUtc: t('2025-03-05'),
    })
    expect(abono).toBeCloseTo(-0.380822, 6)
    const cero = financiacionUsd({
      clase: 'indice',
      nocional: 10000,
      tasaPct: 0,
      llenadoUtc: t('2025-03-04'),
      salidaUtc: t('2025-03-07'),
    })
    expect(cero).toBeCloseTo(0, 9)
    const mismoDia = financiacionUsd({
      clase: 'indice',
      nocional: 10000,
      tasaPct: 6.39,
      llenadoUtc: '2025-03-04T14:00:00Z',
      salidaUtc: '2025-03-04T21:00:00Z',
    })
    expect(mismoDia).toBeCloseTo(0, 9)
  })
})
