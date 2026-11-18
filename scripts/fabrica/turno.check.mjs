// Pruebas de scripts/fabrica/turno.mjs (ADR-060) con el runner de Node (sin dependencias ni red):
//   node --test "scripts/fabrica/*.check.mjs"
// El 5-nov-2026 la guardia bloqueaba `motor.mjs turno` entero y el director y el reanudador no trabajaron:
// la primera prueba corre la guardia de verdad (leyendo el script) para que no vuelva a pasar.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { evaluar } from '../../.claude/hooks/guardia-comandos.mjs'
import { POR_DEFECTO } from './config.mjs'
import { NO_TOCA, SIGUE } from './motor.mjs'

const RAIZ = fileURLToPath(new URL('../..', import.meta.url))
const SCRIPT = fileURLToPath(new URL('./turno.mjs', import.meta.url))
const correr = (...args) => {
  const env = { ...process.env }
  delete env.FABRICA_MOTOR
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd: RAIZ, encoding: 'utf8', env })
}

test('la guardia deja correr turno.mjs (lo corren las sesiones de Claude)', () => {
  assert.equal(evaluar('node scripts/fabrica/turno.mjs', { config: POR_DEFECTO, cwd: RAIZ }), null)
})

test('turno.mjs responde lo mismo que motor.mjs turno', () => {
  // sin la etiqueta del respaldo (404) manda la principal; con la etiqueta (200), el respaldo
  assert.equal(correr('--estado-etiqueta', '404').status, SIGUE)
  assert.equal(correr('--estado-etiqueta', '200').status, NO_TOCA)
  // si no se puede leer el interruptor, falla cerrado
  assert.equal(correr('--estado-etiqueta', '500').status, NO_TOCA)
  assert.equal(correr('--estado-etiqueta').status, 2)
})
