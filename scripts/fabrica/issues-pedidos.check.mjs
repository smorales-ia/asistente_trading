// Pruebas de scripts/fabrica/issues-pedidos.mjs y crear-issues.mjs (AA7 · DF-026). Runner de Node, sin red:
//   pnpm test:hooks
// GitHub se simula con un `fetch` falso que guarda los issues creados, así dos corridas seguidas ven lo mismo
// que vería el workflow real.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

import { tmpLimpio } from './tmp-limpio.mjs'
import { MARCA_DUDAS, principal as crear, resumen, separarEnHijos, textoDudas } from './crear-issues.mjs'
import {
  ETIQUETA_HIJO, ETIQUETA_ORIGEN, MAX_HIJOS, PARTES, TOPE_ESPERANDO, TOPE_POR_DIA, archivoDe, clasificar, crearEnMain, cuerpoHijo,
  cuerpoIssue, esperandoClic, etiquetasIssue, huella, huellaHijo, huellasDe, huellasHijoDe, leerPedidos, marcaHuella, marcoCuidado,
  parteDocumento, pedidosEncontrados, planificar, principal, textoSeguro, tituloHijo, tituloIssue,
} from './issues-pedidos.mjs'
import { configFactory } from './config.mjs'

const AHORA = new Date('2026-11-02T10:00:00Z')
// FB-02 · C6: la rama de producción de la config del repo donde corre (la que mira crearEnMain).
const PRODUCCION = configFactory().repo.rama_produccion
const pedido = (clave, extra = {}) => ({
  clave, tipo: 'aprendizaje-a-codigo', firma: clave, titulo: `Check para ${clave}`,
  cuerpo: 'Qué pasó: se repitió en #88 y #112.\nCheck: que riesgo.mjs no cuente los tests.', pedido: '2026-11-01', ...extra,
})
const registro = (...pedidos) => ({ version: 1, firmas: {}, issues_pedidos: pedidos })

/** GitHub falso con memoria. Devuelve { fetchFn, issues, comentarios, pedidos }. */
function githubFalso({ issues = [], prs = [], comentarios = [], listarFalla = false, crearFalla = false } = {}) {
  const pedidos = []
  let numero = 200
  let idComentario = 900
  const json = (datos, status = 200) => new Response(status === 204 ? null : JSON.stringify(datos), { status })
  const fetchFn = async (url, op = {}) => {
    const metodo = op.method || 'GET'
    const u = new URL(url)
    pedidos.push({ metodo, ruta: u.pathname + u.search, cuerpo: op.body ? JSON.parse(op.body) : null })
    const p = u.pathname
    if (p.endsWith('/issues') && metodo === 'GET') {
      if (listarFalla) return json({ message: 'x' }, 502)
      const etiqueta = u.searchParams.get('labels')
      return json(issues.filter((i) => !etiqueta || i.labels.some((l) => l.name === etiqueta)))
    }
    if (p.endsWith('/issues') && metodo === 'POST') {
      if (crearFalla) return json({ message: 'x' }, 500)
      const c = JSON.parse(op.body)
      const nuevo = { number: numero++, state: 'open', title: c.title, body: c.body, labels: c.labels.map((name) => ({ name })),
        created_at: AHORA.toISOString(), html_url: `https://github.com/x/y/issues/${numero - 1}` }
      issues.push(nuevo)
      return json(nuevo, 201)
    }
    if (/\/labels\/[^/]+$/.test(p)) return json({ name: 'ya' })
    if (p.endsWith('/pulls')) return json(prs)
    const mc = p.match(/\/issues\/(\d+)\/comments$/)
    if (mc && metodo === 'GET') return json(comentarios.filter((c) => c.pr === Number(mc[1])))
    if (mc && metodo === 'POST') { comentarios.push({ id: idComentario++, pr: Number(mc[1]), user: { login: 'github-actions[bot]' }, body: JSON.parse(op.body).body }); return json({}, 201) }
    const mp = p.match(/\/issues\/comments\/(\d+)$/)
    if (mp && metodo === 'PATCH') { comentarios.find((c) => c.id === Number(mp[1])).body = JSON.parse(op.body).body; return json({}) }
    return json({ message: 'ruta no simulada' }, 404)
  }
  return { fetchFn, issues, comentarios, pedidos }
}
const ENV = { GITHUB_TOKEN: 'token-de-prueba', GITHUB_REPOSITORY: 'smorales-ia/if-ejecutiva', REGISTRO: 'registro.json' }
const correr = (gh, reg, env = {}) => crear({ fetchFn: gh.fetchFn, env: { ...ENV, ...env }, ahora: AHORA, leer: () => JSON.stringify(reg) })

// ── El circuito completo ────────────────────────────────────────────────────────────────────────────
test('AA7: un barrido pide un issue y GitHub lo crea UNA sola vez (dos corridas seguidas)', async () => {
  const gh = githubFalso()
  const reg = registro(pedido('factory/riesgo-cuenta-tests-como-codigo'))
  const r1 = await correr(gh, reg)
  assert.deepEqual(r1.errores, [])
  assert.deepEqual(r1.creados, [200])
  assert.equal(gh.issues.length, 1)
  const r2 = await correr(gh, reg)
  assert.deepEqual(r2.creados, [])
  assert.equal(r2.duplicados, 1)
  assert.equal(gh.issues.length, 1)
  // tampoco lo vuelve a crear si Sergio lo cerró (la huella se busca en abiertos y cerrados)
  gh.issues[0].state = 'closed'
  assert.deepEqual((await correr(gh, reg)).creados, [])
  assert.equal(gh.issues.length, 1)
})

test('el issue creado nunca lleva `fabrica`: solo su tipo y origen:bibliotecario', async () => {
  const gh = githubFalso()
  await correr(gh, registro(pedido('a/uno'), pedido('b/dos', { tipo: 'decision-de-producto' })))
  const creados = gh.pedidos.filter((x) => x.metodo === 'POST' && x.ruta.endsWith('/issues'))
  assert.equal(creados.length, 2)
  for (const c of creados) {
    assert.ok(!c.cuerpo.labels.includes('fabrica'))
    assert.ok(c.cuerpo.labels.includes(ETIQUETA_ORIGEN))
  }
  assert.deepEqual(creados[1].cuerpo.labels, ['decision-de-producto', ETIQUETA_ORIGEN])
  assert.ok(!gh.pedidos.some((x) => /\/issues\/\d+\/labels/.test(x.ruta) && x.metodo === 'POST'))
})

test('tope diario: como máximo 3 por día y ninguno si ya hay 5 esperando el clic de Sergio', async () => {
  const gh = githubFalso()
  const muchos = registro(...['a', 'b', 'c', 'd', 'e'].map((x) => pedido(`l/${x}${x}${x}`)))
  const r = await correr(gh, muchos)
  assert.equal(r.creados.length, TOPE_POR_DIA)
  assert.equal(r.omitidos_por_tope, 5 - TOPE_POR_DIA)
  assert.deepEqual((await correr(gh, muchos)).creados, []) // mismo día: tope lleno
  const esperando = Array.from({ length: TOPE_ESPERANDO }, (_, k) => ({ number: k + 1, state: 'open', body: '', labels: [{ name: ETIQUETA_ORIGEN }], created_at: '2026-10-01T00:00:00Z' }))
  assert.equal(planificar({ pedidos: leerPedidos(muchos).validos, existentes: esperando, ahora: AHORA }).cupo, 0)
})

test('si no puede leer los issues existentes, no crea nada (mejor perder una corrida que duplicar)', async () => {
  const gh = githubFalso({ listarFalla: true })
  const r = await correr(gh, registro(pedido('a/uno')))
  assert.deepEqual(r.creados, [])
  assert.match(r.errores[0], /leer issues existentes/)
  assert.ok(!gh.pedidos.some((x) => x.metodo === 'POST'))
})

test('simular: dice qué crearía sin escribir nada; sin token o sin libro mayor no hace nada', async () => {
  const gh = githubFalso()
  const r = await correr(gh, registro(pedido('a/uno')), { CREAR_SIMULAR: '1' })
  assert.equal(r.simulados.length, 1)
  assert.ok(!gh.pedidos.some((x) => x.metodo !== 'GET'))
  assert.match((await crear({ fetchFn: gh.fetchFn, env: { ...ENV, GITHUB_TOKEN: '' }, leer: () => '{}' })).errores[0], /GITHUB_TOKEN/)
  assert.match((await crear({ fetchFn: gh.fetchFn, env: ENV, leer: () => { throw new Error('no existe') } })).errores[0], /libro mayor/)
})

test('«Dudas para Sergio»: un solo comentario en el PR de reglas, que se actualiza (no se repite)', async () => {
  const gh = githubFalso({ prs: [{ number: 150, head: { ref: 'fabrica/aprendizajes' } }] })
  const r1 = await correr(gh, registro(pedido('a/uno')))
  assert.deepEqual(r1.dudas, { pr: 150, accion: 'creado' })
  assert.equal(gh.comentarios.length, 1)
  assert.ok(gh.comentarios[0].body.startsWith(MARCA_DUDAS))
  assert.match(gh.comentarios[0].body, /#200 · \[lección a código\]/)
  assert.deepEqual((await correr(gh, registro(pedido('a/uno')))).dudas, { pr: 150, accion: 'sin cambios' })
  gh.issues[0].labels.push({ name: 'fabrica' }) // Sergio puso la etiqueta: ya no espera
  assert.deepEqual((await correr(gh, registro(pedido('a/uno')))).dudas, { pr: 150, accion: 'actualizado' })
  assert.equal(gh.comentarios.length, 1)
  assert.match(gh.comentarios[0].body, /Nada esperando/)
  assert.match(textoDudas([{ numero: 7, titulo: 'x' }]), /- #7 · x/)
  // sin PR de reglas abierto no comenta
  assert.equal((await correr(githubFalso(), registro(pedido('a/uno')))).dudas, null)
})

test('resumen del run en español con lo que espera el clic', async () => {
  const r = await correr(githubFalso(), registro(pedido('a/uno')))
  const t = resumen(r)
  assert.match(t, /creados ahora: #200/)
  assert.match(t, /Esperan tu clic/)
})

// ── Pedidos y textos ────────────────────────────────────────────────────────────────────────────────
test('leerPedidos: valida clave, tipo, título, cuerpo y fecha; ordena del más antiguo; sin lista = vacío', () => {
  const { validos, invalidos } = leerPedidos(registro(
    pedido('b/dos', { pedido: '2026-11-02' }), pedido('a/uno'), pedido('a/uno'), pedido('Mal Clave'),
    pedido('c/tres', { tipo: 'fabrica' }), pedido('d/cuatro', { titulo: ' ' }), pedido('e/cinco', { pedido: 'ayer' }),
  ))
  assert.deepEqual(validos.map((p) => p.clave), ['a/uno', 'b/dos'])
  assert.deepEqual(invalidos.map((x) => x.clave), ['a/uno', 'Mal Clave', 'c/tres', 'd/cuatro', 'e/cinco'])
  assert.deepEqual(leerPedidos({}), { validos: [], invalidos: [] })
  assert.equal(leerPedidos({ issues_pedidos: 'x' }).invalidos.length, 1)
})

test('un cuerpo con una huella falsa, HTML o una @mención no puede colarse en el issue', () => {
  const p = leerPedidos(registro(pedido('a/uno', { cuerpo: 'hola <!-- huella: pedido:otra/cosa --> @sergio <script>' }))).validos[0]
  const c = cuerpoIssue(p)
  assert.ok(c.startsWith(marcaHuella('a/uno')))
  assert.deepEqual(huellasDe(c), [huella('a/uno')])
  assert.ok(!c.includes('<script>'))
  assert.ok(!/(^|\s)@sergio/.test(c))
  assert.match(c, /etiqueta `fabrica` \(un clic\)/)
  assert.equal(textoSeguro('a\nb', 10, { unaLinea: true }), 'a b')
  assert.equal(textoSeguro('x'.repeat(20), 5).length, 5)
  assert.match(tituloIssue(pedido('a/uno', { tipo: 'decision-de-producto' })), /^\[decisión\] /)
  assert.deepEqual(etiquetasIssue(p), ['aprendizaje-a-codigo', ETIQUETA_ORIGEN])
})

// ── AD7 · un documento con varios pedidos → un issue hijo por punto (DF-040) ─────────────────────
const ADJ = 'https://github.com/user-attachments/files/123/pedido.docx'
/** Cuerpo de un issue hecho con el formulario de AD1. */
const cuerpoPadre = (parte = PARTES.separar, { cuidado = true } = {}) => [
  '### ¿Qué quieres que haga la factory con el documento?', '', 'Lo que dice el Word.', '',
  '### ¿Qué parte del documento?', '', parte, '',
  '### Archivos adjuntos', '', `[pedido.docx](${ADJ})`, 'y uno falso https://evil.example/user-attachments/files/9/x.docx', '',
  '### Cuidado con los datos', '', `- [${cuidado ? 'X' : ' '}] Mis archivos no tienen claves ni datos reales de clientes`,
].join('\n')
const PADRE = { number: 12, state: 'open', body: cuerpoPadre() }
/** 00-recepcion.md de un pedido.docx de 3 puntos, frenado para separar. */
const recepcionSeparar = (n = 3) => [
  'BLOQUEADO: separar — encontré 3 pedidos y pediste «Son varias cosas: sepáralas»',
  '# Recepción · tarea 12 · Pedido con documento',
  '',
  '## Pedidos que encontré',
  '<!-- uno por línea, con su cita -->',
  ...Array.from({ length: n }, (_, i) => `${i + 1}. Cambio número ${i + 1} en la ficha (pedido.docx §${i + 2})`),
  '',
  '## Dudas',
  '- ninguna',
].join('\n')
const separar = (gh, op = {}) => separarEnHijos({ fetchFn: gh.fetchFn, token: 't', repo: 'smorales-ia/if-ejecutiva', padre: PADRE, recepcion: recepcionSeparar(), ...op })
const creadosHijos = (gh) => gh.pedidos.filter((x) => x.metodo === 'POST' && x.ruta.endsWith('/issues'))

test('AD7: un docx de 3 puntos da 3 issues hijos, UNA sola vez (dos corridas seguidas, y aunque Sergio cierre uno)', async () => {
  const gh = githubFalso()
  const r1 = await separar(gh)
  assert.deepEqual(r1.errores, [])
  assert.deepEqual(r1.hijos.map((h) => [h.k, h.numero, h.nuevo]), [[1, 200, true], [2, 201, true], [3, 202, true]])
  assert.equal(gh.issues.length, 3)
  const r2 = await separar(gh)
  assert.deepEqual(r2.hijos.map((h) => [h.k, h.numero, h.nuevo]), [[1, 200, false], [2, 201, false], [3, 202, false]])
  assert.equal(gh.issues.length, 3)
  gh.issues[1].state = 'closed'
  await separar(gh)
  assert.equal(gh.issues.length, 3)
  assert.deepEqual(gh.issues.flatMap((i) => huellasHijoDe(i.body)), [huellaHijo(12, 1), huellaHijo(12, 2), huellaHijo(12, 3)])
})

test('AD7: cada hijo trae su punto, el adjunto del padre y «Solo el punto…»; nunca la etiqueta fabrica', async () => {
  const gh = githubFalso()
  await separar(gh)
  const [c] = creadosHijos(gh)
  assert.equal(c.cuerpo.title, '#12 · punto 1 de pedido.docx · Cambio número 1 en la ficha')
  assert.deepEqual(c.cuerpo.labels, [ETIQUETA_HIJO])
  for (const x of creadosHijos(gh)) assert.ok(!x.cuerpo.labels.includes('fabrica'))
  assert.ok(!gh.pedidos.some((x) => /\/issues\/\d+\/labels/.test(x.ruta) && x.metodo === 'POST'), 'no etiqueta issues después')
  const b = c.cuerpo.body
  assert.ok(b.startsWith(`<!-- huella: ${huellaHijo(12, 1)} -->`))
  assert.match(b, /Haz solo el punto 1: Cambio número 1 en la ficha \(pedido\.docx §2\)/)
  assert.ok(b.includes(`- [pedido.docx](${ADJ})`))
  assert.ok(!b.includes('evil.example'), 'solo adjuntos de GitHub, igual que adjuntos.mjs')
  assert.match(b, /### ¿Qué parte del documento\?\n\nSolo el punto que escribo arriba/)
  assert.equal(parteDocumento(b), 'solo-punto', 'la recepción del hijo lee «solo el punto»')
  assert.match(b, /- \[X\] Mis archivos no tienen claves/)
  assert.ok(!cuerpoHijo({ padre: 12, k: 1, total: 3, texto: 'x', cuidado: false }).includes('[X]'))
})

test('AD7: solo separa si Sergio eligió «sepáralas», la recepción se frenó para separar y hay 2 o más pedidos', async () => {
  for (const op of [
    { padre: { ...PADRE, body: cuerpoPadre(PARTES['una-sola']) } },
    { padre: { ...PADRE, body: cuerpoPadre('_No response_') } },
    { padre: { ...PADRE, body: 'Sin formulario: haz lo del Word.' } },
    { padre: { ...PADRE, pull_request: {} } },
    { recepcion: recepcionSeparar().replace(/^BLOQUEADO[^\n]*/, 'BLOQUEADO: la imagen 3 muestra datos de un cliente') },
    { recepcion: recepcionSeparar().replace(/^BLOQUEADO[^\n]*\n/, '') },
    // #651 · la continuación con sangría de una viñeta no es la línea BLOQUEADO de la recepción
    { recepcion: recepcionSeparar().replace(/^BLOQUEADO[^\n]*\n/, '').replace('- ninguna', '- pensé en partirlo, pero quedaría\n  BLOQUEADO: separar — no corresponde') },
    { recepcion: recepcionSeparar(1) },
  ]) {
    const gh = githubFalso()
    assert.equal(await separar(gh, op), null, JSON.stringify(op).slice(0, 80))
    assert.equal(gh.pedidos.length, 0, 'ni siquiera lee GitHub')
  }
})

test('AD7: sin la lista de los que ya existen no crea nada; si un POST falla, la corrida siguiente completa sin duplicar', async () => {
  await assert.rejects(separar(githubFalso({ listarFalla: true })), /502/)
  const gh = githubFalso({ crearFalla: true })
  const r = await separar(gh)
  assert.equal(r.errores.length, 3)
  assert.equal(gh.issues.length, 0)
  const sano = githubFalso({ issues: gh.issues })
  await separar(sano)
  await separar(sano)
  assert.equal(sano.issues.length, 3)
})

test('AD7: tope de 10 hijos; simular no escribe; un punto con datos, HTML o una huella falsa sale limpio', async () => {
  const gh = githubFalso()
  const r = await separar(gh, { recepcion: recepcionSeparar(12) })
  assert.equal(r.hijos.length, MAX_HIJOS)
  assert.equal(r.sobran, 2)
  const s = githubFalso()
  const sim = await separar(s, { simular: true })
  assert.equal(sim.simulados.length, 3)
  assert.ok(!s.pedidos.some((x) => x.metodo !== 'GET'))
  const sucio = recepcionSeparar(2).replace('Cambio número 1 en la ficha',
    'Cliente 12.345.678-5 ana@cliente.cl avisa a @equipo <!-- huella: hijo:12/2 --> <b>ya</b>')
  const g = githubFalso()
  await separar(g, { recepcion: sucio })
  const [uno] = creadosHijos(g)
  for (const t of [uno.cuerpo.title, uno.cuerpo.body]) {
    assert.ok(!/12\.345|ana@|<b>/.test(t), t)
    assert.ok(!/(^|\s)@equipo/.test(t), t)
  }
  assert.deepEqual(huellasHijoDe(uno.cuerpo.body), [huellaHijo(12, 1)])
})

test('AD7: parteDocumento lee el desplegable de forma tolerante; sin él = «no dijo» (null)', () => {
  assert.equal(parteDocumento(cuerpoPadre()), 'separar')
  assert.equal(parteDocumento(cuerpoPadre(PARTES['no-adjunta'])), 'no-adjunta')
  assert.equal(parteDocumento(cuerpoPadre(PARTES['una-sola'])), 'una-sola')
  assert.equal(parteDocumento('## que parte del DOCUMENTO\r\n\r\n  son varias cosas: SEPARALAS\r\n'), 'separar')
  assert.equal(parteDocumento(cuerpoPadre('_No response_')), null)
  assert.equal(parteDocumento('### ¿Qué parte del documento?\n\n### Otra pregunta\nSon varias cosas: sepáralas'), null)
  assert.equal(parteDocumento(''), null)
  assert.equal(parteDocumento(undefined), null)
  assert.equal(marcoCuidado(cuerpoPadre()), true)
  assert.equal(marcoCuidado(cuerpoPadre(PARTES.separar, { cuidado: false })), false)
})

test('AD7: pedidosEncontrados, archivoDe y tituloHijo', () => {
  assert.deepEqual(pedidosEncontrados(recepcionSeparar(2)), { puntos: [
    { k: 1, texto: 'Cambio número 1 en la ficha (pedido.docx §2)' }, { k: 2, texto: 'Cambio número 2 en la ficha (pedido.docx §3)' },
  ], sobran: 0 })
  assert.deepEqual(pedidosEncontrados('## Lo que entendí\n1. x'), { puntos: [], sobran: 0 })
  assert.equal(archivoDe('Botón (cita: Guía final.xlsx hoja Campos, fila 7)'), 'Guía final.xlsx')
  assert.equal(archivoDe('Cambiar el texto según notas.txt línea 4'), 'notas.txt')
  assert.equal(archivoDe('Sin cita'), 'tu documento')
  const t = tituloHijo({ padre: 7, k: 3, texto: `${'x'.repeat(200)} (pedido.docx §4)` })
  assert.ok(t.startsWith('#7 · punto 3 de pedido.docx · x') && t.length <= 110, t)
})

// ── El barrido mira qué pasó ────────────────────────────────────────────────────────────────────────
const gi = (numero, clave, extra = {}) => ({ number: numero, state: 'open', body: `${marcaHuella(clave)}\nx`, labels: [{ name: ETIQUETA_ORIGEN }], title: `t${numero}`, ...extra })

test('clasificar: sin crear → espera tu clic → en la factory → en main (bajar a una línea) / descartado', () => {
  const pedidos = leerPedidos(registro(pedido('a/sin'), pedido('a/espera'), pedido('a/fabrica'), pedido('a/main'),
    pedido('a/manual'), pedido('a/no'), pedido('a/bajada', { bajada: '2026-11-05' }), pedido('d/dec', { tipo: 'decision-de-producto' }))).validos
  const issues = [
    gi(1, 'a/espera'), gi(2, 'a/fabrica', { labels: [{ name: 'fabrica' }] }), gi(3, 'a/main', { state: 'closed', state_reason: 'completed' }),
    gi(4, 'a/manual', { state: 'closed', state_reason: 'completed' }), gi(5, 'a/no', { state: 'closed', state_reason: 'not_planned' }),
    gi(6, 'a/bajada', { state: 'closed' }), gi(7, 'd/dec', { state: 'closed' }), { number: 8, pull_request: {}, body: marcaHuella('a/sin') },
  ]
  const estados = Object.fromEntries(clasificar({ pedidos, issues, enMain: (n) => n === 3 || n === 6 }).map((f) => [f.clave, f.estado]))
  assert.deepEqual(estados, {
    'a/bajada': 'bajada', 'a/espera': 'espera-tu-clic', 'a/fabrica': 'en-factory', 'a/main': 'en-main',
    'a/manual': 'cerrado-sin-main', 'a/no': 'descartado', 'a/sin': 'sin-crear', 'd/dec': 'decision-cerrada',
  })
  assert.deepEqual(esperandoClic(issues).map((e) => e.numero), [1])
})

test('en main = un commit de main con «Closes #N» (como cierra GitHub al llegar a producción)', () => {
  const llamadas = []
  const git = (args) => { llamadas.push(args); return args.some((a) => /#12\(/.test(a)) ? 'abc1234\n' : '' }
  const enMain = crearEnMain(git)
  assert.equal(enMain(12), true)
  assert.equal(enMain(13), false)
  assert.equal(enMain('x'), false)
  assert.equal(llamadas[0][1], `origin/${PRODUCCION}`)
  assert.ok(llamadas[0].includes('-i'))
  assert.equal(crearEnMain(() => { throw new Error('sin git') })(12), false)
})

test('CLI: revisar marca los pedidos mal escritos; estado lee issues y git sin red', () => {
  const dir = tmpLimpio('pedidos-')
  const reg = path.join(dir, 'registro.json')
  const iss = path.join(dir, 'issues.json')
  fs.writeFileSync(reg, JSON.stringify(registro(pedido('a/uno'), pedido('Mal'))))
  fs.writeFileSync(iss, JSON.stringify([gi(9, 'a/uno', { state: 'closed', state_reason: 'completed' })]))
  const r = principal(['revisar', '--registro', reg])
  assert.equal(r.codigo, 1)
  assert.match(r.salida, /MAL · Mal/)
  const git = () => 'abc1234'
  const e = principal(['estado', '--registro', reg, '--issues', iss, '--sin-fetch'], { git })
  assert.equal(e.codigo, 0)
  assert.match(e.salida, /#9 · a\/uno · en-main/)
  const j = JSON.parse(principal(['estado', '--registro', reg, '--issues', iss, '--json', '--sin-fetch'], { git }).salida)
  assert.equal(j.pedidos[0].estado, 'en-main')
  assert.throws(() => principal(['estado', '--registro', reg]), /necesita --issues/)
  assert.throws(() => principal(['otra']), /uso:/)
  fs.rmSync(dir, { recursive: true, force: true })
})
