// Pruebas de nube-sin-preguntas.mjs: node --test (pnpm test:hooks). Sin dependencias.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MENSAJE, codigo } from './nube-sin-preguntas.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))

test('sin humano (nube o motor de respaldo) bloquea la pregunta; en el PC y en el gate no', () => {
  assert.equal(codigo({ CLAUDE_CODE_REMOTE: 'true' }), 2)
  assert.equal(codigo({ FABRICA_SIN_HUMANO: '1' }), 2)
  assert.equal(codigo({}), 0)
  assert.equal(codigo({ GITHUB_ACTIONS: 'true' }), 0)
  assert.match(MENSAJE, /BLOQUEADO/)
})

test('el script completo: motor de respaldo → exit 2 con el motivo; PC → exit 0 sin texto', () => {
  const correr = (extra) => {
    const env = { ...process.env, ...extra }
    for (const k of ['CLAUDE_CODE_REMOTE', 'FABRICA_SIN_HUMANO']) if (!(k in extra)) delete env[k]
    return spawnSync(process.execPath, [join(AQUI, 'nube-sin-preguntas.mjs')], {
      input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion', tool_input: {} }),
      encoding: 'utf8', env,
    })
  }
  const respaldo = correr({ FABRICA_SIN_HUMANO: '1' })
  assert.equal(respaldo.status, 2)
  assert.match(respaldo.stderr, /Prohibido preguntar/)
  const pc = correr({ GITHUB_ACTIONS: 'true' })
  assert.equal(pc.status, 0)
  assert.equal(pc.stderr, '')
})
