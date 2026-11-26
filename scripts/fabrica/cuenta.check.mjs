// Pruebas de scripts/fabrica/cuenta.mjs (DF-092) con el runner de Node, sin dependencias ni red:
//   node --test "scripts/fabrica/cuenta*.check.mjs"
// GitHub y la rutina se simulan con un fetch falso; el relevo se prueba con fakes y una vez con git de verdad
// (un repo «origin» desnudo en una carpeta temporal).
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { cambiarCuenta, motivoRelevo, moverARelevo, planificar, scopeDeAsunto, TOPE_DISPAROS } from './cuenta.mjs'
import { esRelevo } from './frenos.mjs'
import { configFactory } from './config.mjs'

const callar = () => {}
const resp = (status, cuerpo = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => cuerpo })
const tarea = (id, extra = {}) => ({ id: String(id), rama: `fabrica/${id}-x`, ref: `origin/fabrica/${id}-x`, etapa: 'construccion', espera: null, mergeada: false, ...extra })

test('planificar: sin tarea se empieza; viva va a relevo y se retoma; en espera se retoma; esperando respuestas no se toca', () => {
  const tareas = [
    tarea(11),
    tarea(12, { etapa: 'pruebas', tanda: { fase: 'specs' } }),
    tarea(13, { espera: { motivo: 'reserva: archivos de #9' } }),
    tarea(15, { etapa: 'cerrada' }),
    tarea(16, { mergeada: true }),
    tarea(17, { duplicada: true }), tarea(17, { rama: 'fabrica/17-original' }),
  ]
  const p = planificar({ issues: [16, 10, 11, 12, 13, 15, 17, 11], tareas })
  assert.deepEqual(p.relevo.map((t) => t.rama), ['fabrica/11-x', 'fabrica/17-original'])
  assert.deepEqual(p.disparos, [10, 11, 13, 15, 16, 17])
  assert.deepEqual(p.omitidos, [{ numero: 12, motivo: 'la tanda espera tus respuestas' }])
})

test('el motivo del relevo empieza como el de frenos.mjs (sin candado de 3 h) y nombra la cuenta', () => {
  assert.ok(esRelevo({ motivo: motivoRelevo('pro') }))
  assert.match(motivoRelevo('pro'), /cuenta Pro/)
  assert.match(motivoRelevo('max'), /cuenta Max/)
})

test('scope del commit: el del último commit de la rama, o el por defecto', () => {
  assert.equal(scopeDeAsunto('chore(cu-004): gate de la vuelta 1 de #676'), 'cu-004')
  assert.equal(scopeDeAsunto('feat(cu-002)!: algo'), 'cu-002')
  // sin scope en el asunto, el por defecto de la config del repo donde corre (FB-02 · C5)
  assert.equal(scopeDeAsunto('Merge pull request #1'), configFactory().commits.scope_por_defecto)
})

/** fetch falso de GitHub para cambiarCuenta. */
function fetchFalso({ etiqueta = 201, pausa = 404, respaldo = 404, issues = [] } = {}) {
  const llamadas = []
  const f = async (url, op = {}) => {
    llamadas.push({ url, metodo: op.method ?? 'GET', cuerpo: op.body ? JSON.parse(op.body) : null })
    if (url.endsWith('/labels') && op.method === 'POST') return resp(etiqueta)
    if (url.endsWith('/labels/fabrica-cuenta-pro') && op.method === 'DELETE') return resp(etiqueta)
    if (url.endsWith('/labels/fabrica-pausa')) return resp(pausa)
    if (url.endsWith('/labels/fabrica-motor-respaldo')) return resp(respaldo)
    if (url.includes('/issues?labels=fabrica')) return resp(200, issues)
    throw new Error(`URL inesperada ${url}`)
  }
  return { f, llamadas }
}
const ENV = { GITHUB_REPOSITORY: 'smorales-ia/if-ejecutiva', GITHUB_TOKEN: 'gh-falso', REMITENTE: 'smorales-ia', FABRICA_FIRE_URL: 'x', FABRICA_FIRE_TOKEN: 'y' }
/** git falso: anota cada llamada; `log -1` responde un asunto con scope; `push` puede fallar. */
function gitFalso({ pushFalla = false } = {}) {
  const llamadas = []
  const git = (args) => {
    llamadas.push(args)
    if (args.includes('log')) return 'chore(cu-004): gate de la vuelta 1\n'
    if (args.includes('push') && pushFalla) throw new Error('! [rejected] (fetch first)')
    return ''
  }
  return { git, llamadas }
}
function deps({ tareas = [], pushFalla = false, f } = {}) {
  const g = gitFalso({ pushFalla })
  const disparos = []
  const esperas = []
  return {
    g, disparos, esperas,
    d: { fetch: f, log: callar, git: g.git, traer: () => {}, listar: () => tareas,
      esperarFn: (dir, id, motivo) => { esperas.push({ id, motivo }); return {} },
      disparo: async (env) => { disparos.push({ numero: env.ISSUE_NUMERO, cuenta: env.CUENTA, etiqueta: env.ETIQUETA, remitente: env.REMITENTE }); return { accion: 'disparada' } } },
  }
}

test('a la Pro: crea la etiqueta, deja en relevo lo cortado, lo sube a su rama y llama a la Fábrica de la Pro', async () => {
  const { f, llamadas } = fetchFalso({ issues: [{ number: 11 }, { number: 10 }, { number: 14, pull_request: {} }] })
  const x = deps({ tareas: [tarea(11)], f })
  const r = await cambiarCuenta({ ...ENV, CUENTA: 'pro' }, x.d)
  assert.equal(llamadas[0].metodo, 'POST')
  assert.equal(llamadas[0].cuerpo.name, 'fabrica-cuenta-pro')
  assert.deepEqual(r.relevo, ['11'])
  assert.deepEqual(x.esperas.map((e) => e.id), ['11'])
  assert.ok(esRelevo({ motivo: x.esperas[0].motivo }))
  const commit = x.g.llamadas.find((a) => a.includes('commit'))
  assert.match(commit.at(-1), /^chore\(cu-004\): #11 relevo por cambio de cuenta/)
  assert.ok(x.g.llamadas.some((a) => a.includes('push') && a.includes('HEAD:refs/heads/fabrica/11-x')))
  assert.deepEqual(x.disparos, [
    { numero: '10', cuenta: 'pro', etiqueta: 'fabrica', remitente: 'smorales-ia' },
    { numero: '11', cuenta: 'pro', etiqueta: 'fabrica', remitente: 'smorales-ia' },
  ])
})

test('a la Max: borra la etiqueta (si no existía, 404 también vale) y llama a la Fábrica de la Max', async () => {
  for (const etiqueta of [204, 404]) {
    const { f, llamadas } = fetchFalso({ etiqueta, issues: [{ number: 5 }] })
    const x = deps({ f })
    await cambiarCuenta({ ...ENV, CUENTA: 'MAX' }, x.d)
    assert.equal(llamadas[0].metodo, 'DELETE')
    assert.deepEqual(x.disparos.map((d) => d.cuenta), ['max'])
  }
})

test('si la etiqueta no se puede escribir, falla sin tocar ramas ni rutinas', async () => {
  const { f } = fetchFalso({ etiqueta: 403, issues: [{ number: 11 }] })
  const x = deps({ tareas: [tarea(11)], f })
  await assert.rejects(cambiarCuenta({ ...ENV, CUENTA: 'pro' }, x.d), /no pude dejar la cuenta Pro: GitHub respondió 403/)
  assert.equal(x.esperas.length + x.disparos.length, 0)
})

test('en pausa, con el respaldo mandando o sin poder saberlo: solo cambia la cuenta', async () => {
  for (const caso of [{ pausa: 200 }, { respaldo: 200 }, { pausa: 500 }, { respaldo: 0 }]) {
    const { f } = fetchFalso({ ...caso, issues: [{ number: 11 }] })
    const x = deps({ tareas: [tarea(11)], f })
    const r = await cambiarCuenta({ ...ENV, CUENTA: 'pro' }, x.d)
    assert.ok(r.detenido, JSON.stringify(caso))
    assert.equal(x.esperas.length + x.disparos.length, 0, JSON.stringify(caso))
  }
})

test('si el relevo no se pudo subir (alguien subió a la rama), esa tarea no se retoma; las demás sí', async () => {
  const { f } = fetchFalso({ issues: [{ number: 11 }, { number: 20 }] })
  const x = deps({ tareas: [tarea(11)], pushFalla: true, f })
  const r = await cambiarCuenta({ ...ENV, CUENTA: 'pro' }, x.d)
  assert.deepEqual(r.relevo, [])
  assert.deepEqual(x.disparos.map((d) => d.numero), ['20'])
})

test('simulado: no escribe la etiqueta ni toca ramas; disparar recibe el modo simulado', async () => {
  const { f, llamadas } = fetchFalso({ issues: [{ number: 11 }] })
  const x = deps({ tareas: [tarea(11)], f })
  await cambiarCuenta({ ...ENV, CUENTA: 'pro', DISPARO_SIMULAR: '1' }, x.d)
  assert.equal(llamadas.some((l) => l.metodo !== 'GET'), false)
  assert.equal(x.esperas.length, 0)
  assert.equal(x.g.llamadas.length, 0)
  assert.equal(x.disparos.length, 1)
})

test('cuenta inválida o sin repo: error antes de escribir nada', async () => {
  const { f, llamadas } = fetchFalso()
  await assert.rejects(cambiarCuenta({ ...ENV, CUENTA: 'gratis' }, deps({ f }).d), /CUENTA debe ser max o pro/)
  await assert.rejects(cambiarCuenta({ ...ENV, CUENTA: 'pro', GITHUB_REPOSITORY: '' }, deps({ f }).d), /GITHUB_REPOSITORY/)
  assert.equal(llamadas.length, 0)
})

test(`a lo más ${TOPE_DISPAROS} sesiones por corrida`, async () => {
  const { f } = fetchFalso({ issues: Array.from({ length: TOPE_DISPAROS + 3 }, (_, i) => ({ number: i + 1 })) })
  const x = deps({ f })
  await cambiarCuenta({ ...ENV, CUENTA: 'pro' }, x.d)
  assert.equal(x.disparos.length, TOPE_DISPAROS)
})

test('relevo con git de verdad: el estado.json de la rama remota queda en relevo y el commit lleva el scope', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'cuenta-check-'))
  const sh = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const origen = join(raiz, 'origen.git')
    const trabajo = join(raiz, 'trabajo')
    sh(raiz, 'init', '--quiet', '--bare', origen)
    sh(raiz, 'clone', '--quiet', origen, trabajo)
    sh(trabajo, 'switch', '--quiet', '-c', 'fabrica/7-algo')
    mkdirSync(join(trabajo, '.fabrica', 'tareas', '7'), { recursive: true })
    const e = { id: '7', titulo: 'x', rama: 'fabrica/7-algo', etapa: 'gate', vueltas: 1, riesgo: null, bloqueo: null, espera: null,
      historial: [{ etapa: 'recepcion', resultado: 'ok', fecha: '2026-11-16T10:00:00.000Z' }] }
    writeFileSync(join(trabajo, '.fabrica', 'tareas', '7', 'estado.json'), JSON.stringify(e, null, 2) + '\n')
    sh(trabajo, 'add', '.')
    sh(trabajo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', 'chore(cu-004): gate de #7')
    sh(trabajo, 'push', '--quiet', 'origin', 'fabrica/7-algo')
    const git = (args) => sh(trabajo, ...args)
    const ok = moverARelevo({ id: '7', rama: 'fabrica/7-algo', ref: 'origin/fabrica/7-algo' }, { git, cuenta: 'pro', tmp: raiz, log: callar })
    assert.equal(ok, true)
    sh(trabajo, 'fetch', '--quiet', 'origin')
    const remoto = JSON.parse(sh(trabajo, 'show', 'origin/fabrica/7-algo:.fabrica/tareas/7/estado.json'))
    assert.ok(esRelevo(remoto.espera), JSON.stringify(remoto.espera))
    assert.equal(remoto.etapa, 'gate')
    assert.match(sh(trabajo, 'log', '-1', '--format=%s', 'origin/fabrica/7-algo'), /^chore\(cu-004\): #7 relevo por cambio de cuenta/)
    assert.equal(sh(trabajo, 'worktree', 'list').trim().split('\n').length, 1) // el worktree temporal se borró
  } finally {
    rmSync(raiz, { recursive: true, force: true })
  }
})
