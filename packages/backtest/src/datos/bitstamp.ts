// Bitstamp `ohlc` paginado (Spec §7.1): BTCUSD 4h (paso 14400 s) de 2011 a 2017. Un recorrido por el tramo de meses
// pendientes: cada página pide `limit` velas desde `start`; la siguiente empieza en la última vela + paso; termina con
// una página de menos de `limit` velas o al pasar el fin del tramo. Se guarda por mes.
import { isoUtc, type Vela } from './csv.ts'
import { finMes, inicioMes, mesDe, ordenarUnicas, type Descargador } from './fuentes.ts'
import { pedirConReintentos } from './http.ts'

export const LIMITE_BITSTAMP = 1000
const PASOS: Record<string, number> = { '4h': 14400, '1d': 86400 }

export const urlBitstamp = (par: string, paso: number, start: number, end: number): string =>
  `https://www.bitstamp.net/api/v2/ohlc/${par}/?step=${paso}&limit=${LIMITE_BITSTAMP}&start=${start}&end=${end}`

interface RespuestaOhlc {
  data?: { ohlc?: { timestamp: string; open: string; high: string; low: string; close: string; volume: string }[] }
}

export const descargarBitstamp: Descargador = async (entrada, meses, _hasta, ctx) => {
  const pendientes = [...(meses ?? [])].sort()
  if (pendientes.length === 0) return
  const paso = PASOS[entrada.timeframe]
  if (!paso) throw new Error(`bitstamp: timeframe ${entrada.timeframe} sin paso`)
  const par = entrada.simbolo.toLowerCase()
  const inicio = inicioMes(pendientes[0] as string) / 1000
  const fin = finMes(pendientes[pendientes.length - 1] as string) / 1000 - 1

  const velas: Vela[] = []
  let start = inicio
  for (;;) {
    const url = urlBitstamp(par, paso, start, fin)
    const r = (await (await pedirConReintentos(url, ctx.red)).json()) as RespuestaOhlc
    const pagina = r.data?.ohlc
    if (!Array.isArray(pagina)) throw new Error(`${url}: respuesta de Bitstamp sin «data.ohlc»`)
    let ultima = -1
    for (const f of pagina) {
      const t = Number(f.timestamp)
      const nums = [f.open, f.high, f.low, f.close, f.volume].map(Number)
      if (!Number.isFinite(t) || nums.some((x) => !Number.isFinite(x))) throw new Error(`${url}: vela mal formada`)
      ultima = Math.max(ultima, t)
      if (t < inicio || t > fin) continue
      const [open, high, low, close, volume] = nums as [number, number, number, number, number]
      velas.push({ ts_utc: isoUtc(t * 1000), open, high, low, close, volume })
    }
    if (pagina.length < LIMITE_BITSTAMP) break
    const siguiente = ultima + paso
    if (siguiente <= start || siguiente > fin) break
    start = siguiente
  }

  const quiero = new Set(pendientes)
  const porMes = new Map<string, Vela[]>()
  for (const v of ordenarUnicas(velas, (x) => x.ts_utc)) {
    const mes = mesDe(Date.parse(v.ts_utc))
    if (!quiero.has(mes)) continue
    const filas = porMes.get(mes) ?? []
    filas.push(v)
    porMes.set(mes, filas)
  }
  for (const mes of pendientes) {
    const filas = porMes.get(mes)
    if (filas) ctx.guardar(mes, { source_url: urlBitstamp(par, paso, inicioMes(mes) / 1000, finMes(mes) / 1000 - 1), tipo: 'velas', velas: filas })
  }
}
