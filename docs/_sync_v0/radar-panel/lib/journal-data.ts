import { CAPITAL_USD, RIESGO_POR_OPERACION_PCT } from './mock-data'
import type { Lado, MotivoCierre, RegistroJournal } from './types'

export const ESTRATEGIAS = {
  E1: 'E1 · Pullback a EMA20',
  E2: 'E2 · Ruptura de 20 días',
  E3: 'E3 · Reversión a la media',
} as const

type ClaveEstrategia = keyof typeof ESTRATEGIAS

export const TEXTO_MOTIVO_CIERRE: Record<MotivoCierre, string> = {
  stop: 'Stop',
  tp: 'Objetivo',
  be: 'Breakeven',
  trail: 'Trailing',
  t15: 'Día 15 sin +1R',
  t25: 'Día 25',
  ema50: 'Cierre bajo EMA50',
  gap: 'Gap en el stop',
  manual: 'Manual',
}

export const REGLAS_DURAS: MotivoCierre[] = ['t15', 't25', 'ema50', 'gap']

const USD_POR_R = (CAPITAL_USD * RIESGO_POR_OPERACION_PCT) / 100

/** Dólar observado de ejemplo, estable por fecha. */
function dolarObservado(fecha: string) {
  const [, mes, dia] = fecha.split('-').map(Number)
  const base = 936 + ((dia * 7 + mes * 13) % 28)
  const centavos = ((dia * 37 + mes * 11) % 100) / 100
  return Math.round((base + centavos) * 100) / 100
}

function base(fecha: string, activo: string, e: ClaveEstrategia, lado: Lado) {
  return {
    fecha: `${fecha}T22:00:00.000Z`,
    activo,
    estrategia: ESTRATEGIAS[e],
    lado,
    dolar_observado: dolarObservado(fecha),
  }
}

type Extra = { nota?: string; objetivo?: boolean }

function ejecutada(
  fecha: string,
  activo: string,
  e: ClaveEstrategia,
  lado: Lado,
  motivo: MotivoCierre,
  r: number,
  costos: number,
  dias: number,
  extra: Extra = {},
): Omit<RegistroJournal, 'id'> {
  const b = base(fecha, activo, e, lado)
  const usd = Math.round(r * USD_POR_R * 100) / 100
  return {
    ...b,
    resultado: 'ejecutada',
    motivo: TEXTO_MOTIVO_CIERRE[motivo],
    motivo_cierre: motivo,
    r_real: r,
    costos_r: costos,
    dias,
    resultado_usd: usd,
    resultado_clp: Math.round(usd * b.dolar_observado),
    r_hipotetico: null,
    habria_llegado_objetivo: REGLAS_DURAS.includes(motivo) ? (extra.objetivo ?? false) : null,
    nota: extra.nota ?? null,
  }
}

function noEjecutada(
  resultado: 'ignorada' | 'rechazada' | 'vencida',
  fecha: string,
  activo: string,
  e: ClaveEstrategia,
  lado: Lado,
  motivo: string,
  rHipotetico: number | null = null,
  nota: string | null = null,
): Omit<RegistroJournal, 'id'> {
  return {
    ...base(fecha, activo, e, lado),
    resultado,
    motivo,
    motivo_cierre: null,
    r_real: null,
    costos_r: null,
    dias: null,
    resultado_usd: null,
    resultado_clp: null,
    r_hipotetico: rHipotetico,
    habria_llegado_objetivo: null,
    nota,
  }
}

const filas: Omit<RegistroJournal, 'id'>[] = [
  // Septiembre 2026
  ejecutada('2026-09-01', 'ORO', 'E1', 'largo', 'tp', 1.96, -0.04, 7, { nota: 'Entrada limpia en la EMA20. Seguí el plan sin tocar nada.' }),
  ejecutada('2026-09-03', 'S&P 500', 'E1', 'largo', 'stop', -1.02, -0.02, 4),
  noEjecutada('rechazada', '2026-09-04', 'NASDAQ', 'E2', 'largo', 'Clúster ocupado por S&P 500'),
  noEjecutada('vencida', '2026-09-08', 'EUR/USD', 'E3', 'corto', 'La entrada no se activó antes del cierre'),
  ejecutada('2026-09-10', 'NASDAQ', 'E2', 'largo', 't15', 0.32, -0.06, 15, { objetivo: true, nota: 'Salí en el día 15 y después llegó al objetivo. La regla es la regla.' }),
  noEjecutada('ignorada', '2026-09-12', 'BTC', 'E1', 'largo', 'No estaba disponible', 2, 'Estaba de viaje y no alcancé a entrar en la ventana.'),
  ejecutada('2026-09-15', 'EUR/USD', 'E3', 'corto', 'tp', 1.94, -0.06, 9),
  noEjecutada('rechazada', '2026-09-17', 'ORO', 'E1', 'largo', 'Evento macro de alto impacto en 24 h (FOMC)'),
  ejecutada('2026-09-21', 'S&P 500', 'E1', 'largo', 'be', -0.03, -0.03, 6),
  noEjecutada('vencida', '2026-09-23', 'NASDAQ', 'E2', 'largo', 'La entrada no se activó antes del cierre'),
  ejecutada('2026-09-25', 'ORO', 'E1', 'largo', 'stop', -1.04, -0.04, 3, { nota: 'Gap bajista el lunes, el stop saltó cerca del precio planeado.' }),
  noEjecutada('rechazada', '2026-09-29', 'EUR/USD', 'E3', 'corto', 'Riesgo abierto + 1 % supera el 3 %'),

  // Octubre 2026
  ejecutada('2026-10-01', 'NASDAQ', 'E2', 'largo', 'tp', 1.95, -0.05, 11),
  ejecutada('2026-10-03', 'ORO', 'E1', 'largo', 'trail', 1.42, -0.05, 13),
  noEjecutada('ignorada', '2026-10-06', 'S&P 500', 'E1', 'largo', 'No confío en esta señal', -1, 'Me pareció tarde en la tendencia. Esta vez acerté al no entrar.'),
  ejecutada('2026-10-08', 'EUR/USD', 'E3', 'corto', 'stop', -1.03, -0.03, 2),
  ejecutada('2026-10-10', 'BTC', 'E1', 'largo', 'tp', 1.92, -0.08, 8),
  ejecutada('2026-10-14', 'NASDAQ', 'E2', 'largo', 'ema50', -0.48, -0.04, 10, { objetivo: false }),
  noEjecutada('rechazada', '2026-10-15', 'S&P 500', 'E2', 'largo', 'Clúster ocupado por NASDAQ'),
  ejecutada('2026-10-17', 'S&P 500', 'E1', 'largo', 'stop', -1.02, -0.02, 5),
  ejecutada('2026-10-21', 'ORO', 'E1', 'largo', 't25', 0.71, -0.09, 25, { objetivo: true }),
  noEjecutada('vencida', '2026-10-23', 'BTC', 'E1', 'largo', 'La entrada no se activó antes del cierre'),
  ejecutada('2026-10-27', 'EUR/USD', 'E3', 'corto', 'tp', 1.95, -0.05, 6),
  ejecutada('2026-10-29', 'NASDAQ', 'E2', 'largo', 'stop', -1.05, -0.05, 3),

  // Noviembre 2026
  ejecutada('2026-11-02', 'NASDAQ', 'E2', 'largo', 'tp', 1.94, -0.06, 9),
  ejecutada('2026-11-03', 'S&P 500', 'E1', 'largo', 'stop', -1.02, -0.02, 4),
  ejecutada('2026-11-04', 'NASDAQ', 'E2', 'largo', 'stop', -1.03, -0.03, 2, { nota: 'Ruptura falsa. Volvió al rango al día siguiente.' }),
  noEjecutada('rechazada', '2026-11-05', 'S&P 500', 'E2', 'largo', 'Clúster ocupado por NASDAQ'),
  ejecutada('2026-11-06', 'NASDAQ', 'E2', 'largo', 'stop', -1.04, -0.04, 3),
  ejecutada('2026-11-09', 'ORO', 'E1', 'largo', 'trail', 1.31, -0.04, 12),
  ejecutada('2026-11-10', 'NASDAQ', 'E2', 'largo', 't15', 0.38, -0.07, 15, { objetivo: false }),
  noEjecutada('ignorada', '2026-11-11', 'BTC', 'E1', 'largo', 'Evento personal', 2, 'Tenía un compromiso familiar a la hora de la ventana.'),
  ejecutada('2026-11-12', 'NASDAQ', 'E2', 'largo', 'stop', -1.02, -0.02, 1),
  ejecutada('2026-11-13', 'EUR/USD', 'E3', 'corto', 'tp', 1.93, -0.07, 7),
  ejecutada('2026-11-16', 'NASDAQ', 'E2', 'largo', 'gap', -1.31, -0.05, 4, { objetivo: false, nota: 'Gap de apertura pasó el stop. Pérdida mayor a 1R.' }),
  noEjecutada('ignorada', '2026-11-17', 'NASDAQ', 'E2', 'largo', 'No confío en esta señal', -1),
  ejecutada('2026-11-18', 'NASDAQ', 'E2', 'largo', 'tp', 1.95, -0.05, 6),
  noEjecutada('vencida', '2026-11-20', 'ORO', 'E1', 'largo', 'La entrada no se activó antes del cierre'),
  ejecutada('2026-11-23', 'NASDAQ', 'E2', 'largo', 'ema50', -0.62, -0.04, 5, { objetivo: true }),
  ejecutada('2026-11-24', 'S&P 500', 'E1', 'largo', 'be', -0.02, -0.02, 5),
]

export const registrosJournal: RegistroJournal[] = filas
  .map((f, i) => ({ ...f, id: `j-${String(i + 1).padStart(2, '0')}` }))
  .sort((a, b) => b.fecha.localeCompare(a.fecha))
