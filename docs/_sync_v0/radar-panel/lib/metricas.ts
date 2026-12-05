import { REGLAS_DURAS } from './journal-data'
import type { RegistroJournal } from './types'

export const MINIMO_OPERACIONES = 8
export const PF_MINIMO = 1

const NOMBRES_MES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

/** "2026-11" a partir de la fecha en hora de Chile. */
export function claveMes(fecha: string) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit' })
    .formatToParts(new Date(fecha))
  const anio = p.find((x) => x.type === 'year')?.value
  const mes = p.find((x) => x.type === 'month')?.value
  return `${anio}-${mes}`
}

export function nombreMes(clave: string) {
  const [anio, mes] = clave.split('-').map(Number)
  return `${NOMBRES_MES[mes - 1]} ${anio}`
}

export function mesesDisponibles(registros: RegistroJournal[]) {
  return [...new Set(registros.map((r) => claveMes(r.fecha)))].sort().reverse()
}

export type MetricaCombinacion = {
  clave: string
  estrategia: string
  activo: string
  operaciones: number
  profit_factor: number | null
  drawdown_r: number
  expectativa_r: number
  acierto_pct: number
  ignoradas: number
  ignoradas_ganadoras: number
  salidas_duras: number
  salidas_duras_objetivo: number
}

function ordenCronologico(a: RegistroJournal, b: RegistroJournal) {
  return a.fecha.localeCompare(b.fecha)
}

/** Profit factor: ganancia bruta / pérdida bruta. null si no hubo pérdidas. */
export function profitFactor(rs: number[]) {
  const ganancia = rs.filter((r) => r > 0).reduce((s, r) => s + r, 0)
  const perdida = Math.abs(rs.filter((r) => r < 0).reduce((s, r) => s + r, 0))
  if (perdida === 0) return null
  return ganancia / perdida
}

/** Mayor caída desde un máximo de la curva acumulada, en R (≤ 0). */
export function drawdown(rs: number[]) {
  let acumulado = 0
  let maximo = 0
  let peor = 0
  for (const r of rs) {
    acumulado += r
    maximo = Math.max(maximo, acumulado)
    peor = Math.min(peor, acumulado - maximo)
  }
  return peor
}

export function metricasPorCombinacion(registros: RegistroJournal[]): MetricaCombinacion[] {
  const grupos = new Map<string, RegistroJournal[]>()
  for (const r of [...registros].sort(ordenCronologico)) {
    const clave = `${r.estrategia.split(' ')[0]} · ${r.activo}`
    grupos.set(clave, [...(grupos.get(clave) ?? []), r])
  }

  return [...grupos.entries()]
    .map(([clave, filas]) => {
      const ejecutadas = filas.filter((f) => f.resultado === 'ejecutada' && f.r_real !== null)
      const rs = ejecutadas.map((f) => f.r_real as number)
      const ignoradas = filas.filter((f) => f.resultado === 'ignorada')
      const duras = ejecutadas.filter((f) => f.motivo_cierre && REGLAS_DURAS.includes(f.motivo_cierre))
      return {
        clave,
        estrategia: filas[0].estrategia,
        activo: filas[0].activo,
        operaciones: rs.length,
        profit_factor: profitFactor(rs),
        drawdown_r: drawdown(rs),
        expectativa_r: rs.length ? rs.reduce((s, r) => s + r, 0) / rs.length : 0,
        acierto_pct: rs.length ? (rs.filter((r) => r > 0).length / rs.length) * 100 : 0,
        ignoradas: ignoradas.length,
        ignoradas_ganadoras: ignoradas.filter((f) => (f.r_hipotetico ?? 0) > 0).length,
        salidas_duras: duras.length,
        salidas_duras_objetivo: duras.filter((f) => f.habria_llegado_objetivo).length,
      }
    })
    .sort((a, b) => b.operaciones - a.operaciones || a.clave.localeCompare(b.clave))
}

export function propuestasDePausa(metricas: MetricaCombinacion[]) {
  return metricas.filter(
    (m) => m.operaciones >= MINIMO_OPERACIONES && m.profit_factor !== null && m.profit_factor < PF_MINIMO,
  )
}

export type PuntoCurva = { fecha: string; capital: number }

/** Curva de capital desde el capital inicial, una muestra por operación cerrada. */
export function curvaDeCapital(registrosOrdenados: RegistroJournal[], capitalInicial: number): PuntoCurva[] {
  let capital = capitalInicial
  const puntos: PuntoCurva[] = []
  for (const r of registrosOrdenados) {
    if (r.resultado !== 'ejecutada' || r.resultado_usd === null) continue
    capital += r.resultado_usd
    puntos.push({ fecha: r.fecha, capital })
  }
  return puntos
}

export function capitalAlInicioDelMes(todos: RegistroJournal[], mes: string, capitalBase: number) {
  return todos
    .filter((r) => claveMes(r.fecha) < mes && r.resultado_usd !== null)
    .reduce((s, r) => s + (r.resultado_usd as number), capitalBase)
}
