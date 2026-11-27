import { CAPITAL_INICIAL, PERIODOS, nombreEstrategia, nombreTimeframe, type Corrida, type ResumenCorrida } from './backtest'
import { fechaCsv, filasACsv, numeroCsv } from './csv'

export function resumenACsv(corridas: ResumenCorrida[]) {
  return filasACsv(
    [
      'codigo',
      'estrategia',
      'activo',
      'timeframe',
      'periodo',
      'variante',
      'operaciones',
      'profit_factor',
      't_stat',
      'drawdown_max_pct',
      'retorno_neto_pct',
      'expectativa_r',
      'clasificacion',
      'motivo',
      'hash_parametros',
    ],
    corridas.map((c) => [
      c.codigo,
      nombreEstrategia(c.estrategia),
      c.activo,
      nombreTimeframe(c.timeframe),
      PERIODOS[c.periodo].nombre,
      c.variante,
      String(c.metricas.operaciones),
      numeroCsv(c.metricas.profit_factor, 2),
      numeroCsv(c.metricas.t_stat, 2),
      numeroCsv(c.metricas.drawdown_max_pct, 1),
      numeroCsv(c.metricas.retorno_neto_pct, 1),
      numeroCsv(c.metricas.expectativa_r, 2),
      c.clasificacion === 'aprobada' ? 'Aprobada' : 'Descartada',
      c.motivo,
      c.hash_parametros,
    ]),
  )
}

export function operacionesACsv(c: Corrida) {
  return filasACsv(
    ['N', 'Entrada', 'Salida', 'Días', 'Lado', 'Salida por', 'Costo R', 'R neto', 'Capital USD'],
    c.operaciones.map((o) => [
      String(o.n),
      fechaCsv(o.entrada),
      fechaCsv(o.salida),
      String(o.dias),
      o.lado,
      o.motivo_salida,
      numeroCsv(o.costo_r, 2),
      numeroCsv(o.r_neto, 2),
      numeroCsv(o.capital, 0),
    ]),
  )
}

export function curvaACsv(c: Corrida) {
  let pico = CAPITAL_INICIAL
  const filas = [[fechaCsv(`${PERIODOS[c.periodo].desde}T12:00:00Z`), numeroCsv(CAPITAL_INICIAL, 0), numeroCsv(0, 1)]]
  for (const o of c.operaciones) {
    pico = Math.max(pico, o.capital)
    filas.push([fechaCsv(o.salida), numeroCsv(o.capital, 0), numeroCsv(((o.capital - pico) / pico) * 100, 1)])
  }
  return filasACsv(['Fecha', 'Capital USD', 'Drawdown %'], filas)
}
