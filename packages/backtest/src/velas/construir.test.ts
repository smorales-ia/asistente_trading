import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { CARPETA_CONFIG, leerConfiguracion } from '../config.ts'
import { cierreSesionUtc } from './horario.ts'
import { ejecutarVelas } from './construir.ts'

// RF-04 · C10 a C14.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   ejecutarVelas({ raiz, carpetaConfig, actualizarEventos, fetch, sleep, ahora }):
//     Promise<{ codigo: number; stdout: string; stderr: string }>
//   - raiz: carpeta del paquete (temporal); lee raiz/data/manifest.json + raiz/data/raw/** y escribe raiz/data/velas/*.csv
//   - carpetaConfig: carpeta con instruments.yaml (y los otros 3 archivos de config/, como leerConfiguracion)
//   - actualizarEventos(opciones): Promise<Resultado> = la orden de eventos de eventos.ts, simulada aquí
const H = 3600_000
const ENCABEZADO = 'ts_utc,open,high,low,close,volume'
const iso = (ms: number): string => new Date(ms).toISOString().replace('.000Z', 'Z')

interface Serie {
  fuente: string
  simbolo: string
  tf: string
  desde: string
  n: number
  paso: number
  base?: number
}

/** Escribe en `raiz/data/raw` (disposición de RF-03 S3) y el manifiesto que los declara. */
function sembrar(raiz: string, series: Serie[]): void {
  const entradas: Record<string, unknown>[] = []
  for (const s of series) {
    const t0 = Date.parse(s.desde)
    const porMes = new Map<string, string[]>()
    for (let i = 0; i < s.n; i++) {
      const ts = iso(t0 + i * s.paso)
      const b = (s.base ?? 100) + i
      const fila = `${ts},${b},${b + 2.5},${b - 1.5},${b + 0.5},${10 + (i % 5)}`
      const mes = ts.slice(0, 7)
      porMes.set(mes, [...(porMes.get(mes) ?? []), fila])
    }
    for (const [mes, filas] of porMes) {
      const path = `data/raw/${s.fuente}/${s.simbolo.replace(/[^A-Za-z0-9_-]/g, '')}/${s.tf}/${mes}.csv`
      const contenido = [ENCABEZADO, ...filas].join('\n') + '\n'
      mkdirSync(dirname(join(raiz, path)), { recursive: true })
      writeFileSync(join(raiz, path), contenido)
      entradas.push({
        path,
        source_url: 'https://ejemplo.invalid/x',
        downloaded_at_utc: '2026-11-26T20:00:00Z',
        rows: filas.length,
        first_ts: (filas[0] as string).split(',')[0],
        last_ts: (filas[filas.length - 1] as string).split(',')[0],
        sha256: createHash('sha256').update(contenido).digest('hex'),
      })
    }
  }
  entradas.sort((a, b) => (String(a.path) < String(b.path) ? -1 : 1))
  mkdirSync(join(raiz, 'data'), { recursive: true })
  writeFileSync(join(raiz, 'data', 'manifest.json'), JSON.stringify(entradas, null, 2) + '\n')
}

const SESION_XAU = '    session_close_utc: {invierno: "22:00", verano: "21:00"}'
function config(activos: Record<string, string>): string {
  const bloques = Object.entries(activos).map(([id, sesion]) => `  ${id}:\n    nombre: "${id}"\n${sesion}\n`)
  return `activos:\n${bloques.join('')}`
}
function carpetaConfig(instruments: string): string {
  const d = mkdtempSync(join(tmpdir(), 'velas-config-'))
  cpSync(CARPETA_CONFIG, d, { recursive: true })
  writeFileSync(join(d, 'instruments.yaml'), instruments)
  return d
}

const OK = { codigo: 0, stdout: '', stderr: '' }
async function correr(raiz: string, instruments: string) {
  return ejecutarVelas({
    raiz,
    carpetaConfig: carpetaConfig(instruments),
    actualizarEventos: vi.fn(async () => OK),
    fetch: vi.fn(async () => {
      throw new Error('red prohibida en tests')
    }) as unknown as typeof fetch,
    sleep: async () => {},
    ahora: () => new Date('2026-11-26T20:00:00Z'),
  })
}
const texto = (r: { stdout: string; stderr: string }): string => r.stdout + r.stderr
const velasEscritas = (raiz: string): string[] => {
  const d = join(raiz, 'data', 'velas')
  return existsSync(d) ? readdirSync(d).sort() : []
}
const sha = (ruta: string): string => createHash('sha256').update(readFileSync(ruta)).digest('hex')

// XAUUSD 1h: desde el domingo 2024-01-14T22:00Z, 72 horas (sesiones del lunes 15, martes 16 y miércoles 17)
const XAU_1H: Serie = { fuente: 'dukascopy', simbolo: 'XAUUSD', tf: '1h', desde: '2024-01-14T22:00:00Z', n: 72, paso: H, base: 2050 }
// Empalme de btcusdt (SC-24): Bitstamp hasta 2017-08-16 y Binance desde 2017-08-17
const BTC_BS: Serie = { fuente: 'bitstamp', simbolo: 'BTCUSD', tf: '4h', desde: '2017-08-15T00:00:00Z', n: 24, paso: 4 * H, base: 4000 }
const BTC_4H: Serie = { fuente: 'binance', simbolo: 'BTCUSDT', tf: '4h', desde: '2017-08-17T04:00:00Z', n: 11, paso: 4 * H, base: 4300 }
const BTC_1D: Serie = { fuente: 'binance', simbolo: 'BTCUSDT', tf: '1d', desde: '2017-08-17T00:00:00Z', n: 2, paso: 24 * H, base: 4300 }
const SESION_BTC = '    session_close_utc: {invierno: "00:00", verano: "00:00"}'
const filasNum = (raiz: string, nombre: string): (string | number)[][] =>
  readFileSync(join(raiz, 'data', 'velas', nombre), 'utf8')
    .split('\n')
    .filter((l) => l !== '')
    .slice(1)
    .map((l) => l.split(',').map((v, i) => (i === 0 ? v : Number(v))))

describe('construir · orden velas', () => {
  it('C10 · archivos de velas canónicos y reproducibles', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'velas-'))
    sembrar(raiz, [XAU_1H, BTC_BS, BTC_4H, BTC_1D])
    const yaml = config({ xauusd: SESION_XAU, btcusdt: SESION_BTC })

    const r = await correr(raiz, yaml)
    expect(r.codigo).toBe(0)
    expect(velasEscritas(raiz)).toEqual(['btcusdt_1d.csv', 'btcusdt_4h.csv', 'xauusd_1d.csv', 'xauusd_4h.csv'])
    for (const nombre of velasEscritas(raiz)) {
      const lineas = readFileSync(join(raiz, 'data', 'velas', nombre), 'utf8').split('\n').filter((l) => l !== '')
      expect(lineas[0]).toBe(ENCABEZADO)
      expect(lineas.length).toBeGreaterThan(1)
      const claves = lineas.slice(1).map((l) => l.split(',')[0] as string)
      for (const k of claves) expect(k).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
      expect(claves).toEqual([...claves].sort())
      for (const l of lineas.slice(1)) expect(l.split(',')).toHaveLength(6)
    }
    // gemelo de presencia del re-muestreo: 3 sesiones diarias y 18 velas 4h de XAUUSD
    const xau1d = readFileSync(join(raiz, 'data', 'velas', 'xauusd_1d.csv'), 'utf8').split('\n').filter((l) => l !== '')
    expect(xau1d.slice(1).map((l) => l.split(',')[0])).toEqual(['2024-01-14T22:00:00Z', '2024-01-15T22:00:00Z', '2024-01-16T22:00:00Z'])

    const antes = velasEscritas(raiz).map((n) => sha(join(raiz, 'data', 'velas', n)))
    const r2 = await correr(raiz, yaml)
    expect(r2.codigo).toBe(0)
    const despues = velasEscritas(raiz).map((n) => sha(join(raiz, 'data', 'velas', n)))
    expect(despues).toEqual(antes)
  })

  it('C1 · btcusdt 4h: Bitstamp hasta 2017-08-16 y Binance desde 2017-08-17', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'velas-'))
    sembrar(raiz, [BTC_BS, BTC_4H, BTC_1D])
    const r = await correr(raiz, config({ btcusdt: SESION_BTC }))
    expect(r.codigo).toBe(0)
    const f = filasNum(raiz, 'btcusdt_4h.csv')
    expect(f).toHaveLength(23)
    expect(f.slice(0, 12).map((x) => x[0])).toEqual(Array.from({ length: 12 }, (_, i) => iso(Date.parse('2017-08-15T00:00:00Z') + i * 4 * H)))
    expect(f.slice(0, 12).map((x) => x[1])).toEqual(Array.from({ length: 12 }, (_, i) => 4000 + i))
    expect(f.slice(12).map((x) => x[0])).toEqual(Array.from({ length: 11 }, (_, i) => iso(Date.parse('2017-08-17T04:00:00Z') + i * 4 * H)))
    expect(f.slice(12).map((x) => x[1])).toEqual(Array.from({ length: 11 }, (_, i) => 4300 + i))
    const bs = filasNum(raiz, 'btcusdt_4h.csv').slice(0, 12)
    const fuente = readFileSync(join(raiz, 'data', 'raw', 'bitstamp', 'BTCUSD', '4h', '2017-08.csv'), 'utf8')
      .split('\n').filter((l) => l !== '').slice(1, 13).map((l) => l.split(',').map((v, i) => (i === 0 ? v : Number(v))))
    expect(bs).toEqual(fuente)
    expect(f.some((x) => x[0] === '2017-08-17T00:00:00Z')).toBe(false)
    expect(f.some((x) => (x[1] as number) >= 4012 && (x[1] as number) <= 4023)).toBe(false)
  })

  it('C2 · btcusdt diario: Bitstamp 4h re-muestreado hasta 2017-08-16 y Binance 1d desde 2017-08-17', async () => {
    const esperado = [
      ['2017-08-15T00:00:00Z', 4000, 4007.5, 3998.5, 4005.5, 70],
      ['2017-08-16T00:00:00Z', 4006, 4013.5, 4004.5, 4011.5, 71],
      ['2017-08-17T00:00:00Z', 4300, 4302.5, 4298.5, 4300.5, 10],
      ['2017-08-18T00:00:00Z', 4301, 4303.5, 4299.5, 4301.5, 11],
    ]
    for (const n of [24, 12]) {
      const raiz = mkdtempSync(join(tmpdir(), 'velas-'))
      sembrar(raiz, [{ ...BTC_BS, n }, BTC_4H, BTC_1D])
      const r = await correr(raiz, config({ btcusdt: SESION_BTC }))
      expect(r.codigo, String(n)).toBe(0)
      expect(filasNum(raiz, 'btcusdt_1d.csv'), String(n)).toEqual(esperado)
    }
  })

  it('C3 · falta un tramo del empalme y la orden falla', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'velas-'))
    sembrar(raiz, [BTC_4H, BTC_1D])
    const r = await correr(raiz, config({ btcusdt: SESION_BTC }))
    expect(r.codigo).not.toBe(0)
    expect(texto(r)).toContain('btcusdt')
    expect(texto(r)).toContain('bitstamp')
    expect(velasEscritas(raiz)).toEqual([])

    const raiz2 = mkdtempSync(join(tmpdir(), 'velas-'))
    sembrar(raiz2, [BTC_BS])
    const r2 = await correr(raiz2, config({ btcusdt: SESION_BTC }))
    expect(r2.codigo).not.toBe(0)
    expect(texto(r2)).toContain('btcusdt')
    expect(texto(r2)).toContain('binance')
    expect(velasEscritas(raiz2)).toEqual([])
  })

  it('C4 · cierre pendiente: btcusdt sin diario y con 4h', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'velas-'))
    sembrar(raiz, [BTC_BS, BTC_4H, BTC_1D])
    const r = await correr(raiz, config({ btcusdt: '    session_close_utc: null' }))
    expect(r.codigo).toBe(0)
    expect(velasEscritas(raiz)).toEqual(['btcusdt_4h.csv'])
    expect(filasNum(raiz, 'btcusdt_4h.csv')).toHaveLength(23)
    expect(texto(r)).toContain('btcusdt')
    expect(texto(r)).toContain('session_close_utc')
  })

  it('C11 · cierre de sesión ausente o mal formado hace fallar la orden', async () => {
    const casos: Record<string, string> = {
      'sin la clave': '    clase: oro',
      'sin verano': '    session_close_utc: {invierno: "22:00"}',
      'hora inválida': '    session_close_utc: {invierno: "25:00", verano: "21:00"}',
    }
    for (const [caso, sesion] of Object.entries(casos)) {
      const raiz = mkdtempSync(join(tmpdir(), 'velas-'))
      sembrar(raiz, [XAU_1H])
      const r = await correr(raiz, config({ xauusd: sesion }))
      expect(r.codigo, caso).not.toBe(0)
      expect(texto(r), caso).toContain('xauusd')
      expect(velasEscritas(raiz), caso).toEqual([])
    }
    // gemelo de presencia: con el cierre bien formado, la misma entrada sí escribe
    const raiz = mkdtempSync(join(tmpdir(), 'velas-'))
    sembrar(raiz, [XAU_1H])
    expect((await correr(raiz, config({ xauusd: SESION_XAU }))).codigo).toBe(0)
    expect(velasEscritas(raiz)).toEqual(['xauusd_1d.csv', 'xauusd_4h.csv'])
  })

  it('C12 · cierre pendiente: sin 4h de dax y la orden sigue', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'velas-'))
    const gdaxi: Serie = { fuente: 'yahoo', simbolo: '^GDAXI', tf: '1d', desde: '2024-01-02T00:00:00Z', n: 5, paso: 24 * H, base: 16000 }
    const dax1h: Serie = { fuente: 'dukascopy', simbolo: 'DAX', tf: '1h', desde: '2024-01-14T22:00:00Z', n: 48, paso: H, base: 16000 }
    sembrar(raiz, [gdaxi, dax1h, XAU_1H])
    const r = await correr(raiz, config({ dax: '    session_close_utc: null', xauusd: SESION_XAU }))

    expect(r.codigo).toBe(0)
    expect(velasEscritas(raiz)).toEqual(['dax_1d.csv', 'xauusd_1d.csv', 'xauusd_4h.csv'])
    expect(existsSync(join(raiz, 'data', 'velas', 'dax_4h.csv'))).toBe(false)
    expect(texto(r)).toContain('dax')
    expect(texto(r)).toContain('session_close_utc')

    const filas = (ruta: string): string[][] =>
      readFileSync(ruta, 'utf8').split('\n').filter((l) => l !== '').slice(1).map((l) => l.split(','))
    const origen = filas(join(raiz, 'data', 'raw', 'yahoo', 'GDAXI', '1d', '2024-01.csv'))
    const salida = filas(join(raiz, 'data', 'velas', 'dax_1d.csv'))
    expect(salida).toHaveLength(5)
    expect(salida.map((f) => [f[0], ...f.slice(1).map(Number)])).toEqual(origen.map((f) => [f[0], ...f.slice(1).map(Number)]))
  })

  it('C13 · activo sin datos de origen hace fallar la orden', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'velas-'))
    sembrar(raiz, [XAU_1H])
    const r = await correr(raiz, config({ xauusd: SESION_XAU, btcusdt: '    session_close_utc: null' }))
    expect(r.codigo).not.toBe(0)
    expect(texto(r)).toContain('btcusdt')
    expect(velasEscritas(raiz)).toEqual([])
  })

  it('C14 · XAUUSD cierra 22:00 en invierno y 21:00 en verano con la tabla de horario real', () => {
    const instruments = leerConfiguracion().instruments as { activos: Record<string, { session_close_utc: { invierno: string; verano: string } }> }
    const sesion = instruments.activos.xauusd?.session_close_utc as { invierno: string; verano: string }
    expect(cierreSesionUtc(sesion, '2024-01-15')).toBe('2024-01-15T22:00:00Z')
    expect(cierreSesionUtc(sesion, '2024-07-15')).toBe('2024-07-15T21:00:00Z')
  })
})
