// Pruebas del arranque sin etiqueta de la llave de tanda (crear-issues.mjs · issuesDeLlave · DF-107). Runner de
// Node, sin red: GitHub se simula con un `fetch` falso con memoria (los issues creados y los archivos de la rama de
// integración). Lo demás de crear-issues.mjs se prueba en issues-pedidos.check.mjs.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { ARCHIVO_LLAVE, huella } from '../../.claude/hooks/llave.mjs'
import { configFactory } from './config.mjs'
import { codigoSalida, issuesDeLlave, principal, resumen, resumenLlave } from './crear-issues.mjs'
import { BOT_DE_ACTIONS } from './llave.mjs'

const AHORA = new Date('2026-03-01T10:00:00Z')
// FB-02 · C6: la etiqueta y la rama de integración de la config del repo donde corre (las que usa crear-issues.mjs).
const DISPARO = configFactory().etiquetas.disparo
const INTEGRACION = configFactory().repo.rama_integracion
const LLAVE = {
  id: 'tanda-de-prueba-20260101', autorizo: 'Ana · 1-ene-2026', vence: '2026-06-30', requisitos: 'docs/_planes/PLAN_DE_PRUEBA.md',
  tandas: ['A · primera', 'B · segunda', 'C · tercera'],
  abre: ['requisitos-fb', 'rutas-fabrica', 'arranque-sin-etiqueta', 'auto-merge-si-verde'],
}
const DOCUMENTO = ['# Plan', '| **FB-01** | uno |', '', '```', 'Tanda: prueba A · primera', 'Requisitos: FB-01', 'Notas: una', '```', '```', 'Tanda: prueba B · segunda',
  'Requisitos: FB-02', '```', '```', 'Tanda: prueba C · tercera', 'Requisitos: FB-03', 'Notas: su PR borra la llave.', '```', ''].join('\n')

/** GitHub falso: `archivos` = lo que hay en la rama de integración (ruta → texto); `issues` = los que ya existen. */
function githubFalso({ archivos = {}, issues = [], listarFalla = false } = {}) {
  const pedidos = []
  let numero = 500
  const json = (datos, status = 200) => new Response(JSON.stringify(datos), { status })
  const fetchFn = async (url, op = {}) => {
    const metodo = op.method || 'GET'
    const u = new URL(url)
    const p = decodeURIComponent(u.pathname)
    pedidos.push({ metodo, ruta: p, ref: u.searchParams.get('ref'), cuerpo: op.body ? JSON.parse(op.body) : null })
    const mc = p.match(/\/contents\/(.+)$/)
    if (mc && metodo === 'GET') {
      if (u.searchParams.get('ref') !== INTEGRACION) return json({ message: 'ref equivocada' }, 400)
      if (!(mc[1] in archivos)) return json({ message: 'Not Found' }, 404)
      return json({ content: Buffer.from(archivos[mc[1]], 'utf8').toString('base64'), encoding: 'base64' })
    }
    if (p.endsWith('/issues') && metodo === 'GET') {
      if (listarFalla) return json({ message: 'x' }, 502)
      const etiqueta = u.searchParams.get('labels')
      return json(issues.filter((i) => i.labels.some((l) => l.name === etiqueta)))
    }
    if (p.endsWith('/issues') && metodo === 'POST') {
      const c = JSON.parse(op.body)
      const nuevo = { number: numero++, state: 'open', title: c.title, body: c.body, labels: c.labels.map((name) => ({ name })), user: { login: BOT_DE_ACTIONS, type: 'Bot' } }
      issues.push(nuevo)
      return json(nuevo, 201)
    }
    if (/\/labels\/[^/]+$/.test(p)) return json({ name: 'ya' })
    return json({ message: 'ruta no simulada' }, 404)
  }
  return { fetchFn, issues, archivos, pedidos }
}
const ENV = { GITHUB_TOKEN: 'token-de-prueba', GITHUB_REPOSITORY: 'acme/tienda' }
const correr = (gh, env = {}, ahora = AHORA) => issuesDeLlave({ fetchFn: gh.fetchFn, env: { ...ENV, ...env }, ahora })
const conLlave = (extra = {}) => ({ [ARCHIVO_LLAVE]: JSON.stringify(LLAVE), [LLAVE.requisitos]: DOCUMENTO, ...extra })
const estadoCerrado = (n) => ({ [`.fabrica/tareas/${n}/estado.json`]: JSON.stringify({ id: String(n), etapa: 'cerrada' }) })
const escrituras = (gh) => gh.pedidos.filter((x) => x.metodo !== 'GET')

test('sin llave en la rama de integración no pasa nada (ni una escritura)', async () => {
  const gh = githubFalso()
  const r = await correr(gh)
  assert.equal(r.estado, 'sin-llave')
  assert.deepEqual(r.errores, [])
  assert.deepEqual(escrituras(gh), [])
  assert.deepEqual(gh.pedidos.map((x) => [x.ruta.replace(/^.*\/contents\//, ''), x.ref]), [[ARCHIVO_LLAVE, INTEGRACION]], 'solo leyó la llave, de la rama de integración')
  assert.deepEqual(resumenLlave(r), [])
  assert.equal(codigoSalida({ errores: [], llave: r }), 0)
})

test('con llave vigente crea el issue de la tanda A, con su huella y la etiqueta de disparo, una sola vez', async () => {
  const gh = githubFalso({ archivos: conLlave() })
  const r1 = await correr(gh)
  assert.deepEqual(r1.errores, [])
  assert.deepEqual(r1.creado, { tanda: 'A', numero: 500 })
  const creado = gh.issues[0]
  assert.equal(creado.title, 'Tanda: prueba A · primera')
  assert.equal(creado.body, `Requisitos: FB-01\nNotas: una\n\n${huella(LLAVE.id, 'A')}\n`)
  assert.deepEqual(creado.labels, [{ name: DISPARO }])
  assert.match(resumenLlave(r1).join('\n'), /creé el issue #500 de la tanda A/)
  // Segunda corrida: ya existe y la tanda todavía no entra → no crea nada, y la B espera.
  const r2 = await correr(gh)
  assert.equal(r2.creado, null)
  assert.deepEqual(r2.espera, { tanda: 'A', numero: 500 })
  assert.equal(gh.issues.length, 1)
  assert.match(resumenLlave(r2).join('\n'), /la tanda A \(issue #500\) todavía no entra/)
  // Tampoco la vuelve a crear si el responsable cerró el issue (la huella se busca en abiertos y cerrados).
  gh.issues[0].state = 'closed'
  assert.equal((await correr(gh)).creado, null)
  assert.equal(gh.issues.length, 1)
})

test('la tanda siguiente se crea solo cuando la anterior ya entró a la rama de integración; con todas adentro avisa que falta borrar la llave', async () => {
  const gh = githubFalso({ archivos: conLlave() })
  await correr(gh) // A = #500
  // El PR de la A está abierto: su estado.json todavía no está en la rama de integración.
  assert.equal((await correr(gh)).creado, null)
  // …o está, pero la tarea no cerró.
  gh.archivos['.fabrica/tareas/500/estado.json'] = JSON.stringify({ id: '500', etapa: 'pr' })
  assert.equal((await correr(gh)).creado, null)
  // La A entró: toca la B.
  Object.assign(gh.archivos, estadoCerrado(500))
  const rb = await correr(gh)
  assert.deepEqual(rb.creado, { tanda: 'B', numero: 501 })
  assert.ok(gh.issues[1].body.endsWith(`${huella(LLAVE.id, 'B')}\n`))
  assert.deepEqual(rb.tandas, [{ letra: 'A', issue: 500, entro: true }, { letra: 'B', issue: 501, entro: false }])
  assert.equal((await correr(gh)).creado, null, 'una por corrida y solo si la anterior entró')
  Object.assign(gh.archivos, estadoCerrado(501))
  assert.deepEqual((await correr(gh)).creado, { tanda: 'C', numero: 502 })
  Object.assign(gh.archivos, estadoCerrado(502))
  const fin = await correr(gh)
  assert.deepEqual([fin.creado, fin.agotada], [null, true])
  assert.equal(gh.issues.length, 3)
  assert.match(resumenLlave(fin).join('\n'), /todas sus tandas entraron y la llave sigue ahí/)
})

test('FA-187 · la tanda siguiente espera mientras la anterior tenga un bloque PARCIAL sin reparar', async () => {
  const gh = githubFalso({ archivos: conLlave() })
  await correr(gh) // A = #500
  const tandaA = (reparaciones) => JSON.stringify({ id: '500', etapa: 'cerrada', tanda: { fase: 'cerrada', bloques: [
    { k: 1, nombre: 'base', resultado: 'listo' }, { k: 2, nombre: 'pruebas', resultado: 'parcial', causa: 'aprobacion: falta un permiso' },
  ], ...(reparaciones ? { reparaciones } : {}) } })
  gh.archivos['.fabrica/tareas/500/estado.json'] = tandaA(null)
  const r = await correr(gh)
  assert.equal(r.creado, null, 'con el bloque 2 sin reparar no se crea la B')
  assert.deepEqual(r.espera, { tanda: 'A', numero: 500, reparacion: [2] })
  assert.equal(gh.issues.length, 1)
  assert.match(resumenLlave(r).join('\n'), /entró, pero le falta reparar los bloques 2 \(FA-187\)/)
  // Anotada la reparación (se rehízo o quedó como decisión, núcleo o tanda siguiente), la B parte.
  gh.archivos['.fabrica/tareas/500/estado.json'] = tandaA({ 2: { como: 'decisión #915', fecha: 'x' } })
  assert.deepEqual((await correr(gh)).creado, { tanda: 'B', numero: 501 })
})

test('un issue con la huella que no creó el workflow no cuenta como el de la tanda', async () => {
  const ajeno = { number: 77, state: 'open', title: 'Tanda: falsa', body: huella(LLAVE.id, 'A'), labels: [{ name: DISPARO }], user: { login: 'ana', type: 'User' } }
  const gh = githubFalso({ archivos: conLlave(), issues: [ajeno] })
  assert.deepEqual((await correr(gh)).creado, { tanda: 'A', numero: 500 })
})

test('llave vencida, inválida o sin el permiso: no crea nada; vencida o inválida deja la corrida en rojo', async () => {
  const vencida = githubFalso({ archivos: conLlave() })
  const rv = await correr(vencida, {}, new Date('2026-07-01T00:00:00Z'))
  assert.equal(rv.estado, 'vencida')
  assert.match(rv.errores.join(), /venció el 2026-06-30/)
  assert.deepEqual(escrituras(vencida), [])
  assert.equal(codigoSalida({ errores: [], llave: rv }), 1)
  assert.match(resumenLlave(rv).join('\n'), /está vencida: no se crea nada/)

  const rota = githubFalso({ archivos: { [ARCHIVO_LLAVE]: '{ roto' } })
  const rr = await correr(rota)
  assert.equal(rr.estado, 'invalida')
  assert.deepEqual(escrituras(rota), [])

  const sinPermiso = githubFalso({ archivos: conLlave({ [ARCHIVO_LLAVE]: JSON.stringify({ ...LLAVE, abre: ['rutas-fabrica'] }) }) })
  const rs = await correr(sinPermiso)
  assert.deepEqual([rs.estado, rs.creado, rs.errores], ['vigente', null, []])
  assert.deepEqual(escrituras(sinPermiso), [])
})

test('si no se puede leer la lista de issues, o el documento no trae el texto, no crea nada', async () => {
  const sinLista = githubFalso({ archivos: conLlave(), listarFalla: true })
  const r1 = await correr(sinLista)
  assert.match(r1.errores.join(), /llave de tanda: GitHub GET/)
  assert.deepEqual(escrituras(sinLista), [])

  const sinTexto = githubFalso({ archivos: conLlave({ [LLAVE.requisitos]: '# Plan sin textos de issue' }) })
  const r2 = await correr(sinTexto)
  assert.match(r2.errores.join(), /no trae el texto del issue de la tanda A/)
  assert.deepEqual(escrituras(sinTexto), [])

  const sinDocumento = githubFalso({ archivos: { [ARCHIVO_LLAVE]: JSON.stringify(LLAVE) } })
  assert.match((await correr(sinDocumento)).errores.join(), /no trae el texto del issue/)
  assert.deepEqual(escrituras(sinDocumento), [])
})

test('simular: dice qué crearía y no escribe; sin token o sin repo no hace nada', async () => {
  const gh = githubFalso({ archivos: conLlave() })
  const r = await correr(gh, { CREAR_SIMULAR: '1' })
  assert.deepEqual(r.simulado, { tanda: 'A', titulo: 'Tanda: prueba A · primera' })
  assert.deepEqual(escrituras(gh), [])
  assert.match(resumenLlave(r).join('\n'), /\(simulado\).*crearía el issue de la tanda A/)
  const nada = githubFalso({ archivos: conLlave() })
  assert.equal((await correr(nada, { GITHUB_TOKEN: '' })).estado, 'sin-llave')
  assert.equal((await correr(nada, { GITHUB_REPOSITORY: 'mal' })).estado, 'sin-llave')
  assert.deepEqual(nada.pedidos, [])
  // El resumen del run junta los pedidos del bibliotecario y la llave.
  const junto = resumen({ pedidos: 0, creados: [], duplicados: 0, omitidos_por_tope: 0, invalidos: [], esperando_clic: [], dudas: null, errores: [], llave: r })
  assert.match(junto, /## Llave de tanda/)
})

// smorales-ia/fabrica#10 · un proyecto nuevo todavía no tiene libro mayor: «nada que crear», no una corrida en rojo.
test('sin libro mayor: nada que crear, sin errores y sin llamar a GitHub; un libro ilegible sí es error', async () => {
  const sinArchivo = () => { throw Object.assign(new Error("ENOENT: no such file or directory, open 'registro.json'"), { code: 'ENOENT' }) }
  const gh = githubFalso()
  const r = await principal({ fetchFn: gh.fetchFn, env: { ...ENV, REGISTRO: 'datos-dev/.fabrica/aprendizajes/registro.json' }, ahora: AHORA, leer: sinArchivo })
  assert.equal(r.sin_libro, true)
  assert.deepEqual(r.errores, [])
  assert.deepEqual(gh.pedidos, [], 'sin libro no hay nada que buscar en GitHub')
  assert.equal(codigoSalida({ ...r, llave: { errores: [] } }), 0)
  assert.match(resumen({ ...r, llave: null }), /todavía no tiene libro mayor/)

  const roto = await principal({ fetchFn: gh.fetchFn, env: { ...ENV, REGISTRO: 'registro.json' }, ahora: AHORA, leer: () => '{ esto no es json' })
  assert.equal(roto.sin_libro, undefined)
  assert.match(roto.errores.join('\n'), /no pude leer el libro mayor/)
  assert.equal(codigoSalida({ ...roto, llave: { errores: [] } }), 1)

  const sinRuta = await principal({ fetchFn: gh.fetchFn, env: { ...ENV, REGISTRO: '' }, ahora: AHORA, leer: sinArchivo })
  assert.match(sinRuta.errores.join('\n'), /falta REGISTRO/)
  assert.deepEqual(gh.pedidos, [])
})
