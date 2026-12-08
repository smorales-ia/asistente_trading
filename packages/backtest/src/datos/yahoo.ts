// Yahoo, gráfico v8 (Spec §7.1 · D-11): `^GSPC`, `^NDX`, `^GDAXI` diarios, un pedido por serie (#46): del primer mes
// pendiente al último; la respuesta se parte por mes al guardar y solo se guardan los meses pendientes (la caché por
// mes de `data/raw/` no cambia). Ante 429 espera mucho más que las otras fuentes (`REINTENTOS_YAHOO`).
// Una vela con algún precio `null` no se guarda (no se inventan precios, RF-03 S9); el volumen `null` va como 0.
import { isoUtc, type Vela } from './csv.ts'
import { finMes, inicioMes, ordenarUnicas, type Descargador } from './fuentes.ts'
import { pedirConReintentos, USER_AGENT, type OpcionReintentos } from './http.ts'

const BASE = 'https://query1.finance.yahoo.com/v8/finance/chart/'

/** Reintentos de Yahoo (#46): 6 intentos con esperas de 15, 30, 60, 120 y 240 s; `Retry-After` hasta 300 s. */
export const REINTENTOS_YAHOO: OpcionReintentos = { intentos: 6, esperaBaseMs: 15000, esperaMaxMs: 300000 }

/** URL v8 de `desde` a `hasta` (meses AAAA-MM, ambos incluidos; sin `hasta`, solo `desde`). */
export function urlYahoo(simbolo: string, timeframe: string, desde: string, hasta: string = desde): string {
  const p1 = inicioMes(desde) / 1000
  const p2 = finMes(hasta) / 1000
  return `${BASE}${encodeURIComponent(simbolo)}?period1=${p1}&period2=${p2}&interval=${timeframe}`
}

interface RespuestaV8 {
  chart?: {
    result?: {
      timestamp?: number[]
      indicators?: { quote?: { open?: (number | null)[]; high?: (number | null)[]; low?: (number | null)[]; close?: (number | null)[]; volume?: (number | null)[] }[] }
    }[] | null
    error?: unknown
  }
}

/** Velas del mes `mes` de una respuesta v8 (solo las de ese mes). */
export function velasYahoo(cuerpo: RespuestaV8, mes: string, url: string): Vela[] {
  const chart = cuerpo.chart
  if (!chart || (chart.error !== null && chart.error !== undefined)) throw new Error(`${url}: respuesta de Yahoo con error`)
  const r = chart.result?.[0]
  if (!r) throw new Error(`${url}: respuesta de Yahoo sin resultado`)
  const ts = r.timestamp ?? []
  const q = r.indicators?.quote?.[0] ?? {}
  const desde = inicioMes(mes)
  const hasta = finMes(mes)
  const velas: Vela[] = []
  ts.forEach((t, i) => {
    const ms = t * 1000
    if (ms < desde || ms >= hasta) return
    const open = q.open?.[i]
    const high = q.high?.[i]
    const low = q.low?.[i]
    const close = q.close?.[i]
    if (typeof open !== 'number' || typeof high !== 'number' || typeof low !== 'number' || typeof close !== 'number') return
    const volume = q.volume?.[i]
    velas.push({ ts_utc: isoUtc(ms), open, high, low, close, volume: typeof volume === 'number' ? volume : 0 })
  })
  return ordenarUnicas(velas, (v) => v.ts_utc)
}

export const descargarYahoo: Descargador = async (entrada, meses, _hasta, ctx) => {
  const pendientes = [...(meses ?? [])].sort()
  const primero = pendientes[0]
  const ultimo = pendientes[pendientes.length - 1]
  if (primero === undefined || ultimo === undefined) return
  const url = urlYahoo(entrada.simbolo, entrada.timeframe, primero, ultimo)
  const r = await pedirConReintentos(url, ctx.red, { headers: { 'User-Agent': USER_AGENT } }, REINTENTOS_YAHOO)
  const cuerpo = (await r.json()) as RespuestaV8
  // solo los meses pendientes: los ya cubiertos que caen dentro del rango no se reescriben
  for (const mes of pendientes) {
    const velas = velasYahoo(cuerpo, mes, url)
    if (velas.length > 0) ctx.guardar(mes, { source_url: url, tipo: 'velas', velas })
  }
}
