// Pruebas de auditoria-vigente.mjs (DF-057). Node puro, con repos git temporales:
//   node --test scripts/fabrica/auditoria-vigente.check.mjs
//
// El caso real: el PR #254 (tarea #249, 5-nov-2026) no entró solo porque, tras la auditoría, el director mezcló dev
// (una mezcla 100 % automática) y la regla vieja (`git diff-tree --cc --name-only`) listaba el archivo que tocaban
// los dos lados aunque git lo hubiera juntado solo.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

import { ESTADOS, primeraLinea, principal, revisarAuditoria } from './auditoria-vigente.mjs'
import { elegirGit } from './riesgo.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const GIT = elegirGit()
const hayGit = !spawnSync(GIT, ['--version'], { stdio: 'ignore' }).error
const ayudaMergeTree = hayGit ? spawnSync(GIT, ['merge-tree', '-h'], { encoding: 'utf8' }) : null
const hayMergeTree = Boolean(ayudaMergeTree && /write-tree/.test(`${ayudaMergeTree.stdout}${ayudaMergeTree.stderr}`))
const SIN = !hayGit ? 'sin git' : !hayMergeTree ? 'sin `git merge-tree --write-tree` en este git (git ≥ 2.38; el runner Ubuntu 24.04 sí)' : false
const ID = ['-c', 'user.name=prueba', '-c', 'user.email=prueba@ejemplo.invalid', '-c', 'init.defaultBranch=dev',
  '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'merge.ff=false']

const lineas = (n, cambio = {}) => Array.from({ length: n }, (_, i) => cambio[i + 1] ?? `línea ${i + 1}`).join('\n') + '\n'
const PASA = 'VEREDICTO: PASA\n\nTodo en orden.\n'

/**
 * Repo con dev y la rama de la tarea #7: la tarea cambia la línea 2 de lib/a.ts, luego llega su auditoría (PASA);
 * mientras, dev cambia la línea 18 del MISMO archivo (como en #254).
 */
function armar() {
  const raiz = tmpLimpio('fabrica-auditoria-')
  let reloj = 1_760_000_000
  const g = (...a) => {
    reloj += 10 // fechas crecientes: `git log -1` no depende del segundo en que corre la prueba
    const fecha = `${reloj} +0000`
    const r = spawnSync(GIT, [...ID, ...a], { cwd: raiz, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: fecha, GIT_COMMITTER_DATE: fecha } })
    return r
  }
  const ok = (...a) => {
    const r = g(...a)
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
    return r.stdout.trim()
  }
  const escribir = (ruta, contenido) => {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
    writeFileSync(join(raiz, ruta), contenido)
  }
  const commit = (mensaje, archivos) => {
    for (const [ruta, contenido] of Object.entries(archivos)) escribir(ruta, contenido)
    ok('add', '-A'); ok('commit', '-q', '-m', mensaje)
    return ok('rev-parse', 'HEAD')
  }
  ok('init', '-q')
  commit('inicio', { 'README.md': 'hola\n', 'lib/a.ts': lineas(20), 'lib/b.ts': lineas(5) })
  ok('switch', '-q', '-c', 'fabrica/7-tarea')
  commit('tarea 7: código', { 'lib/a.ts': lineas(20, { 2: 'cambio de la tarea' }), '.fabrica/tareas/7/estado.json': '{"id":"7"}\n' })
  commit('tarea 7: auditoría', { '.fabrica/tareas/7/08-auditoria.md': PASA })
  ok('switch', '-q', 'dev')
  commit('dev avanza', { 'lib/a.ts': lineas(20, { 18: 'cambio de dev' }) })
  ok('switch', '-q', 'fabrica/7-tarea')
  const revisar = () => revisarAuditoria(ok('rev-parse', 'dev'), ok('rev-parse', 'HEAD'), { git: GIT, cwd: raiz })
  return { raiz, g, ok, escribir, commit, revisar }
}

test('primeraLinea quita BOM, \\r y espacios al final', () => {
  assert.equal(primeraLinea('﻿VEREDICTO: PASA  \r\nresto'), 'VEREDICTO: PASA')
  assert.equal(primeraLinea(''), '')
  assert.deepEqual(ESTADOS, ['falta', 'falla', 'vieja', 'mezclada', 'pasa', 'error'])
})

test('caso #254: una mezcla limpia de dev que toca el mismo archivo que la tarea deja la auditoría vigente', { skip: SIN }, () => {
  const r = armar()
  assert.equal(r.revisar().estado, 'pasa') // antes de mezclar
  r.ok('merge', '-q', '-m', 'mezcla dev', 'dev')
  // la regla vieja la daba por «vieja»: con --cc lista lib/a.ts porque difiere de los dos padres
  assert.match(r.ok('diff-tree', '--cc', '--no-commit-id', '--name-only', '-r', 'HEAD', '--', '.', ':(exclude).fabrica'), /lib\/a\.ts/)
  const s = r.revisar()
  assert.equal(s.estado, 'pasa', JSON.stringify(s))
  assert.ok(s.detalles.some((d) => /limpia/.test(d)))
})

test('una mezcla limpia que además toca .fabrica (estado.json) sigue vigente', { skip: SIN }, () => {
  const r = armar()
  r.ok('merge', '-q', '--no-commit', 'dev')
  r.escribir('.fabrica/tareas/7/estado.json', '{"id":"7","etapa":"pr"}\n')
  r.ok('add', '-A'); r.ok('commit', '-q', '-m', 'mezcla dev')
  assert.equal(r.revisar().estado, 'pasa')
})

test('un conflicto resuelto a mano deja la auditoría vieja', { skip: SIN }, () => {
  const r = armar()
  r.ok('switch', '-q', 'dev')
  r.commit('dev choca', { 'lib/a.ts': lineas(20, { 2: 'otra cosa de dev', 18: 'cambio de dev' }) })
  r.ok('switch', '-q', 'fabrica/7-tarea')
  assert.notEqual(r.g('merge', '-q', '-m', 'mezcla dev', 'dev').status, 0)
  r.escribir('lib/a.ts', lineas(20, { 2: 'cambio de la tarea y de dev', 18: 'cambio de dev' }))
  r.ok('add', '-A'); r.ok('commit', '-q', '--no-edit')
  const s = r.revisar()
  assert.equal(s.estado, 'vieja')
  assert.match(s.motivo, /conflicto resuelto a mano/)
})

test('una línea metida a mano en otro archivo dentro de la mezcla deja la auditoría vieja', { skip: SIN }, () => {
  const r = armar()
  r.ok('merge', '-q', '--no-commit', 'dev')
  r.escribir('lib/b.ts', lineas(5, { 3: 'metida a mano' }))
  r.ok('add', '-A'); r.ok('commit', '-q', '-m', 'mezcla dev')
  const s = r.revisar()
  assert.equal(s.estado, 'vieja')
  assert.match(s.motivo, /metidos a mano: lib\/b\.ts/)
})

test('una mezcla que deshace un trozo de dev deja la auditoría vieja', { skip: SIN }, () => {
  const r = armar()
  r.ok('merge', '-q', '--no-commit', 'dev')
  r.escribir('lib/a.ts', lineas(20, { 2: 'cambio de la tarea' })) // se pierde la línea 18 de dev
  r.ok('add', '-A'); r.ok('commit', '-q', '-m', 'mezcla dev')
  const s = r.revisar()
  assert.equal(s.estado, 'vieja')
  assert.match(s.motivo, /lib\/a\.ts/)
})

test('un commit de código después de la auditoría la deja vieja (con o sin mezcla limpia)', { skip: SIN }, () => {
  const r = armar()
  r.commit('arreglo tardío', { 'lib/b.ts': lineas(5, { 1: 'tarde' }) })
  let s = r.revisar()
  assert.equal(s.estado, 'vieja')
  assert.match(s.motivo, /cambios de código después de la auditoría/)
  r.ok('merge', '-q', '-m', 'mezcla dev', 'dev')
  s = r.revisar()
  assert.equal(s.estado, 'vieja')
  // en cambio, un informe nuevo de la factory después de la auditoría no es código
  const t = armar()
  t.commit('bibliotecario', { '.fabrica/tareas/7/bibliotecario.md': 'notas\n' })
  assert.equal(t.revisar().estado, 'pasa')
})

test('las mezclas que ya están en la base no cuentan (aunque dev tenga un conflicto resuelto a mano)', { skip: SIN }, () => {
  const r = armar()
  r.ok('switch', '-q', '-c', 'otra', 'dev~1')
  r.commit('otra', { 'lib/b.ts': lineas(5, { 4: 'de otra' }) })
  r.ok('switch', '-q', 'dev')
  r.commit('dev toca b', { 'lib/b.ts': lineas(5, { 4: 'de dev' }) })
  assert.notEqual(r.g('merge', '-q', '-m', 'merge otra en dev', 'otra').status, 0)
  r.escribir('lib/b.ts', lineas(5, { 4: 'de dev y de otra' }))
  r.ok('add', '-A'); r.ok('commit', '-q', '--no-edit')
  r.ok('switch', '-q', 'fabrica/7-tarea')
  r.ok('merge', '-q', '-m', 'mezcla dev', 'dev')
  const s = r.revisar()
  assert.equal(s.estado, 'pasa', JSON.stringify(s))
})

test('una mezcla de más de dos ramas (octopus) deja la auditoría vieja', { skip: SIN }, () => {
  const r = armar()
  r.ok('switch', '-q', '-c', 'otra', 'dev~1') // independiente de «dev avanza»: el pulpo queda con 3 padres
  r.commit('otra', { 'lib/c.ts': 'c\n' })
  r.ok('switch', '-q', 'dev')
  r.ok('merge', '-q', '-m', 'otra en dev', 'otra')
  r.ok('switch', '-q', 'fabrica/7-tarea')
  r.ok('merge', '-q', '-m', 'pulpo', 'dev~1', 'otra')
  assert.equal(r.ok('rev-list', '--parents', '-n', '1', 'HEAD').split(' ').length, 4)
  const s = r.revisar()
  assert.equal(s.estado, 'vieja')
  assert.match(s.motivo, /3 ramas a la vez/)
})

test('una mezcla limpia de una rama que no está en la de integración deja la auditoría vieja', { skip: SIN }, () => {
  const r = armar()
  r.ok('switch', '-q', '-c', 'ajena', 'dev~1')
  r.commit('código ajeno', { 'lib/d.ts': 'sin auditar\n' })
  r.ok('switch', '-q', 'fabrica/7-tarea')
  r.ok('merge', '-q', '-m', 'mezcla ajena', 'ajena')
  const s = r.revisar()
  assert.equal(s.estado, 'vieja')
})

test('lo que hoy sale «mezclada» sigue igual: la auditoría en el mismo commit que código de fuera', { skip: SIN }, () => {
  const r = armar()
  r.commit('auditoría con código', { '.fabrica/tareas/7/08-auditoria.md': `${PASA}otra vez\n`, 'lib/b.ts': lineas(5, { 2: 'junto' }) })
  const s = r.revisar()
  assert.equal(s.estado, 'mezclada')
  assert.match(s.motivo, /lib\/b\.ts/)
  // y con una mezcla limpia de dev después, sigue «mezclada» (la mezcla no la arregla ni la envejece)
  r.ok('merge', '-q', '-m', 'mezcla dev', 'dev')
  assert.equal(r.revisar().estado, 'mezclada')
})

test('falta y falla', { skip: SIN }, () => {
  const r = armar()
  r.commit('veredicto FALLA', { '.fabrica/tareas/7/08-auditoria.md': 'VEREDICTO: FALLA\n' })
  assert.equal(r.revisar().estado, 'falla')
  r.commit('BOM y CRLF', { '.fabrica/tareas/7/08-auditoria.md': '﻿VEREDICTO: PASA \r\n' })
  assert.equal(r.revisar().estado, 'pasa')
  r.ok('rm', '-q', '.fabrica/tareas/7/08-auditoria.md'); r.ok('commit', '-q', '-m', 'sin auditoría')
  const s = r.revisar()
  assert.equal(s.estado, 'falta')
  assert.deepEqual(s.archivos, [])
})

test('línea de comandos: uso incorrecto y revisión por base y head', { skip: SIN }, () => {
  const r = armar()
  assert.throws(() => principal(['solo-uno']), /uso:/)
  assert.throws(() => principal(['a;b', 'c']), /no válidos/)
  const s = principal([r.ok('rev-parse', 'dev'), 'HEAD', '--git', GIT], { cwd: r.raiz })
  assert.equal(s.estado, 'pasa')
  assert.deepEqual(s.archivos, ['.fabrica/tareas/7/08-auditoria.md'])
})
