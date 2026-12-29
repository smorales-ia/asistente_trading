import { describe, expect, it } from 'vitest'
import { leerConfiguracion } from '../config.ts'
import { evaluarEstrategia } from './criterios.ts'
import { escribirInforme } from './markdown.ts'

// RF-13 · C11 a C13.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   escribirInforme(datos: Datos, evaluacion: { filas: Fila[]; decision }) => string   (Markdown)
//   Datos y Fila: ver datos.test.ts y criterios.test.ts.
type Metricas = Record<string, unknown>
const CLAVES_METRICAS = [
  'operaciones', 'saltadas_por_tamano', 'profit_factor', 'retorno_neto_pct', 'drawdown_max_pct', 'acierto_pct', 'ratio_promedio',
  'expectativa_r', 't_stat', 'peor_anio_pct', 'mayor_ganadora_pct', 'racha_perdedora', 'costo_promedio_r', 'dias_promedio',
  'mc_dd_p95', 'mc_pf_p5',
]
const metricas = (base: number, extra: Metricas = {}): Metricas => {
  const m: Metricas = {}
  CLAVES_METRICAS.forEach((k, i) => (m[k] = base + i + 0.5))
  return { ...m, ...extra }
}
const corrida = (codigo: string, hash: string, m: Metricas): { codigo: string; metrics: Metricas } => ({ codigo, metrics: { params_hash: hash, ...m } })
const H = { a: 'a'.repeat(64), b: 'b'.repeat(64), c: 'c'.repeat(64) }

const DATOS = {
  estrategia: 'E1' as const,
  diseno: corrida('veto-e1-agrupado-agrupado-sin', H.c, metricas(100, { operaciones: 400, mc_dd_p95: 20, mc_pf_p5: 1.2, t_stat: null })),
  pfPorCombinacion: { 'xauusd-1d': 1.3, 'spx-4h': null, 'spx-1d': 1.2, 'ndx-1d': 1.1 } as Record<string, number | null>,
  robustez: [
    corrida('robustez-e1-spx-1d-r1', H.a, metricas(1, { profit_factor: 1.3, drawdown_max_pct: 15 })),
    corrida('robustez-e1-spx-1d-r2', H.a, metricas(1, { profit_factor: 1.15, drawdown_max_pct: 16 })),
  ],
  noVistos: {
    corridas: [
      corrida('no_vistos-e1-dax-1d-be_1r', H.b, metricas(10, { operaciones: 40, profit_factor: 1.2 })),
      corrida('no_vistos-e1-usdjpy-1d-be_1r', H.b, metricas(20, { operaciones: 50, profit_factor: 1.0 })),
    ],
    agrupado: metricas(200, { profit_factor: 1.2 }),
  },
  portafolio: corrida('portafolio-e1-agrupado-agrupado-be_1r', H.a, metricas(300, { mc_dd_p95: 22, mc_pf_p5: 1.15 })),
  prueba: {
    corridas: [
      corrida('prueba-e1-ndx-1d-be_1r', H.a, metricas(30, { operaciones: 30, profit_factor: 1.4 })),
      corrida('prueba-e1-spx-1d-be_1r', H.a, metricas(40, { operaciones: 31, profit_factor: 1.25 })),
    ],
    agrupado: metricas(400, { profit_factor: 1.3 }),
  },
}
const FILAS = [
  { ruta: 'diseno.operaciones_min', corrida: 'veto-e1-agrupado-agrupado-sin', valor: 400, umbral: '>= 300', cumple: true },
  { ruta: 'diseno.t_stat_min', corrida: 'veto-e1-agrupado-agrupado-sin', valor: null, umbral: '>= 2', cumple: false },
  { ruta: 'robustez.pf_mayor_que', corrida: 'robustez-e1-spx-1d-r2', valor: 1.15, umbral: '> 1.15', cumple: false },
]
const EVAL = { filas: FILAS, decision: 'activa' as const }

const TITULOS = ['Diseño agrupado (5 activos)', 'Por combinación (diseño)', 'Robustez', 'No vistos', 'Portafolio', 'Monte Carlo', 'Fuera de muestra', 'Criterios', 'Decisión']

/** Líneas de la sección `## <titulo>` hasta el siguiente `## `. */
function seccion(md: string, titulo: string): string[] {
  const l = md.split('\n')
  const i = l.indexOf(`## ${titulo}`)
  if (i < 0) return []
  const fin = l.findIndex((x, k) => k > i && x.startsWith('## '))
  return l.slice(i + 1, fin < 0 ? undefined : fin)
}
const celdas = (linea: string): string[] => linea.split('|').slice(1, -1).map((c) => c.trim())
const esSeparador = (linea: string): boolean => /^\|[\s:|-]+\|?$/.test(linea) && linea.includes('-')
/** Tablas de una sección: cada una como { cabecera, filas }. */
function tablas(lineas: string[]): { cabecera: string[]; filas: string[][] }[] {
  const out: { cabecera: string[]; filas: string[][] }[] = []
  let actual: string[] = []
  const cerrar = () => {
    if (actual.length) {
      const [cab, ...resto] = actual.filter((x) => !esSeparador(x))
      out.push({ cabecera: celdas(cab ?? ''), filas: resto.map(celdas) })
    }
    actual = []
  }
  for (const x of lineas) {
    if (x.startsWith('|')) actual.push(x)
    else cerrar()
  }
  cerrar()
  return out
}
const tablaMetricas = (m: Metricas): string[][] => CLAVES_METRICAS.map((k) => [k, m[k] === null ? 'null' : String(m[k])])

describe('informe · escribirInforme', () => {
  it('C11 · secciones en orden', () => {
    const md = escribirInforme(DATOS, EVAL)
    expect(md.startsWith('# Informe E1')).toBe(true)
    const lineas = md.split('\n')
    const hashes = `${H.a}, ${H.b}, ${H.c}`
    expect(lineas.filter((l) => l.startsWith('params_hash:'))).toEqual([`params_hash: ${hashes}`])
    expect(lineas.filter((l) => l.startsWith('## '))).toEqual(TITULOS.map((t) => `## ${t}`))
  })

  it('C12 · tablas, criterios con valor y umbral, y decisión', () => {
    const md = escribirInforme(DATOS, EVAL)
    // (a)
    for (const [titulo, m] of [['Diseño agrupado (5 activos)', DATOS.diseno.metrics], ['Portafolio', DATOS.portafolio.metrics]] as const) {
      const t = tablas(seccion(md, titulo))[0]
      expect(t?.cabecera, titulo).toEqual(['Métrica', 'Valor'])
      expect(t?.filas, titulo).toEqual(tablaMetricas(m))
    }
    const nv = tablas(seccion(md, 'No vistos'))
    const fm = tablas(seccion(md, 'Fuera de muestra'))
    expect(nv[1]?.cabecera).toEqual(['Métrica', 'Valor'])
    expect(nv[1]?.filas).toEqual(tablaMetricas(DATOS.noVistos.agrupado))
    expect(fm[1]?.cabecera).toEqual(['Métrica', 'Valor'])
    expect(fm[1]?.filas).toEqual(tablaMetricas(DATOS.prueba.agrupado))
    // (g) lo que falta es null
    expect(tablas(seccion(md, 'Diseño agrupado (5 activos)'))[0]?.filas).toContainEqual(['t_stat', 'null'])
    // (b)
    const pc = tablas(seccion(md, 'Por combinación (diseño)'))[0]
    expect(pc?.cabecera).toEqual(['Activo', 'Timeframe', 'PF'])
    expect(pc?.filas).toEqual([['ndx', '1d', '1.1'], ['spx', '1d', '1.2'], ['spx', '4h', 'null'], ['xauusd', '1d', '1.3']])
    // (c)
    const rb = tablas(seccion(md, 'Robustez'))[0]
    expect(rb?.cabecera).toEqual(['Corrida', 'PF', 'DD %'])
    expect(rb?.filas).toEqual([['robustez-e1-spx-1d-r1', '1.3', '15'], ['robustez-e1-spx-1d-r2', '1.15', '16']])
    for (const [titulo, grupo] of [['No vistos', DATOS.noVistos.corridas], ['Fuera de muestra', DATOS.prueba.corridas]] as const) {
      const t = tablas(seccion(md, titulo))[0]
      expect(t?.cabecera, titulo).toEqual(['Corrida', 'Operaciones', 'PF'])
      expect(t?.filas, titulo).toEqual(grupo.map((c) => [c.codigo, String(c.metrics['operaciones']), String(c.metrics['profit_factor'])]))
    }
    // (d)
    const mc = tablas(seccion(md, 'Monte Carlo'))[0]
    expect(mc?.cabecera).toEqual(['Corrida', 'DD P95 %', 'PF P5'])
    expect(mc?.filas).toEqual([
      ['veto-e1-agrupado-agrupado-sin', '20', '1.2'],
      ['portafolio-e1-agrupado-agrupado-be_1r', '22', '1.15'],
    ])
    // (e)
    const cr = tablas(seccion(md, 'Criterios'))[0]
    expect(cr?.cabecera).toEqual(['Criterio', 'Corrida', 'Valor', 'Umbral', 'Cumple'])
    expect(cr?.filas).toEqual([
      ['diseno.operaciones_min', 'veto-e1-agrupado-agrupado-sin', '400', '>= 300', 'sí'],
      ['diseno.t_stat_min', 'veto-e1-agrupado-agrupado-sin', 'null', '>= 2', 'no'],
      ['robustez.pf_mayor_que', 'robustez-e1-spx-1d-r2', '1.15', '> 1.15', 'no'],
    ])
    expect(md).toContain('| diseno.operaciones_min | veto-e1-agrupado-agrupado-sin | 400 | >= 300 | sí |')
    // (f)
    expect(seccion(md, 'Decisión').filter((l) => l.trim() !== '')).toEqual(['Decisión: activa'])
    const md2 = escribirInforme(DATOS, { filas: FILAS, decision: 'descartada' })
    expect(seccion(md2, 'Decisión').filter((l) => l.trim() !== '')).toEqual(['Decisión: descartada'])
    const md3 = escribirInforme(DATOS, { filas: FILAS, decision: 'activa', puertaAbierta: true })
    expect(seccion(md3, 'Decisión').filter((l) => l.trim() !== '')).toEqual(['Decisión: activa (diseño agrupado descartado, admitido por la puerta abierta pre-registrada, RN-44)'])
    // la tabla por combinación va precedida de qué PF es
    expect(seccion(md, 'Por combinación (diseño)').some((l) => l.startsWith('PF de las operaciones de cada combinación'))).toBe(true)
  })

  it('C13 · sin recomendaciones', () => {
    const criterios = leerConfiguracion().criteria
    const aprueba = {
      ...DATOS,
      diseno: corrida('veto-e1-agrupado-agrupado-sin', H.c, { operaciones: 400, profit_factor: 1.5, t_stat: 2.5, expectativa_r: 0.3, dias_promedio: 6, mc_dd_p95: 20, mc_pf_p5: 1.2, peor_anio_pct: -5, mayor_ganadora_pct: 10 }),
      pfPorCombinacion: { 'spx-1d': 1.2, 'ndx-1d': 1.1, 'xauusd-1d': 1.3 } as Record<string, number | null>,
    }
    const descartada = { ...aprueba, diseno: corrida('veto-e1-agrupado-agrupado-sin', H.c, { ...aprueba.diseno.metrics, t_stat: 1.9 }) }
    const prohibidas = [/recomend/i, /suger/i, /aconsej/i, /conviene/i, /deber[ií]a/i, /compr[ae]/i, /vend[ae]/i, /oportunidad/i, /pronóstico/i, /!/]
    for (const d of [aprueba, descartada]) {
      const md = escribirInforme(d, evaluarEstrategia(d, criterios))
      for (const p of prohibidas) expect(md, String(p)).not.toMatch(p)
    }
  })
})
