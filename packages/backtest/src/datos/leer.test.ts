import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { leerCrudo } from './leer.ts'

// RF-03 · C24.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   leerCrudo(raiz, { fuente, simbolo, timeframe }): Promise<{ ts_utc: string; open: number; high: number; low: number; close: number; volume: number }[]>
//   Lee a través de data/manifest.json los archivos data/raw/<fuente>/<símbolo>/<tf>/<AAAA-MM>.csv (S3 de RF-03).
const ENCABEZADO = 'ts_utc,open,high,low,close,volume'

function sembrar(raiz: string, archivos: { path: string; filas: string[] }[]): void {
  const entradas = archivos.map(({ path, filas }) => {
    const contenido = [ENCABEZADO, ...filas].join('\n') + '\n'
    mkdirSync(dirname(join(raiz, path)), { recursive: true })
    writeFileSync(join(raiz, path), contenido)
    return {
      path,
      source_url: 'https://ejemplo.invalid/x',
      downloaded_at_utc: '2026-11-26T20:00:00Z',
      rows: filas.length,
      first_ts: (filas[0] as string).split(',')[0],
      last_ts: (filas[filas.length - 1] as string).split(',')[0],
      sha256: createHash('sha256').update(contenido).digest('hex'),
    }
  })
  entradas.sort((a, b) => (a.path < b.path ? -1 : 1))
  mkdirSync(join(raiz, 'data'), { recursive: true })
  writeFileSync(join(raiz, 'data', 'manifest.json'), JSON.stringify(entradas, null, 2) + '\n')
}

describe('leer · lector de data/raw', () => {
  it('C24 · lector de data/raw para RF-04', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'leer-'))
    sembrar(raiz, [
      // febrero se declara antes que enero: el lector ordena por ts_utc, no por el orden del manifiesto
      {
        path: 'data/raw/binance/BTCUSDT/4h/2024-02.csv',
        filas: ['2024-02-01T00:00:00Z,43000.5,43100,42900.25,43050,12.5', '2024-02-01T04:00:00Z,43050,43200,43000,43150.75,8'],
      },
      {
        path: 'data/raw/binance/BTCUSDT/4h/2024-01.csv',
        filas: [
          '2024-01-01T00:00:00Z,42000.5,42100,41900.25,42050,10.5',
          '2024-01-01T04:00:00Z,42050,42200,42000,42150.75,7',
          '2024-01-01T08:00:00Z,42150.75,42300,42100,42250,9.125',
        ],
      },
      { path: 'data/raw/yahoo/GSPC/1d/2024-01.csv', filas: ['2024-01-02T00:00:00Z,4700,4720,4690,4710,0'] },
    ])

    const velas = await leerCrudo(raiz, { fuente: 'binance', simbolo: 'BTCUSDT', timeframe: '4h' })
    expect(velas).toEqual([
      { ts_utc: '2024-01-01T00:00:00Z', open: 42000.5, high: 42100, low: 41900.25, close: 42050, volume: 10.5 },
      { ts_utc: '2024-01-01T04:00:00Z', open: 42050, high: 42200, low: 42000, close: 42150.75, volume: 7 },
      { ts_utc: '2024-01-01T08:00:00Z', open: 42150.75, high: 42300, low: 42100, close: 42250, volume: 9.125 },
      { ts_utc: '2024-02-01T00:00:00Z', open: 43000.5, high: 43100, low: 42900.25, close: 43050, volume: 12.5 },
      { ts_utc: '2024-02-01T04:00:00Z', open: 43050, high: 43200, low: 43000, close: 43150.75, volume: 8 },
    ])
    for (const v of velas) {
      for (const k of ['open', 'high', 'low', 'close', 'volume'] as const) expect(typeof v[k]).toBe('number')
    }

    // sin entradas en el manifiesto: se rechaza nombrando fuente y símbolo
    const sinDatos = (async () => leerCrudo(raiz, { fuente: 'binance', simbolo: 'ETHUSDT', timeframe: '4h' }))()
    await expect(sinDatos).rejects.toThrow(/binance/)
    await expect((async () => leerCrudo(raiz, { fuente: 'binance', simbolo: 'ETHUSDT', timeframe: '4h' }))()).rejects.toThrow(/ETHUSDT/)
  })
})
