// Pruebas de nube-sin-permisos.mjs (AM9): node --test (pnpm test:hooks). Sin dependencias.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MENSAJE, decidir } from './nube-sin-permisos.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(AQUI, '..', '..')

test('en la nube niega con el JSON del evento (no con exit 2) y sin interrumpir', () => {
  const s = decidir({ CLAUDE_CODE_REMOTE: 'true' })
  assert.equal(s.hookSpecificOutput.hookEventName, 'PermissionRequest')
  assert.deepEqual(s.hookSpecificOutput.decision, { behavior: 'deny', message: MENSAJE, interrupt: false })
  assert.match(MENSAJE, /BLOQUEADA/)
})

test('en el PC (o con otro valor) no decide: aparece el diálogo de siempre', () => {
  assert.equal(decidir({}), null)
  assert.equal(decidir({ CLAUDE_CODE_REMOTE: 'false' }), null)
  assert.equal(decidir({ CLAUDE_CODE_REMOTE: '1' }), null)
})

test('motor de respaldo (FABRICA_SIN_HUMANO=1, ADR-060) niega igual; GITHUB_ACTIONS solo (el gate) no decide', () => {
  assert.equal(decidir({ FABRICA_SIN_HUMANO: '1' }).hookSpecificOutput.decision.behavior, 'deny')
  assert.equal(decidir({ GITHUB_ACTIONS: 'true' }), null)
})

test('el script completo: nube → JSON de negar y exit 0; PC → nada y exit 0', () => {
  const correr = (env) => spawnSync(process.execPath, [join(AQUI, 'nube-sin-permisos.mjs')], {
    input: JSON.stringify({ hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: 'ls' } }),
    encoding: 'utf8', env: { ...process.env, CLAUDE_CODE_REMOTE: env, FABRICA_SIN_HUMANO: '' },
  })
  const nube = correr('true')
  assert.equal(nube.status, 0)
  assert.equal(JSON.parse(nube.stdout).hookSpecificOutput.decision.behavior, 'deny')
  const pc = correr('')
  assert.equal(pc.status, 0)
  assert.equal(pc.stdout, '')
})

test('settings.json registra PermissionRequest para todas las herramientas, sin bloquear si falla', () => {
  const settings = JSON.parse(readFileSync(join(RAIZ, '.claude', 'settings.json'), 'utf8'))
  const grupos = settings.hooks.PermissionRequest
  assert.ok(Array.isArray(grupos) && grupos.length === 1)
  assert.equal(grupos[0].matcher, undefined, 'sin matcher: vale para cualquier herramienta')
  const h = grupos[0].hooks.find((x) => x.command.includes('nube-sin-permisos.mjs'))
  assert.ok(h)
  assert.equal(h.onFailure, undefined)
})
