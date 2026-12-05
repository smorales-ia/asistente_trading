// Binance, ZIP mensual de data.binance.vision (Spec §7.1): BTCUSDT y ETHUSDT en 4h y 1d. Cada ZIP se verifica contra
// su `.CHECKSUM` (sha256 de los bytes del ZIP) antes de convertir; si no calza, el mes no se guarda. El ZIP no se
// guarda (RF-03 S8). `open_time` viene en milisegundos o, desde 2025-01, en microsegundos: ambos son el mismo instante.
import { inflateRawSync } from 'node:zlib'
import { isoUtc, type Vela } from './csv.ts'
import { finMes, inicioMes, ordenarUnicas, type Descargador } from './fuentes.ts'
import { pedirConReintentos } from './http.ts'
import { sha256 } from './manifiesto.ts'

const BASE = 'https://data.binance.vision/data/spot/monthly/klines/'

export const nombreZip = (simbolo: string, timeframe: string, mes: string): string => `${simbolo}-${timeframe}-${mes}.zip`
export const urlBinance = (simbolo: string, timeframe: string, mes: string): string =>
  `${BASE}${simbolo}/${timeframe}/${nombreZip(simbolo, timeframe, mes)}`

/** Contenido del primer `.csv` de un ZIP (método deflate o sin comprimir), leído con su directorio central. */
export function leerZip(zip: Buffer, nombre: string): string {
  let fin = -1
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - 0xffff); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) {
      fin = i
      break
    }
  }
  if (fin < 0) throw new Error(`${nombre}: no es un ZIP válido`)
  const total = zip.readUInt16LE(fin + 10)
  let p = zip.readUInt32LE(fin + 16)
  for (let k = 0; k < total; k++) {
    if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error(`${nombre}: directorio central dañado`)
    const metodo = zip.readUInt16LE(p + 10)
    const comprimido = zip.readUInt32LE(p + 20)
    const largoNombre = zip.readUInt16LE(p + 28)
    const largoExtra = zip.readUInt16LE(p + 30)
    const largoComentario = zip.readUInt16LE(p + 32)
    const local = zip.readUInt32LE(p + 42)
    const archivo = zip.subarray(p + 46, p + 46 + largoNombre).toString('utf8')
    p += 46 + largoNombre + largoExtra + largoComentario
    if (!archivo.toLowerCase().endsWith('.csv')) continue
    if (zip.readUInt32LE(local) !== 0x04034b50) throw new Error(`${nombre}: cabecera local dañada`)
    const inicio = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const datos = zip.subarray(inicio, inicio + comprimido)
    if (metodo === 0) return datos.toString('utf8')
    if (metodo === 8) return inflateRawSync(datos).toString('utf8')
    throw new Error(`${nombre}: método de compresión ${metodo} no soportado`)
  }
  throw new Error(`${nombre}: el ZIP no trae un .csv`)
}

/** `open_time` en milisegundos (los de microsegundos tienen 16 dígitos). */
export const aMilisegundos = (t: number): number => (t >= 1e14 ? Math.floor(t / 1000) : t)

/** Velas del mes de un CSV de klines (sin encabezado; si trae uno, se salta). */
export function velasBinance(csv: string, mes: string, nombre: string): Vela[] {
  const desde = inicioMes(mes)
  const hasta = finMes(mes)
  const velas: Vela[] = []
  for (const linea of csv.split('\n').map((l) => l.replace(/\r$/, '').trim())) {
    if (linea === '') continue
    const c = linea.split(',')
    if (!/^\d+$/.test(c[0] ?? '')) continue // encabezado
    const [t, open, high, low, close, volume] = c.slice(0, 6).map(Number) as number[]
    const nums = [open, high, low, close, volume]
    if (nums.some((x) => x === undefined || !Number.isFinite(x))) throw new Error(`${nombre}: fila mal formada «${linea}»`)
    const ms = aMilisegundos(t as number)
    if (ms < desde || ms >= hasta) continue
    velas.push({ ts_utc: isoUtc(ms), open: open as number, high: high as number, low: low as number, close: close as number, volume: volume as number })
  }
  return ordenarUnicas(velas, (v) => v.ts_utc)
}

export const descargarBinance: Descargador = async (entrada, meses, _hasta, ctx) => {
  for (const mes of meses ?? []) {
    const nombre = nombreZip(entrada.simbolo, entrada.timeframe, mes)
    const url = urlBinance(entrada.simbolo, entrada.timeframe, mes)
    const zip = Buffer.from(await (await pedirConReintentos(url, ctx.red)).arrayBuffer())
    const checksum = (await (await pedirConReintentos(`${url}.CHECKSUM`, ctx.red)).text()).trim().split(/\s+/)[0] ?? ''
    if (checksum.toLowerCase() !== sha256(zip))
      throw new Error(`${nombre}: el sha256 del ZIP no calza con su .CHECKSUM; el mes no se guarda`)
    const velas = velasBinance(leerZip(zip, nombre), mes, nombre)
    if (velas.length > 0) ctx.guardar(mes, { source_url: url, tipo: 'velas', velas })
  }
}
