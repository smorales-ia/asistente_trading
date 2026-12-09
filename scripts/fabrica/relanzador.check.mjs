// Pruebas de scripts/fabrica/relanzador.mjs (DF-109): la decisión de cada pasada (pura) y una pasada de verdad
// contra un «origin» desnudo, con GitHub y la rutina simulados. Sin red.
//   node --test "scripts/fabrica/relanzador*.check.mjs"
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { configFactory } from './config.mjs'
import { MOTIVO_RELEVO } from './frenos.mjs'
import { iniciar } from './estado.mjs'
import { crearGitLatido, latir, tomar } from './latido.mjs'
import { actuar, crearGitActions, decidir, leerEstado, planificar, relevoPush, umbrales } from './relanzador.mjs'

const CFG = configFactory()
const PREFIJO = CFG.repo.prefijos_tarea[0]
const ETQ = CFG.etiquetas.disparo
const RAMA7 = `${PREFIJO}/7-x`
const AHORA = Date.parse('2026-12-07T12:00:00Z')
const hace = (min) => new Date(AHORA - min * 60e3).toISOString()
const U = { ...umbrales(), venceMin: 20, redisparoMin: 25, relevoMin: 10, porPasada: 3, sinVidaMin: 20, horas: 3 }
const t = (id, extra = {}) => ({ id: String(id), rama: `${PREFIJO}/${id}-x`, etapa: 'construccion', mergeada: false, espera: null, ultimoCommit: hace(40), ultimoLatido: null, ...extra })
const relevo = (min, motivo = `${MOTIVO_RELEVO} · corte: sin señal`) => ({ motivo, desde: hace(min), ultima: hace(min) })
const plan = (o) => planificar({ ahora: AHORA, u: U, ...o })
const ids = (p) => p.acciones.map((a) => `${a.id}:${a.tipo}`)

test('relevo sin reclamar: a los 10 min sí; antes no, salvo el aviso al tiro de ese issue', () => {
  assert.deepEqual(ids(plan({ tareas: [t(1, { espera: relevo(12) })] })), ['1:disparar'])
  assert.deepEqual(ids(plan({ tareas: [t(1, { espera: relevo(3) })] })), [])
  assert.deepEqual(ids(plan({ tareas: [t(1, { espera: relevo(1) })], soloIssue: '1' })), ['1:disparar'])
  // con el lease vivo (otra sesión ya lo reclamó) no se dispara
  assert.deepEqual(ids(plan({ tareas: [t(1, { espera: relevo(15), ultimoLatido: { estado: 'vivo', hora: hace(2) } })] })), [])
})

test('lease vencido y 20 min sin commit → relevo y disparo; vivo, libre reciente o rama vieja < 3 h → nada', () => {
  const tareas = [
    t(2, { ultimoLatido: { estado: 'vivo', hora: hace(25) }, ultimoCommit: hace(40) }),
    t(3, { ultimoLatido: { estado: 'vivo', hora: hace(4) }, ultimoCommit: hace(130) }), // late sin commitear (respec de tanda)
    t(4, { ultimoLatido: { estado: 'vivo', hora: hace(25) }, ultimoCommit: hace(5) }),
    t(5, { ultimoCommit: hace(100) }), // sin lease: 3 h
    t(6, { ultimoCommit: hace(200) }),
  ]
  assert.deepEqual(ids(plan({ tareas })), ['2:relevo', '6:relevo'])
})

test('esperas liberadas, señal de tanda e issues sin rama (con gracia de 10 min y sin lease vivo)', () => {
  const tareas = [
    t(7, { espera: { motivo: 'archivos reservados por #99: a.ts' } }), // #99 no existe: liberada
    t(8, { espera: { motivo: 'sin cupo: 5 PR abiertos' } }),
    t(9, { etapa: 'pruebas', tanda: { fase: 'specs' } }),
    t(10, { etapa: 'pruebas', tanda: { fase: 'specs' } }),
  ]
  const issues = [11, 12, 13, 14].map((n) => ({ number: n, labels: [{ name: ETQ }], updated_at: n === 12 ? hace(2) : hace(30) }))
  issues[3].labels.push({ name: CFG.etiquetas.en_integracion })
  const latidos = new Map([['13', { estado: 'vivo', hora: hace(1) }]])
  const p = planificar({ tareas, issues, latidos, ahora: AHORA, u: { ...U, porPasada: 9 }, senales: new Set(['9']) })
  assert.deepEqual(ids(p), ['7:disparar', '9:disparar', '11:disparar'])
  assert.ok(p.omitidos.some((o) => o.id === '12' && /reciente/.test(o.motivo)))
})

test('no re-disparar antes de 25 min (menos que una pasada de 30) y tope de 3 por pasada', () => {
  const tareas = [1, 2, 3, 4, 5].map((n) => t(n, { espera: relevo(15) }))
  const estado = { issues: { 1: { disparo: hace(10), evaluado: false, sinVida: 0 } } }
  const p = plan({ tareas, estado })
  assert.deepEqual(ids(p), ['2:disparar', '3:disparar', '4:disparar'])
  assert.ok(p.omitidos.some((o) => o.id === '1' && /hace 10 min/.test(o.motivo)))
  assert.ok(p.omitidos.some((o) => o.id === '5' && /tope de 3/.test(o.motivo)))
})

test('cuenta sin cupo: 2 disparos sin vida → aviso y una sola sonda; con reset conocido, nada antes de reset + 2 min; al volver la vida, aviso y todo', () => {
  const tareas = [1, 2, 3].map((n) => t(n, { espera: relevo(50), ultimoCommit: hace(50) }))
  const estado = { issues: { 1: { disparo: hace(45) }, 2: { disparo: hace(45) } } }
  const p1 = plan({ tareas, estado })
  assert.deepEqual(p1.avisos, ['sin-cupo'])
  assert.ok(p1.estado.sinCupo)
  assert.deepEqual(p1.acciones.map((a) => [a.id, a.sonda]), [['1', true]])
  // un relevo trae la hora de reset: antes de reset + 2 min no se sondea
  const conReset = tareas.map((x, i) => (i === 2 ? { ...x, espera: relevo(50, `${MOTIVO_RELEVO} · corte: límite de uso · reset ${new Date(AHORA + 60 * 60e3).toISOString()}`) } : x))
  const p2 = plan({ tareas: conReset, estado: p1.estado })
  assert.deepEqual(p2.acciones, [])
  assert.ok(p2.omitidos.some((o) => /se renueva/.test(o.motivo)))
  assert.deepEqual(plan({ tareas: conReset, estado: p1.estado, ahora: AHORA + 63 * 60e3 }).acciones.length, 1, 'pasado el reset, una sonda')
  // vuelve la vida: la sonda de #1 latió
  const e3 = { ...p1.estado, issues: { ...p1.estado.issues, 1: { disparo: hace(25), evaluado: false, sinVida: 1 } } }
  const p3 = plan({ tareas: [t(1, { ultimoLatido: { estado: 'libre', hora: hace(3) }, espera: relevo(50) }), ...tareas.slice(1)], estado: e3 })
  assert.deepEqual(p3.avisos, ['volvio'])
  assert.equal(p3.estado.sinCupo, null)
})

test('un issue con 3 disparos sin vida (con cupo) queda para el Reanudador', () => {
  const p = plan({ tareas: [t(4, { espera: relevo(50) })], estado: { issues: { 4: { disparo: hace(90), evaluado: true, sinVida: 3 } } } })
  assert.deepEqual(p.acciones, [])
  assert.match(p.omitidos[0].motivo, /3 disparos sin vida/)
})

// ── una pasada de verdad ─────────────────────────────────────────────────────────────────────────
const g = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const resp = (status, json = null) => ({ status, ok: status >= 200 && status < 300, json: async () => json })
function githubFalso(issues = []) {
  const llamadas = []
  const f = async (url, op = {}) => {
    llamadas.push(`${op.method ?? 'GET'} ${url.replace('https://api.github.com/', '')}`)
    if (/\/labels\//.test(url)) return resp(404)
    if (url.includes(`issues?labels=${encodeURIComponent(ETQ)}&`)) return resp(200, issues)
    if (url.includes(`issues?labels=${encodeURIComponent(CFG.etiquetas.parte_diario)}`)) return resp(200, [])
    return resp(404)
  }
  return { f, llamadas }
}

function montar() {
  const dir = mkdtempSync(join(tmpdir(), 'relanzador-'))
  const origen = join(dir, 'origen.git')
  g(dir, 'init', '--bare', '-q', '-b', CFG.repo.rama_integracion, origen)
  const sesion = join(dir, 'sesion')
  g(dir, 'clone', '-q', origen, sesion)
  g(sesion, 'config', 'user.name', 'p'); g(sesion, 'config', 'user.email', 'p@p.invalid')
  g(sesion, 'commit', '-q', '--allow-empty', '-m', 'base'); g(sesion, 'push', '-q', 'origin', `HEAD:${CFG.repo.rama_integracion}`)
  g(sesion, 'switch', '-q', '-c', RAMA7)
  iniciar(sesion, '7', 'Siete', RAMA7)
  g(sesion, 'add', '-A')
  execFileSync('git', ['commit', '-q', '-m', 'chore(fabrica): inicia #7'], { cwd: sesion, env: { ...process.env, GIT_COMMITTER_DATE: hace(60), GIT_AUTHOR_DATE: hace(60) } })
  g(sesion, 'push', '-q', '-u', 'origin', RAMA7)
  const vigia = join(dir, 'vigia')
  g(dir, 'clone', '-q', `file://${origen}`, vigia)
  return { dir, origen, sesion, vigia, limpiar: () => rmSync(dir, { recursive: true, force: true }) }
}

test('pasada real: lease vivo → no toca; vencido → suelta el lease por CAS, relevo en la rama y disparo automático; el zombi queda perdido', async () => {
  const m = montar()
  try {
    const gs = crearGitLatido('git', m.sesion)
    assert.equal(tomar({ git: gs, raiz: m.sesion, id: '7', sesion: 'ses_a', rama: RAMA7, ahora: Date.parse(hace(30)) }).codigo, 0)
    const env = { GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 't', GITHUB_RUN_ID: '55' }
    const disparos = []
    const dispararFn = async (e, o) => { disparos.push([e.ISSUE_NUMERO, o.auto]); return { accion: 'disparada' } }
    const git = crearGitActions(m.vigia)
    // a los 10 min de la toma el lease sigue vivo: nada
    const vivo = await decidir({ env, git, fetch: githubFalso().f, ahora: Date.parse(hace(20)), log: () => {} })
    assert.equal(vivo.disparar, false)
    // 30 min sin latido: relevo + disparo
    const r = await actuar({ env, git, fetch: githubFalso().f, ahora: AHORA, log: () => {}, dispararFn })
    assert.deepEqual(r.hechos, [{ id: '7', accion: 'disparada' }])
    assert.deepEqual(disparos, [['7', true]])
    assert.match(g(m.origen, 'log', '-1', '--format=%s', RAMA7), /#7 relevo · corte: sin señal/)
    assert.match(g(m.origen, 'log', '-1', '--format=%B', 'fabrica-latido/7'), /"estado":"libre"/)
    assert.equal(latir({ git: gs, raiz: m.sesion, id: '7', ahora: AHORA }).codigo, 3, 'el zombi queda perdido')
    // el estado quedó en la rama fabrica-relanzador: la pasada siguiente no re-dispara antes de 30 min
    g(m.vigia, 'fetch', '-q', 'origin', '+refs/heads/fabrica-relanzador:refs/remotes/origin/fabrica-relanzador')
    assert.ok(leerEstado(git).estado.issues['7'].disparo)
    const otra = await actuar({ env, git, fetch: githubFalso().f, ahora: AHORA + 5 * 60e3, log: () => {}, dispararFn })
    assert.deepEqual(otra.hechos, [])
  } finally { m.limpiar() }
})

test('pasada real: si la sesión late justo antes, el CAS del lease se pierde y la tarea no se toca', async () => {
  const m = montar()
  try {
    const gs = crearGitLatido('git', m.sesion)
    tomar({ git: gs, raiz: m.sesion, id: '7', sesion: 'ses_a', rama: RAMA7, ahora: Date.parse(hace(30)) })
    const env = { GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 't' }
    const disparos = []
    const r = await actuar({ env, git: crearGitActions(m.vigia), fetch: githubFalso().f, ahora: AHORA, log: () => {},
      dispararFn: async (e) => { disparos.push(e.ISSUE_NUMERO); return { accion: 'disparada' } },
      soltarFn: () => 'rechazado' })
    assert.deepEqual(r.hechos, [{ id: '7', accion: 'lease-rechazado' }])
    assert.deepEqual(disparos, [])
    assert.match(g(m.origen, 'log', '-1', '--format=%s', RAMA7), /inicia #7/)
  } finally { m.limpiar() }
})

test('con la factory en pausa o el respaldo al mando no mueve nada', async () => {
  const f = async (url) => (url.includes(`/labels/${encodeURIComponent(CFG.etiquetas.pausa)}`) ? resp(200, {}) : resp(404))
  const r = await decidir({ env: { GITHUB_REPOSITORY: 'o/r' }, git: () => { throw new Error('no debe usar git') }, fetch: f, log: () => {} })
  assert.equal(r.disparar, false)
})

test('relevo-push: solo un estado.json en relevo de la misma rama avisa al vigía con su issue', async () => {
  const estado = (e) => ({ encoding: 'base64', content: Buffer.from(JSON.stringify(e)).toString('base64') })
  const llamadas = []
  const f = async (url, op = {}) => {
    llamadas.push(`${op.method ?? 'GET'} ${url.replace('https://api.github.com/', '')} ${op.body ?? ''}`)
    if (/\/commits\//.test(url)) return resp(200, { files: [{ filename: '.fabrica/tareas/7/estado.json' }, { filename: 'x.ts' }] })
    if (/contents\/\.fabrica\/tareas\/7/.test(url)) return resp(200, estado({ id: 7, rama: RAMA7, espera: { motivo: `${MOTIVO_RELEVO} · tras bloque 3/6` } }))
    if (/dispatches/.test(url)) return resp(204)
    if (/repos\/o\/r$/.test(url)) return resp(200, { default_branch: 'principal' })
    return resp(404)
  }
  const sha = 'a'.repeat(40)
  const r = await relevoPush({ env: { GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 't', RAMA: RAMA7, SHA: sha }, fetch: f, log: () => {} })
  assert.deepEqual(r.issues, ['7'])
  assert.ok(llamadas.some((l) => /POST repos\/o\/r\/actions\/workflows\/fabrica-vigia\.yml\/dispatches .*"ref":"principal".*"issue":"7"/.test(l)), 'sobre la rama por defecto del repo')
  const otra = await relevoPush({ env: { GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 't', RAMA: `${PREFIJO}/8-y`, SHA: sha }, fetch: f, log: () => {} })
  assert.deepEqual(otra.issues, [], 'el estado es de otra rama')
  const nada = await relevoPush({ env: { GITHUB_REPOSITORY: 'o/r', RAMA: 'fabrica-latido/7', SHA: sha }, fetch: f, log: () => {} })
  assert.deepEqual(nada.issues, [])
})

test('sin rutina (faltan los secretos del disparo): avisa una vez, no sigue disparando y reintenta a las 24 h', async () => {
  const m = montar()
  try {
    const env = { GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 't' }
    const git = crearGitActions(m.vigia)
    const llamadas = []
    const dispararFn = async (e) => { llamadas.push(e.ISSUE_NUMERO); return { accion: 'sin-rutina' } }
    const gh = githubFalso([{ number: 8, labels: [{ name: ETQ }], updated_at: hace(60) }, { number: 9, labels: [{ name: ETQ }], updated_at: hace(60) }])
    const r = await actuar({ env, git, fetch: gh.f, ahora: AHORA, log: () => {}, dispararFn })
    assert.deepEqual(llamadas, ['8'], 'a la primera sin rutina deja de intentar las demás')
    assert.ok(r.estado.sinRutina)
    g(m.vigia, 'fetch', '-q', 'origin', '+refs/heads/fabrica-relanzador:refs/remotes/origin/fabrica-relanzador')
    const p = planificar({ tareas: [t(1, { espera: relevo(50) })], estado: leerEstado(git).estado, ahora: AHORA + 60 * 60e3, u: U })
    assert.deepEqual(p.acciones, [])
    assert.match(p.omitidos[0].motivo, /sin rutina/)
    assert.equal(planificar({ tareas: [t(1, { espera: relevo(50) })], estado: leerEstado(git).estado, ahora: AHORA + 25 * 3600e3, u: U }).acciones.length, 1)
  } finally { m.limpiar() }
})

test('un relevo que no sube: se cuenta, avisa a los 3 fallos y deja de intentarlo', async () => {
  const m = montar()
  try {
    const gs = crearGitLatido('git', m.sesion)
    tomar({ git: gs, raiz: m.sesion, id: '7', sesion: 'ses_a', rama: RAMA7, ahora: Date.parse(hace(30)) })
    const env = { GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 't' }
    const git = crearGitActions(m.vigia)
    const disparos = []
    const opciones = { env, git, fetch: githubFalso().f, log: () => {}, relevoFn: () => false, soltarFn: () => 'tomado',
      dispararFn: async (e) => { disparos.push(e.ISSUE_NUMERO); return { accion: 'disparada' } } }
    let estado
    for (let k = 0; k < 3; k++) {
      estado = (await actuar({ ...opciones, ahora: AHORA + k * 60e3 })).estado
      g(m.vigia, 'fetch', '-q', 'origin', '+refs/heads/fabrica-relanzador:refs/remotes/origin/fabrica-relanzador')
    }
    assert.equal(estado.issues['7'].fallosRelevo, 3)
    assert.deepEqual(disparos, [], 'sin relevo no se dispara')
    const p = planificar({ tareas: [t(7, { ultimoLatido: { estado: 'vivo', hora: hace(40) }, ultimoCommit: hace(60) })], estado: leerEstado(git).estado, ahora: AHORA, u: U })
    assert.deepEqual(p.acciones, [])
    assert.match(p.omitidos[0].motivo, /falló 3 veces/)
  } finally { m.limpiar() }
})
