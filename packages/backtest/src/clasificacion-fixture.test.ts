import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { leerConfiguracion } from './config.ts'

// RF-11 · C11: las tres copias de la regla (criteria.yaml, fixture de 30 filas y pgTAP) dicen lo mismo.
const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = join(AQUI, '..', '..', '..')
const FIXTURE = join(RAIZ, 'packages', 'radar-core', 'fixtures', 'clasificacion', 'filas.json')
const PGTAP = join(RAIZ, 'supabase', 'tests', '0004_backtests.test.sql')
const CARPETA_CLASIFICACION = join(RAIZ, 'packages', 'radar-core', 'src', 'clasificacion')

describe('clasificación · tres copias', () => {
  it('C11 · fixture, criteria.yaml y pgTAP dicen lo mismo', () => {
    expect(existsSync(FIXTURE), 'falta packages/radar-core/fixtures/clasificacion/filas.json').toBe(true)
    const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8')) as {
      criterios: unknown
      filas: { codigo: string; esperado: { clasificacion: string; motivo: string[] } }[]
    }

    // (a) los criterios del fixture son los de criteria.yaml, leído con el lector de RF-02.
    expect(fixture.criterios).toEqual(leerConfiguracion().criteria)

    // (b) el pgTAP trae cada codigo y cada motivo esperado, literal.
    expect(existsSync(PGTAP), 'falta supabase/tests/0004_backtests.test.sql').toBe(true)
    const sql = readFileSync(PGTAP, 'utf8')
    expect(fixture.filas).toHaveLength(30)
    for (const f of fixture.filas) {
      expect(sql, `codigo ${f.codigo}`).toContain(f.codigo)
      for (const m of f.esperado.motivo) expect(sql, `motivo «${m}»`).toContain(m)
    }

    // (c) radar-core/src/clasificacion no importa node:, npm: ni jsr: (RT-01).
    expect(existsSync(CARPETA_CLASIFICACION), 'falta packages/radar-core/src/clasificacion').toBe(true)
    const archivos = readdirSync(CARPETA_CLASIFICACION).filter((n) => n.endsWith('.ts'))
    expect(archivos.length).toBeGreaterThan(0)
    for (const n of archivos) {
      const texto = readFileSync(join(CARPETA_CLASIFICACION, n), 'utf8')
      expect(texto, n).not.toMatch(/(?:from\s+|import\s*\(\s*|import\s+)['"](?:node|npm|jsr):/)
    }
  })
})
