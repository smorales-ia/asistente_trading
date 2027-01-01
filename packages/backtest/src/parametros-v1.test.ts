// Tanda #152 · RF-20 (Spec §4.6 RF-25 · P3 · §6.3): la versión 1 de `parametros` que carga la migración 0023 es copia
// exacta de `params.yaml`. Solo lee archivos del repo; sin red ni base.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { leerConfiguracion } from './config.ts'

const AQUI = dirname(fileURLToPath(import.meta.url))
const MIGRACION = join(AQUI, '..', '..', '..', 'supabase', 'migrations', '0023_radar_esquema_ajustes.sql')
const MARCA = '$params_v1$'

describe('RF-20 · versión 1 de parametros', () => {
  it('C6 · la versión 1 es copia exacta de params.yaml', () => {
    expect(existsSync(MIGRACION), 'falta supabase/migrations/0023_radar_esquema_ajustes.sql').toBe(true)
    const partes = readFileSync(MIGRACION, 'utf8').split(MARCA)
    // un solo bloque: la marca aparece dos veces (apertura y cierre)
    expect(partes, `bloques entre ${MARCA} y ${MARCA}`).toHaveLength(3)
    const version1: unknown = JSON.parse(partes[1] ?? '')
    expect(version1).toEqual(leerConfiguracion().params)
  })
})
