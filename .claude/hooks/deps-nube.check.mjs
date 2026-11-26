// Pruebas de .claude/hooks/deps-nube.mjs (#570) con el runner de Node, sin dependencias ni red:
//   node --test .claude/hooks/deps-nube.check.mjs   (o pnpm test:hooks)
// `pnpm` nunca se lanza: `correr` es falso y anota cada llamada.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { COMANDO, principal, TOPE_MS } from './deps-nube.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = join(AQUI, '..', '..')
const NUBE = { CLAUDE_CODE_REMOTE: 'true', CLAUDE_PROJECT_DIR: '/repo' }

function falso({ hay = ['package.json'], resultado = { status: 0 } } = {}) {
  const llamadas = []
  const avisos = []
  return {
    llamadas, avisos,
    op: {
      existe: (ruta) => hay.some((h) => ruta.replace(/\\/g, '/').endsWith(`/${h}`)),
      correr: (cmd, args, op) => { llamadas.push({ cmd, args, op }); return resultado },
      log: () => {}, aviso: (m) => avisos.push(m),
    },
  }
}

test('en el PC (sin CLAUDE_CODE_REMOTE=true) no instala nada, aunque falte node_modules', () => {
  for (const env of [{}, { CLAUDE_CODE_REMOTE: 'false' }, { FABRICA_SIN_HUMANO: '1' }, { GITHUB_ACTIONS: 'true' }]) {
    const f = falso()
    assert.equal(principal({ env, ...f.op }).accion, 'nada')
    assert.equal(f.llamadas.length, 0)
  }
})

test('en la nube con node_modules no hace nada', () => {
  const f = falso({ hay: ['package.json', 'node_modules'] })
  assert.deepEqual(principal({ env: NUBE, ...f.op }), { accion: 'nada', motivo: 'node_modules ya está' })
  assert.equal(f.llamadas.length, 0)
})

test('en la nube sin node_modules corre pnpm install --frozen-lockfile en la raíz, sin shell y con tope', () => {
  const f = falso()
  assert.equal(principal({ env: NUBE, ...f.op }).accion, 'instalado')
  assert.equal(f.llamadas.length, 1)
  const [c] = f.llamadas
  assert.deepEqual([c.cmd, c.args], COMANDO)
  assert.deepEqual(c.args, ['install', '--frozen-lockfile'])
  assert.equal(c.op.cwd, '/repo')
  assert.equal(c.op.shell, false)
  assert.equal(c.op.timeout, TOPE_MS)
})

test('si pnpm falla o no está, avisa y no bloquea', () => {
  for (const resultado of [{ status: 1 }, { error: new Error('spawn pnpm ENOENT'), status: null }, { status: null, signal: 'SIGTERM' }]) {
    const f = falso({ resultado })
    assert.equal(principal({ env: NUBE, ...f.op }).accion, 'fallo')
    assert.match(f.avisos[0], /RO-138/)
  }
})

test('sin package.json (otra carpeta) no instala', () => {
  const f = falso({ hay: [] })
  assert.equal(principal({ env: NUBE, ...f.op }).accion, 'nada')
  assert.equal(f.llamadas.length, 0)
})

test('el hook sale con 0 en el PC sin tocar nada', () => {
  const r = spawnSync(process.execPath, [join(AQUI, 'deps-nube.mjs')], { env: { ...process.env, CLAUDE_CODE_REMOTE: '' }, encoding: 'utf8' })
  assert.equal(r.status, 0)
  assert.equal(r.stdout, '')
})

test('settings.json lo registra en SessionStart, con timeout mayor que su tope y sin onFailure', () => {
  const s = JSON.parse(readFileSync(join(RAIZ, '.claude', 'settings.json'), 'utf8'))
  const h = s.hooks.SessionStart.flatMap((g) => g.hooks).find((x) => /deps-nube\.mjs/.test(x.command))
  assert.ok(h, 'falta deps-nube.mjs en SessionStart')
  assert.equal(h.command, 'node .claude/hooks/deps-nube.mjs')
  assert.ok(h.timeout * 1000 > TOPE_MS)
  assert.equal(h.onFailure, undefined)
})
