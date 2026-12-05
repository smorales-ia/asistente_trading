import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { DatosVista } from '../../components/backtest/datos-vista.tsx'
import { BUCKET_DATOS, RUTA_MANIFIESTO, cargarManifiesto } from './manifiesto.ts'
import { BUCKET_DATOS as BUCKET_SUBIDA } from '../../../../packages/backtest/src/corrida/datos-mercado.ts'
import { RUTA_MANIFIESTO as RUTA_SUBIDA, escribirManifiesto } from '../../../../packages/backtest/src/datos/manifiesto.ts'

// INT-1 · C12 y C13 (el manifiesto de datos: lo que sube la corrida de RF-18 y lo que lee la pantalla Datos de RF-17).
// Datos inventados; sin red; el manifiesto se escribe en una carpeta temporal con `escribirManifiesto` de RF-03.
const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ_REPO = join(AQUI, '..', '..', '..', '..')
const HASH_A = 'a'.repeat(64)
const HASH_B = 'b'.repeat(64)
const ENTRADAS = [
  { path: 'data/raw/yahoo/GSPC/1d/2024-02.csv', source_url: 'https://ejemplo.invalid/b', downloaded_at_utc: '2026-11-26T20:01:00Z', rows: 1234, first_ts: '2024-02-01T00:00:00Z', last_ts: '2024-02-29T00:00:00Z', sha256: HASH_B },
  { path: 'data/raw/yahoo/GSPC/1d/2024-01.csv', source_url: 'https://ejemplo.invalid/a', downloaded_at_utc: '2026-11-26T20:00:00Z', rows: 21, first_ts: '2024-01-02T00:00:00Z', last_ts: '2024-01-31T00:00:00Z', sha256: HASH_A },
]
const dec = (s: string): string => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const carpetas: string[] = []

afterEach(() => {
  for (const c of carpetas.splice(0)) rmSync(c, { recursive: true, force: true })
  vi.unstubAllGlobals()
})

describe('INT-1 · manifiesto de datos entre la corrida y la pantalla Datos', () => {
  it('C12 · la pantalla Datos baja el manifiesto que sube la corrida', async () => {
    // los dos grep: ambas rutas nombran el mismo objeto
    for (const a of ['apps/dashboard/lib/backtest/manifiesto.ts', 'packages/backtest/src/corrida/datos-mercado.ts'])
      expect(readFileSync(join(RAIZ_REPO, a), 'utf8').split('data/manifest.json').length - 1, a).toBeGreaterThanOrEqual(1)

    const download = vi.fn(async (_ruta: string) => ({ data: new Blob([JSON.stringify(ENTRADAS)]), error: null }))
    const from = vi.fn((_bucket: string) => ({ download }))
    const r = await cargarManifiesto({ storage: { from } } as never)
    expect(r.estado).toBe('ok')
    expect(from).toHaveBeenCalledTimes(1)
    expect(from).toHaveBeenCalledWith('datos-mercado')
    expect(download).toHaveBeenCalledTimes(1)
    expect(download).toHaveBeenCalledWith('data/manifest.json')

    // el objeto que baja la pantalla es el mismo al que sube la corrida (`…/storage/v1/object/datos-mercado/data/manifest.json`)
    expect(`/storage/v1/object/${BUCKET_DATOS}/${RUTA_MANIFIESTO}`).toBe('/storage/v1/object/datos-mercado/data/manifest.json')
    expect(BUCKET_SUBIDA).toBe(BUCKET_DATOS)
    expect(RUTA_SUBIDA).toBe(RUTA_MANIFIESTO)
  })

  it('C13 · el manifiesto de RF-03 se lee en la pantalla Datos', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'int1-manifiesto-'))
    carpetas.push(raiz)
    escribirManifiesto(raiz, ENTRADAS)
    const texto = readFileSync(join(raiz, 'data', 'manifest.json'), 'utf8')
    // el texto del archivo entra tal cual, como `Blob`, al lector de la pantalla
    const download = vi.fn(async (_ruta: string) => ({ data: new Blob([texto]), error: null }))
    const resultado = await cargarManifiesto({ storage: { from: () => ({ download }) } } as never)
    expect(resultado.estado).toBe('ok')
    if (resultado.estado !== 'ok') return
    // el orden es el del archivo (RF-03 ordena por `path`)
    expect(resultado.entradas).toHaveLength(2)
    expect(resultado.entradas.map((e) => e.path)).toEqual(['data/raw/yahoo/GSPC/1d/2024-01.csv', 'data/raw/yahoo/GSPC/1d/2024-02.csv'])
    expect(resultado.entradas.map((e) => e.sha256)).toEqual([HASH_A, HASH_B])

    const html = renderToStaticMarkup(createElement(DatosVista, { resultado }))
    const filas = [...html.matchAll(/<tbody[^>]*>([\s\S]*?)<\/tbody>/g)].flatMap((m) => [...m[1]!.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((f) => dec(f[1]!)))
    expect(filas).toHaveLength(2)
    expect(filas[0]).toContain('data/raw/yahoo/GSPC/1d/2024-01.csv')
    expect(filas[0]).toContain(HASH_A)
    expect(filas[1]).toContain('data/raw/yahoo/GSPC/1d/2024-02.csv')
    expect(filas[1]).toContain(HASH_B)
  })
})
