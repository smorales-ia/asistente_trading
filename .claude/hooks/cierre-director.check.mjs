// Pruebas de cierre-director.mjs (AM9): node --test (pnpm test:hooks). Sin dependencias ni git real.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpLimpio } from '../../scripts/fabrica/tmp-limpio.mjs'
import { cerrar, idDeRama, motivoEtapa, ramaActual } from './cierre-director.mjs'
import { AGENTES_VIVOS_MS, sellarAgentes } from './lease-marca.mjs'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const NUBE = { CLAUDE_CODE_REMOTE: 'true' }
const ENTRADA = { hook_event_name: 'Stop', stop_hook_active: false }

/** Repo falso en la rama `rama`, con el estado de la tarea `id` (o sin estado). */
function armar(rama, id, estado) {
  const raiz = tmpLimpio('cierre-d-')
  mkdirSync(join(raiz, '.git'), { recursive: true })
  writeFileSync(join(raiz, '.git', 'HEAD'), `ref: refs/heads/${rama}\n`)
  if (estado) {
    mkdirSync(join(raiz, '.fabrica', 'tareas', id), { recursive: true })
    writeFileSync(join(raiz, '.fabrica', 'tareas', id, 'estado.json'), JSON.stringify({ id, ...estado }))
  }
  return raiz
}

/** Doble de git: status → `sucio`; HEAD → 'aaa'; origin/<rama> → `remota` (null = no existe). */
const gitFalso = ({ sucio = '', remota = 'aaa' } = {}) => (_r, args) => {
  if (args[0] === 'status') return { ok: true, salida: sucio }
  if (args[0] === 'rev-parse' && args[1] === 'HEAD') return { ok: true, salida: 'aaa' }
  if (args[0] === 'rev-parse') return remota === null ? { ok: false, salida: '' } : { ok: true, salida: remota }
  return { ok: false, salida: '' }
}

test('rama actual desde .git/HEAD, también en un worktree (.git es un archivo)', () => {
  const raiz = armar('fabrica/12-algo', '12', null)
  assert.equal(ramaActual(raiz), 'fabrica/12-algo')
  const wt = tmpLimpio('wt-')
  writeFileSync(join(wt, '.git'), `gitdir: ${join(raiz, '.git')}\n`)
  assert.equal(ramaActual(wt), 'fabrica/12-algo')
  assert.equal(ramaActual(tmpLimpio('sin-git-')), null)
})

test('id de la rama: solo fabrica/<N>-<slug>', () => {
  assert.equal(idDeRama('fabrica/123-arregla-algo'), '123')
  assert.equal(idDeRama('fabrica/aprendizajes'), null)
  assert.equal(idDeRama('claude/123-x'), null)
  assert.equal(idDeRama(null), null)
})

test('etapa: cerrada, bloqueada o en espera = cerrada; el resto, pendiente', () => {
  assert.equal(motivoEtapa({ id: '1', etapa: 'cerrada' }), null)
  assert.equal(motivoEtapa({ id: '1', etapa: 'bloqueada' }), null)
  assert.equal(motivoEtapa({ id: '1', etapa: 'revision', espera: { motivo: 'cupo' } }), null)
  assert.match(motivoEtapa({ id: '1', etapa: 'construccion' }), /#1 quedó en la etapa «construccion»/)
})

test('en el PC, con stop_hook_active, fuera de una rama de tarea o sin estado: deja terminar', () => {
  const raiz = armar('fabrica/7-x', '7', { etapa: 'gate' })
  assert.equal(cerrar(ENTRADA, { env: {}, raiz, git: gitFalso() }), null)
  assert.equal(cerrar({ ...ENTRADA, stop_hook_active: true }, { env: NUBE, raiz, git: gitFalso() }), null)
  assert.equal(cerrar(ENTRADA, { env: NUBE, raiz: armar('dev', '7', { etapa: 'gate' }), git: gitFalso() }), null)
  assert.equal(cerrar(ENTRADA, { env: NUBE, raiz: armar('fabrica/7-x', '7', null), git: gitFalso() }), null)
})

test('motor de respaldo (FABRICA_SIN_HUMANO=1, ADR-060) frena igual; GITHUB_ACTIONS solo (el gate) no', () => {
  const raiz = armar('fabrica/7-x', '7', { etapa: 'construccion' })
  assert.equal(cerrar(ENTRADA, { env: { FABRICA_SIN_HUMANO: '1' }, raiz, git: gitFalso() }).decision, 'block')
  assert.equal(cerrar(ENTRADA, { env: { GITHUB_ACTIONS: 'true' }, raiz, git: gitFalso() }), null)
})

test('en la nube con la tarea a medio camino: frena una vez y dice qué hacer', () => {
  const raiz = armar('fabrica/7-x', '7', { etapa: 'construccion' })
  const s = cerrar(ENTRADA, { env: NUBE, raiz, git: gitFalso() })
  assert.equal(s.decision, 'block')
  assert.match(s.reason, /etapa «construccion»/)
  assert.match(s.reason, /estado\.mjs bloquear 7/)
  assert.match(s.reason, /sale una sola vez/)
})

test('esperando a sus agentes en segundo plano (FA-159): no frena; con el sello viejo, frena como siempre', () => {
  const raiz = armar('fabrica/7-x', '7', { etapa: 'spec' })
  const t = Date.parse('2026-12-11T20:49:12Z')
  sellarAgentes(raiz, t)
  assert.equal(cerrar(ENTRADA, { env: NUBE, raiz, git: gitFalso(), ahora: t + 14e3 }), null)
  assert.equal(cerrar(ENTRADA, { env: NUBE, raiz, git: gitFalso(), ahora: t + AGENTES_VIVOS_MS - 1e3 }), null)
  assert.equal(cerrar(ENTRADA, { env: NUBE, raiz, git: gitFalso(), ahora: t + AGENTES_VIVOS_MS + 1e3 }).decision, 'block')
})

test('cerrada pero sin commit o sin subir: frena', () => {
  const raiz = armar('fabrica/7-x', '7', { etapa: 'cerrada' })
  assert.match(cerrar(ENTRADA, { env: NUBE, raiz, git: gitFalso({ sucio: ' M .fabrica/tareas/7/estado.json' }) }).reason, /cambios sin commit/)
  assert.match(cerrar(ENTRADA, { env: NUBE, raiz, git: gitFalso({ remota: 'bbb' }) }).reason, /no está subida/)
  assert.match(cerrar(ENTRADA, { env: NUBE, raiz, git: gitFalso({ remota: null }) }).reason, /git push origin fabrica\/7-x/)
})

test('cerrada, commiteada y subida (o bloqueada, o en espera): deja terminar', () => {
  for (const e of [{ etapa: 'cerrada' }, { etapa: 'bloqueada' }, { etapa: 'pr', espera: { motivo: 'reservas' } }])
    assert.equal(cerrar(ENTRADA, { env: NUBE, raiz: armar('fabrica/7-x', '7', e), git: gitFalso() }), null)
})

test('settings.json: Stop con el cierre del director, sin bloquear si el hook falla', () => {
  const settings = JSON.parse(readFileSync(join(RAIZ, '.claude', 'settings.json'), 'utf8'))
  const h = settings.hooks.Stop.flatMap((g) => g.hooks).find((x) => x.command.includes('cierre-director.mjs'))
  assert.ok(h)
  assert.equal(h.onFailure, undefined)
})
