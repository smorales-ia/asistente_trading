import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { leerConfiguracion } from '../config.ts'
import { decidirCombinaciones } from './decidir.ts'

// RF-16 · C1 a C8 (C9 a C13 en aplicar.test.ts; C14 a C19 son pgTAP: ver 02-pruebas.md).
// Contrato de la API que fija este test (la spec no nombra los tipos):
//   decidirCombinaciones(filas, criterios): { decisiones: {estrategia_id, activo_id, timeframe, decision, motivo}[],
//     puerta1: boolean, estrategias: {estrategia_id, activos_activos: string[]}[] }
//   filas = objetos con id, codigo, estrategia_id, activo_id (null = agrupada), timeframe, periodo, variante,
//   profit_factor, clasificacion y metrics; criterios = criteria.yaml parseado (misma forma que `leerConfiguracion().criteria`).
// El caso activa y la decisión esperada de C7 van en línea: el candado no deja al probador escribir los .json de
// `__fixtures__/decision/` (el constructor no necesita crearlos).
const AQUI = dirname(fileURLToPath(import.meta.url))
const CRITERIOS = leerConfiguracion().criteria
const MOTIVO_ACTIVA = 'criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados'

interface Fila {
  id: string
  codigo: string
  estrategia_id: string
  activo_id: string | null
  timeframe: string | null
  periodo: string
  variante: string
  profit_factor: number
  clasificacion: 'aprobada' | 'descartada'
  metrics: Record<string, unknown>
}

let contador = 0
function fila(e: string, a: string | null, t: string | null, periodo: string, variante: string, pf: number, cl: 'aprobada' | 'descartada' = 'aprobada', metrics: Record<string, unknown> = {}): Fila {
  contador += 1
  return {
    id: `00000000-0000-4000-8000-${String(contador).padStart(12, '0')}`,
    codigo: `${periodo}-${e}-${a ?? 'agrupado'}-${t ?? 'agrupado'}-${variante}`,
    estrategia_id: e, activo_id: a, timeframe: t, periodo, variante, profit_factor: pf, clasificacion: cl, metrics,
  }
}

/** El caso activa de la spec: E1 con una sola combinación (spx-1d) que pasa R1–R6. */
function casoActiva(): Fila[] {
  const f: Fila[] = []
  for (const [a, pf] of [['spx', 1.4], ['ndx', 1.2], ['xauusd', 1.1], ['eurusd', 0.8], ['btcusdt', 0.9]] as const) f.push(fila('E1', a, '1d', 'diseno', 'base', pf))
  f.push(fila('E1', null, null, 'veto', 'con', 1.5, 'aprobada', { veto_macro: true }))
  f.push(fila('E1', null, null, 'veto', 'sin', 1.3, 'descartada', { veto_macro: false }))
  for (let i = 1; i <= 6; i++) f.push(fila('E1', 'spx', '1d', 'robustez', `r${i}`, 1.3))
  f.push(fila('E1', 'dax', '1d', 'no_visto', 'be_1r', 1.2))
  f.push(fila('E1', 'spx', '1d', 'prueba', 'be_1r', 1.3, 'aprobada', { variante_gestion: 'be_1r', veto_macro: true }))
  // RN-29 (v1.2.7): la que se juzga es la agrupada por estrategia
  f.push(fila('E1', null, null, 'prueba', 'be_1r', 1.3, 'aprobada', { variante_gestion: 'be_1r', veto_macro: true }))
  return f
}

const es = (f: Fila, e: string, a: string | null, t: string | null, periodo: string): boolean =>
  f.estrategia_id === e && f.activo_id === a && f.timeframe === t && f.periodo === periodo
/** Quita las filas que cumplen el predicado. */
const sin = (filas: Fila[], p: (f: Fila) => boolean): Fila[] => filas.filter((f) => !p(f))
/** Cambia las filas que cumplen el predicado. */
const con = (filas: Fila[], p: (f: Fila) => boolean, cambio: Partial<Fila>): Fila[] => filas.map((f) => (p(f) ? { ...f, ...cambio } : f))
const decisionDe = (r: ReturnType<typeof decidirCombinaciones>, e: string, a: string, t: string) =>
  r.decisiones.find((d) => d.estrategia_id === e && d.activo_id === a && d.timeframe === t)

describe('RF-16 · decidirCombinaciones', () => {
  it('C1 · combinación que pasa R1–R6 queda activa', () => {
    const r = decidirCombinaciones(casoActiva(), CRITERIOS)
    expect(r.decisiones).toEqual([{ estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', decision: 'activa', motivo: MOTIVO_ACTIVA }])
    // sin fila `prueba` no hay decisión (S1)
    const sinPrueba = decidirCombinaciones(sin(casoActiva(), (f) => f.periodo === 'prueba'), CRITERIOS)
    expect(sinPrueba.decisiones).toEqual([])
  })

  it('C2 · R1 y R2: PF por activo y 3 de 5', () => {
    // El caso base deja justo 3 activos con PF >= 1 (spx, ndx, xauusd): quitarle uno a spx también rompería R2 y el
    // motivo traería dos partes. Para aislar R1 se le da a eurusd un PF de 1,05 (otro cambio, el mismo propósito).
    const base = (): Fila[] => con(casoActiva(), (f) => es(f, 'E1', 'eurusd', '1d', 'diseno'), { profit_factor: 1.05 })
    const spx = (f: Fila): boolean => es(f, 'E1', 'spx', '1d', 'diseno')
    // (a)
    const a = decidirCombinaciones(con(base(), spx, { profit_factor: 0.95 }), CRITERIOS)
    expect(decisionDe(a, 'E1', 'spx', '1d')).toMatchObject({ decision: 'descartada', motivo: 'diseño: PF 0.95, umbral >= 1' })
    // (b)
    const b = decidirCombinaciones(sin(base(), spx), CRITERIOS)
    expect(decisionDe(b, 'E1', 'spx', '1d')).toMatchObject({ decision: 'descartada', motivo: 'diseño: sin corrida' })
    // (c)
    const c = decidirCombinaciones(con(casoActiva(), (f) => es(f, 'E1', 'xauusd', '1d', 'diseno'), { profit_factor: 0.99 }), CRITERIOS)
    expect(decisionDe(c, 'E1', 'spx', '1d')).toMatchObject({ decision: 'descartada', motivo: 'diseño: 2 activos con PF >= 1, umbral >= 3' })
    // y el caso base sigue activa (el gemelo de presencia)
    expect(decisionDe(decidirCombinaciones(base(), CRITERIOS), 'E1', 'spx', '1d')?.decision).toBe('activa')
  })

  it('C3 · R3: diseño agrupado con la configuración elegida', () => {
    const veto = (v: boolean) => (f: Fila): boolean => f.periodo === 'veto' && f.metrics['veto_macro'] === v
    const motivo = (filas: Fila[]) => decisionDe(decidirCombinaciones(filas, CRITERIOS), 'E1', 'spx', '1d')
    // (a)
    expect(motivo(con(casoActiva(), veto(true), { clasificacion: 'descartada' }))).toMatchObject({ decision: 'descartada', motivo: 'diseño agrupado: descartada' })
    // (b) empate de PF: elige la de veto_macro true (descartada)
    const b = con(con(casoActiva(), veto(true), { profit_factor: 1.5, clasificacion: 'descartada' }), veto(false), { profit_factor: 1.5, clasificacion: 'aprobada' })
    expect(motivo(b)).toMatchObject({ decision: 'descartada', motivo: 'diseño agrupado: descartada' })
    // (c)
    expect(motivo(sin(casoActiva(), (f) => f.periodo === 'veto'))).toMatchObject({ decision: 'descartada', motivo: 'diseño agrupado: sin corrida' })
    // (d) cuenta la de mayor PF aunque sea la sin veto
    const d = con(con(casoActiva(), veto(true), { profit_factor: 1.5, clasificacion: 'descartada' }), veto(false), { profit_factor: 1.6, clasificacion: 'aprobada' })
    expect(motivo(d)).toMatchObject({ decision: 'activa', motivo: MOTIVO_ACTIVA })
  })

  it('C4 · R4: robustez en las 6 variantes de la combinación', () => {
    const motivo = (filas: Fila[]) => decisionDe(decidirCombinaciones(filas, CRITERIOS), 'E1', 'spx', '1d')
    // (a)
    const a = con(casoActiva(), (f) => f.codigo.endsWith('-r3'), { clasificacion: 'descartada' })
    expect(motivo(a)).toMatchObject({ decision: 'descartada', motivo: 'robustez: 5 de 6 variantes aprobadas' })
    // (b)
    const b = sin(casoActiva(), (f) => f.codigo.endsWith('-r6'))
    expect(motivo(b)).toMatchObject({ decision: 'descartada', motivo: 'robustez: 5 de 6 variantes aprobadas' })
    // (c) una séptima fila de otra combinación no cuenta
    const c = [...casoActiva(), fila('E1', 'ndx', '1d', 'robustez', 'r1', 1.3, 'descartada')]
    expect(motivo(c)).toMatchObject({ decision: 'activa', motivo: MOTIVO_ACTIVA })
  })

  it('C5 · R5, R6 y motivo con varias partes', () => {
    const motivo = (filas: Fila[]) => decisionDe(decidirCombinaciones(filas, CRITERIOS), 'E1', 'spx', '1d')
    expect(motivo(sin(casoActiva(), (f) => f.periodo === 'no_visto'))).toMatchObject({ decision: 'descartada', motivo: 'no vistos: sin corrida' })
    const prueba = (f: Fila): boolean => f.periodo === 'prueba' && f.activo_id === null
    expect(motivo(con(casoActiva(), prueba, { clasificacion: 'descartada' }))).toMatchObject({ decision: 'descartada', motivo: 'fuera de muestra agrupado: descartada' })
    // la fila por combinación descartada (p. ej. por muestra) no decide: RN-29 juzga la agrupada (v1.2.7)
    expect(motivo(con(casoActiva(), (f) => f.periodo === 'prueba' && f.activo_id !== null, { clasificacion: 'descartada' }))).toMatchObject({ decision: 'activa' })
    expect(motivo(sin(casoActiva(), prueba))).toMatchObject({ decision: 'descartada', motivo: 'fuera de muestra agrupado: sin corrida' })
    // (c) varias partes, en orden, unidas con « · » (eurusd 1,05 aísla R1 de R2, igual que en C2)
    const c = con(con(casoActiva(), (f) => es(f, 'E1', 'eurusd', '1d', 'diseno'), { profit_factor: 1.05 }), (f) => es(f, 'E1', 'spx', '1d', 'diseno'), { profit_factor: 0.95 })
    expect(motivo(con(c, prueba, { clasificacion: 'descartada' }))).toMatchObject({
      decision: 'descartada',
      motivo: 'diseño: PF 0.95, umbral >= 1 · fuera de muestra agrupado: descartada',
    })
  })

  it('C6 · Puerta 1 con activos distintos', () => {
    const filas: Fila[] = []
    const armar = (e: string, combos: [string, string][], activosDiseno: [string, string][]): void => {
      for (const [a, t] of activosDiseno) filas.push(fila(e, a, t, 'diseno', 'base', 1.2))
      filas.push(fila(e, null, null, 'veto', 'con', 1.5, 'aprobada', { veto_macro: true }))
      for (const [a, t] of combos) {
        for (let i = 1; i <= 6; i++) filas.push(fila(e, a, t, 'robustez', `r${i}`, 1.3))
        filas.push(fila(e, a, t, 'prueba', 'be_1r', 1.3, 'aprobada', { variante_gestion: 'be_1r', veto_macro: true }))
      }
      filas.push(fila(e, null, null, 'prueba', 'be_1r', 1.3, 'aprobada', { variante_gestion: 'be_1r', veto_macro: true }))
      filas.push(fila(e, 'dax', '1d', 'no_visto', 'be_1r', 1.2))
    }
    armar('E2', [['spx', '1d'], ['spx', '4h']], [['spx', '1d'], ['spx', '4h'], ['ndx', '1d'], ['xauusd', '1d']])
    armar('E1', [['spx', '1d'], ['ndx', '1d'], ['xauusd', '4h']], [['spx', '1d'], ['ndx', '1d'], ['xauusd', '4h']])
    const r = decidirCombinaciones(filas, CRITERIOS)
    expect(r.puerta1).toBe(true)
    expect(r.estrategias).toEqual([
      { estrategia_id: 'E1', activos_activos: ['ndx', 'spx', 'xauusd'] },
      { estrategia_id: 'E2', activos_activos: ['spx'] },
    ])
    expect(r.decisiones.map((d) => `${d.estrategia_id} ${d.activo_id} ${d.timeframe} ${d.decision}`)).toEqual([
      'E1 ndx 1d activa', 'E1 spx 1d activa', 'E1 xauusd 4h activa', 'E2 spx 1d activa', 'E2 spx 4h activa',
    ])
    // sin la fila prueba de E1 xauusd-4h, E1 queda en 2 activos: Puerta 1 no
    const sinPrueba = decidirCombinaciones(sin(filas, (f) => es(f, 'E1', 'xauusd', '4h', 'prueba')), CRITERIOS)
    expect(sinPrueba.puerta1).toBe(false)
    expect(decisionDe(sinPrueba, 'E1', 'xauusd', '4h')).toBeUndefined()
  })

  it('C7 · las 30 filas de RF-11 dan la decisión calculada a mano', () => {
    const raiz = join(AQUI, '..', '..', '..', 'radar-core', 'fixtures', 'clasificacion', 'filas.json')
    const doc = JSON.parse(readFileSync(raiz, 'utf8')) as {
      criterios: Record<string, unknown>
      filas: { codigo: string; fila: Record<string, unknown>; esperado: { clasificacion: 'aprobada' | 'descartada' } }[]
    }
    const filas = doc.filas.map((x, i) => ({
      id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      codigo: x.codigo,
      ...x.fila,
      clasificacion: x.esperado.clasificacion,
      metrics: (x.fila['metrics'] as Record<string, unknown> | undefined) ?? {},
    }))
    expect(filas).toHaveLength(30)
    // Calculado a mano con R1–R6 sobre las filas con `prueba` del fixture (E1 spx-1d y E2 ndx-4h):
    //  · E1 spx-1d: R1 PF 1,5 ≥ 1 ok; R2 cinco activos con PF ≥ 1 ok; R3 E1 no tiene fila veto → «sin corrida»;
    //    R4 de las 3 filas robustez solo r1 es aprobada → «1 de 6»; R5 hay no vistos (dax, usdjpy) ok;
    //    R6 el fixture no trae fila prueba agrupada (activo_id null) → «sin corrida» (RN-29 juzga la agrupada, v1.2.7).
    //  · E2 ndx-4h: R1 sin fila diseno de ndx-4h; R2 cinco activos con PF 1,5 ok; R3 la fila veto de E2 está descartada,
    //    pero E2 tiene la puerta abierta en los criterios del fixture (RN-44, v1.2.8): R3 no la frena y no deja motivo;
    //    R4 sin filas robustez → «0 de 6»; R5 E2 sin no vistos; R6 sin fila prueba agrupada → «sin corrida».
    const esperado = [
      {
        estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', decision: 'descartada',
        motivo: 'diseño agrupado: sin corrida · robustez: 1 de 6 variantes aprobadas · fuera de muestra agrupado: sin corrida',
      },
      {
        estrategia_id: 'E2', activo_id: 'ndx', timeframe: '4h', decision: 'descartada',
        motivo: 'diseño: sin corrida · robustez: 0 de 6 variantes aprobadas · no vistos: sin corrida · fuera de muestra agrupado: sin corrida',
      },
    ]
    const r = decidirCombinaciones(filas as never, doc.criterios)
    expect(r.decisiones.length).toBeGreaterThanOrEqual(1)
    expect(r.decisiones).toEqual(esperado)
    expect(r.puerta1).toBe(false)
  })

  it('C8 · solo activa o descartada', () => {
    const resultados = [
      decidirCombinaciones(casoActiva(), CRITERIOS),
      decidirCombinaciones(sin(casoActiva(), (f) => f.periodo === 'no_visto'), CRITERIOS),
      decidirCombinaciones(con(casoActiva(), (f) => f.periodo === 'prueba', { clasificacion: 'descartada' }), CRITERIOS),
    ]
    const todas = resultados.flatMap((r) => r.decisiones.map((d) => d.decision))
    expect(todas.length).toBeGreaterThan(0)
    for (const d of todas) expect(['activa', 'descartada']).toContain(d)
    // RN-30: nunca observación (grep del código fuente)
    expect(readFileSync(join(AQUI, 'decidir.ts'), 'utf8')).not.toMatch(/observaci/i)
  })

  it('C9 · RN-44: la estrategia con puerta abierta pasa R3 aunque el diseño agrupado esté descartado', () => {
    const filas = casoActiva().map((f) => ({ ...f, estrategia_id: 'E5', codigo: f.codigo.replace('-E1-', '-E5-') }))
    const conVetoDescartado = con(filas, (f) => f.periodo === 'veto', { clasificacion: 'descartada' as const })
    const d = decisionDe(decidirCombinaciones(conVetoDescartado, CRITERIOS), 'E5', 'spx', '1d')
    expect(d).toMatchObject({ decision: 'activa' })
    expect(d?.motivo).toContain('puerta abierta pre-registrada (RN-44)')
    expect(d?.motivo).toContain('diseño agrupado descartado')
    // La puerta solo levanta R3: si la prueba falla, sigue descartada.
    const pruebaMala = con(conVetoDescartado, (f) => f.periodo === 'prueba', { clasificacion: 'descartada' as const })
    expect(decisionDe(decidirCombinaciones(pruebaMala, CRITERIOS), 'E5', 'spx', '1d')).toMatchObject({ decision: 'descartada', motivo: 'fuera de muestra agrupado: descartada' })
    // Para E1 (sin puerta) el mismo veto descartado sigue siendo R3.
    expect(decisionDe(decidirCombinaciones(con(casoActiva(), (f) => f.periodo === 'veto', { clasificacion: 'descartada' as const }), CRITERIOS), 'E1', 'spx', '1d')).toMatchObject({
      decision: 'descartada',
      motivo: 'diseño agrupado: descartada',
    })
  })
})

