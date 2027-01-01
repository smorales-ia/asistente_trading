import { describe, expect, it } from 'vitest'
import { crearEscalera } from './escalera.ts'

// RF-05 · C15 a C18 (RN-02).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   crearEscalera(capitalInicial: number): Escalera   (objeto con estado, solo en memoria)
//   escalera.registrarCierre({ tiempoCierreUtc, resultadoUsd, rNeto }): void   operación cerrada (capital cerrado += resultadoUsd)
//   escalera.registrarLlenado(tiempoUtc): void                                  entrada llenada (para los topes)
//   escalera.riesgoPct(): number   riesgo por operación vigente en % (1 = 1 %): menor entre el del escalón por drawdown y el de la racha
//   escalera.evaluarEntrada(tiempoUtc): { permitida: true } | { permitida: false; motivo: string }
//   escalera.capitalCerrado(): number
// «Cerradas desde que se entró al escalón» (C16) = las que se cierran después de la que lo hizo entrar.
// Semana = lunes a domingo UTC; día = fecha UTC; pausa de 7 días calendario desde el cierre de la 5.ª pérdida.
const c = (tiempoCierreUtc: string, resultadoUsd: number, rNeto: number) => ({ tiempoCierreUtc, resultadoUsd, rNeto })
const T = (fecha: string, hora = '21'): string => `${fecha}T${hora}:00:00Z`

function conCapital(capital: number) {
  const e = crearEscalera(5000)
  // viernes de la semana anterior a la entrada evaluada (miércoles 12-mar), mismo mes
  e.registrarCierre(c(T('2025-03-07'), capital - 5000, -1))
  return e
}

describe('RF-05 · escalera de riesgo', () => {
  it('C15 · escalón por drawdown', () => {
    const esperado: [number, number][] = [
      [4850, 1],
      [4800, 0.75],
      [4750, 0.75],
      [4650, 0.5],
      [4550, 0.5],
      [4500, 0],
    ]
    for (const [capital, riesgo] of esperado) {
      expect(conCapital(capital).riesgoPct(), `capital ${capital}`).toBeCloseTo(riesgo, 9)
    }
    // DD 3 %, 4 % y 5 %: se puede entrar
    for (const capital of [4850, 4800, 4750]) {
      expect(conCapital(capital).evaluarEntrada(T('2025-03-12')).permitida, `capital ${capital}`).toBe(true)
    }
    // DD 7 % y 9 %: sin entradas el resto del mes calendario UTC, y sí desde el mes siguiente
    for (const capital of [4650, 4550]) {
      const e = conCapital(capital)
      expect(e.evaluarEntrada(T('2025-03-12'))).toEqual({ permitida: false, motivo: 'escalera_sin_entradas_mes' })
      expect(e.evaluarEntrada(T('2025-03-31'))).toEqual({ permitida: false, motivo: 'escalera_sin_entradas_mes' })
      expect(e.evaluarEntrada(T('2025-04-01')).permitida).toBe(true)
    }
    // DD 10 %: revisión, toda entrada posterior queda rechazada
    const e10 = conCapital(4500)
    expect(e10.evaluarEntrada(T('2025-03-12'))).toEqual({ permitida: false, motivo: 'escalera_revision' })
    expect(e10.evaluarEntrada(T('2026-01-05'))).toEqual({ permitida: false, motivo: 'escalera_revision' })
  })

  // ADR-008: la revisión por DD de 10 % no tiene salida y apaga la corrida para siempre. `alRevisar` la abre solo
  // donde se pide; en vivo (sin pasar nada) el sistema sigue deteniéndose hasta que Sergio revise.
  describe('ADR-008 · salida de la revisión', () => {
    const enRevision = (alRevisar?: 'detener' | 'reanudar') => {
      const e = alRevisar === undefined ? crearEscalera(5000) : crearEscalera(5000, alRevisar)
      e.registrarCierre(c(T('2025-03-07'), -500, -1)) // 4.500: DD 10 %
      return e
    }

    it('por defecto se detiene: es lo que corresponde en vivo', () => {
      const e = enRevision()
      expect(e.riesgoPct()).toBeCloseTo(0, 9)
      expect(e.evaluarEntrada(T('2027-06-01'))).toEqual({ permitida: false, motivo: 'escalera_revision' })
    })

    it('«detener» explícito se comporta igual que el de siempre', () => {
      expect(enRevision('detener').evaluarEntrada(T('2027-06-01'))).toEqual({ permitida: false, motivo: 'escalera_revision' })
    })

    it('«reanudar» pasa el resto del mes sin entradas y vuelve con el riesgo mínimo de RN-02', () => {
      const e = enRevision('reanudar')
      // El freno actúa igual: nada el resto del mes calendario UTC (como el escalón de 0,5 %, S7).
      expect(e.evaluarEntrada(T('2025-03-12'))).toEqual({ permitida: false, motivo: 'escalera_sin_entradas_mes' })
      expect(e.evaluarEntrada(T('2025-03-31'))).toEqual({ permitida: false, motivo: 'escalera_sin_entradas_mes' })
      // Y desde el mes siguiente se opera, pero con 0,5 %: el escalón más conservador, no el de 1 %.
      expect(e.evaluarEntrada(T('2025-04-02')).permitida).toBe(true)
      expect(e.riesgoPct()).toBeCloseTo(0.5, 9)
    })

    it('«reanudar» no afloja el freno: un nuevo 10 % desde el capital de la revisión vuelve a frenarlo', () => {
      const e = enRevision('reanudar')
      for (let k = 0; k < 4; k++) e.registrarCierre(c(T(`2025-04-0${2 + k}`), 20, 0.4)) // sube a 0,75 %
      expect(e.riesgoPct()).toBeCloseTo(0.5, 9)
      e.registrarCierre(c(T('2025-04-07'), 20, 0.4))
      expect(e.riesgoPct(), 'venía subiendo').toBeCloseTo(0.75, 9)
      // Otro 10 % desde el pico que dejó la reanudación: el freno vuelve a actuar.
      e.registrarCierre(c(T('2025-04-20'), -500, -1))
      expect(e.riesgoPct(), 'de vuelta al mínimo, no al 1 %').toBeCloseTo(0.5, 9)
      expect(e.evaluarEntrada(T('2025-04-25'))).toEqual({ permitida: false, motivo: 'escalera_sin_entradas_mes' })
      expect(e.evaluarEntrada(T('2025-05-02')).permitida).toBe(true)
    })

    it('«reanudar» sube de a un escalón: necesita las 5 cerradas de RN-02 para volver al 1 %', () => {
      const e = enRevision('reanudar')
      for (let k = 0; k < 4; k++) e.registrarCierre(c(T(`2025-04-0${2 + k}`), 20, 0.4))
      expect(e.riesgoPct(), '4 cerradas: sigue en 0,5 %').toBeCloseTo(0.5, 9)
      e.registrarCierre(c(T('2025-04-07'), 20, 0.4))
      expect(e.riesgoPct(), '5 cerradas: sube un escalón, no dos').toBeCloseTo(0.75, 9)
    })
  })

  it('C16 · subir escalón con ≥ 5 cerradas', () => {
    const e = crearEscalera(5000)
    e.registrarCierre(c(T('2025-03-03'), -250, -1)) // 4.750: DD 5 %
    expect(e.riesgoPct()).toBeCloseTo(0.75, 9)
    const ganancias = [10, 10, 10, 10, 15] // termina en 4.805: DD 3,9 %
    ganancias.slice(0, 4).forEach((g, k) => e.registrarCierre(c(T(`2025-03-0${4 + k}`), g, 0.2)))
    expect(e.riesgoPct()).toBeCloseTo(0.75, 9) // 4 cerradas, DD 4,2 %
    e.registrarCierre(c(T('2025-03-10'), 15, 0.3))
    expect(e.capitalCerrado()).toBeCloseTo(4805, 6)
    expect(e.riesgoPct()).toBeCloseTo(1, 9) // 5 cerradas y DD 3,9 %

    const con4 = crearEscalera(5000)
    con4.registrarCierre(c(T('2025-03-03'), -250, -1))
    for (const [k, g] of [10, 10, 10, 65].entries()) con4.registrarCierre(c(T(`2025-03-0${4 + k}`), g, 0.2))
    expect(con4.capitalCerrado()).toBeCloseTo(4845, 6) // DD 3,1 % pero solo 4 cerradas
    expect(con4.riesgoPct()).toBeCloseTo(0.75, 9)
  })

  it('C17 · rachas de pérdidas', () => {
    const e = crearEscalera(5000)
    expect(e.riesgoPct()).toBeCloseTo(1, 9)
    e.registrarCierre(c(T('2025-03-03'), -10, -0.2))
    e.registrarCierre(c(T('2025-03-04'), -10, -0.2))
    expect(e.riesgoPct()).toBeCloseTo(1, 9)
    e.registrarCierre(c(T('2025-03-05'), -10, -0.2))
    expect(e.riesgoPct()).toBeCloseTo(0.5, 9)
    e.registrarCierre(c(T('2025-03-06'), 10, 0.2))
    expect(e.riesgoPct()).toBeCloseTo(0.5, 9) // una ganancia no basta
    e.registrarCierre(c(T('2025-03-07'), 10, 0.2))
    expect(e.riesgoPct()).toBeCloseTo(1, 9) // 2 ganancias seguidas

    // 5 pérdidas seguidas, la 5.ª el 2025-03-05: una semana de pausa
    const p = crearEscalera(5000)
    for (const f of ['2025-02-27', '2025-02-28', '2025-03-03', '2025-03-04']) p.registrarCierre(c(T(f), -10, -0.2))
    expect(p.evaluarEntrada(T('2025-03-06')).permitida).toBe(true) // con 4 todavía se entra (con riesgo 0,5 %)
    p.registrarCierre(c(T('2025-03-05'), -10, -0.2))
    expect(p.evaluarEntrada(T('2025-03-06'))).toEqual({ permitida: false, motivo: 'pausa_semana' })
    expect(p.evaluarEntrada(T('2025-03-11'))).toEqual({ permitida: false, motivo: 'pausa_semana' })
    expect(p.evaluarEntrada(T('2025-03-13')).permitida).toBe(true)
  })

  it('C18 · semana a −3 % y topes', () => {
    const e = crearEscalera(5000)
    e.registrarCierre(c(T('2025-03-04'), -80, -0.5))
    e.registrarCierre(c(T('2025-03-05'), -80, -0.5)) // −160 = −3,2 % de 5.000 en la semana
    expect(e.evaluarEntrada(T('2025-03-06'))).toEqual({ permitida: false, motivo: 'semana_menos_3' })
    expect(e.evaluarEntrada(T('2025-03-10')).permitida).toBe(true) // semana nueva
    // gemelo de presencia: −100 (−2 %) en la semana no frena
    const menos = crearEscalera(5000)
    menos.registrarCierre(c(T('2025-03-04'), -50, -0.5))
    menos.registrarCierre(c(T('2025-03-05'), -50, -0.5))
    expect(menos.evaluarEntrada(T('2025-03-06')).permitida).toBe(true)

    // tope diario: 2 llenados el mismo día UTC
    const d = crearEscalera(5000)
    d.registrarLlenado('2025-03-04T14:00:00Z')
    expect(d.evaluarEntrada(T('2025-03-04')).permitida).toBe(true)
    d.registrarLlenado('2025-03-04T18:00:00Z')
    expect(d.evaluarEntrada(T('2025-03-04'))).toEqual({ permitida: false, motivo: 'tope_diario' })
    expect(d.evaluarEntrada(T('2025-03-05')).permitida).toBe(true)

    // tope semanal: 4 llenados de lunes a domingo UTC
    const s = crearEscalera(5000)
    for (const f of ['2025-03-03', '2025-03-04', '2025-03-05']) s.registrarLlenado(T(f))
    expect(s.evaluarEntrada(T('2025-03-07')).permitida).toBe(true)
    s.registrarLlenado(T('2025-03-06'))
    expect(s.evaluarEntrada(T('2025-03-07'))).toEqual({ permitida: false, motivo: 'tope_semanal' })
    expect(s.evaluarEntrada(T('2025-03-10')).permitida).toBe(true)
  })
})
