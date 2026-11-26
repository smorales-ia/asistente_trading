// Pruebas de scripts/fabrica/disparo.mjs con el runner de Node (sin dependencias ni red):
//   node --test scripts/fabrica/disparo.check.mjs
// GitHub y la rutina se simulan con un fetch falso que anota cada llamada.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { cuerpoDelIssue, disparar, enlaceSesion, lineaArchivos, revisarEvento, textoParaRutina } from './disparo.mjs'
import { configFactory } from './config.mjs'

// FB-02 · C6: las ramas de integración y de producción de la config del repo donde corre (las que usa disparo.mjs).
const INT = configFactory().repo.rama_integracion
const PRODUCCION = configFactory().repo.rama_produccion

const FIRE = 'https://api.anthropic.com/v1/claude_code/routines/trig_01ABC/fire'
const FIRE_PRO = 'https://api.anthropic.com/v1/claude_code/routines/trig_01PRO/fire'
const BASE = {
  ETIQUETA: 'fabrica', ISSUE_NUMERO: '12', ISSUE_ESTADO: 'open', ES_PR: 'false', REMITENTE: 'smorales-ia',
  GITHUB_TOKEN: 'gh-falso', GITHUB_REPOSITORY: 'smorales-ia/if-ejecutiva', FABRICA_FIRE_URL: FIRE, FABRICA_FIRE_TOKEN: 'tok-falso',
  FABRICA_FIRE_URL_PRO: FIRE_PRO, FABRICA_FIRE_TOKEN_PRO: 'tok-pro-falso',
}
const resp = (status, cuerpo = {}, cabeceras = {}) => ({
  ok: status >= 200 && status < 300, status, json: async () => cuerpo, headers: { get: (k) => cabeceras[k.toLowerCase()] ?? null },
})

/** fetch falso: `rutas` = { 'permiso': 'write', 'ramas': [...], 'rutina': resp(...) } */
function fetchFalso({ permiso = 'admin', ramas = [], enDev = [], pausa = 404, respaldo = 404, cuentaPro = 404, despacho = 204, estados = null, rutina = resp(200, { claude_code_session_url: 'https://claude.ai/code/session_01X' }) } = {}) {
  const llamadas = []
  const f = async (url, op = {}) => {
    llamadas.push({ url, metodo: op.method ?? 'GET', cuerpo: op.body ? JSON.parse(op.body) : null, cabeceras: op.headers })
    if (url.endsWith('/labels/fabrica-cuenta-pro')) {
      if (cuentaPro === 'red') throw new Error('sin red')
      return resp(cuentaPro, cuentaPro === 200 ? { name: 'fabrica-cuenta-pro' } : {})
    }
    if (url === FIRE_PRO) return rutina
    if (url.endsWith('/labels/fabrica-pausa')) {
      if (pausa === 'red') throw new Error('sin red')
      return resp(pausa, pausa === 200 ? { name: 'fabrica-pausa' } : {})
    }
    if (url.endsWith('/labels/fabrica-motor-respaldo')) {
      if (respaldo === 'red') throw new Error('sin red')
      return resp(respaldo, respaldo === 200 ? { name: 'fabrica-motor-respaldo' } : {})
    }
    if (url.includes('/actions/workflows/')) return resp(despacho)
    if (url.includes('/collaborators/')) return resp(200, { permission: permiso })
    if (url.includes('/git/matching-refs/heads/')) {
      // como la API: solo las ramas que empiezan con el prefijo pedido
      const prefijo = `refs/heads/${url.split('/git/matching-refs/heads/')[1]}`
      return resp(200, ramas.filter((r) => r.ref.startsWith(prefijo)))
    }
    if (url.includes(`/compare/${INT}...`)) {
      const rama = decodeURIComponent(url.split(`/compare/${INT}...`)[1])
      return enDev === 'error' ? resp(500) : resp(200, { ahead_by: enDev.includes(rama) ? 0 : 3 })
    }
    if (!estados && url.includes('/contents/.fabrica/tareas/')) return resp(404)
    if (estados && url.includes('/contents/.fabrica/tareas/')) {
      // estado.json de la rama (DF-051): base64, como lo entrega la API de contenidos de GitHub
      const rama = decodeURIComponent(url.split('?ref=')[1] ?? '')
      const e = estados[rama]
      if (e === 'error') return resp(500)
      if (e === undefined) return resp(404)
      const texto = typeof e === 'string' ? e : JSON.stringify(e)
      return resp(200, { encoding: 'base64', content: Buffer.from(texto, 'utf8').toString('base64') })
    }
    if (url.endsWith('/comments')) return resp(201, {})
    if (url === FIRE) return rutina
    throw new Error(`URL inesperada ${url}`)
  }
  return { f, llamadas }
}
const callar = () => {}

test('revisarEvento: solo la etiqueta fabrica, en un issue abierto y con número', () => {
  assert.equal(revisarEvento(BASE).sigue, true)
  assert.match(revisarEvento({ ...BASE, ETIQUETA: 'error' }).motivo, /no «fabrica»/)
  assert.match(revisarEvento({ ...BASE, ES_PR: 'true' }).motivo, /es un PR/)
  assert.match(revisarEvento({ ...BASE, ISSUE_ESTADO: 'closed' }).motivo, /no abierto/)
  assert.match(revisarEvento({ ...BASE, ISSUE_NUMERO: '12; rm' }).motivo, /número/)
})

test('enlace a la sesión: cse_ → session_ (así abre en claude.ai); lo raro no se publica', () => {
  assert.equal(enlaceSesion({ claude_code_session_url: 'https://claude.ai/code/cse_019NUukAN2tMKZJR3oBNtYaf' }),
    'https://claude.ai/code/session_019NUukAN2tMKZJR3oBNtYaf')
  assert.equal(enlaceSesion({ claude_code_session_url: 'https://claude.ai/code/session_01X' }), 'https://claude.ai/code/session_01X')
  assert.equal(enlaceSesion({ claude_code_session_id: 'cse_01Y' }), 'https://claude.ai/code/session_01Y')
  assert.equal(enlaceSesion({ claude_code_session_url: 'https://evil.example/code/cse_1' }), null)
  assert.equal(enlaceSesion({}), null)
})

test('al texto de la rutina solo van el número y el repo', () => {
  assert.equal(textoParaRutina({ numero: '12', repo: 'o/r' }), 'issue=12\nrepo=o/r')
})

test('dispara la rutina con el token y las cabeceras de la API, y comenta la sesión en el issue', async () => {
  const { f, llamadas } = fetchFalso()
  const r = await disparar(BASE, { fetch: f, log: callar })
  assert.deepEqual(r, { accion: 'disparada', url: 'https://claude.ai/code/session_01X' })
  const fire = llamadas.find((l) => l.url === FIRE)
  assert.equal(fire.metodo, 'POST')
  assert.equal(fire.cabeceras.Authorization, 'Bearer tok-falso')
  assert.equal(fire.cabeceras['anthropic-version'], '2023-06-01')
  assert.deepEqual(fire.cuerpo, { text: 'issue=12\nrepo=smorales-ia/if-ejecutiva' })
  const comentario = llamadas.find((l) => l.url.endsWith('/issues/12/comments'))
  assert.match(comentario.cuerpo.body, /empezó a trabajar.*session_01X/)
  // el token de la rutina nunca va a GitHub
  assert.ok(llamadas.filter((l) => l.url.startsWith('https://api.github.com')).every((l) => !JSON.stringify(l).includes('tok-falso')))
})

test('no dispara si quien puso la etiqueta no tiene escritura', async () => {
  for (const permiso of ['read', 'triage', 'none']) {
    const { f, llamadas } = fetchFalso({ permiso })
    const r = await disparar(BASE, { fetch: f, log: callar })
    assert.equal(r.accion, 'nada')
    assert.ok(!llamadas.some((l) => l.url === FIRE || l.metodo === 'POST'))
  }
  const { f } = fetchFalso()
  assert.equal((await disparar({ ...BASE, REMITENTE: 'x y' }, { fetch: f, log: callar })).accion, 'nada')
})

test('si ya hay rama de la tarea no abre otra sesión: lo dice en el issue', async () => {
  const { f, llamadas } = fetchFalso({ ramas: [{ ref: 'refs/heads/fabrica/12-boton-guardar' }] })
  const r = await disparar(BASE, { fetch: f, log: callar })
  assert.deepEqual(r, { accion: 'ya-en-curso', rama: 'fabrica/12-boton-guardar' })
  assert.ok(!llamadas.some((l) => l.url === FIRE))
  assert.match(llamadas.at(-1).cuerpo.body, /ya tiene una tarea en curso.*reanudador/)
})

test('AM3: una rama ya mergeada en dev no cuenta como tarea en curso; si no se puede saber, sí cuenta', async () => {
  let { f, llamadas } = fetchFalso({ ramas: [{ ref: 'refs/heads/fabrica/12-vieja' }], enDev: ['fabrica/12-vieja'] })
  assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'disparada')
  assert.ok(llamadas.some((l) => l.url === FIRE))
  ;({ f, llamadas } = fetchFalso({ ramas: [{ ref: 'refs/heads/fabrica/12-vieja' }, { ref: 'refs/heads/fabrica/12-nueva' }], enDev: ['fabrica/12-vieja'] }))
  assert.deepEqual(await disparar(BASE, { fetch: f, log: callar }), { accion: 'ya-en-curso', rama: 'fabrica/12-nueva' })
  ;({ f, llamadas } = fetchFalso({ ramas: [{ ref: 'refs/heads/fabrica/12-x' }], enDev: 'error' }))
  assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'ya-en-curso')
  assert.ok(!llamadas.some((l) => l.url === FIRE))
})

// ── DF-051 · re-etiquetar una tarea EN ESPERA la retoma ───────────────────────────────────────
const RAMA = 'fabrica/12-boton-guardar'
const ESTADO = (extra = {}) => ({ id: '12', titulo: 'x', rama: RAMA, etapa: 'pruebas', vueltas: 0, bloqueo: null, espera: null, historial: [], ...extra })
const RESERVA = { motivo: 'archivos reservados por #9 (tanda): components/console/solicitud-detail.tsx', desde: '2026-11-03T14:51:28Z', ultima: '2026-11-03T14:51:28Z' }

test('DF-051: re-etiquetar un issue cuya tarea está EN ESPERA abre una sesión que la retoma (ensayo AD8, #200)', async () => {
  const { f, llamadas } = fetchFalso({ ramas: [{ ref: `refs/heads/${RAMA}` }], estados: { [RAMA]: ESTADO({ espera: RESERVA }) } })
  const r = await disparar(BASE, { fetch: f, log: callar })
  assert.deepEqual(r, { accion: 'retomada', rama: RAMA, url: 'https://claude.ai/code/session_01X' })
  const fire = llamadas.find((l) => l.url === FIRE)
  assert.deepEqual(fire.cuerpo, { text: 'issue=12\nrepo=smorales-ia/if-ejecutiva' }) // a la rutina, lo mismo de siempre
  // lee el estado de esa rama, con el token de GitHub y nunca el de la rutina
  const lectura = llamadas.find((l) => l.url.includes('/contents/.fabrica/tareas/12/estado.json'))
  assert.match(lectura.url, /\?ref=fabrica%2F12-boton-guardar$/)
  assert.equal(lectura.cabeceras.Authorization, 'Bearer gh-falso')
  const comentario = llamadas.find((l) => l.url.endsWith('/issues/12/comments')).cuerpo.body
  assert.match(comentario, /estaba en espera/)
  assert.match(comentario, /archivos reservados por #9/)
  assert.match(comentario, /session_01X/)
  // también una tanda en relevo (su sesión ya terminó)
  const relevo = fetchFalso({ ramas: [{ ref: `refs/heads/${RAMA}` }], estados: { [RAMA]: ESTADO({ etapa: 'construccion', espera: { motivo: 'relevo de sesión: sigue bloque 2/3' } }) } })
  assert.equal((await disparar(BASE, { fetch: relevo.f, log: callar })).accion, 'retomada')
})

test('DF-051: sin espera, con el estado ilegible o de otra rama, sigue «ya en curso» y no abre sesión', async () => {
  const casos = [
    ESTADO(), // la trabaja una sesión (o se cortó): la sigue el reanudador
    ESTADO({ etapa: 'bloqueada', espera: RESERVA, bloqueo: { motivo: 'x' } }), // bloqueada: decide el responsable
    ESTADO({ etapa: 'cerrada', espera: RESERVA }),
    ESTADO({ rama: 'fabrica/12-otra', espera: RESERVA }), // el estado no es de esta rama
    ESTADO({ id: '13', espera: RESERVA }), // ni de este issue
    '{ roto', 'error', undefined,
  ]
  for (const e of casos) {
    const { f, llamadas } = fetchFalso({ ramas: [{ ref: `refs/heads/${RAMA}` }], estados: { [RAMA]: e } })
    assert.deepEqual(await disparar(BASE, { fetch: f, log: callar }), { accion: 'ya-en-curso', rama: RAMA }, JSON.stringify(e))
    assert.ok(!llamadas.some((l) => l.url === FIRE))
  }
  // una rama en espera y otra viva sin espera: no se abre una segunda sesión
  const dos = fetchFalso({ ramas: [{ ref: `refs/heads/${RAMA}` }, { ref: 'refs/heads/fabrica/12-otra' }],
    estados: { [RAMA]: ESTADO({ espera: RESERVA }), 'fabrica/12-otra': ESTADO({ rama: 'fabrica/12-otra' }) } })
  assert.equal((await disparar(BASE, { fetch: dos.f, log: callar })).accion, 'ya-en-curso')
  assert.ok(!dos.llamadas.some((l) => l.url === FIRE))
})

test('DF-051: el motivo de la espera no menciona a nadie ni arma Markdown en el comentario', async () => {
  const raro = { motivo: 'archivos reservados por @equipo `x` <b>|*y*' + 'z'.repeat(400), desde: 'a', ultima: 'a' }
  const { f, llamadas } = fetchFalso({ ramas: [{ ref: `refs/heads/${RAMA}` }], estados: { [RAMA]: ESTADO({ espera: raro }) } })
  assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'retomada')
  const comentario = llamadas.find((l) => l.url.endsWith('/comments')).cuerpo.body
  assert.ok(!/(^|[^\w])@\w/.test(comentario), comentario)
  assert.ok(!/<b>|\|\*/.test(comentario), comentario)
  assert.ok(comentario.length < 900, String(comentario.length))
})

// ── DF-075 · tarea viva en una rama claude/* (sesión en la nube) ───────────────────────────────
const NUBE = 'claude/adoring-dijkstra-gc59a2'

test('DF-075: una rama claude/<nombre> con el estado.json de este issue y de esa rama cuenta como tarea en curso', async () => {
  const { f, llamadas } = fetchFalso({
    ramas: [{ ref: `refs/heads/${NUBE}` }, { ref: 'refs/heads/claude/otra-sesion' }, { ref: 'refs/heads/fabrica/13-otra' }],
    estados: { [NUBE]: ESTADO({ rama: NUBE }) },
  })
  assert.deepEqual(await disparar(BASE, { fetch: f, log: callar }), { accion: 'ya-en-curso', rama: NUBE })
  assert.ok(!llamadas.some((l) => l.url === FIRE))
  assert.ok(llamadas.some((l) => l.url.endsWith('/git/matching-refs/heads/claude/')))
  const lectura = llamadas.find((l) => l.url.includes('/contents/.fabrica/tareas/12/estado.json') && l.url.includes('claude%2Fadoring'))
  assert.equal(lectura.cabeceras.Authorization, 'Bearer gh-falso')
  assert.match(llamadas.at(-1).cuerpo.body, /ya tiene una tarea en curso para este issue \(rama `claude\/adoring-dijkstra-gc59a2`\)/)
  // también por el nombre claude/<N>-<slug>, aunque no traiga estado.json
  const porNombre = fetchFalso({ ramas: [{ ref: 'refs/heads/claude/12-algo' }] })
  assert.equal((await disparar(BASE, { fetch: porNombre.f, log: callar })).accion, 'ya-en-curso')
  // en espera en la rama de la nube: la retoma, igual que en una rama fabrica/*
  const espera = fetchFalso({ ramas: [{ ref: `refs/heads/${NUBE}` }], estados: { [NUBE]: ESTADO({ rama: NUBE, espera: RESERVA }) } })
  assert.equal((await disparar(BASE, { fetch: espera.f, log: callar })).accion, 'retomada')
  // si GitHub falla al leer el estado.json de una rama claude/*, cuenta (en la duda, nunca dos sesiones)
  const falla = fetchFalso({ ramas: [{ ref: `refs/heads/${NUBE}` }], estados: { [NUBE]: 'error' } })
  assert.equal((await disparar(BASE, { fetch: falla.f, log: callar })).accion, 'ya-en-curso')
})

test('DF-075: las ramas claude/* que no son de esta tarea no frenan el disparo', async () => {
  for (const estados of [
    {}, // sin estado.json (404): trabajo normal de una sesión
    { [NUBE]: ESTADO({ rama: 'claude/otra' }) }, // hereda de dev el estado de otra rama
    { [NUBE]: ESTADO({ id: '13', rama: NUBE }) }, // de otro issue
    { [NUBE]: '{ roto' },
  ]) {
    const { f, llamadas } = fetchFalso({ ramas: [{ ref: `refs/heads/${NUBE}` }, { ref: 'refs/heads/claude/13-otra' }], estados })
    assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'disparada', JSON.stringify(estados))
    assert.ok(llamadas.some((l) => l.url === FIRE))
  }
  // una rama claude/* de esta tarea ya mergeada en dev no cuenta (AM3)
  const vieja = fetchFalso({ ramas: [{ ref: `refs/heads/${NUBE}` }], estados: { [NUBE]: ESTADO({ rama: NUBE }) }, enDev: [NUBE] })
  assert.equal((await disparar(BASE, { fetch: vieja.f, log: callar })).accion, 'disparada')
})

test('AM3: con la etiqueta fabrica-pausa en el repo no dispara, lo dice en el issue y no mira ramas', async () => {
  let { f, llamadas } = fetchFalso({ pausa: 200 })
  assert.deepEqual(await disparar(BASE, { fetch: f, log: callar }), { accion: 'pausa' })
  assert.ok(!llamadas.some((l) => l.url === FIRE || l.url.includes('/git/matching-refs/')))
  assert.match(llamadas.at(-1).cuerpo.body, /en pausa.*fabrica-pausa/)
  // si GitHub no responde bien a la consulta, tampoco dispara (falla cerrado) y lo explica
  for (const pausa of [500, 403, 'red']) {
    ;({ f, llamadas } = fetchFalso({ pausa }))
    assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'pausa-desconocida', String(pausa))
    assert.ok(!llamadas.some((l) => l.url === FIRE))
    assert.match(llamadas.at(-1).cuerpo.body, /No pude revisar si la factory está en pausa/)
  }
  // sin la etiqueta (404) dispara normal; la variable vieja FABRICA_PAUSA ya no cuenta
  ;({ f } = fetchFalso())
  assert.equal((await disparar({ ...BASE, FABRICA_PAUSA: '1' }, { fetch: f, log: callar })).accion, 'disparada')
})

test('sin la rutina configurada avisa y termina; una URL rara es error; simular no llama ni comenta', async () => {
  let { f, llamadas } = fetchFalso()
  assert.equal((await disparar({ ...BASE, FABRICA_FIRE_TOKEN: '' }, { fetch: f, log: callar })).accion, 'sin-rutina')
  assert.ok(!llamadas.some((l) => l.metodo === 'POST'))
  await assert.rejects(disparar({ ...BASE, FABRICA_FIRE_URL: 'https://evil.example/fire' }, { fetch: f, log: callar }), /no tiene la forma/)
  ;({ f, llamadas } = fetchFalso())
  assert.equal((await disparar({ ...BASE, DISPARO_SIMULAR: '1' }, { fetch: f, log: callar })).accion, 'simulado')
  assert.ok(!llamadas.some((l) => l.metodo === 'POST'))
})

// ── AD6 · «Veo N archivos» ─────────────────────────────────────────────────────────────────────
const ADJ = (id, nombre) => `https://github.com/user-attachments/files/${id}/${nombre}`
const CUERPO = [
  '### ¿Qué quieres que haga la factory con el documento?', 'Lo del punto 3.', '',
  '### Archivos adjuntos', `[pedido.docx](${ADJ(101, 'pedido.docx')})`, `[campos.xlsx](${ADJ(102, 'campos.xlsx')})`,
  '![captura](https://github.com/user-attachments/assets/0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0)',
  'Ojo con https://evil.example/user-attachments/files/9/malo.docx y otra vez ' + ADJ(101, 'pedido.docx'),
].join('\n')

test('AD6: nombra los adjuntos del cuerpo sin descargar (solo enlaces de GitHub, sin repetir)', () => {
  assert.equal(lineaArchivos(CUERPO),
    'Veo 3 archivos: pedido.docx, campos.xlsx, imagen-1. Si no son los correctos, quita la etiqueta `fabrica`, corrige el issue y vuelve a ponerla.')
  assert.match(lineaArchivos(`[x](${ADJ(7, 'solo.txt')})`), /^Veo 1 archivo: solo\.txt\. Si no es el correcto/)
  assert.equal(lineaArchivos('sin adjuntos, solo texto'), null)
  assert.equal(lineaArchivos(undefined), null)
})

test('AD6: un nombre no menciona a nadie ni arma Markdown; muchos adjuntos se cortan y avisa el tope', () => {
  const raro = lineaArchivos(ADJ(5, encodeURIComponent('@equipo `x` <b>|*y*.docx')))
  assert.ok(!/(^|[^\w])@\w/.test(raro), raro)
  assert.ok(!/[`<>|*]/.test(raro.replace('`fabrica`', '')), raro)
  const muchos = Array.from({ length: 12 }, (_, i) => ADJ(200 + i, `a${i}.txt`)).join('\n')
  const l = lineaArchivos(muchos)
  assert.match(l, /^Veo 12 archivos: a0\.txt, .*a9\.txt y 2 más\. Ojo: solo se leen los primeros 5\./)
})

test('AD6: el comentario del disparo suma la línea de archivos; el cuerpo nunca va a la rutina', async () => {
  const { f, llamadas } = fetchFalso()
  assert.equal((await disparar({ ...BASE, ISSUE_CUERPO: CUERPO }, { fetch: f, log: callar })).accion, 'disparada')
  const fire = llamadas.find((l) => l.url === FIRE)
  assert.deepEqual(fire.cuerpo, { text: 'issue=12\nrepo=smorales-ia/if-ejecutiva' })
  const comentario = llamadas.find((l) => l.url.endsWith('/issues/12/comments')).cuerpo.body
  assert.match(comentario, /empezó a trabajar[\s\S]*\n\nVeo 3 archivos: pedido\.docx, campos\.xlsx, imagen-1\./)
  // sin adjuntos, el comentario de siempre
  const otro = fetchFalso()
  await disparar(BASE, { fetch: otro.f, log: callar })
  assert.ok(!/Veo \d/.test(otro.llamadas.find((l) => l.url.endsWith('/comments')).cuerpo.body))
  // simulado: lo dice en el log, sin comentar
  const s = fetchFalso()
  const log = []
  await disparar({ ...BASE, ISSUE_CUERPO: CUERPO, DISPARO_SIMULAR: '1' }, { fetch: s.f, log: (t) => log.push(t) })
  assert.ok(log.some((t) => /Veo 3 archivos/.test(t)))
  assert.ok(!s.llamadas.some((l) => l.metodo === 'POST'))
})

test('AD6: el cuerpo sale del archivo del evento de GitHub (sin tope de variable); si falta o está roto, vacío', () => {
  const dir = mkdtempSync(join(tmpdir(), 'disparo-'))
  try {
    const ok = join(dir, 'evento.json')
    writeFileSync(ok, JSON.stringify({ issue: { number: 12, body: CUERPO } }))
    assert.equal(cuerpoDelIssue({ GITHUB_EVENT_PATH: ok }), CUERPO)
    const roto = join(dir, 'roto.json')
    writeFileSync(roto, '{ roto')
    assert.equal(cuerpoDelIssue({ GITHUB_EVENT_PATH: roto }), '')
    assert.equal(cuerpoDelIssue({ GITHUB_EVENT_PATH: join(dir, 'no-existe.json') }), '')
    assert.equal(cuerpoDelIssue({}), '')
    assert.equal(cuerpoDelIssue({ ISSUE_CUERPO: 'x', GITHUB_EVENT_PATH: ok }), 'x')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// ── DF-060 · motor de respaldo ────────────────────────────────────────────────────────────────
const DESPACHO = 'https://api.github.com/repos/smorales-ia/if-ejecutiva/actions/workflows/fabrica-motor.yml/dispatches'

test('DF-060 (C16): con la etiqueta del interruptor lanza el motor de respaldo en modo issue y no llama a la rutina', async () => {
  const { f, llamadas } = fetchFalso({ respaldo: 200 })
  assert.deepEqual(await disparar(BASE, { fetch: f, log: callar }), { accion: 'disparada-respaldo' })
  assert.ok(!llamadas.some((l) => l.url === FIRE), 'no llama a la rutina')
  const d = llamadas.find((l) => l.url === DESPACHO)
  assert.equal(d.metodo, 'POST')
  assert.deepEqual(d.cuerpo, { ref: PRODUCCION, inputs: { modo: 'issue', issue: '12' } })
  assert.equal(d.cabeceras.Authorization, 'Bearer gh-falso') // el token del workflow, nunca el de la rutina
  assert.ok(!JSON.stringify(llamadas).includes('tok-falso'))
  assert.match(llamadas.find((l) => l.url.endsWith('/comments')).cuerpo.body, new RegExp(`motor de respaldo.*PR a \`${INT}\``))
  // sin rutina configurada igual funciona: el respaldo no la necesita
  const sinRutina = fetchFalso({ respaldo: 200 })
  assert.equal((await disparar({ ...BASE, FABRICA_FIRE_URL: '', FABRICA_FIRE_TOKEN: '' }, { fetch: sinRutina.f, log: callar })).accion, 'disparada-respaldo')
})

test('DF-060: el respaldo respeta la pausa, el permiso y la tarea en curso; retoma una espera', async () => {
  let { f, llamadas } = fetchFalso({ respaldo: 200, pausa: 200 })
  assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'pausa')
  assert.ok(!llamadas.some((l) => l.url === DESPACHO))
  ;({ f, llamadas } = fetchFalso({ respaldo: 200, permiso: 'read' }))
  assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'nada')
  assert.ok(!llamadas.some((l) => l.url === DESPACHO))
  ;({ f, llamadas } = fetchFalso({ respaldo: 200, ramas: [{ ref: `refs/heads/${RAMA}` }] }))
  assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'ya-en-curso')
  assert.ok(!llamadas.some((l) => l.url === DESPACHO))
  ;({ f, llamadas } = fetchFalso({ respaldo: 200, ramas: [{ ref: `refs/heads/${RAMA}` }], estados: { [RAMA]: ESTADO({ espera: RESERVA }) } }))
  assert.deepEqual(await disparar(BASE, { fetch: f, log: callar }), { accion: 'retomada-respaldo', rama: RAMA })
  assert.equal(llamadas.filter((l) => l.url === DESPACHO).length, 1)
  assert.match(llamadas.at(-1).cuerpo.body, /estaba en espera[\s\S]*motor de respaldo/)
})

test('DF-060: si no se puede leer el interruptor no dispara a ninguno (falla cerrado) y lo explica', async () => {
  for (const respaldo of [500, 403, 'red']) {
    const { f, llamadas } = fetchFalso({ respaldo })
    assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'motor-desconocido', String(respaldo))
    assert.ok(!llamadas.some((l) => l.url === FIRE || l.url === DESPACHO))
    assert.match(llamadas.at(-1).cuerpo.body, /No pude revisar qué motor manda/)
  }
})

test('DF-060: lanzar el respaldo que falla lo dice en el issue; simular no lanza ni comenta', async () => {
  let { f, llamadas } = fetchFalso({ respaldo: 200, despacho: 422 })
  assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'fallo-respaldo')
  assert.match(llamadas.at(-1).cuerpo.body, /No pude encender el motor de respaldo/)
  ;({ f, llamadas } = fetchFalso({ respaldo: 200 }))
  const log = []
  assert.equal((await disparar({ ...BASE, DISPARO_SIMULAR: '1' }, { fetch: f, log: (t) => log.push(t) })).accion, 'simulado-respaldo')
  assert.ok(!llamadas.some((l) => l.metodo === 'POST'))
  assert.ok(log.some((t) => /motor de respaldo/.test(t)))
})

test('si la rutina responde error (p. ej. 429), un solo intento y lo explica en el issue', async () => {
  const { f, llamadas } = fetchFalso({ rutina: resp(429, {}, { 'retry-after': '120' }) })
  const r = await disparar(BASE, { fetch: f, log: callar })
  assert.deepEqual(r, { accion: 'fallo', status: 429 })
  assert.equal(llamadas.filter((l) => l.url === FIRE).length, 1)
  assert.match(llamadas.at(-1).cuerpo.body, /respondió 429; reintentar en 120 s/)
})

// ── DF-092: la cuenta de Claude la decide la etiqueta fabrica-cuenta-pro del repo ──────────────────────────
const llamoA = (llamadas, url) => llamadas.filter((l) => l.url === url && l.metodo === 'POST')

test('DF-092: sin la etiqueta de la cuenta Pro llama a la rutina de la Max, con su token', async () => {
  const { f, llamadas } = fetchFalso()
  assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'disparada')
  assert.equal(llamoA(llamadas, FIRE).length, 1)
  assert.equal(llamoA(llamadas, FIRE_PRO).length, 0)
  assert.equal(llamoA(llamadas, FIRE)[0].cabeceras.Authorization, 'Bearer tok-falso')
})

test('DF-092: con la etiqueta fabrica-cuenta-pro llama a la rutina gemela de la Pro, con su token', async () => {
  const { f, llamadas } = fetchFalso({ cuentaPro: 200 })
  assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'disparada')
  assert.equal(llamoA(llamadas, FIRE).length, 0)
  assert.equal(llamoA(llamadas, FIRE_PRO)[0].cabeceras.Authorization, 'Bearer tok-pro-falso')
})

test('DF-092: si la etiqueta de la cuenta no se puede leer, no dispara a ninguna y avisa (falla cerrado)', async () => {
  for (const cuentaPro of [500, 'red']) {
    const { f, llamadas } = fetchFalso({ cuentaPro })
    assert.equal((await disparar(BASE, { fetch: f, log: callar })).accion, 'cuenta-desconocida', String(cuentaPro))
    assert.equal(llamoA(llamadas, FIRE).length + llamoA(llamadas, FIRE_PRO).length, 0)
    assert.match(llamadas.find((l) => l.url.endsWith('/comments')).cuerpo.body, /qué cuenta de Claude/)
  }
})

test('DF-092: con CUENTA ya decidida (el botón de cambio) no lee la etiqueta', async () => {
  const { f, llamadas } = fetchFalso({ cuentaPro: 500 })
  assert.equal((await disparar({ ...BASE, CUENTA: 'pro' }, { fetch: f, log: callar })).accion, 'disparada')
  assert.equal(llamadas.some((l) => l.url.endsWith('/labels/fabrica-cuenta-pro')), false)
  assert.equal(llamoA(llamadas, FIRE_PRO).length, 1)
  const max = fetchFalso({ cuentaPro: 200 })
  assert.equal((await disparar({ ...BASE, CUENTA: 'max' }, { fetch: max.f, log: callar })).accion, 'disparada')
  assert.equal(llamoA(max.llamadas, FIRE).length, 1)
})

test('DF-092: la cuenta Pro sin sus secretos no llama a la de la Max: sin rutina', async () => {
  const { f, llamadas } = fetchFalso({ cuentaPro: 200 })
  const env = { ...BASE, FABRICA_FIRE_URL_PRO: '', FABRICA_FIRE_TOKEN_PRO: '' }
  assert.equal((await disparar(env, { fetch: f, log: callar })).accion, 'sin-rutina')
  assert.equal(llamoA(llamadas, FIRE).length, 0)
})
