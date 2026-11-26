// Pruebas de sin-humano.mjs (ADR-060): node --test (pnpm test:hooks). Sin dependencias.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SENAL, sinHumano } from './sin-humano.mjs'

test('la nube de Claude Code y el motor de respaldo cuentan como «sin humano»', () => {
  assert.equal(SENAL, 'FABRICA_SIN_HUMANO')
  assert.equal(sinHumano({ CLAUDE_CODE_REMOTE: 'true' }), true)
  assert.equal(sinHumano({ FABRICA_SIN_HUMANO: '1' }), true)
  assert.equal(sinHumano({ CLAUDE_CODE_REMOTE: 'true', FABRICA_SIN_HUMANO: '1' }), true)
})

test('el PC, el gate de CI (GITHUB_ACTIONS solo) y otros valores no cuentan', () => {
  assert.equal(sinHumano({}), false)
  assert.equal(sinHumano({ GITHUB_ACTIONS: 'true' }), false)
  assert.equal(sinHumano({ CLAUDE_CODE_REMOTE: 'false' }), false)
  assert.equal(sinHumano({ CLAUDE_CODE_REMOTE: '1' }), false)
  assert.equal(sinHumano({ FABRICA_SIN_HUMANO: 'true' }), false)
  assert.equal(sinHumano({ FABRICA_SIN_HUMANO: '0' }), false)
})

// Sin argumento lee el entorno real: en el PC da false y en la nube (CLAUDE_CODE_REMOTE=true) da true.
// La prueba no puede fijar el resultado, porque test:hooks corre en los dos lados (bloqueó #280 y #281).
test('sin argumento usa el entorno real del proceso', () => {
  assert.equal(sinHumano(undefined), sinHumano(process.env))
  assert.equal(sinHumano(), sinHumano(process.env))
})
