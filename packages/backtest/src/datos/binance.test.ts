import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { descargar } from './descargar.ts'

// RF-03 · C5 a C7. Contrato de la API: ver yahoo.test.ts (descargar). El ZIP y su .CHECKSUM se arman aquí con
// datos inventados (Spec §7.1: el ZIP mensual de data.binance.vision y su .CHECKSUM «<sha256>  <nombre>»).
function archivos(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)],
  )
}

const TABLA = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(b: Buffer): number {
  let c = 0xffffffff
  for (const x of b) c = (TABLA[(c ^ x) & 0xff] as number) ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** ZIP de un solo archivo (método deflate). */
function armarZip(nombre: string, contenido: string): Buffer {
  const datos = Buffer.from(contenido, 'utf8')
  const comp = deflateRawSync(datos)
  const n = Buffer.from(nombre, 'utf8')
  const crc = crc32(datos)
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt16LE(0, 6)
  local.writeUInt16LE(8, 8)
  local.writeUInt16LE(0, 10)
  local.writeUInt16LE(0x21, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(comp.length, 18)
  local.writeUInt32LE(datos.length, 22)
  local.writeUInt16LE(n.length, 26)
  local.writeUInt16LE(0, 28)
  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(20, 4)
  central.writeUInt16LE(20, 6)
  central.writeUInt16LE(0, 8)
  central.writeUInt16LE(8, 10)
  central.writeUInt16LE(0, 12)
  central.writeUInt16LE(0x21, 14)
  central.writeUInt32LE(crc, 16)
  central.writeUInt32LE(comp.length, 20)
  central.writeUInt32LE(datos.length, 24)
  central.writeUInt16LE(n.length, 28)
  central.writeUInt32LE(0, 42)
  const cuerpoLocal = Buffer.concat([local, n, comp])
  const dirCentral = Buffer.concat([central, n])
  const fin = Buffer.alloc(22)
  fin.writeUInt32LE(0x06054b50, 0)
  fin.writeUInt16LE(1, 8)
  fin.writeUInt16LE(1, 10)
  fin.writeUInt32LE(dirCentral.length, 12)
  fin.writeUInt32LE(cuerpoLocal.length, 16)
  return Buffer.concat([cuerpoLocal, dirCentral, fin])
}

/** Filas de klines de Binance (sin encabezado): open_time,open,high,low,close,volume,close_time,... */
function klines(primera: number, paso: number, n: number): string {
  return (
    Array.from({ length: n }, (_, i) => {
      const t = primera + i * paso
      return [t, 100 + i, 110 + i, 90 + i, 105 + i, 12.5 + i, t + paso - 1, 1000 + i, 50, 6, 600, 0].join(',')
    }).join('\n') + '\n'
  )
}

function servir(zip: Buffer, sha: string, nombre: string) {
  return vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
    const u = String(url)
    if (u.endsWith('.zip.CHECKSUM')) return new Response(`${sha}  ${nombre}\n`, { status: 200 })
    if (u.endsWith('.zip')) return new Response(new Uint8Array(zip), { status: 200 })
    return new Response(null, { status: 404 })
  })
}
const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex')
const comun = { sleep: async () => {}, ahora: () => new Date('2026-11-26T20:00:00Z') }
const manifiestoDe = (raiz: string): { path: string; rows: number; source_url: string; first_ts: string }[] => {
  const ruta = join(raiz, 'data', 'manifest.json')
  return existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : []
}

describe('binance · descarga', () => {
  it('C5 · Binance ZIP mensual con CHECKSUM que calza', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'binance-'))
    const nombre = 'BTCUSDT-4h-2024-01'
    const zip = armarZip(`${nombre}.csv`, klines(1704067200000, 14400000, 186))
    const f = servir(zip, sha256(zip), `${nombre}.zip`)
    await descargar('binance', {
      raiz,
      desde: '2024-01',
      hasta: '2024-01',
      simbolo: 'BTCUSDT',
      timeframe: '4h',
      fetch: f as unknown as typeof fetch,
      ...comun,
    })

    const urlZip = `https://data.binance.vision/data/spot/monthly/klines/BTCUSDT/4h/${nombre}.zip`
    const pedidas = f.mock.calls.map((c) => String(c[0]))
    expect(pedidas).toContain(urlZip)
    expect(pedidas).toContain(`${urlZip}.CHECKSUM`)

    const guardados = archivos(join(raiz, 'data', 'raw', 'binance'))
    expect(guardados).toHaveLength(1)
    expect((guardados[0] as string).endsWith('.csv')).toBe(true)
    const m = manifiestoDe(raiz)
    expect(m).toHaveLength(1)
    expect(m[0]?.rows).toBe(186)
    expect(m[0]?.source_url).toBe(urlZip)
  })

  it('C6 · CHECKSUM que no calza no guarda nada', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'binance-'))
    const nombre = 'ETHUSDT-1d-2024-01'
    const zip = armarZip(`${nombre}.csv`, klines(1704067200000, 86400000, 31))
    const f = servir(zip, '0'.repeat(64), `${nombre}.zip`)
    await expect(
      descargar('binance', {
        raiz,
        desde: '2024-01',
        hasta: '2024-01',
        simbolo: 'ETHUSDT',
        timeframe: '1d',
        fetch: f as unknown as typeof fetch,
        ...comun,
      }),
    ).rejects.toThrow(/ETHUSDT-1d-2024-01\.zip/)

    expect(f).toHaveBeenCalled() // gemelo de presencia: sí pidió el ZIP; lo rechazó al comparar
    expect(archivos(join(raiz, 'data', 'raw'))).toHaveLength(0)
    expect(manifiestoDe(raiz).filter((e) => e.path.includes('ETHUSDT') || e.path.includes('2024-01'))).toHaveLength(0)
  })

  it('C7 · microsegundos desde 2025-01', async () => {
    const nombre = 'BTCUSDT-1d-2025-01'
    const url = `https://data.binance.vision/data/spot/monthly/klines/BTCUSDT/1d/${nombre}.zip`
    const bajar = async (primera: number, paso: number) => {
      const raiz = mkdtempSync(join(tmpdir(), 'binance-'))
      const zip = armarZip(`${nombre}.csv`, klines(primera, paso, 31))
      const f = servir(zip, sha256(zip), `${nombre}.zip`)
      await descargar('binance', {
        raiz,
        desde: '2025-01',
        hasta: '2025-01',
        simbolo: 'BTCUSDT',
        timeframe: '1d',
        fetch: f as unknown as typeof fetch,
        ...comun,
      })
      const archivo = archivos(join(raiz, 'data', 'raw', 'binance'))[0] as string
      const lineas = readFileSync(archivo, 'utf8').split('\n').filter((l) => l !== '')
      return { primera: lineas[1] as string, manifiesto: manifiestoDe(raiz) }
    }

    const micro = await bajar(1735689600000000, 86400000000)
    expect(micro.primera.startsWith('2025-01-01T00:00:00Z,')).toBe(true)
    expect(micro.manifiesto[0]?.source_url).toBe(url)
    expect(Date.parse(micro.manifiesto[0]?.first_ts as string)).toBe(1735689600000)

    const milis = await bajar(1735689600000, 86400000)
    expect(milis.primera).toBe(micro.primera)
    expect(Date.parse(milis.manifiesto[0]?.first_ts as string)).toBe(1735689600000)
  })
})
