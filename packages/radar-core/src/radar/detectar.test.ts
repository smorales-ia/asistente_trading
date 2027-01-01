// RF-23 · `detectarSenal` (C1 a C11). Datos inventados y verificados a mano (spec §5).
// Contrato que fija este test (la spec no nombra los campos de entrada):
//   detectarSenal({ aviso: { s, t, c, hi, lo, atr14 }, timeframe, instrumento (Instrumento), instrumentoEstrategia
//     ({ id, stopTopePct }), params (forma de params.yaml), capitalBase, cierres (Cierre[]), llenados (ISO[], todos),
//     posiciones ([{ instrumento, direccion, entradaReal, stopActual, pasos, abiertaEn }]), senalesPendientes,
//     vetoMacro, eventosMacro ([{ fechaUtc, impacto }]), horasPreviasVeto, riesgoMaxFinDeSemanaPct })
//   → { tipo: 'ninguna' } | { tipo: 'sin_senal_core' } | { tipo: 'senal', estado, lado, entrada, stop, objetivo, pasos,
//       riesgo_real_pct, margen_pct, vence_en, motivo_rechazo, validaciones: [{ regla, resultado, detalle? }] }
import { describe, expect, it } from 'vitest'
import { detectarSenal } from './detectar.ts'

interface Validacion {
  regla: string
  resultado: string
  detalle?: unknown
}
interface Resultado {
  tipo: string
  estado: string
  lado: string
  entrada: number
  stop: number
  objetivo: number
  pasos: number
  riesgo_real_pct: number
  margen_pct: number
  vence_en: string
  motivo_rechazo: string | null
  validaciones: Validacion[]
}
const detectar = detectarSenal as unknown as (e: Record<string, unknown>) => Resultado

const ORO = {
  id: 'xauusd',
  clase: 'oro',
  permiteCorto: true,
  valorPorPaso: 0.1,
  costo: { valor: 0.5, unidad: 'usd' },
  tasaLargo: 6,
  tasaCorto: 1,
  margenPct: 5,
  clusters: { largo: ['anti_usd'], corto: [] as string[] },
  usd: { largo: 'contra', corto: 'favor' },
}
const PARAMS = {
  entrada: { offset_atr: 0.1 },
  stop: { atr_periodo: 14, atr_mult: 1.5 },
  objetivo: { r: 2, e3_min_r: 1 },
  e5: { ventana_velas: { '1d': 252, '4h': 1512 } },
}
const AVISO = { s: 'largo', t: '2026-03-03T22:00:00Z', c: 1995, hi: 2000, lo: 1990, atr14: 20 }

function estado(cambios: Record<string, unknown> = {}, aviso: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    aviso: { ...AVISO, ...aviso },
    timeframe: '1d',
    instrumento: ORO,
    instrumentoEstrategia: { id: 'xauusd', stopTopePct: 2.5 },
    params: PARAMS,
    capitalBase: 5000,
    cierres: [],
    llenados: [],
    posiciones: [],
    senalesPendientes: [],
    vetoMacro: false,
    eventosMacro: [],
    horasPreviasVeto: 24,
    riesgoMaxFinDeSemanaPct: 2,
    ...cambios,
  }
}

const EUR_ABIERTA = {
  instrumento: { ...ORO, id: 'eurusd', clase: 'forex', valorPorPaso: 1000, margenPct: 3.33, clusters: { largo: ['anti_usd'], corto: [] } },
  direccion: 'largo',
  entradaReal: 1.1,
  stopActual: 1.095,
  pasos: 1,
  abiertaEn: '2026-03-02T22:30:00Z',
}

const REGLAS = ['mismo_activo', 'viernes', 'veto_macro', 'direccion', 'escalera', 'tamano', 'portafolio']
const resultados = (r: Resultado): Record<string, string> => Object.fromEntries(r.validaciones.map((v) => [v.regla, v.resultado]))
const validacion = (r: Resultado, regla: string): Validacion => r.validaciones.find((v) => v.regla === regla) as Validacion
const instante = (iso: string): string => new Date(iso).toISOString()

describe('RF-23 · detectarSenal', () => {
  it('C1 · señal nueva con los niveles de E5 y el tamaño de RN-03', () => {
    const r = detectar(estado())
    expect(r.tipo).toBe('senal')
    expect(r.estado).toBe('nueva')
    expect(r.lado).toBe('largo')
    expect(r.entrada).toBeCloseTo(2002, 9)
    expect(r.stop).toBeCloseTo(1972, 9)
    expect(r.objetivo).toBeCloseTo(2062, 9)
    expect(r.pasos).toBe(16)
    expect(r.riesgo_real_pct).toBeCloseTo(0.96, 9)
    expect(r.margen_pct).toBeCloseTo(3.2032, 9)
    expect(instante(r.vence_en)).toBe('2026-03-04T22:00:00.000Z')
    expect(r.motivo_rechazo).toBeNull()
    expect(r.validaciones.map((v) => v.regla)).toEqual(REGLAS)
    expect(r.validaciones.map((v) => v.resultado)).toEqual(['ok', 'ok', 'no_aplica', 'ok', 'ok', 'ok', 'ok'])
  })

  it('C2 · señal ninguna', () => {
    expect(detectar(estado({}, { s: 'ninguna' }))).toStrictEqual({ tipo: 'ninguna' })
  })

  it('C3 · clúster lleno → rechazada con cluster_lleno', () => {
    const r = detectar(estado({ posiciones: [EUR_ABIERTA], llenados: [EUR_ABIERTA.abiertaEn] }))
    expect(r.estado).toBe('rechazada')
    expect(r.motivo_rechazo).toBe('cluster_lleno')
    expect(r.validaciones.map((v) => v.resultado)).toEqual(['ok', 'ok', 'no_aplica', 'ok', 'ok', 'ok', 'falla'])
    expect(JSON.stringify(validacion(r, 'portafolio').detalle)).toContain('cluster_anti_usd')
  })

  it('C4 · veto macro RN-34', () => {
    const r = detectar(estado({ vetoMacro: true, eventosMacro: [{ fechaUtc: '2026-03-04', impacto: 'alto' }] }))
    expect(r.estado).toBe('rechazada')
    expect(r.motivo_rechazo).toBe('veto_macro')
    expect(resultados(r)).toMatchObject({
      mismo_activo: 'ok', viernes: 'ok', veto_macro: 'falla',
      direccion: 'no_evaluada', escalera: 'no_evaluada', tamano: 'no_evaluada', portafolio: 'no_evaluada',
    })
  })

  it('C5 · jueves en oro → viernes', () => {
    const r = detectar(estado({}, { t: '2026-03-05T22:00:00Z' }))
    expect(instante(r.vence_en)).toBe('2026-03-06T22:00:00.000Z')
    expect(r.estado).toBe('rechazada')
    expect(r.motivo_rechazo).toBe('viernes')
  })

  it('C6 · viernes → vence al cierre del lunes', () => {
    const r = detectar(estado({}, { t: '2026-03-06T22:00:00Z' }))
    expect(instante(r.vence_en)).toBe('2026-03-09T22:00:00.000Z')
    expect(r.estado).toBe('nueva')
  })

  it('Tanda 3 · C1 · 4h vence a las 21:40 de Chile de la próxima ventana', () => {
    const btc = {
      ...ORO, id: 'btcusdt', clase: 'cripto', permiteCorto: false, valorPorPaso: 0.00001, margenPct: 5,
      costo: { valor: 0.15, unidad: 'pct' },
      clusters: { largo: ['risk_on', 'anti_usd'], corto: [] as string[] },
      usd: { largo: 'contra', corto: 'favor' },
    }
    const en = (t: string): Resultado =>
      detectar(
        estado(
          { instrumento: btc, instrumentoEstrategia: { id: 'btcusdt', stopTopePct: null }, timeframe: '4h' },
          { s: 'largo', hi: 60000, lo: 59000, c: 59900, atr14: 1000, t },
        ),
      )
    // t (UTC) → vence_en (UTC). Enero: Chile UTC−3; julio: UTC−4. El último es el borde «estrictamente posterior».
    const casos: Record<string, string> = {
      '2026-01-15T00:00:00Z': '2026-01-15T00:40:00.000Z',
      '2026-01-15T04:00:00Z': '2026-01-16T00:40:00.000Z',
      '2026-07-15T00:00:00Z': '2026-07-15T01:40:00.000Z',
      '2026-07-15T04:00:00Z': '2026-07-16T01:40:00.000Z',
      '2026-01-15T00:40:00Z': '2026-01-16T00:40:00.000Z',
    }
    expect(Object.fromEntries(Object.keys(casos).map((t) => [t, instante(en(t).vence_en)]))).toEqual(casos)
    const primera = en('2026-01-15T00:00:00Z')
    expect(primera.estado).toBe('nueva')
    expect(primera.motivo_rechazo).toBeNull()
  })

  it('Tanda 3 · C2 · BTC corto → sin_corto; 4h vence a las 21:40 de Chile', () => {
    const btc = {
      ...ORO, id: 'btcusdt', clase: 'cripto', permiteCorto: false, valorPorPaso: 0.00001,
      clusters: { largo: ['risk_on', 'anti_usd'], corto: [] },
    }
    const r = detectar(
      estado(
        { instrumento: btc, instrumentoEstrategia: { id: 'btcusdt', stopTopePct: null }, timeframe: '4h' },
        { s: 'corto', hi: 60000, lo: 59000, c: 59500, atr14: 1000, t: '2026-03-03T20:00:00Z' },
      ),
    )
    expect(r.estado).toBe('rechazada')
    expect(r.lado).toBe('corto')
    expect(r.motivo_rechazo).toBe('sin_corto')
    expect(instante(r.vence_en)).toBe('2026-03-04T00:40:00.000Z')
  })

  // Del aprobador (bloque 2, vuelta 2): el backtest decide el viernes con el cierre de la vela de llenado, la
  // siguiente a la del aviso (`motor/simular.ts`), no con la vigencia (Spec §1.5 regla 2 · RNF-01).
  it('Tanda 3 · C14 · en 4h el viernes mira la vela siguiente, no la vigencia', () => {
    const en = (t: string) => {
      const r = detectar(estado({ timeframe: '4h' }, { t }))
      return {
        estado: r.estado,
        motivo_rechazo: r.motivo_rechazo,
        viernes: validacion(r, 'viernes').resultado,
        vence_en: instante(r.vence_en),
      }
    }
    expect({
      // vela siguiente: viernes 20:00 UTC (la vigencia cae el sábado UTC)
      avisoViernes: en('2026-03-06T16:00:00Z'),
      // vela siguiente: jueves 20:00 UTC (la vigencia cae el viernes UTC)
      avisoJueves: en('2026-03-05T16:00:00Z'),
    }).toEqual({
      avisoViernes: { estado: 'rechazada', motivo_rechazo: 'viernes', viernes: 'falla', vence_en: '2026-03-07T00:40:00.000Z' },
      avisoJueves: { estado: 'nueva', motivo_rechazo: null, viernes: 'ok', vence_en: '2026-03-06T00:40:00.000Z' },
    })
  })

  it('C8 · tamaño no ejecutable RN-38', () => {
    const r = detectar(estado({ instrumento: { ...ORO, valorPorPaso: 1 } }))
    expect(r.pasos).toBe(1)
    expect(r.riesgo_real_pct).toBeCloseTo(0.6, 9)
    expect(r.estado).toBe('rechazada')
    expect(r.motivo_rechazo).toBe('no_ejecutable')
    expect(validacion(r, 'tamano').resultado).toBe('falla')
    expect(JSON.stringify(validacion(r, 'tamano').detalle)).toContain('riesgo_fuera_de_rango')
  })

  it('C9 · tope de 2 entradas por día', () => {
    const r = detectar(estado({ llenados: ['2026-03-03T01:00:00Z', '2026-03-03T02:00:00Z'] }))
    expect(r.estado).toBe('rechazada')
    expect(r.motivo_rechazo).toBe('tope_diario')
    expect(validacion(r, 'escalera').resultado).toBe('falla')
  })

  it('C10 · stop sobre el tope → sin señal', () => {
    expect(detectar(estado({}, { atr14: 60 }))).toStrictEqual({ tipo: 'sin_senal_core' })
    const gemelo = detectar(estado())
    expect(gemelo.tipo).toBe('senal')
    expect(gemelo.entrada).toBeCloseTo(2002, 9)
    expect(gemelo.stop).toBeCloseTo(1972, 9)
  })

  it('C11 · determinista', async () => {
    const entrada = estado({ posiciones: [EUR_ABIERTA], llenados: [EUR_ABIERTA.abiertaEn] })
    expect(detectar(entrada)).toStrictEqual(detectar(entrada))
    // @ts-ignore el sufijo ?raw de Vite entrega el texto del archivo
    const fuente = (await import('./detectar.ts?raw')).default as string
    expect(fuente).toContain('detectarSenal')
    expect(fuente).not.toMatch(/Date\.now|new Date\(\)|Math\.random|from 'node:|npm:|jsr:/)
  })
})
