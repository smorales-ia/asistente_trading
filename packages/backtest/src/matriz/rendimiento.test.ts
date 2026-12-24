import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { parse, stringify } from 'yaml'
import { ejecutarCorrer } from './correr.ts'

// RF-10 · C23: el bloque `base` del tamaño real, con las estrategias, el motor y las métricas reales de radar-core
// (sin inyectar nada salvo `fetch`, que no se debe llamar). Contrato: ver correr.test.ts.
const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'config')
type Yaml = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

// Azar con semilla fija (mulberry32): las velas son siempre las mismas.
function azar(semilla: number): () => number {
  let a = semilla
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function dias(desde: string, hasta: string, finDeSemana: boolean): string[] {
  const out: string[] = []
  for (let d = new Date(`${desde}T00:00:00Z`); d <= new Date(`${hasta}T00:00:00Z`); d = new Date(d.getTime() + 86_400_000)) {
    const dow = d.getUTCDay()
    if (finDeSemana || (dow !== 0 && dow !== 6)) out.push(d.toISOString().slice(0, 10))
  }
  return out
}

function escribirSerie(raiz: string, activo: string, tf: '1d' | '4h', desde: string, hasta: string, finDeSemana: boolean, semilla: number): void {
  const rnd = azar(semilla)
  let precio = 1000
  const horas = tf === '1d' ? ['00:00'] : ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00']
  const filas: string[] = []
  for (const d of dias(desde, hasta, finDeSemana))
    for (const h of horas) {
      const abre = precio
      const cierra = Math.max(10, abre * (1 + (rnd() - 0.48) * (tf === '1d' ? 0.02 : 0.008)))
      const alto = Math.max(abre, cierra) * (1 + rnd() * 0.005)
      const bajo = Math.min(abre, cierra) * (1 - rnd() * 0.005)
      filas.push(`${d}T${h}:00Z,${abre.toFixed(4)},${alto.toFixed(4)},${bajo.toFixed(4)},${cierra.toFixed(4)},100`)
      precio = cierra
    }
  writeFileSync(join(raiz, 'data', 'velas', `${activo}_${tf}.csv`), ['ts_utc,open,high,low,close,volume', ...filas].join('\n') + '\n')
}

describe('rendimiento de la matriz', () => {
  it(
    'C7 · bloque base del tamaño real sin 4h de índices en < 120 s',
    async () => {
      const r = mkdtempSync(join(tmpdir(), 'rendimiento-'))
      cpSync(CONFIG, join(r, 'config'), { recursive: true })
      const inst = parse(readFileSync(join(CONFIG, 'instruments.yaml'), 'utf8')) as Yaml
      for (const a of Object.values(inst['activos'] as Record<string, Yaml>)) {
        a['valor_por_paso'] ??= 1
        a['margen_pct'] ??= 5
        if (a['permite_corto']) a['tasa_corto'] ??= -1
      }
      writeFileSync(join(r, 'config', 'instruments.yaml'), stringify(inst))
      mkdirSync(join(r, 'data', 'velas'), { recursive: true })
      mkdirSync(join(r, 'events'))
      mkdirSync(join(r, 'results'))
      for (const e of ['fomc', 'cpi', 'nfp']) writeFileSync(join(r, 'events', `${e}.csv`), `date_utc,event,source_url\n2010-03-17,${e},https://ejemplo.invalid/${e}\n2012-06-20,${e},https://ejemplo.invalid/${e}\n`)
      let semilla = 1
      for (const a of ['spx', 'ndx', 'xauusd', 'eurusd']) {
        escribirSerie(r, a, '1d', '2004-01-01', '2018-12-31', false, semilla++)
        if (a === 'spx' || a === 'ndx') continue // índices solo en diario (SC-04)
        escribirSerie(r, a, '4h', '2004-01-01', '2018-12-31', false, semilla++)
      }
      escribirSerie(r, 'btcusdt', '1d', '2016-01-01', '2021-12-31', true, semilla++)
      escribirSerie(r, 'btcusdt', '4h', '2016-01-01', '2021-12-31', true, semilla++)

      const fetchFalso = vi.fn()
      const t0 = Date.now()
      const res = await ejecutarCorrer({ argv: ['--bloque', 'base'], raiz: r, env: {}, fetch: fetchFalso as unknown as typeof fetch })
      const ms = Date.now() - t0
      expect(res.codigo, res.stdout + res.stderr).toBe(0)
      expect(ms).toBeLessThan(120_000)
      expect(readdirSync(join(r, 'results')).filter((c) => c.startsWith('base-'))).toHaveLength(40)
      expect(fetchFalso).not.toHaveBeenCalled()
    },
    240_000,
  )
})
