// Catálogo fijo de lo que baja `pnpm backtest descargar <fuente>` (RF-03 · Spec §7.1 · D-01 · D-11). No es un
// parámetro de trading: no vive en `config/` ni entra al hash del pre-registro.
// Rango por defecto (RF-03 S5): desde 2005-01 para Yahoo (RN-24, diseño desde 2005-01-01), 2003-01 para Dukascopy
// (§7.1 «2003+»), 2017-08 para Binance (§7.1), 2011-01 a 2017-12 para Bitstamp (RF-03) y la serie completa de FRED;
// hasta el último mes completo antes del fin del período de prueba (RN-24, 2026-11-01). Stooq no se usa (D-11).
import type { Dato, Vela } from './csv.ts'
import type { Red } from './http.ts'

export interface EntradaCatalogo {
  simbolo: string
  timeframe: string
  /** Primer mes (AAAA-MM). Sin él, la serie completa que dé la fuente. */
  desde?: string
  /** Último mes (AAAA-MM). Sin él, `HASTA_POR_DEFECTO`. */
  hasta?: string
}

export const HASTA_POR_DEFECTO = '2026-10'

const yahoo = (simbolo: string): EntradaCatalogo => ({ simbolo, timeframe: '1d', desde: '2005-01' })
const fred = (simbolo: string): EntradaCatalogo => ({ simbolo, timeframe: '1d' })
const dukascopy = (simbolo: string): EntradaCatalogo => ({ simbolo, timeframe: '1h', desde: '2003-01' })
const binance = (simbolo: string, timeframe: string): EntradaCatalogo => ({ simbolo, timeframe, desde: '2017-08' })

export const FUENTES: Record<string, readonly EntradaCatalogo[]> = {
  yahoo: [yahoo('^GSPC'), yahoo('^NDX'), yahoo('^GDAXI')],
  fred: [fred('DTWEXBGS'), fred('DGS10')],
  dukascopy: [dukascopy('XAUUSD'), dukascopy('EURUSD'), dukascopy('USDJPY'), dukascopy('XAGUSD'), dukascopy('DAX')],
  binance: [binance('BTCUSDT', '4h'), binance('BTCUSDT', '1d'), binance('ETHUSDT', '4h'), binance('ETHUSDT', '1d')],
  bitstamp: [{ simbolo: 'BTCUSD', timeframe: '4h', desde: '2011-01', hasta: '2017-12' }],
}

export const NOMBRES_FUENTES = Object.keys(FUENTES)

// ── Contrato de un descargador (lo usa descargar.ts) ────────────────────────────────────────────────────────────────

/** Lo que una fuente entrega para un mes: velas o, en FRED, una serie diaria. */
export type ArchivoMes =
  | { source_url: string; tipo: 'velas'; velas: Vela[] }
  | { source_url: string; tipo: 'serie'; datos: Dato[] }

export interface Contexto {
  red: Red
  /** Guarda un mes ya bajado (archivo en `data/raw/` + su entrada del manifiesto). */
  guardar: (mes: string, archivo: ArchivoMes) => void
  /** Estado compartido de la corrida (p. ej. la pausa entre meses de Dukascopy). */
  corrida: { llamadasDukascopy: number }
}

/**
 * Baja los meses `meses` de la entrada y llama a `guardar` por cada uno con datos, en orden. `meses` = `null` solo en
 * FRED sin `desde`: la serie completa hasta `hasta`. Un mes sin datos no se guarda. Rechaza si algo falla (lo ya
 * guardado queda).
 */
export type Descargador = (entrada: EntradaCatalogo, meses: readonly string[] | null, hasta: string, ctx: Contexto) => Promise<void>

// ── Meses (AAAA-MM, UTC) ─────────────────────────────────────────────────────────────────────────────────────────────

export const FORMA_MES = /^\d{4}-(0[1-9]|1[0-2])$/

/** Primer instante del mes en ms UTC. */
export function inicioMes(mes: string): number {
  return Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1, 1)
}

/** Primer instante del mes siguiente en ms UTC. */
export function finMes(mes: string): number {
  return Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 1)
}

/** Mes (AAAA-MM) de un instante en ms UTC. */
export const mesDe = (ms: number): string => new Date(ms).toISOString().slice(0, 7)

/** Meses de `desde` a `hasta`, ambos incluidos. */
export function mesesEntre(desde: string, hasta: string): string[] {
  const meses: string[] = []
  for (let t = inicioMes(desde); t <= inicioMes(hasta); t = finMes(mesDe(t))) meses.push(mesDe(t))
  return meses
}

/** Ordena por instante y quita repetidos (se queda con la primera). */
export function ordenarUnicas<T>(filas: readonly T[], clave: (f: T) => string): T[] {
  const vistas = new Set<string>()
  const unicas = filas.filter((f) => {
    const k = clave(f)
    if (vistas.has(k)) return false
    vistas.add(k)
    return true
  })
  return unicas.sort((a, b) => (clave(a) < clave(b) ? -1 : clave(a) > clave(b) ? 1 : 0))
}
