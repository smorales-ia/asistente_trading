// Pruebas de memoria-pendiente.mjs (AA8): node --test (pnpm test:hooks). Sin dependencias.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpLimpio } from '../../scripts/fabrica/tmp-limpio.mjs'
import {
  REGISTRO, carpetaMemoria, huella, marcar, mensaje, pendientes, principal, raizPrincipal, slugProyecto,
} from './memoria-pendiente.mjs'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Arma un ~/.claude falso con la memoria de `proyecto`. */
function armar(proyecto, memorias, registro) {
  const config = tmpLimpio('mem-')
  const dir = join(config, 'projects', slugProyecto(proyecto), 'memory')
  mkdirSync(dir, { recursive: true })
  for (const [n, t] of Object.entries(memorias)) writeFileSync(join(dir, n), t)
  if (registro !== undefined) writeFileSync(join(dir, REGISTRO), registro)
  return { config, dir }
}

function correr(argv, env, modo = 'hook') {
  let salida = ''
  const codigo = principal(argv, { env, modo, escribir: (t) => { salida += t } })
  return { codigo, salida }
}

test('slug del proyecto como lo arma Claude Code', () => {
  assert.equal(slugProyecto('C:\\Users\\Sergio\\Documents\\GitHub\\if-ejecutiva'), 'C--Users-Sergio-Documents-GitHub-if-ejecutiva')
  assert.equal(slugProyecto('/home/u/repo.x'), '-home-u-repo-x')
})

test('la huella no cambia por CRLF ni BOM', () => {
  assert.equal(huella('a\r\nb'), huella('\uFEFFa\nb'))
  assert.notEqual(huella('a'), huella('b'))
  assert.equal(huella('x').length, 12)
})

test('pendientes: nueva, cambiada, al día y MEMORY.md fuera', () => {
  const registro = { memorias: { 'a.md': { huella: huella('A') }, 'b.md': { huella: huella('viejo') } } }
  const lista = pendientes(
    [{ nombre: 'MEMORY.md', texto: 'índice' }, { nombre: 'a.md', texto: 'A' }, { nombre: 'b.md', texto: 'nuevo' }, { nombre: 'c.md', texto: 'C' }],
    registro,
  )
  assert.deepEqual(lista, [{ nombre: 'b.md', motivo: 'cambió' }, { nombre: 'c.md', motivo: 'nueva' }])
})

test('mensaje en singular, plural y nada', () => {
  assert.equal(mensaje([]), null)
  assert.equal(mensaje([{ nombre: 'x.md' }]), 'Memoria del PC: hay 1 memoria nueva sin pasar al brain (x.md).')
  assert.match(mensaje([{ nombre: 'x.md' }, { nombre: 'y.md' }]), /hay 2 memorias nuevas sin pasar al brain \(x\.md, y\.md\)/)
})

test('un worktree usa la memoria de la carpeta principal', () => {
  const base = tmpLimpio('wt-')
  const principalDir = join(base, 'repo')
  const wt = join(base, 'repo-aa8')
  mkdirSync(join(principalDir, '.git', 'worktrees', 'repo-aa8'), { recursive: true })
  mkdirSync(wt, { recursive: true })
  writeFileSync(join(wt, '.git'), `gitdir: ${join(principalDir, '.git', 'worktrees', 'repo-aa8')}\n`)
  assert.equal(raizPrincipal(wt), principalDir)
  assert.equal(raizPrincipal(principalDir), null)
  const { config, dir } = armar(principalDir, { 'm.md': 'M' })
  assert.equal(carpetaMemoria({ proyecto: wt, configDir: config }), dir)
})

test('hook: avisa con systemMessage y contexto para Claude', () => {
  const { config } = armar('/p/repo', { 'MEMORY.md': 'i', 'a.md': 'A', 'b.md': 'B' }, JSON.stringify({ memorias: { 'a.md': { huella: huella('A') } } }))
  const { codigo, salida } = correr([], { CLAUDE_PROJECT_DIR: '/p/repo', CLAUDE_CONFIG_DIR: config })
  assert.equal(codigo, 0)
  const json = JSON.parse(salida)
  assert.equal(json.systemMessage, 'Memoria del PC: hay 1 memoria nueva sin pasar al brain (b.md).')
  assert.equal(json.hookSpecificOutput.hookEventName, 'SessionStart')
  assert.match(json.hookSpecificOutput.additionalContext, /--marcar/)
})

test('hook: en la nube, sin memoria, al día o con registro roto no dice nada y sale con 0', () => {
  const { config } = armar('/p/repo', { 'a.md': 'A' })
  assert.deepEqual(correr([], { CLAUDE_CODE_REMOTE: 'true', CLAUDE_PROJECT_DIR: '/p/repo', CLAUDE_CONFIG_DIR: config }), { codigo: 0, salida: '' })
  assert.deepEqual(correr([], { CLAUDE_PROJECT_DIR: '/otro', CLAUDE_CONFIG_DIR: config }), { codigo: 0, salida: '' })
  const roto = armar('/p/repo', { 'a.md': 'A' }, '{ esto no es json')
  assert.deepEqual(correr([], { CLAUDE_PROJECT_DIR: '/p/repo', CLAUDE_CONFIG_DIR: roto.config }), { codigo: 0, salida: '' })
  const aldia = armar('/p/repo', { 'a.md': 'A' }, JSON.stringify({ memorias: { 'a.md': { huella: huella('A') } } }))
  assert.deepEqual(correr([], { CLAUDE_PROJECT_DIR: '/p/repo', CLAUDE_CONFIG_DIR: aldia.config }), { codigo: 0, salida: '' })
})

test('--marcar deja la memoria al día y el aviso desaparece', () => {
  const { config, dir } = armar('/p/repo', { 'a.md': 'A\r\n' })
  const env = { CLAUDE_PROJECT_DIR: '/p/repo', CLAUDE_CONFIG_DIR: config }
  assert.match(correr([], env, 'cli').salida, /hay 1 memoria nueva/)
  assert.match(correr(['--marcar', 'a.md', '--destino', 'solo-pc'], env, 'cli').salida, /Marcada a\.md .* solo-pc/)
  const reg = JSON.parse(readFileSync(join(dir, REGISTRO), 'utf8'))
  assert.equal(reg.memorias['a.md'].huella, huella('A\n'))
  assert.equal(correr([], env).salida, '')
  assert.match(correr([], env, 'cli').salida, /nada sin pasar/)
})

test('marcar conserva las demás filas', () => {
  const r = marcar({ memorias: { 'x.md': { huella: 'h' } } }, 'y.md', 'Y', null, '2026-11-01')
  assert.deepEqual(Object.keys(r.memorias), ['x.md', 'y.md'])
  assert.equal(r.memorias['y.md'].destino, 'docs/brain')
})

test('settings.json: se llama con la ruta del proyecto, sin bloquear nunca', () => {
  const settings = JSON.parse(readFileSync(join(RAIZ, '.claude', 'settings.json'), 'utf8'))
  const hooks = settings.hooks.SessionStart.flatMap((g) => g.hooks)
  const h = hooks.find((x) => x.command.includes('memoria-pendiente.mjs'))
  assert.ok(h, 'falta el hook de memoria en SessionStart')
  assert.match(h.command, /CLAUDE_PROJECT_DIR/)
  assert.equal(h.onFailure, undefined, 'el aviso de memoria nunca bloquea')
  // El mismo comando, corrido desde otra carpeta (con el shell del sistema), encuentra el script.
  const otra = tmpLimpio('cwd-')
  const correrComando = (config) => spawnSync(h.command, {
    shell: true, cwd: otra, encoding: 'utf8',
    env: { ...process.env, CLAUDE_CODE_REMOTE: '', CLAUDE_PROJECT_DIR: RAIZ, CLAUDE_CONFIG_DIR: config },
  })
  const conMemoria = correrComando(armar(RAIZ, { 'n.md': 'N' }).config)
  assert.equal(conMemoria.status, 0, conMemoria.stderr)
  assert.match(JSON.parse(conMemoria.stdout).systemMessage, /hay 1 memoria nueva/)
  // Sin carpeta de memoria para este proyecto: callado y con 0.
  const sinMemoria = correrComando(armar('/p/otro', { 'n.md': 'N' }).config)
  assert.equal(sinMemoria.status, 0)
  assert.equal(sinMemoria.stdout, '')
})
