import { describe, expect, it } from 'vitest'
import { bloqueaViernes, cabeEnFinDeSemana, esCfd, riesgoAbiertoCfd, vetoMacro } from './vetos.ts'

// RF-07 · C1 a C6 (veto macro, viernes y 2 % de fin de semana). Funciones puras con las firmas de la spec (§3 SÍ).
describe('RF-07 · veto macro (RN-13)', () => {
  const fomc = [{ fechaUtc: '2024-03-20', evento: 'fomc' }]

  it('C1 · veta el día previo y el día del evento', () => {
    for (const t of ['2024-03-19T20:00:00Z', '2024-03-19T00:00:00Z', '2024-03-19T01:00:00Z', '2024-03-20T16:00:00Z'])
      expect(vetoMacro(t, fomc, 24), t).toBe(true)
  })

  it('C2 · fuera de la ventana no veta', () => {
    for (const t of ['2024-03-18T20:00:00Z', '2024-03-18T23:59:59Z', '2024-03-21T00:00:00Z'])
      expect(vetoMacro(t, fomc, 24), t).toBe(false)
    expect(vetoMacro('2024-03-19T20:00:00Z', [], 24)).toBe(false)
  })

  it('C3 · NFP y CPI vetan igual que FOMC', () => {
    const eventos = [
      { fechaUtc: '2024-04-05', evento: 'nfp' },
      { fechaUtc: '2024-04-10', evento: 'cpi' },
    ]
    expect(vetoMacro('2024-04-04T20:00:00Z', eventos, 24)).toBe(true)
    expect(vetoMacro('2024-04-09T20:00:00Z', eventos, 24)).toBe(true)
    expect(vetoMacro('2024-04-07T20:00:00Z', eventos, 24)).toBe(false)
  })
})

describe('#31 · viernes en índices, oro y plata', () => {
  it('C1 · viernes en índices, oro y plata', () => {
    const casos: [Parameters<typeof bloqueaViernes>[0], string, boolean][] = [
      ['indice', '2024-03-08T21:00:00Z', true],
      ['oro', '2024-03-08T22:00:00Z', true],
      ['plata', '2024-03-08T22:00:00Z', true],
      ['forex', '2024-03-08T22:00:00Z', false],
      ['cripto', '2024-03-08T21:00:00Z', false],
      ['plata', '2024-03-07T22:00:00Z', false],
      ['indice', '2024-03-07T21:00:00Z', false],
      ['indice', '2024-03-11T21:00:00Z', false],
    ]
    for (const [clase, t, esperado] of casos) expect(bloqueaViernes(clase, t), `${clase} ${t}`).toBe(esperado)
  })
})

describe('RF-07 · viernes y 2 % (RN-12)', () => {
  it('C5 · riesgo abierto en CFD', () => {
    const posiciones = [
      { clase: 'indice', riesgoPct: 1 },
      { clase: 'oro', riesgoPct: 0 },
      { clase: 'cripto', riesgoPct: 1 },
      { clase: 'forex', riesgoPct: -0.3 },
      { clase: 'plata', riesgoPct: 0.4 },
    ] as const
    expect(riesgoAbiertoCfd([...posiciones])).toBeCloseTo(1.4, 9)
    const noCfd = (['indice', 'oro', 'plata', 'forex', 'cripto'] as const).filter((c) => !esCfd(c))
    expect(noCfd).toEqual(['cripto'])
  })

  it('C6 · el 2 % al colocar la orden', () => {
    expect(cabeEnFinDeSemana(1, 0.9, 'forex', 2)).toBe(true) // 1,9
    expect(cabeEnFinDeSemana(1, 1, 'indice', 2)).toBe(true) // 2,0
    expect(cabeEnFinDeSemana(1.1, 0.95, 'oro', 2)).toBe(false) // 2,05
    expect(cabeEnFinDeSemana(1.9, 1, 'cripto', 2)).toBe(true) // cripto no es CFD
  })
})
