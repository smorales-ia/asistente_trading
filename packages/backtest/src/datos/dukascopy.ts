// Dukascopy 1h vía `dukascopy-node` (Spec §7.1): XAUUSD, EURUSD, USDJPY, XAGUSD y DAX, mes a mes con pausa de 2–3 s
// entre dos pedidos seguidos (límites por IP no documentados). Feed en UTC; `timestamp` = apertura de la vela (ms).
// La librería no expone una URL pública: `source_url` es un identificador reproducible (RF-03 S7).
import { readFileSync } from 'node:fs'
import { isoUtc, type Vela } from './csv.ts'
import { finMes, inicioMes, ordenarUnicas, type Descargador } from './fuentes.ts'

/** Pausa entre dos meses seguidos de Dukascopy (Spec §7.1: 2–3 s). */
export const PAUSA_DUKASCOPY_MS = 2500

/** Instrumento de la librería por símbolo del catálogo. */
export const INSTRUMENTOS: Record<string, string> = {
  XAUUSD: 'xauusd',
  EURUSD: 'eurusd',
  USDJPY: 'usdjpy',
  XAGUSD: 'xagusd',
  DAX: 'deuidxeur',
}

/** Timeframe de la librería por timeframe del catálogo. */
const TIMEFRAMES: Record<string, string> = { '1h': 'h1' }

interface FilaDukascopy {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume?: number
}

/** Versión fijada de la librería (la de `package.json`), para el identificador del origen. */
function versionLibreria(): string {
  const p = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
    dependencies?: Record<string, string>
  }
  return p.dependencies?.['dukascopy-node'] ?? 'desconocida'
}

export const idDukascopy = (instrumento: string, tf: string, mes: string): string =>
  `dukascopy-node@${versionLibreria()}?i=${instrumento}&tf=${tf}&mes=${mes}`

export const descargarDukascopy: Descargador = async (entrada, meses, _hasta, ctx) => {
  const instrumento = INSTRUMENTOS[entrada.simbolo]
  const tf = TIMEFRAMES[entrada.timeframe]
  if (!instrumento || !tf) throw new Error(`dukascopy: sin instrumento para ${entrada.simbolo} ${entrada.timeframe}`)
  const { getHistoricalRates } = await import('dukascopy-node')
  for (const mes of meses ?? []) {
    if (ctx.corrida.llamadasDukascopy > 0) await ctx.red.sleep(PAUSA_DUKASCOPY_MS)
    ctx.corrida.llamadasDukascopy++
    const desde = inicioMes(mes)
    const hasta = finMes(mes)
    const filas = (await getHistoricalRates({
      instrument: instrumento as never,
      dates: { from: new Date(desde), to: new Date(hasta) },
      timeframe: tf as never,
      format: 'json',
      priceType: 'bid',
      volumes: true,
      retryCount: 3,
      pauseBetweenRetriesMs: PAUSA_DUKASCOPY_MS,
      failAfterRetryCount: true,
      // Sin navegador headless ni token guardado en ~/.dukascopy-node/: ante un desafío del WAF la librería falla
      // con error y la corrida se detiene (como Stooq en D-11). Activar el modo WAF es decisión de Sergio.
      wafMode: 'off',
      wafTokenCache: false,
    })) as FilaDukascopy[]
    const velas: Vela[] = filas
      .filter((f) => f.timestamp >= desde && f.timestamp < hasta)
      .map((f) => ({ ts_utc: isoUtc(f.timestamp), open: f.open, high: f.high, low: f.low, close: f.close, volume: f.volume ?? 0 }))
    if (velas.length > 0)
      ctx.guardar(mes, { source_url: idDukascopy(instrumento, tf, mes), tipo: 'velas', velas: ordenarUnicas(velas, (v) => v.ts_utc) })
  }
}
