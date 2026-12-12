// Pruebas de scripts/fabrica/corte.mjs y de los hooks que lo usan (DF-109 · marca al morir). Git de verdad, sin red.
//   node --test scripts/fabrica/corte.check.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { cortarSiQuedaAbierta } from '../../.claude/hooks/cierre-director.mjs'
import { corteDe } from '../../.claude/hooks/corte-sesion.mjs'
import { AGENTES_VIVOS_MS, escribirMarca, leerMarca, sellarAgentes } from '../../.claude/hooks/lease-marca.mjs'
import { marcarCorte, motivoDeCorte, resetDe, resetDeMotivo, tareaDeRama } from './corte.mjs'
import { configFactory } from './config.mjs'
import { iniciar, leer } from './estado.mjs'
import { crearGitLatido, tomar } from './latido.mjs'

const g = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const AHORA = Date.parse('2026-12-07T17:10:00Z')
const RAMA = `${configFactory().repo.prefijos_tarea[0]}/7-arreglo`

test('resetDe: ISO, epoch y «resets 3pm (America/Santiago)»; si no se entiende, null', () => {
  assert.equal(resetDe('limit reached, resets at 2026-12-07T20:00:00Z'), '2026-12-07T20:00:00.000Z')
  assert.equal(resetDe('reset 1796680800'), new Date(1796680800 * 1000).toISOString())
  // 17:10 UTC = 14:10 en Santiago (verano, UTC-3): las 3pm de Santiago son las 18:00 UTC de hoy
  assert.equal(resetDe("You've hit your limit · resets 3pm (America/Santiago)", AHORA), '2026-12-07T18:00:00.000Z')
  assert.equal(resetDe('resets 9am', AHORA), '2026-12-08T09:00:00.000Z')
  assert.equal(resetDe('algo salió mal'), null)
})

test('motivos de corte y su reset', async () => {
  assert.equal(motivoDeCorte('limite', { reset: '2026-12-07T18:00:00.000Z' }), 'relevo de sesión · corte: límite de uso · reset 2026-12-07T18:00:00.000Z')
  assert.equal(resetDeMotivo(motivoDeCorte('limite', { reset: '2026-12-07T18:00:00.000Z' })), '2026-12-07T18:00:00.000Z')
  assert.equal(motivoDeCorte('sin-cerrar'), 'relevo de sesión · corte: la sesión terminó sin cerrar')
  assert.match(motivoDeCorte('api', { error: 'overloaded' }), /error de la API \(overloaded\)/)
  assert.deepEqual(await corteDe({ error: 'rate_limit', error_details: 'resets at 2026-12-07T20:00:00Z' }), { tipo: 'limite', reset: '2026-12-07T20:00:00.000Z', error: 'rate_limit' })
  assert.equal((await corteDe({ error: 'overloaded' })).tipo, 'api')
})

function montar() {
  const dir = mkdtempSync(join(tmpdir(), 'corte-'))
  const origen = join(dir, 'origen.git')
  g(dir, 'init', '--bare', '-q', '-b', 'dev', origen)
  const raiz = join(dir, 'clon')
  g(dir, 'clone', '-q', origen, raiz)
  g(raiz, 'config', 'user.name', 'p'); g(raiz, 'config', 'user.email', 'p@p.invalid')
  g(raiz, 'switch', '-q', '-c', RAMA)
  iniciar(raiz, '7', 'Arreglo', RAMA)
  writeFileSync(join(raiz, 'otro.txt'), 'a medias\n')
  g(raiz, 'add', '-A'); g(raiz, 'commit', '-q', '-m', 'chore(fabrica): inicia #7')
  g(raiz, 'push', '-q', '-u', 'origin', RAMA)
  writeFileSync(join(raiz, 'otro.txt'), 'cambio sin commit\n')
  return { dir, origen, raiz, git: crearGitLatido('git', raiz), limpiar: () => rmSync(dir, { recursive: true, force: true }) }
}

test('marcarCorte: relevo, commit SOLO de estado.json, lease libre y la rama subida', () => {
  const m = montar()
  try {
    assert.equal(tomar({ git: m.git, raiz: m.raiz, id: '7', sesion: 'ses_a', rama: RAMA }).codigo, 0)
    assert.equal(tareaDeRama(m.raiz, RAMA), '7')
    const r = marcarCorte({ raiz: m.raiz, motivo: motivoDeCorte('limite', { reset: '2026-12-07T18:00:00.000Z' }), git: m.git })
    assert.equal(r.hecho, true, r.salida)
    assert.match(leer(m.raiz, '7').espera.motivo, /^relevo de sesión · corte: límite de uso/)
    assert.match(g(m.origen, 'log', '-1', '--format=%s', RAMA), /^chore\([\w-]+\): #7 relevo · corte: límite de uso · reset 2026-12-07T18:00:00\.000Z$/)
    assert.equal(g(m.origen, 'show', '--name-only', '--format=', RAMA), '.fabrica/tareas/7/estado.json')
    assert.match(g(m.origen, 'log', '-1', '--format=%B', 'fabrica-latido/7'), /"estado":"libre"/)
    assert.equal(leerMarca(m.raiz, '7'), null)
    assert.equal(g(m.raiz, 'status', '--porcelain', '--', 'otro.txt'), 'M otro.txt', 'el trabajo a medias no se commitea')
    // otra vez: ya está en espera, no hace nada
    assert.equal(marcarCorte({ raiz: m.raiz, motivo: motivoDeCorte('sin-cerrar'), git: m.git }).hecho, false)
  } finally { m.limpiar() }
})

test('marcarCorte: con el lease perdido no toca nada', () => {
  const m = montar()
  try {
    escribirMarca(m.raiz, { id: '7', sesion: 's', rama: RAMA, ultimo: 'x', perdido: '2026-12-07T12:00:00Z', motivo: 'otra' })
    const antes = g(m.origen, 'rev-parse', RAMA)
    const r = marcarCorte({ raiz: m.raiz, motivo: motivoDeCorte('sin-cerrar'), git: m.git })
    assert.equal(r.hecho, false)
    assert.match(r.salida, /perdió el lease/)
    assert.equal(g(m.origen, 'rev-parse', RAMA), antes)
    assert.equal(leer(m.raiz, '7').espera, null)
  } finally { m.limpiar() }
})

test('cierre-director, segundo Stop: solo sin humano, con lease propio y la tarea abierta', async () => {
  const m = montar()
  try {
    const llamadas = []
    const corte = { motivoDeCorte, marcarCorte: (x) => { llamadas.push(x.motivo); return { salida: 'RELEVO' } } }
    const env = { CLAUDE_CODE_REMOTE: 'true', CLAUDE_PROJECT_DIR: m.raiz }
    assert.equal(await cortarSiQuedaAbierta({ stop_hook_active: true }, { env, raiz: m.raiz, corte }), null, 'sin lease no hace nada')
    escribirMarca(m.raiz, { id: '7', sesion: 's', rama: RAMA, ultimo: 'x', perdido: null })
    assert.equal(await cortarSiQuedaAbierta({ stop_hook_active: false }, { env, raiz: m.raiz, corte }), null, 'primer Stop: lo frena cerrar()')
    assert.equal(await cortarSiQuedaAbierta({ stop_hook_active: true }, { env: {}, raiz: m.raiz, corte }), null, 'en el PC no')
    assert.equal(await cortarSiQuedaAbierta({ stop_hook_active: true }, { env, raiz: m.raiz, corte }), 'RELEVO')
    assert.deepEqual(llamadas, ['relevo de sesión · corte: la sesión terminó sin cerrar'])
    const t = Date.now()
    sellarAgentes(m.raiz, t)
    assert.equal(await cortarSiQuedaAbierta({ stop_hook_active: true }, { env, raiz: m.raiz, corte, ahora: t + 30e3 }), null, 'con agentes en segundo plano no corta (FA-159)')
    assert.equal(llamadas.length, 1)
    assert.equal(await cortarSiQuedaAbierta({ stop_hook_active: true }, { env, raiz: m.raiz, corte, ahora: t + AGENTES_VIVOS_MS + 1e3 }), 'RELEVO', 'con el sello viejo corta')
    assert.equal(llamadas.length, 2)
  } finally { m.limpiar() }
})

test('marcarCorte: si al soltar el lease resulta que ya era de otra sesión, no sube el relevo', () => {
  const m = montar()
  try {
    tomar({ git: m.git, raiz: m.raiz, id: '7', sesion: 'ses_a', rama: RAMA })
    // otra sesión toma el lease (vencido a sus ojos) sin que esta se entere todavía
    const otro = join(m.dir, 'otro')
    g(m.dir, 'clone', '-q', m.origen, otro)
    assert.equal(tomar({ git: crearGitLatido('git', otro), raiz: otro, id: '7', sesion: 'ses_b', ahora: Date.now() + 25 * 60e3 }).codigo, 0)
    const antes = g(m.origen, 'rev-parse', RAMA)
    const r = marcarCorte({ raiz: m.raiz, motivo: motivoDeCorte('sin-cerrar'), git: m.git })
    assert.equal(r.hecho, false, r.salida)
    assert.equal(g(m.origen, 'rev-parse', RAMA), antes, 'la rama remota no cambió')
  } finally { m.limpiar() }
})
