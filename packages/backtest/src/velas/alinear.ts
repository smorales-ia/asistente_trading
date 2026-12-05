// Velas de 4h y diarias alineadas al cierre de sesión del símbolo (RF-04 · RN-19).
//   - copia: lo que ya viene en el timeframe pedido (Yahoo 1d, Binance 4h y 1d) sale igual.
//   - remuestreo 1h → 1d: la sesión D junta las velas 1h que abren desde el cierre de la sesión anterior hasta antes
//     del cierre de D. 1h → 4h: ventanas de 4 horas que terminan en el cierre de D, en cierre − 4h, cierre − 8h…
//     (la primera se recorta en la apertura de la sesión); una vela 1h cae en la ventana que contiene su apertura.
//   Open = el de la primera, high y low = máximo y mínimo, close = el de la última, volumen = suma; `ts_utc` = apertura
//   de la sesión o de la ventana. Sin velas de origen no hay vela; una vela cuyo cierre queda después del cierre de la
//   última vela de origen (a medio formar) no se emite (Spec §5.8: solo velas cerradas).
//   - remuestreo 4h → 1d (tramo Bitstamp de btcusdt, issue #32): igual que desde 1h, con velas de origen de 4 horas;
//     la última vela 4h de origen cierra 4 horas después de su apertura, así que el último día completo sí se emite.
import { isoUtc, type Vela } from '../datos/csv.ts'
import { ordenarUnicas } from '../datos/fuentes.ts'
import { cierreSesionUtc, type SesionUtc } from './horario.ts'
import type { Timeframe } from './origen.ts'

export interface OpcionesAlinear {
  modo: 'remuestreo' | 'copia'
  timeframe: Timeframe
  /** Obligatorio para el re-muestreo. */
  sessionCloseUtc?: SesionUtc
  /** Timeframe de las velas de origen del re-muestreo: `1h` (por defecto) o `4h` (solo para armar el diario). */
  timeframeFuente?: string
}

const HORA = 3_600_000
const CUATRO_HORAS = 4 * HORA
const DIA = 24 * HORA

const fechaDe = (ms: number): string => new Date(ms).toISOString().slice(0, 10)
const masDias = (fecha: string, n: number): string => fechaDe(Date.parse(`${fecha}T00:00:00Z`) + n * DIA)

export function alinearVelas(velas: readonly Vela[], opciones: OpcionesAlinear): Vela[] {
  const ordenadas = ordenarUnicas(
    velas.map((v) => ({ ...v, ts_utc: isoUtc(Date.parse(v.ts_utc)) })),
    (v) => v.ts_utc,
  )
  if (opciones.modo === 'copia') return ordenadas
  const sesion = opciones.sessionCloseUtc
  if (!sesion) throw new Error('alinearVelas: el re-muestreo necesita session_close_utc')
  const fuente = opciones.timeframeFuente ?? '1h'
  if (fuente !== '1h' && !(fuente === '4h' && opciones.timeframe === '1d'))
    throw new Error(`alinearVelas: no se re-muestrea de ${fuente} a ${opciones.timeframe}`)
  const duracionFuente = fuente === '4h' ? CUATRO_HORAS : HORA

  const cierres = new Map<string, number>()
  const cierre = (fecha: string): number => {
    let c = cierres.get(fecha)
    if (c === undefined) {
      c = Date.parse(cierreSesionUtc(sesion, fecha))
      cierres.set(fecha, c)
    }
    return c
  }
  /** Fecha de la sesión a la que pertenece una vela que abre en `t`. */
  const sesionDe = (t: number): string => {
    let d = fechaDe(t)
    for (;;) {
      if (t >= cierre(d)) d = masDias(d, 1)
      else if (t < cierre(masDias(d, -1))) d = masDias(d, -1)
      else return d
    }
  }

  const grupos = new Map<number, { fin: number; vela: Vela }>()
  for (const v of ordenadas) {
    const t = Date.parse(v.ts_utc)
    const d = sesionDe(t)
    const apertura = cierre(masDias(d, -1))
    const fin = cierre(d)
    let inicio = apertura
    let finVentana = fin
    if (opciones.timeframe === '4h') {
      const k = Math.ceil((fin - t) / CUATRO_HORAS)
      inicio = Math.max(apertura, fin - k * CUATRO_HORAS)
      finVentana = fin - (k - 1) * CUATRO_HORAS
    }
    const g = grupos.get(inicio)
    if (!g) {
      grupos.set(inicio, { fin: finVentana, vela: { ...v, ts_utc: isoUtc(inicio) } })
      continue
    }
    g.vela.high = Math.max(g.vela.high, v.high)
    g.vela.low = Math.min(g.vela.low, v.low)
    g.vela.close = v.close
    g.vela.volume += v.volume
  }

  const ultima = ordenadas[ordenadas.length - 1]
  if (!ultima) return []
  const cierreUltima = Date.parse(ultima.ts_utc) + duracionFuente
  return [...grupos.values()].filter((g) => g.fin <= cierreUltima).map((g) => g.vela)
}
