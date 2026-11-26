// Pruebas de resumir-salida.mjs (AM9): node --test (pnpm test:hooks). Sin dependencias.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { COLA, CABEZA, UMBRAL, procesar, resumir, seResume } from './resumir-salida.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(AQUI, '..', '..')

/** Una salida de vitest larga, con un test que falla en el medio. */
function salidaLarga() {
  const l = ['> vitest run', '']
  for (let i = 0; i < 400; i++) l.push(` ✓ lib/modulo${i}.test.ts (3 tests) ${i}ms`)
  l.splice(200, 0, ' FAIL  lib/formato.test.ts > C2 · formatea la fecha', 'AssertionError: expected "1-nov" to be "01-nov"')
  l.push('', ' Test Files  1 failed | 400 passed (401)', '      Tests  1 failed | 1200 passed (1201)')
  return l.join('\n')
}

const entrada = (command, stdout, stderr = '') => ({
  tool_name: 'Bash', tool_use_id: 'toolu_x', tool_input: { command },
  tool_response: { stdout, stderr, interrupted: false, isImage: false },
})

test('qué comandos se resumen: herramientas de JS sí; git, cat y ls nunca', () => {
  for (const c of ['pnpm test', 'pnpm exec vitest run lib/x.test.ts', 'npx tsc --noEmit', 'cd app && pnpm build', 'node --test ".claude/hooks/*.check.mjs"', 'pnpm install --frozen-lockfile', 'CI=1 pnpm build', 'test -d node_modules || pnpm install'])
    assert.equal(seResume(c), true, c)
  for (const c of ['git diff origin/dev...HEAD', 'cat package.json', 'ls -la', 'node scripts/fabrica/estado.mjs ver 9', 'grep -rn pnpm docs'])
    assert.equal(seResume(c), false, c)
})

test('resumen: cabeza, líneas con fallos o totales del medio y cola', () => {
  const r = resumir(salidaLarga())
  const lineas = r.split('\n')
  assert.equal(lineas[0], '> vitest run')
  assert.match(r, /FAIL {2}lib\/formato\.test\.ts > C2/)
  assert.match(r, /AssertionError: expected "1-nov"/)
  assert.match(r, /Tests {2}1 failed \| 1200 passed/)
  assert.match(r, /líneas omitidas/)
  assert.ok(lineas.length < CABEZA + COLA + 70, `resumen de ${lineas.length} líneas`)
  assert.ok(r.length < salidaLarga().length / 3)
})

test('resumen de un texto corto: igual (con las líneas larguísimas recortadas)', () => {
  assert.equal(resumir('a\nb'), 'a\nb')
  assert.match(resumir('x'.repeat(1000)), /^x{300} …$/)
})

test('procesar: una salida larga de pnpm se resume, guarda la cruda y conserva la forma de Bash', () => {
  let guardado = null
  const s = procesar(entrada('pnpm test', salidaLarga()), { guardar: (t) => { guardado = t; return '/tmp/claude-salidas/toolu_x.txt' } })
  const o = s.hookSpecificOutput
  assert.equal(o.hookEventName, 'PostToolUse')
  assert.deepEqual(Object.keys(o.updatedToolOutput).sort(), ['interrupted', 'isImage', 'stderr', 'stdout'])
  assert.equal(o.updatedToolOutput.interrupted, false)
  assert.match(o.updatedToolOutput.stdout, /^\[Salida resumida .* \/tmp\/claude-salidas\/toolu_x\.txt/)
  assert.match(guardado, /^\$ pnpm test\n/)
  assert.ok(guardado.includes(salidaLarga()))
})

test('procesar: no toca salidas cortas, otros comandos, otras herramientas ni formas raras', () => {
  const nunca = () => { throw new Error('no debía guardar') }
  assert.equal(procesar(entrada('pnpm test', 'ok'), { guardar: nunca }), null)
  assert.equal(procesar(entrada('git diff', 'x'.repeat(UMBRAL * 2)), { guardar: nunca }), null)
  assert.equal(procesar({ ...entrada('pnpm test', salidaLarga()), tool_name: 'PowerShell' }, { guardar: nunca }), null)
  assert.equal(procesar({ ...entrada('pnpm test', ''), tool_response: 'texto' }, { guardar: nunca }), null)
  assert.equal(procesar({}, { guardar: nunca }), null)
})

test('el script completo: guarda el archivo en el temporal y nunca falla con basura', () => {
  const correr = (input) => spawnSync(process.execPath, [join(AQUI, 'resumir-salida.mjs')], { input, encoding: 'utf8' })
  const r = correr(JSON.stringify({ ...entrada('pnpm build', salidaLarga()), tool_use_id: 'toolu_check_resumir' }))
  assert.equal(r.status, 0)
  const ruta = JSON.parse(r.stdout).hookSpecificOutput.updatedToolOutput.stdout.match(/está en (.+?): ábrela/)[1]
  assert.ok(existsSync(ruta))
  assert.match(readFileSync(ruta, 'utf8'), /Test Files {2}1 failed/)
  const basura = correr('{ no es json')
  assert.equal(basura.status, 0)
  assert.equal(basura.stdout, '')
})

test('settings.json: PostToolUse de Bash, sin bloquear si el hook falla', () => {
  const settings = JSON.parse(readFileSync(join(RAIZ, '.claude', 'settings.json'), 'utf8'))
  const g = settings.hooks.PostToolUse.find((x) => x.hooks.some((h) => h.command.includes('resumir-salida.mjs')))
  assert.equal(g.matcher, 'Bash')
  assert.equal(g.hooks[0].onFailure, undefined)
})
