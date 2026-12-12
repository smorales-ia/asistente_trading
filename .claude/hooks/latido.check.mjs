// Pruebas de .claude/hooks/latido.mjs (DF-109): el freno del zombi y el latido estrangulado. Sin red.
//   node --test .claude/hooks/latido.check.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { decidir, esDelicada } from './latido.mjs'
import { agentesActivos, AGENTES_VIVOS_MS, escribirMarca, esDeAgente, esMarcaDeRama, leerMarca, marcas, ramaDeHead, sellarAgentes } from './lease-marca.mjs'

const HOOK = fileURLToPath(new URL('./latido.mjs', import.meta.url))
const T0 = Date.parse('2026-12-07T12:00:00Z')
const marca = (extra = {}) => ({ id: '7', sesion: 's', nonce: 'n', ultimo: 'aaa', latido: new Date(T0).toISOString(), perdido: null, ...extra })
const push = { tool_name: 'Bash', tool_input: { command: 'git push origin fabrica/7-x' } }
const agente = { tool_name: 'Agent', tool_input: { subagent_type: 'constructor' } }
const leer = { tool_name: 'Read', tool_input: { file_path: 'x' } }

test('esDelicada: push y agentes sí; leer, editar y otros comandos no', () => {
  assert.equal(esDelicada(push), 'git push')
  assert.equal(esDelicada(agente), 'lanzar agentes')
  assert.equal(esDelicada({ tool_name: 'Task' }), 'lanzar agentes')
  assert.equal(esDelicada(leer), null)
  assert.equal(esDelicada({ tool_name: 'Bash', tool_input: { command: 'git status' } }), null)
})

test('esDeAgente: lanzar un agente o una herramienta de un subagente sí; la del director no', () => {
  assert.equal(esDeAgente(agente), true)
  assert.equal(esDeAgente({ tool_name: 'Task' }), true)
  assert.equal(esDeAgente({ ...leer, agent_id: 'a1', agent_type: 'redactor-spec' }), true)
  assert.equal(esDeAgente(leer), false)
  assert.equal(esDeAgente(push), false)
})

test('sello de agentes: fresco por AGENTES_VIVOS_MS, después no; sin sello, no', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'agentes-'))
  try {
    mkdirSync(join(raiz, '.git'))
    assert.equal(agentesActivos(raiz, T0), false)
    sellarAgentes(raiz, T0)
    assert.equal(agentesActivos(raiz, T0 + 60e3), true)
    assert.equal(agentesActivos(raiz, T0 + AGENTES_VIVOS_MS + 1), false)
  } finally { rmSync(raiz, { recursive: true, force: true }) }
})

test('sin marcas no hace nada (camino rápido)', () => {
  assert.deepEqual(decidir(push, { lista: [], punta: () => { throw new Error('no debe llamarse') } }), { bloquear: null, latir: [], marcar: [], verificados: [], borrar: [] })
})

test('marca perdida: bloquea push y agentes; deja leer', () => {
  const lista = [marca({ perdido: new Date(T0).toISOString(), motivo: 'otro' })]
  assert.match(decidir(push, { lista, ahora: T0 }).bloquear, /perdiste #7/)
  assert.match(decidir(agente, { lista, ahora: T0 }).bloquear, /termina sin tocar nada/i)
  assert.equal(decidir(leer, { lista, ahora: T0 }).bloquear, null)
})

test('punta ajena ante un push: marca perdida y bloquea; propia: pasa y queda en caché', () => {
  const ajena = decidir(push, { lista: [marca()], ahora: T0, punta: () => 'bbb' })
  assert.match(ajena.bloquear, /perdiste #7/)
  assert.ok(ajena.marcar[0].perdido)
  const borrada = decidir(push, { lista: [marca()], ahora: T0, punta: () => null })
  assert.match(borrada.bloquear, /ya no existe/)
  const propia = decidir(push, { lista: [marca()], ahora: T0, punta: () => 'aaa' })
  assert.equal(propia.bloquear, null)
  assert.deepEqual(propia.verificados, [{ id: '7', sha: 'aaa' }])
  let llamadas = 0
  decidir(push, { lista: [marca()], ahora: T0 + 30e3, punta: () => { llamadas++; return 'aaa' }, cache: () => ({ sha: 'aaa', hora: new Date(T0).toISOString() }) })
  assert.equal(llamadas, 0, 'caché de 60 s')
})

test('un latido en segundo plano que acaba de subir no se confunde con un robo', () => {
  const r = decidir(push, { lista: [marca()], ahora: T0, punta: () => 'ccc', releer: () => marca({ ultimo: 'ccc' }) })
  assert.equal(r.bloquear, null)
  let esperado = 0
  const lock = decidir(push, { lista: [marca()], ahora: T0, punta: () => 'zzz', esperarLatido: () => { esperado++ } })
  assert.equal(esperado, 1, 'con un latido en curso, espera')
  assert.match(lock.bloquear, /perdiste #7/, 'y verifica igual: no se salta la verificación')
})

test('sin red no adivina: deja pasar', () => {
  assert.equal(decidir(push, { lista: [marca()], ahora: T0, punta: () => { throw new Error('sin red') } }).bloquear, null)
})

test('latido estrangulado: solo si el último tiene latido_min o más', () => {
  assert.deepEqual(decidir(leer, { lista: [marca()], ahora: T0 + 4 * 60e3, minutos: 5 }).latir, [])
  assert.deepEqual(decidir(leer, { lista: [marca()], ahora: T0 + 5 * 60e3, minutos: 5 }).latir, ['7'])
})

test('el hook de verdad: sin marca sale 0; con marca perdida bloquea un push con exit 2 y PostToolUse no bloquea', () => {
  const dir = mkdtempSync(join(tmpdir(), 'latido-hook-'))
  try {
    execFileSync('git', ['init', '-q', '-b', 'fabrica/7-x', dir])
    const correr = (entrada) => {
      try { execFileSync(process.execPath, [HOOK], { input: JSON.stringify({ cwd: dir, ...entrada }), env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, stdio: ['pipe', 'pipe', 'pipe'] }); return 0 } catch (e) { return e.status }
    }
    assert.equal(correr({ hook_event_name: 'PreToolUse', ...push }), 0)
    escribirMarca(dir, marca({ rama: 'fabrica/7-x', perdido: new Date().toISOString(), motivo: 'robo' }))
    assert.equal(marcas(dir).length, 1)
    assert.equal(correr({ hook_event_name: 'PreToolUse', ...push }), 2)
    assert.equal(correr({ hook_event_name: 'PostToolUse', ...push }), 0)
    assert.equal(correr({ hook_event_name: 'PreToolUse', ...leer }), 0)
    assert.equal(leerMarca(dir, '7').motivo, 'robo')
    mkdirSync(join(dir, 'sub'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('solo cuenta la marca de la tarea de la rama actual; las de tareas cerradas se borran', () => {
  const otra = marca({ id: '8', rama: 'fabrica/8-otra', perdido: new Date(T0).toISOString(), motivo: 'x' })
  const mia = marca({ rama: 'fabrica/7-x' })
  const esDeRama = (m) => m.rama === 'fabrica/7-x'
  // una marca perdida de OTRA tarea no bloquea, y no se late por ella
  const r = decidir(push, { lista: [otra, mia], ahora: T0 + 6 * 60e3, minutos: 5, esDeRama, punta: (id) => (id === '8' ? 'zzz' : 'aaa') })
  assert.equal(r.bloquear, null)
  assert.deepEqual(r.latir, ['7'])
  assert.deepEqual(r.borrar, [])
  // la rama del lease de la otra ya no existe: la marca se borra (no queda perdida para siempre)
  const r2 = decidir(push, { lista: [otra, mia], ahora: T0, esDeRama, punta: (id) => (id === '8' ? null : 'aaa') })
  assert.deepEqual(r2.borrar, ['8'])
  // fuera de la rama de la tarea (un robo en el PC sin soltar, o la sesión pasó a otra tarea), no se late
  assert.deepEqual(decidir(leer, { lista: [mia], ahora: T0 + 9 * 60e3, esDeRama: () => false, punta: () => 'aaa' }).latir, [])
})

test('esMarcaDeRama y ramaDeHead: por nombre de rama, por número o por el estado.json del árbol', () => {
  const dir = mkdtempSync(join(tmpdir(), 'latido-rama-'))
  try {
    execFileSync('git', ['init', '-q', '-b', 'claude/azar', dir])
    assert.equal(ramaDeHead(dir), 'claude/azar')
    assert.equal(esMarcaDeRama(dir, { id: '7', rama: 'main' }, 'fabrica/7-x'), true, 'por el número')
    assert.equal(esMarcaDeRama(dir, { id: '7', rama: 'fabrica/7-x' }, 'fabrica/7-x'), true)
    assert.equal(esMarcaDeRama(dir, { id: '7', rama: 'main' }, 'claude/azar'), false)
    mkdirSync(join(dir, '.fabrica/tareas/7'), { recursive: true })
    writeFileSync(join(dir, '.fabrica/tareas/7/estado.json'), JSON.stringify({ id: '7', rama: 'claude/azar' }))
    assert.equal(esMarcaDeRama(dir, { id: '7', rama: 'main' }, 'claude/azar'), true, 'por el estado.json')
    assert.equal(esMarcaDeRama(dir, { id: '8', rama: 'main' }, 'claude/azar'), false)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
