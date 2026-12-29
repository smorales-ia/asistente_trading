import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Tarea 132 · RF-26 · C6: el fixture del cierre, su pgTAP y radar-core dicen lo mismo (molde: clasificacion-fixture).
const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = join(AQUI, '..', '..', '..')
const FIXTURE = join(RAIZ, 'packages', 'radar-core', 'fixtures', 'cierre', 'casos.json')
const PGTAP = join(RAIZ, 'supabase', 'tests', '0014_radar_cerrar_posicion.test.sql')
const CIERRE = join(RAIZ, 'packages', 'radar-core', 'src', 'motor', 'cierre.ts')

describe('RF-26 · cierre de posición · dos copias', () => {
  it('C6 · fixture, pgTAP y radar-core puro', () => {
    expect(existsSync(FIXTURE), 'falta packages/radar-core/fixtures/cierre/casos.json').toBe(true)
    expect(existsSync(PGTAP), 'falta supabase/tests/0014_radar_cerrar_posicion.test.sql').toBe(true)

    const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8')) as { casos: { id: string }[] }
    const sql = readFileSync(PGTAP, 'utf8')
    expect(fixture.casos.length).toBeGreaterThanOrEqual(7)
    for (const caso of fixture.casos) {
      expect(typeof caso.id === 'string' && caso.id.length > 0, 'cada caso trae id').toBe(true)
      expect(sql, `el pgTAP no trae el caso «${caso.id}»`).toContain(caso.id)
    }

    expect(existsSync(CIERRE), 'falta packages/radar-core/src/motor/cierre.ts').toBe(true)
    const texto = readFileSync(CIERRE, 'utf8')
    expect(texto).toContain('calcularCierre')
    expect(texto).not.toMatch(/(?:from\s+|import\s*\(\s*|import\s+)['"](?:node|npm|jsr):/)
    expect(texto).not.toContain('Date.now(')
  })
})
