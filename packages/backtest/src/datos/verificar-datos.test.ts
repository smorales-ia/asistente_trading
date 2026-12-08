import { createHash } from 'node:crypto'
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { verificarDatos } from './verificar-datos.ts'

// RF-03 · C16 a C19.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   verificarDatos({ raiz }): Promise<{ codigo: number; stdout: string; stderr: string }>
const RUTAS = ['data/raw/yahoo/GSPC/1d/2024-01.csv', 'data/raw/fred/DGS10/1d/2024-01.csv', 'data/raw/binance/BTCUSDT/4h/2024-01.csv']

function escenario(): string {
  const raiz = mkdtempSync(join(tmpdir(), 'verificar-'))
  const entradas = RUTAS.map((path, i) => {
    const contenido = `ts_utc,open,high,low,close,volume\n2024-01-0${i + 1}T00:00:00Z,1,2,0.5,1.5,10\n`
    mkdirSync(dirname(join(raiz, path)), { recursive: true })
    writeFileSync(join(raiz, path), contenido)
    return {
      path,
      source_url: `https://ejemplo.invalid/${i}`,
      downloaded_at_utc: '2026-11-26T20:00:00Z',
      rows: 1,
      first_ts: '2024-01-01T00:00:00Z',
      last_ts: '2024-01-01T00:00:00Z',
      sha256: createHash('sha256').update(contenido).digest('hex'),
    }
  })
  mkdirSync(join(raiz, 'data'), { recursive: true })
  writeFileSync(join(raiz, 'data', 'manifest.json'), JSON.stringify(entradas, null, 2) + '\n')
  return raiz
}
const texto = (r: { stdout: string; stderr: string }): string => r.stdout + r.stderr

describe('verificar-datos', () => {
  it('C16 · todo calza', async () => {
    const r = await verificarDatos({ raiz: escenario() })
    expect(r.codigo).toBe(0)
  })

  it('C17 · sha256 que no calza hace fallar', async () => {
    const raiz = escenario()
    appendFileSync(join(raiz, RUTAS[1] as string), '2') // un byte de más en uno de los 3
    const r = await verificarDatos({ raiz })
    expect(r.codigo).not.toBe(0)
    expect(texto(r)).toContain(RUTAS[1] as string)
    expect(texto(r)).not.toContain(RUTAS[0] as string)
  })

  it('C18 · archivo que falta hace fallar', async () => {
    const raiz = escenario()
    rmSync(join(raiz, RUTAS[2] as string))
    const r = await verificarDatos({ raiz })
    expect(r.codigo).not.toBe(0)
    expect(texto(r)).toContain(RUTAS[2] as string)
  })

  it('C8 · un manifiesto con costura sigue verificando', async () => {
    const rutas = ['data/raw/bitstamp/BTCUSD/4h/2017-08.csv', 'data/raw/binance/BTCUSDT/4h/2017-08.csv', 'data/raw/binance/BTCUSDT/1d/2017-08.csv']
    const raiz = mkdtempSync(join(tmpdir(), 'verificar-'))
    const entradas = rutas.map((path, i) => {
      const contenido = `ts_utc,open,high,low,close,volume\n2017-08-0${i + 1}T00:00:00Z,1,2,0.5,1.5,10\n`
      mkdirSync(dirname(join(raiz, path)), { recursive: true })
      writeFileSync(join(raiz, path), contenido)
      return {
        path,
        source_url: `https://ejemplo.invalid/${i}`,
        downloaded_at_utc: '2026-11-26T20:00:00Z',
        rows: 1,
        first_ts: '2017-08-01T00:00:00Z',
        last_ts: '2017-08-01T00:00:00Z',
        sha256: createHash('sha256').update(contenido).digest('hex'),
        ...(i === 0 ? { costura: { activo: 'btcusdt', bitstamp_hasta: '2017-08-16', binance_desde: '2017-08-17', ajuste_precio: false } } : {}),
      }
    })
    mkdirSync(join(raiz, 'data'), { recursive: true })
    writeFileSync(join(raiz, 'data', 'manifest.json'), JSON.stringify(entradas, null, 2) + '\n')
    const r = await verificarDatos({ raiz })
    expect(r.codigo).toBe(0)
    expect(texto(r)).toContain('3 archivos calzan con data/manifest.json')
  })

  it('C19 · sin manifiesto no hay verificación', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'verificar-'))
    const r = await verificarDatos({ raiz })
    expect(r.codigo).not.toBe(0)
    expect(texto(r)).toContain('manifest.json')
  })
})
