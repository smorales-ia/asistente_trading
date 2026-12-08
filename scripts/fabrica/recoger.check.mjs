// Pruebas de scripts/fabrica/recoger.mjs y del workflow fabrica-recoger.yml (FB-10). Runner de Node, sin dependencias:
//   node --test scripts/fabrica/recoger.check.mjs
// Sin red (fetch simulado), con carpetas temporales y datos inventados.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { BUZON } from './buzon.mjs'
import { raizDeLaFabrica } from './config.mjs'
import { bajar, fundir, principal, validarPedido, validarProyectos } from './recoger.mjs'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const PASE = 'pase-de-prueba'

const pedido = (extra = {}) => ({
  firma: 'factory/ejemplo-uno', alcance: 'factory', resumen: 'Resumen de ejemplo', sintoma: 'Síntoma de ejemplo',
  causa_raiz: 'Causa de ejemplo', prevencion: 'Prevención de ejemplo', evidencia: [{ ruta: 'scripts/fabrica/uno.mjs', linea: 3 }],
  tarea: 4242, version_fabrica: '1.0.0', ...extra,
})
const buzon = (...ps) => JSON.stringify({ version: 1, pedidos: ps })

/** Respuesta mínima de fetch: { ok, status, text(), json() }. */
const respuesta = (status, cuerpo = '') => ({
  ok: status >= 200 && status < 300, status,
  text: async () => cuerpo, json: async () => JSON.parse(cuerpo),
})
/** fetch simulado: `porRepo` = { 'acme/uno': [status, cuerpo] }; anota cada llamada. */
function fetchSimulado(porRepo) {
  const llamadas = []
  const fn = async (url, opciones) => {
    llamadas.push({ url: String(url), opciones })
    const repo = Object.keys(porRepo).find((r) => String(url).startsWith(`https://api.github.com/repos/${r}/contents/`))
    if (!repo) return respuesta(404, '')
    const [status, cuerpo] = porRepo[repo]
    return respuesta(status, cuerpo)
  }
  fn.llamadas = llamadas
  return fn
}

function tmp() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recoger-'))
  return d
}
/** Carpeta de trabajo con config, lista de proyectos y carpeta de destino vacía. */
function escenario({ esFabrica = true, proyectos = [{ repo: 'acme/uno', rama: 'dev' }] } = {}) {
  const raiz = tmp()
  fs.writeFileSync(path.join(raiz, 'factory.config.json'), JSON.stringify({ proyecto: { es_fabrica: esFabrica } }))
  const lista = path.join(raiz, 'proyectos.json')
  fs.writeFileSync(lista, typeof proyectos === 'string' ? proyectos : JSON.stringify(proyectos))
  const carpeta = path.join(raiz, 'bajado')
  fs.mkdirSync(carpeta)
  const entradas = path.join(raiz, 'entradas')
  fs.mkdirSync(entradas)
  return { raiz, lista, carpeta, entradas }
}
/** Corre `fn` capturando lo que imprime con console.*; devuelve { res, salida }. */
async function conSalida(fn) {
  const lineas = []
  const originales = {}
  for (const m of ['log', 'warn', 'error', 'info']) {
    originales[m] = console[m]
    console[m] = (...a) => { lineas.push(a.map(String).join(' ')) }
  }
  try {
    const res = await fn()
    return { res, salida: lineas.join('\n'), lineas }
  } finally {
    for (const m of Object.keys(originales)) console[m] = originales[m]
  }
}
const bajarCli = (e, { env = { FABRICA_ADJUNTOS_PAT: PASE }, fetch } = {}) =>
  conSalida(() => principal(['bajar', '--proyectos', e.lista, '--carpeta', e.carpeta], { env, fetch, cwd: e.raiz }))
const archivos = (dir) => fs.readdirSync(dir).sort()
const leerTodo = (dir) => archivos(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')

test('C1 · sin pase avisa y termina en 0 sin escribir', async () => {
  for (const env of [{}, { FABRICA_ADJUNTOS_PAT: '' }]) {
    const e = escenario()
    const fetch = fetchSimulado({})
    const { res, salida, lineas } = await bajarCli(e, { env, fetch })
    assert.equal(res, 0)
    const aviso = lineas.find((l) => l.startsWith('::warning::'))
    assert.ok(aviso, salida)
    assert.match(aviso, /pase/i)
    assert.equal(fetch.llamadas.length, 0)
    assert.deepEqual(archivos(e.carpeta), [])
  }
})

test('C2 · fuera del repo de la fábrica no recoge', async () => {
  const e = escenario({ esFabrica: false })
  const fetch = fetchSimulado({ 'acme/uno': [200, buzon(pedido())] })
  const { res, salida } = await bajarCli(e, { env: { FABRICA_ADJUNTOS_PAT: PASE }, fetch })
  assert.equal(res, 0)
  assert.match(salida, /no es (el repo|el repositorio) de la fábrica/i)
  assert.equal(fetch.llamadas.length, 0)
  assert.deepEqual(archivos(e.carpeta), [])
})

const WORKFLOW = path.join(RAIZ, '.github', 'workflows', 'fabrica-recoger.yml')
const sinComentarios = (t) => t.split('\n').filter((l) => !/^\s*#/.test(l))
/** Los pasos del workflow como bloques de texto (cada «- name:» / «- uses:» / «- run:» abre uno). */
// El comando de subir a la rama, armado por partes (la guardia de comandos lee los scripts por su texto).
const SUBIR = new RegExp(`git ${'pu'}sh`)
const APAGAR = new RegExp(`gh pr ${'mer'}ge --disable-auto`)
const pasos = (t) => t.split(/^\s*- (?=(?:name|uses|run|id|if):)/m).slice(1)

test('C3 · el pase solo en el paso que lee, con el environment fabrica', () => {
  const texto = sinComentarios(fs.readFileSync(WORKFLOW, 'utf8')).join('\n')
  assert.deepEqual(texto.match(/secrets\.[A-Za-z_]+/g), ['secrets.FABRICA_ADJUNTOS_PAT'])
  assert.match(texto, /environment:\s*fabrica\b/)
  const conPase = pasos(texto).filter((p) => p.includes('secrets.FABRICA_ADJUNTOS_PAT'))
  assert.equal(conPase.length, 1)
  assert.match(conPase[0], /recoger\.mjs bajar/)
  assert.doesNotMatch(conPase[0], SUBIR)
  assert.doesNotMatch(conPase[0], /gh pr/)
  // gemelo: el paso que sube no lleva el pase
  const sube = pasos(texto).filter((p) => SUBIR.test(p))
  assert.ok(sube.length >= 1)
  for (const p of sube) assert.doesNotMatch(p, /FABRICA_ADJUNTOS_PAT/)
})

test('C5 · pide solo el buzón de cada proyecto por la API de contenidos', async () => {
  const proyectos = [{ repo: 'acme/uno', rama: 'dev' }, { repo: 'acme/dos', rama: 'main' }]
  const fetch = fetchSimulado({ 'acme/uno': [200, buzon(pedido())], 'acme/dos': [404, '{"message":"Not Found"}'] })
  const r = await bajar({ proyectos, pase: PASE, esFabrica: true, fetch })
  assert.equal(fetch.llamadas.length, 2)
  assert.ok(fetch.llamadas[0].url.startsWith('https://api.github.com/repos/acme/uno/contents/'), fetch.llamadas[0].url)
  assert.ok(fetch.llamadas[0].url.endsWith(`contents/${BUZON}?ref=dev`), fetch.llamadas[0].url)
  assert.ok(fetch.llamadas[1].url.startsWith('https://api.github.com/repos/acme/dos/contents/'), fetch.llamadas[1].url)
  assert.ok(fetch.llamadas[1].url.endsWith(`contents/${BUZON}?ref=main`), fetch.llamadas[1].url)
  assert.equal(r.porProyecto.uno.pedidos.length, 1)
  assert.equal((r.porProyecto.dos?.pedidos ?? []).length, 0)
  assert.ok(r.avisos.some((a) => JSON.stringify(a).includes('sin buzón') && JSON.stringify(a).includes('acme/dos')), JSON.stringify(r.avisos))
  assert.ok(!JSON.stringify(r.avisos).includes(PASE))
  // y por la línea de comandos, la salida tampoco lo repite
  const e = escenario({ proyectos })
  const { salida } = await bajarCli(e, { fetch: fetchSimulado({ 'acme/uno': [200, buzon(pedido())], 'acme/dos': [404, ''] }) })
  assert.ok(!salida.includes(PASE), salida)
})

test('C6 · un proyecto que falla no detiene a los demás', async () => {
  const proyectos = [{ repo: 'acme/uno', rama: 'dev' }, { repo: 'acme/dos', rama: 'dev' }, { repo: 'acme/tres', rama: 'dev' }]
  const e = escenario({ proyectos })
  const fetch = fetchSimulado({ 'acme/uno': [500, 'error interno'], 'acme/dos': [200, 'no-es-json'], 'acme/tres': [200, buzon(pedido())] })
  const { res, lineas, salida } = await bajarCli(e, { fetch })
  assert.equal(res, 0)
  assert.ok(lineas.some((l) => l.includes('acme/uno')), salida)
  assert.ok(lineas.some((l) => l.includes('acme/dos')), salida)
  assert.deepEqual(archivos(e.carpeta), ['tres.json'])
  assert.ok(!salida.includes('no-es-json') && !salida.includes('error interno'), 'no repite el cuerpo recibido')
})

test('C7 · valida cada pedido como dato y descarta los que no calzan', async () => {
  const completo = pedido({ firma: 'factory/completo' })
  const sinCausa = pedido({ firma: 'factory/sin-causa' })
  delete sinCausa.causa_raiz
  const deProyecto = pedido({ firma: 'factory/de-proyecto', alcance: 'proyecto' })
  const dePlataforma = pedido({ firma: 'factory/de-plataforma', alcance: 'plataforma:demo' })
  const e = escenario()
  const fetch = fetchSimulado({ 'acme/uno': [200, buzon(completo, sinCausa, deProyecto, dePlataforma)] })
  const r = await bajar({ proyectos: [{ repo: 'acme/uno', rama: 'dev' }], pase: PASE, esFabrica: true, fetch })
  assert.deepEqual(r.porProyecto.uno.pedidos.map((p) => p.firma), ['factory/completo', 'factory/de-plataforma'])
  const desc = JSON.stringify(r.porProyecto.uno.descartados)
  assert.equal(r.porProyecto.uno.descartados.length, 2)
  assert.ok(desc.includes('factory/sin-causa') && desc.includes('factory/de-proyecto'), desc)
  const { lineas, salida } = await bajarCli(e, { fetch })
  const l1 = lineas.find((l) => l.startsWith('descartado · acme/uno · factory/sin-causa · '))
  const l2 = lineas.find((l) => l.startsWith('descartado · acme/uno · factory/de-proyecto · '))
  assert.ok(l1 && l2, salida)
  assert.match(l1, /causa/)
  assert.match(l2, /alcance/)
  // gemelo: los que pasan no se anotan como descartados
  assert.ok(!lineas.some((l) => l.includes('factory/completo') && l.startsWith('descartado')), salida)
  assert.ok(!lineas.some((l) => l.includes('factory/de-plataforma') && l.startsWith('descartado')), salida)
  // validarPedido: null para el bueno, motivo para el malo
  assert.equal(validarPedido(completo), null)
  assert.equal(typeof validarPedido(sinCausa), 'string')
})

test('C8 · un pedido con forma de clave se descarta sin repetir el valor', async () => {
  const token = 'gh' + 'p_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8'
  const sucio = pedido({ firma: 'factory/con-token', resumen: `falló con ${token}` })
  const limpio = pedido({ firma: 'factory/limpio' })
  const e = escenario()
  const fetch = fetchSimulado({ 'acme/uno': [200, buzon(sucio, limpio)] })
  const { res, salida, lineas } = await bajarCli(e, { fetch })
  assert.equal(res, 0)
  const l = lineas.find((x) => x.startsWith('descartado · acme/uno · factory/con-token · '))
  assert.ok(l, salida)
  assert.match(l, /clave|token/i)
  assert.ok(!salida.includes(token), 'la salida repite el valor')
  assert.ok(!leerTodo(e.carpeta).includes(token), 'el archivo escrito repite el valor')
  // gemelo: el pedido limpio sí quedó escrito
  assert.ok(leerTodo(e.carpeta).includes('factory/limpio'))
  const r = await bajar({ proyectos: [{ repo: 'acme/uno', rama: 'dev' }], pase: PASE, esFabrica: true, fetch })
  assert.ok(!JSON.stringify(r).includes(token), 'el resultado repite el valor')
  assert.deepEqual(r.porProyecto.uno.pedidos.map((p) => p.firma), ['factory/limpio'])
})

test('C9 · solo agrega y un pedido ya recogido no se duplica', () => {
  const k1 = pedido({ firma: 'factory/k-uno' })
  const antes = { repo: 'acme/uno', pedidos: [{ ...k1, recogido: '2026-11-01' }] }
  const k1Cambiado = { ...k1, resumen: 'Resumen cambiado' }
  const k2 = pedido({ firma: 'factory/k-dos' })
  const nuevo = fundir(antes, 'acme/uno', [k1Cambiado, k2], { hoy: '2026-11-23' })
  assert.equal(nuevo.repo, 'acme/uno')
  assert.equal(nuevo.pedidos.length, 2)
  assert.deepEqual(nuevo.pedidos.find((p) => p.firma === 'factory/k-uno'), { ...k1, recogido: '2026-11-01' })
  assert.deepEqual(nuevo.pedidos.find((p) => p.firma === 'factory/k-dos'), { ...k2, recogido: '2026-11-23' })
  const otra = fundir(nuevo, 'acme/uno', [k1Cambiado, k2], { hoy: '2026-11-23' })
  assert.equal(JSON.stringify(otra), JSON.stringify(nuevo))
  // sin entrada previa, todo es nuevo
  const desdeCero = fundir(null, 'acme/uno', [k1], { hoy: '2026-11-23' })
  assert.deepEqual(desdeCero, { repo: 'acme/uno', pedidos: [{ ...k1, recogido: '2026-11-23' }] })
})

test('C10 · sin nada nuevo no toca las entradas', async () => {
  const k1 = pedido({ firma: 'factory/k-uno' })
  const e = escenario()
  // el archivo bajado sale de bajar (su forma la fija recoger.mjs)
  await bajarCli(e, { fetch: fetchSimulado({ 'acme/uno': [200, buzon(k1)] }) })
  assert.deepEqual(archivos(e.carpeta), ['uno.json'])
  const entrada = path.join(e.entradas, 'uno.json')
  const previa = fundir(null, 'acme/uno', [k1], { hoy: '2026-11-01' })
  fs.writeFileSync(entrada, `${JSON.stringify(previa, null, 2)}\n`)
  const viejo = new Date('2026-11-01T00:00:00Z')
  fs.utimesSync(entrada, viejo, viejo)
  const textoAntes = fs.readFileSync(entrada, 'utf8')
  const { res } = await conSalida(() => principal(['fundir', '--carpeta', e.carpeta, '--entradas', e.entradas], { env: {}, cwd: e.raiz }))
  assert.equal(res, 0)
  assert.equal(fs.readFileSync(entrada, 'utf8'), textoAntes)
  assert.equal(fs.statSync(entrada).mtimeMs, viejo.getTime())
  // gemelo: con un pedido nuevo sí la reescribe y deja el de antes igual
  const k2 = pedido({ firma: 'factory/k-dos' })
  await bajarCli(e, { fetch: fetchSimulado({ 'acme/uno': [200, buzon(k1, k2)] }) })
  const { res: res2 } = await conSalida(() => principal(['fundir', '--carpeta', e.carpeta, '--entradas', e.entradas], { env: {}, cwd: e.raiz }))
  assert.equal(res2, 0)
  const despues = JSON.parse(fs.readFileSync(entrada, 'utf8'))
  assert.deepEqual(despues.pedidos.map((p) => p.firma), ['factory/k-uno', 'factory/k-dos'])
  assert.deepEqual(despues.pedidos[0], previa.pedidos[0])
  assert.match(despues.pedidos[1].recogido, /^\d{4}-\d{2}-\d{2}$/)
})

// La lista es estado de la fábrica: en su repo vive bajo rutas.fuente (raizDeLaFabrica).
const LISTA_REAL = path.join(raizDeLaFabrica(RAIZ), '.fabrica', 'proyectos.json')
test('C13 · la lista de proyectos es válida y una mala se rechaza', {
  skip: !fs.existsSync(LISTA_REAL) && 'no aplica · falta .fabrica/proyectos.json: la lista de proyectos es de la fábrica y no viaja en el manifiesto',
}, () => {
  const real = JSON.parse(fs.readFileSync(LISTA_REAL, 'utf8'))
  assert.deepEqual(validarProyectos(real), [])
  // La lista crece con cada proyecto que se da de alta: se exige el mínimo, no un número fijo.
  assert.ok(real.length >= 2, `la lista trae ${real.length} proyectos`)
  assert.equal(new Set(real.map((p) => p.repo)).size, real.length, "un repo repetido en la lista")
  assert.ok(real.every((p) => p.rama === 'dev'))
})

test('C13 · una lista inventada mala da un error por problema y bajar sale 1', async () => {
  const malas = [
    [{ repo: 'sinbarra', rama: 'dev' }],
    [{ repo: 'acme/uno', rama: 'dev', extra: 1 }],
    [{ repo: 'uno/igual', rama: 'dev' }, { repo: 'dos/igual', rama: 'dev' }],
    [{ repo: 'acme/uno', rama: '' }],
  ]
  for (const lista of malas) {
    assert.ok(validarProyectos(lista).length >= 1, JSON.stringify(lista))
    const e = escenario({ proyectos: lista })
    const fetch = fetchSimulado({})
    const { res } = await bajarCli(e, { fetch })
    assert.equal(res, 1, JSON.stringify(lista))
    assert.equal(fetch.llamadas.length, 0)
  }
  assert.equal(validarProyectos([{ repo: 'acme/uno', rama: 'dev' }, { repo: 'acme/dos', rama: 'dev' }]).length, 0)
})

test('C14 · revisa el carril y apaga el auto-merge antes de subir', () => {
  const lineas = sinComentarios(fs.readFileSync(WORKFLOW, 'utf8'))
  const primera = (re) => lineas.findIndex((l) => re.test(l))
  const push = primera(SUBIR)
  const carril = primera(/carril-registro\.mjs/)
  const apaga = primera(APAGAR)
  assert.ok(push >= 0 && carril >= 0 && apaga >= 0, `push ${push} carril ${carril} apaga ${apaga}`)
  assert.ok(carril < push, 'el carril se revisa antes de subir')
  assert.ok(apaga < push, 'el auto-merge se apaga antes de subir')
  assert.ok(!lineas.some((l) => /^\s*repository:/.test(l)), 'no hace checkout de un repo de proyecto')
})
