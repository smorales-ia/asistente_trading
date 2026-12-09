// Pruebas de scripts/fabrica/cierre-pendiente.mjs (DF-110): la decisión (pura), la lectura y el lanzamiento con
// GitHub y git simulados, y que el título de los runs de fabrica-cierre.yml sea el que cuenta los intentos. Sin red.
//   node --test scripts/fabrica/cierre-pendiente.check.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { configFactory } from './config.mjs'
import {
  esRamaDeTarea, GRACIA_MIN, intentosDeRuns, issueDeRama, lanzar, MAX_INTENTOS, pendientes, ramasDeLsRemote, RE_TITULO_RUN,
  TOPE_POR_PASADA, VENTANA_DIAS, WORKFLOW_CIERRE,
} from './cierre-pendiente.mjs'

const CFG = configFactory()
const [P1, P2 = 'otro'] = CFG.repo.prefijos_tarea
const INTEGRACION = CFG.repo.rama_integracion
const REPO = 'dueno/proyecto'
const AHORA = Date.parse('2026-12-08T12:00:00Z')
const hace = (min) => new Date(AHORA - min * 60e3).toISOString()
const sha = (c) => c.repeat(40)
const pr = (n, rama, extra = {}) => ({
  number: n, merged_at: hace(60), base: { ref: INTEGRACION }, head: { ref: rama, sha: sha('a'), repo: { full_name: REPO } }, auto_merge: null, ...extra,
})
const plan = (o) => pendientes({ ahora: AHORA, repo: REPO, ...o })
const prs = (p) => p.lanzar.map((c) => c.pr)

test('ramas de tarea y número del issue en el nombre (igual que fabrica-cierre.yml)', () => {
  assert.ok(esRamaDeTarea(`${P1}/12-algo`))
  assert.ok(esRamaDeTarea(`${P2}/sesion-x`, { prefijos: [P1, P2] }))
  assert.ok(!esRamaDeTarea('otra/12-algo', { prefijos: [P1] }))
  assert.ok(!esRamaDeTarea(`${P1}/bitacora`, { prefijos: [P1], bibliotecario: [`${P1}/bitacora`] }))
  assert.ok(!esRamaDeTarea(`${P1}/a b`))
  assert.equal(issueDeRama(`${P1}/12-algo`), '12')
  assert.equal(issueDeRama(`${P1}/sin-numero`), null)
  assert.equal(issueDeRama(`${P2}/12-algo`, { prefijos: [P1, P2] }), null)
})

test('lee ls-remote y los títulos de los runs lanzados a mano', () => {
  const r = ramasDeLsRemote(`${sha('a')}\trefs/heads/${P1}/1-x\n${sha('b')}\trefs/heads/${INTEGRACION}\nbasura\n`)
  assert.equal(r.get(`${P1}/1-x`), sha('a'))
  assert.equal(r.get(INTEGRACION), sha('b'))
  assert.equal(r.size, 2)
  const i = intentosDeRuns([{ display_title: 'cierre del PR #7 (lanzado a mano o por el vigía)' }, { display_title: 'cierre del PR #7 (x)' },
    { display_title: 'cierre del PR #70' }, { display_title: 'feat: otra cosa #7' }])
  assert.equal(i.get('7'), 2)
  assert.equal(i.get('70'), 1)
  assert.equal(i.size, 2)
})

test('rama viva con la punta mergeada o issue sin la etiqueta → lanzar; cierre hecho → nada', () => {
  const ramas = new Map([[`${P1}/1-x`, sha('a')], [`${P1}/2-x`, sha('b')]])
  const p = plan({
    prs: [
      pr(1, `${P1}/1-x`), // auto-mergeado: la rama sigue viva con la misma punta
      pr(2, `${P1}/2-x`), // la rama cambió después del merge y el issue ya tiene la etiqueta: hecho
      pr(3, `${P1}/3-x`), // sin rama y sin etiqueta (el repo borra las ramas al mergear)
      pr(4, `${P1}/4-x`), // sin rama y con la etiqueta: el cierre corrió
    ],
    ramas, conEtiqueta: new Set(['2', '4']),
  })
  assert.deepEqual(prs(p), ['1', '3'])
  assert.match(p.lanzar[0].motivo, /sigue viva/)
  assert.match(p.lanzar[1].motivo, /no tiene la etiqueta/)
  assert.equal(p.lanzar[1].issue, '3')
})

test('rama sin número (otro prefijo): por auto-merge y sin rama, una sola vez; si no, nada', () => {
  const p0 = plan({ prs: [pr(5, `${P2}/s`, { auto_merge: { merge_method: 'squash' } }), pr(6, `${P2}/t`)], prefijos: [P1, P2] })
  assert.deepEqual(prs(p0), ['5'])
  const p1 = plan({ prs: [pr(5, `${P2}/s`, { auto_merge: {} })], prefijos: [P1, P2], intentos: new Map([['5', 1]]) })
  assert.deepEqual(prs(p1), [])
  // con la rama viva y la misma punta, igual se lanza
  const p2 = plan({ prs: [pr(6, `${P2}/t`)], prefijos: [P1, P2], ramas: new Map([[`${P2}/t`, sha('a')]]) })
  assert.deepEqual(prs(p2), ['6'])
})

test(`gracia de ${GRACIA_MIN} min, ventana de ${VENTANA_DIAS} días y lo que no es de la fábrica`, () => {
  const p = plan({
    prs: [
      pr(10, `${P1}/10-x`, { merged_at: hace(GRACIA_MIN - 5) }),
      pr(11, `${P1}/11-x`, { merged_at: hace(VENTANA_DIAS * 24 * 60 + 5) }),
      pr(12, `${P1}/12-x`, { merged_at: null }), // cerrado sin mergear
      pr(13, `${P1}/13-x`, { base: { ref: 'otra-rama' } }),
      pr(14, `${P1}/14-x`, { head: { ref: `${P1}/14-x`, sha: sha('a'), repo: { full_name: 'otro/repo' } } }),
      pr(15, 'cualquier-rama'),
      pr(16, `${P1}/bitacora`),
    ],
    bibliotecario: [`${P1}/bitacora`],
  })
  assert.deepEqual(prs(p), [])
  assert.deepEqual(p.omitidos.map((o) => o.pr), ['10'])
})

test(`nunca más de ${MAX_INTENTOS} veces el mismo PR y tope de ${TOPE_POR_PASADA} por pasada, el más antiguo primero`, () => {
  const p = plan({
    prs: [20, 21, 22, 23, 24].map((n) => pr(n, `${P1}/${n}-x`, { merged_at: hace(100 - n) })),
    intentos: new Map([['20', MAX_INTENTOS]]),
  })
  assert.deepEqual(prs(p), ['21', '22', '23'])
  assert.ok(p.omitidos.some((o) => o.pr === '20' && /ya se lanzó/.test(o.motivo)))
  assert.ok(p.omitidos.some((o) => o.pr === '24' && /tope/.test(o.motivo)))
})

/** GitHub simulado: responde por ruta y anota lo que se pidió. */
function github({ prs = [], etiquetados = [], runs = [], fallar = null, despacho = 204 } = {}) {
  const pedidos = []
  const f = async (url, { method = 'GET', body } = {}) => {
    const ruta = url.replace('https://api.github.com/', '')
    pedidos.push({ method, ruta, body: body ? JSON.parse(body) : null })
    const r = (status, json) => ({ status, json: async () => json })
    if (fallar && ruta.startsWith(fallar)) return r(500, { message: 'falla' })
    if (method === 'POST' && ruta.endsWith('/dispatches')) return r(despacho, null)
    if (ruta.startsWith(`repos/${REPO}/pulls?`)) return r(200, prs)
    if (ruta.startsWith(`repos/${REPO}/issues?`)) return r(200, etiquetados.map((n) => ({ number: n })))
    if (ruta.startsWith(`repos/${REPO}/actions/workflows/${WORKFLOW_CIERRE}/runs`)) return r(200, { workflow_runs: runs })
    return r(404, { message: 'Not Found' })
  }
  return { f, pedidos }
}
const env = { GITHUB_REPOSITORY: REPO, GITHUB_TOKEN: 'x', RAMA_POR_DEFECTO: 'principal' }

test('lanzar: un workflow_dispatch por PR pendiente, sobre la rama por defecto y con el input pr', async () => {
  const gh = github({ prs: [pr(30, `${P1}/30-x`), pr(31, `${P1}/31-x`)], etiquetados: [31] })
  const git = (a) => { assert.deepEqual(a, ['ls-remote', '--heads', 'origin']); return `${sha('a')}\trefs/heads/${P1}/30-x\n` }
  const r = await lanzar({ env, fetch: gh.f, git, ahora: AHORA, log: () => {} })
  assert.deepEqual(r.lanzados, ['30'])
  const d = gh.pedidos.filter((x) => x.method === 'POST')
  assert.equal(d.length, 1)
  assert.equal(d[0].ruta, `repos/${REPO}/actions/workflows/${WORKFLOW_CIERRE}/dispatches`)
  assert.deepEqual(d[0].body, { ref: 'principal', inputs: { pr: '30' } })
  // ningún otro pedido escribe (no comenta, no etiqueta, no borra)
  assert.ok(gh.pedidos.every((x) => x.method === 'GET' || x.ruta.endsWith('/dispatches')))
})

test('lanzar: si no puede leer algo, no lanza nada; con --simular, tampoco', async () => {
  const git = () => `${sha('a')}\trefs/heads/${P1}/30-x\n`
  for (const fallar of [`repos/${REPO}/pulls`, `repos/${REPO}/issues`, `repos/${REPO}/actions/workflows`]) {
    const gh = github({ prs: [pr(30, `${P1}/30-x`)], fallar })
    const r = await lanzar({ env, fetch: gh.f, git, ahora: AHORA, log: () => {} })
    assert.deepEqual(r.lanzados, [], fallar)
    assert.ok(!gh.pedidos.some((x) => x.method === 'POST'), fallar)
  }
  const sinGit = github({ prs: [pr(30, `${P1}/30-x`)] })
  const r1 = await lanzar({ env, fetch: sinGit.f, git: () => { throw new Error('sin red') }, ahora: AHORA, log: () => {} })
  assert.deepEqual(r1.lanzados, [])
  const sim = github({ prs: [pr(30, `${P1}/30-x`)] })
  const r2 = await lanzar({ env, fetch: sim.f, git, ahora: AHORA, simular: true, log: () => {} })
  assert.deepEqual(r2.lanzados, [])
  assert.ok(!sim.pedidos.some((x) => x.method === 'POST'))
})

test('fabrica-cierre.yml: acepta workflow_dispatch con `pr` y su título es el que cuenta los intentos', () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '.github', 'workflows')
  const t = readFileSync(join(dir, WORKFLOW_CIERRE), 'utf8')
  assert.match(t, /^ {2}workflow_dispatch:\s*\n\s+inputs:\s*\n\s+pr:/m)
  const m = /^run-name:.*format\('([^']+)', inputs\.pr\)/m.exec(t)
  assert.ok(m, 'run-name con el número del PR')
  const titulo = m[1].replace('{0}', '42')
  assert.equal(RE_TITULO_RUN.exec(titulo)?.[1], '42')
  // las mismas condiciones del evento, ahora con la config, también para el lanzamiento a mano
  for (const re of [/"\$ESTADO_PR" != "closed"/, /"\$BASE" != "\$INTEGRACION"/, /"\$REPO_CABEZA" != "\$REPO"/, /"\$RAMA" = "\$RAMA_REGISTRO"/])
    assert.match(t, re)
  // idempotente: marca en el comentario y no borra una rama que cambió
  assert.match(t, /fabrica-cierre:pr-\$\{PR_NUMERO\}/)
  assert.match(t, /"\$punta" != "\$HEAD_SHA"/)
  // el vigía lo lanza en cada pasada, sin frenar lo demás
  const v = readFileSync(join(dir, 'fabrica-vigia.yml'), 'utf8')
  assert.match(v, /continue-on-error: true[^\n]*\n(?:[^\n]*\n){0,10}?[^\n]*node scripts\/fabrica\/cierre-pendiente\.mjs lanzar/)
})
