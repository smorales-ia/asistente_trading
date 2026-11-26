// Pruebas del estado de aprendizaje de la fábrica bajo `rutas.fuente` (versión 1.1.0). Runner de Node, sin dependencias
// ni red:
//   node --test scripts/fabrica/estado-en-fuente.check.mjs
//
// En el repo de la fábrica, la raíz es la copia instalada que corre y `rutas.fuente` guarda el producto que se publica:
// la lista de proyectos, el libro mayor, las entradas recogidas y el cerebro viven ahí. Con la clave, el recolector, el
// carril registro y el bibliotecario (entradas, respuestas, señales, siembra e issues pedidos) leen y escriben bajo
// `<raíz>/<fuente>/…`; sin ella, todo sigue en la raíz, como en los proyectos. Lo del repo donde corre (las tareas y la
// versión instalada) sigue en la raíz en los dos casos. Carpetas temporales (tmpLimpio) y datos inventados.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

import { evaluarRegistro, principal as carrilCli, REGISTRO as REGISTRO_CARRIL, rutasDelCarril } from './carril-registro.mjs'
import { ARCHIVO, carpetaDeLaFabrica, CLAVE_FUENTE, ErrorConfig, leerConfig, raizDeLaFabrica, RAIZ_FACTORY, rutaDeLaFabrica, validar } from './config.mjs'
import { principal as entradasCli, REGLAS_FABRICA } from './entradas.mjs'
import { leerRegistro, REGISTRO as REGISTRO_FRENOS } from './frenos.mjs'
import { principal as issuesCli } from './issues-pedidos.mjs'
import { configMinima } from './proyecto-minimo.mjs'
import { ENTRADAS, PROYECTOS, principal as recogerCli } from './recoger.mjs'
import { principal as senalesCli } from './recolectar-senales.mjs'
import { principal as respuestasCli } from './respuestas-fabrica.mjs'
import { principal as sembrarCli } from './sembrar-registro.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const FUENTE = 'fuente'
const LIBRO = '.fabrica/aprendizajes/registro.json'
const PASE = 'pase-de-prueba'

/** Config válida del proyecto mínimo, de la fábrica, con o sin `rutas.fuente`. */
function config(fuente) {
  const c = configMinima(RAIZ_FACTORY)
  c.proyecto = { ...c.proyecto, es_fabrica: true }
  const rutas = { ...(c.rutas ?? {}) }
  delete rutas[CLAVE_FUENTE]
  c.rutas = fuente ? { ...rutas, [CLAVE_FUENTE]: fuente } : rutas
  assert.deepEqual(validar(c), [], 'la config de prueba es válida')
  return c
}

/** Repo de juguete: `factory.config.json` (con o sin la clave) y los archivos dados, relativos a la raíz. */
function repo({ fuente = null, archivos = {} } = {}) {
  const raiz = tmpLimpio('estado-fuente-')
  const todos = { [ARCHIVO]: config(fuente), ...archivos }
  for (const [rel, c] of Object.entries(todos)) {
    fs.mkdirSync(path.dirname(path.join(raiz, rel)), { recursive: true })
    fs.writeFileSync(path.join(raiz, rel), typeof c === 'string' ? c : `${JSON.stringify(c, null, 2)}\n`)
  }
  return raiz
}
const existe = (raiz, rel) => fs.existsSync(path.join(raiz, rel))
const leerJson = (raiz, rel) => JSON.parse(fs.readFileSync(path.join(raiz, rel), 'utf8'))
/** Prefijo del estado de la fábrica: «fuente/» con la clave, «» sin ella. */
const bajo = (fuente, rel) => (fuente ? `${fuente}/${rel}` : rel)
const libroVacio = (extra = {}) => ({ version: 1, tareas_procesadas: [], firmas: {}, ...extra })

/** Corre `fn` callando console.*; devuelve { res, salida }. */
async function callado(fn) {
  const lineas = []
  const antes = {}
  for (const m of ['log', 'warn', 'error', 'info']) { antes[m] = console[m]; console[m] = (...a) => lineas.push(a.map(String).join(' ')) }
  try { return { res: await fn(), salida: lineas.join('\n') } } finally { for (const m of Object.keys(antes)) console[m] = antes[m] }
}

// ── config.mjs ──────────────────────────────────────────────────────────────────────────────────
test('config · raizDeLaFabrica: con rutas.fuente, bajo esa carpeta; sin ella, la raíz', () => {
  const con = repo({ fuente: FUENTE })
  const sin = repo()
  assert.equal(raizDeLaFabrica(con), path.join(con, FUENTE))
  assert.equal(raizDeLaFabrica(sin), sin)
  assert.equal(raizDeLaFabrica('/x', { rutas: { fuente: 'producto/fuente/' } }), path.join('/x', 'producto', 'fuente'))
  assert.equal(raizDeLaFabrica('/x', { rutas: {} }), '/x')
  assert.equal(carpetaDeLaFabrica(config(FUENTE)), FUENTE)
  assert.equal(carpetaDeLaFabrica(config(null)), '')
  assert.equal(rutaDeLaFabrica(LIBRO, config(FUENTE)), `${FUENTE}/${LIBRO}`)
  assert.equal(rutaDeLaFabrica(LIBRO, config(null)), LIBRO)
  // una carpeta sin config: rigen los valores por defecto (sin la clave)
  const vacia = tmpLimpio('estado-fuente-vacia-')
  assert.equal(raizDeLaFabrica(vacia), vacia)
})

test('config · raizDeLaFabrica con una config inválida falla (nunca cae a la raíz en silencio)', () => {
  const raiz = repo({ archivos: { [ARCHIVO]: { version: 1, rutas: { fuente: '../fuera' } } } })
  assert.throws(() => raizDeLaFabrica(raiz), ErrorConfig)
})

// ── recolector (recoger.mjs) ─────────────────────────────────────────────────────────────────────
const pedido = (firma) => ({
  firma, alcance: 'factory', resumen: 'Resumen de ejemplo', sintoma: 'Síntoma de ejemplo', causa_raiz: 'Causa de ejemplo',
  prevencion: 'Prevención de ejemplo', evidencia: [{ ruta: 'scripts/fabrica/uno.mjs', linea: 3 }], tarea: 4242, version_fabrica: '1.1.0',
})
const respuesta = (status, cuerpo) => ({ ok: status >= 200 && status < 300, status, text: async () => cuerpo, json: async () => JSON.parse(cuerpo) })

for (const fuente of [FUENTE, null]) {
  const caso = fuente ? 'con rutas.fuente, bajo la fuente' : 'sin la clave, en la raíz (como siempre)'
  test(`recolector · ${caso}: bajar lee la lista por defecto y fundir escribe las entradas`, async () => {
    const raiz = repo({ fuente, archivos: { [bajo(fuente, PROYECTOS)]: [{ repo: 'acme/uno', rama: 'dev' }] } })
    const pedidas = []
    const fetch = async (url) => { pedidas.push(String(url)); return respuesta(200, JSON.stringify({ version: 1, pedidos: [pedido('factory/en-fuente')] })) }
    const carpeta = path.join(raiz, '.tmp', 'bajado')
    const b = await callado(() => recogerCli(['bajar', '--carpeta', carpeta], { env: { FABRICA_ADJUNTOS_PAT: PASE }, fetch, cwd: raiz }))
    assert.equal(b.res, 0, b.salida)
    assert.equal(pedidas.length, 1, 'leyó la lista por defecto y pidió el buzón de su proyecto')
    const f = await callado(() => recogerCli(['fundir', '--carpeta', carpeta, '--raiz', raiz], { env: {}, cwd: raiz }))
    assert.equal(f.res, 0, f.salida)
    const entrada = `${bajo(fuente, ENTRADAS)}/uno.json`
    assert.deepEqual(leerJson(raiz, entrada).pedidos.map((p) => p.firma), ['factory/en-fuente'])
    if (fuente) assert.equal(existe(raiz, '.fabrica/aprendizajes'), false, 'la raíz (la copia que corre) no recibe nada')
  })
}

test('recolector · con rutas.fuente, una lista solo en la raíz no se lee: falla sin pedir nada', async () => {
  const raiz = repo({ fuente: FUENTE, archivos: { [PROYECTOS]: [{ repo: 'acme/uno', rama: 'dev' }] } })
  let llamadas = 0
  const fetch = async () => { llamadas++; return respuesta(404, '') }
  const b = await callado(() => recogerCli(['bajar', '--carpeta', path.join(raiz, 'b')], { env: { FABRICA_ADJUNTOS_PAT: PASE }, fetch, cwd: raiz }))
  assert.equal(b.res, 1)
  assert.match(b.salida, new RegExp(`${FUENTE}/\\.fabrica/proyectos\\.json`))
  assert.equal(llamadas, 0)
  // --entradas y --raiz juntos es uso incorrecto
  assert.equal((await callado(() => recogerCli(['fundir', '--carpeta', 'a', '--entradas', 'b', '--raiz', 'c'], { cwd: raiz }))).res, 2)
})

// ── carril registro (carril-registro.mjs) ──────────────────────────────────────────────────────────
const recogido = (firma) => ({ ...pedido(firma), recogido: '2026-11-23' })
const entradaTxt = (...firmas) => JSON.stringify({ repo: 'acme/demo', pedidos: firmas.map(recogido) })

test('carril registro · con rutas.fuente acepta el libro mayor y las entradas solo bajo la fuente', () => {
  const r = rutasDelCarril(FUENTE)
  assert.equal(r.registro, `${FUENTE}/${REGISTRO_CARRIL}`)
  const ent = `${FUENTE}/.fabrica/aprendizajes/entradas/demo.json`
  assert.ok(r.entradas.test(ent))
  for (const malo of ['.fabrica/aprendizajes/entradas/demo.json', `${FUENTE}/.fabrica/aprendizajes/entradas/a..b.json`, `otra/${ent}`, `${FUENTE}x/.fabrica/aprendizajes/entradas/demo.json`])
    assert.equal(r.entradas.test(malo), false, malo)
  const textos = () => ({ antes: null, despues: entradaTxt('factory/uno') })
  const bien = evaluarRegistro([{ estado: 'A', ruta: ent }], { textos, carpeta: FUENTE })
  assert.equal(bien.ok, true, JSON.stringify(bien.motivos))
  const libro = libroVacio({ firmas: { 'factory/uno': { fugas: 0, ocurrencias: [] } } })
  const conLibro = { textos: () => ({ antes: JSON.stringify(libroVacio()), despues: JSON.stringify(libro) }), carpeta: FUENTE }
  assert.equal(evaluarRegistro([{ estado: 'M', ruta: r.registro, agregadas: 3 }], conLibro).ok, true)
  // gemelo: las mismas rutas en la raíz ya no son del carril
  for (const ruta of ['.fabrica/aprendizajes/entradas/demo.json', REGISTRO_CARRIL]) {
    const no = evaluarRegistro([{ estado: ruta === REGISTRO_CARRIL ? 'M' : 'A', ruta, agregadas: 1 }], { ...conLibro, textos })
    assert.equal(no.ok, false, ruta)
    assert.ok(no.motivos.some((m) => m.archivo === ruta && /fuera del carril registro|solo modifica/.test(m.regla)), JSON.stringify(no.motivos))
  }
})

test('carril registro · sin la clave, las rutas de siempre (en la raíz)', () => {
  const r = rutasDelCarril('')
  assert.equal(r.registro, REGISTRO_CARRIL)
  assert.ok(r.entradas.test('.fabrica/aprendizajes/entradas/demo.json'))
  assert.equal(r.entradas.test(`${FUENTE}/.fabrica/aprendizajes/entradas/demo.json`), false)
  const ok = evaluarRegistro([{ estado: 'A', ruta: '.fabrica/aprendizajes/entradas/demo.json' }], { textos: () => ({ antes: null, despues: entradaTxt('factory/uno') }), carpeta: '' })
  assert.equal(ok.ok, true, JSON.stringify(ok.motivos))
})

test('carril registro · por defecto usa la carpeta de la config de la fábrica', () => {
  const ent = rutaDeLaFabrica('.fabrica/aprendizajes/entradas/demo.json', leerConfig({ raiz: RAIZ_FACTORY }).config)
  const textos = () => ({ antes: null, despues: entradaTxt('factory/uno') })
  const r = evaluarRegistro([{ estado: 'A', ruta: ent }], { textos })
  assert.equal(r.ok, true, JSON.stringify(r.motivos))
})

const git = spawnSync('git', ['--version'], { encoding: 'utf8' }).status === 0
test('carril registro · por git: una entrada nueva bajo la fuente entra (se lee solo desde head)', { skip: !git && 'sin git' }, () => {
  const raiz = repo({ fuente: FUENTE, archivos: { [bajo(FUENTE, LIBRO)]: libroVacio() } })
  const g = (...a) => {
    const r = spawnSync('git', ['-c', 'user.name=prueba', '-c', 'user.email=prueba@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd: raiz, encoding: 'utf8' })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
  }
  g('init', '-q'); g('add', '-A'); g('commit', '-q', '-m', 'base'); g('tag', 'base')
  const ent = `${FUENTE}/.fabrica/aprendizajes/entradas/demo.json`
  fs.mkdirSync(path.dirname(path.join(raiz, ent)), { recursive: true })
  fs.writeFileSync(path.join(raiz, ent), entradaTxt('factory/uno'))
  g('add', '-A'); g('commit', '-q', '-m', 'recoge')
  const con = carrilCli(['base', 'HEAD'], { cwd: raiz, carpeta: FUENTE })
  assert.equal(con.ok, true, JSON.stringify(con.motivos))
  const sin = carrilCli(['base', 'HEAD'], { cwd: raiz, carpeta: '' })
  assert.equal(sin.ok, false, 'sin la clave, esa ruta no es del carril')
})

// ── bibliotecario: modo entradas (entradas.mjs) ───────────────────────────────────────────────────
const pedidoEntrada = (tarea) => ({ firma: 'factory/de-dos', alcance: 'factory', tarea })
for (const fuente of [FUENTE, null]) {
  const caso = fuente ? 'con rutas.fuente, bajo la fuente' : 'sin la clave, en la raíz'
  test(`bibliotecario · entradas ${caso}: suma al libro mayor y propone la FA en su reglas.md`, () => {
    const raiz = repo({
      fuente,
      archivos: {
        [bajo(fuente, LIBRO)]: libroVacio(),
        [`${bajo(fuente, '.fabrica/aprendizajes/entradas')}/uno.json`]: { repo: 'acme/uno', pedidos: [pedidoEntrada(1)] },
        [`${bajo(fuente, '.fabrica/aprendizajes/entradas')}/dos.json`]: { repo: 'acme/dos', pedidos: [pedidoEntrada(2)] },
      },
    })
    const r = entradasCli(['--raiz', raiz, '--json', '--escribir', '--fecha', '2026-11-23'])
    assert.equal(r.codigo, 0, r.salida)
    const j = JSON.parse(r.salida)
    assert.equal(j.libro.escrito, true)
    assert.deepEqual(leerJson(raiz, bajo(fuente, LIBRO)).firmas['factory/de-dos'].proyectos, { 'acme/dos': 1, 'acme/uno': 1 })
    assert.deepEqual(j.propuestas.map((p) => [p.tipo, p.destino]), [['FA nueva', bajo(fuente, REGLAS_FABRICA)]])
    if (fuente) assert.equal(existe(raiz, '.fabrica'), false, 'la raíz no recibe libro ni entradas')
  })
}

test('bibliotecario · entradas con rutas.fuente no lee las entradas de la raíz', () => {
  const raiz = repo({
    fuente: FUENTE,
    archivos: { [bajo(FUENTE, LIBRO)]: libroVacio(), '.fabrica/aprendizajes/entradas/uno.json': { repo: 'acme/uno', pedidos: [pedidoEntrada(1)] } },
  })
  const j = JSON.parse(entradasCli(['--raiz', raiz, '--json', '--escribir']).salida)
  assert.deepEqual([j.libro.nuevas, j.libro.escrito], [[], false])
})

// ── bibliotecario: respuestas de la fábrica (respuestas-fabrica.mjs) ──────────────────────────────
const respuestas = (r) => ({ _leeme: 'respuestas de prueba', version: 1, respuestas: r })
const RESP = '.fabrica/brain/respuestas.json'
const enviada = { escalon: 'enviada', fugas: 0, ocurrencias: [] }

for (const fuente of [FUENTE, null]) {
  const caso = fuente ? 'con rutas.fuente, bajo la fuente' : 'sin la clave, en la raíz'
  test(`bibliotecario · respuestas ${caso}: valida y aplica las de la fábrica; la versión es la de la raíz`, () => {
    const otro = fuente ? { [RESP]: { version: 2 } } : {} // en la raíz, una copia mala que no debe leerse
    const raiz = repo({
      fuente,
      archivos: {
        ...otro,
        '.fabrica/VERSION': '1.1.0\n',
        [bajo(fuente, RESP)]: respuestas({ 'factory/una': 'es tuya' }),
        [bajo(fuente, LIBRO)]: libroVacio({ firmas: { 'factory/una': enviada } }),
      },
    })
    const v = respuestasCli(['validar', '--raiz', raiz])
    assert.equal(v.codigo, 0, v.salida)
    assert.match(v.salida, /1 respuesta/)
    const a = respuestasCli(['aplicar', '--raiz', raiz, '--escribir', '--fecha', '2026-11-23'])
    assert.equal(a.codigo, 0, a.salida)
    assert.equal(JSON.parse(a.salida).version, '1.1.0')
    assert.equal(leerJson(raiz, bajo(fuente, LIBRO)).firmas['factory/una'].escalon, 'captura')
  })
}

// ── bibliotecario: señales, siembra e issues pedidos ──────────────────────────────────────────────
for (const fuente of [FUENTE, null]) {
  const caso = fuente ? 'con rutas.fuente' : 'sin la clave'
  test(`bibliotecario · ${caso}: señales, siembra e issues pedidos leen el libro mayor por defecto${fuente ? ' bajo la fuente' : ' de la raíz'}`, () => {
    const raiz = repo({ fuente, archivos: { [bajo(fuente, LIBRO)]: libroVacio(), 'docs/brain/reglas/.mantener': '' } })
    const salud = senalesCli(['salud', '--raiz', raiz, '--fecha', '2026-11-23'])
    assert.equal(salud.codigo, 0, salud.salida)
    const siembra = sembrarCli(['--raiz', raiz, '--json'])
    assert.equal(siembra.codigo, 0, siembra.salida)
    const issues = issuesCli(['revisar'], { cwd: raiz })
    assert.equal(issues.codigo, 0, issues.salida)
    assert.match(issues.salida, /^0 pedido/)
    if (fuente) {
      // gemelo: sin el libro mayor en la fuente fallan, aunque la raíz tenga uno
      const solo = repo({ fuente, archivos: { [LIBRO]: libroVacio(), 'docs/brain/reglas/.mantener': '' } })
      assert.throws(() => senalesCli(['salud', '--raiz', solo]), /no pude leer el libro mayor/)
      assert.throws(() => issuesCli(['revisar'], { cwd: solo }), /no pude leer el libro mayor/)
      assert.throws(() => sembrarCli(['--raiz', solo, '--json']))
    }
  })
}

test('bibliotecario · barrido (frenos.mjs): lee el libro mayor de dev en la ruta de la fábrica', () => {
  for (const [fuente, esperada] of [[FUENTE, `${FUENTE}/${LIBRO}`], [null, LIBRO]]) {
    const pedidas = []
    const git = (args) => {
      pedidas.push(args.join(' '))
      if (args[0] === 'rev-parse') throw new Error('sin la rama del bibliotecario')
      if (args[0] === 'show' && args[1] === `origin/dev:${esperada}`) return JSON.stringify(libroVacio())
      throw new Error('no existe')
    }
    const { ref, registro } = leerRegistro(git, 'origin/dev', rutaDeLaFabrica(REGISTRO_FRENOS, config(fuente)))
    assert.equal(ref, 'origin/dev')
    assert.deepEqual(registro, libroVacio(), `${fuente ?? 'sin la clave'}: ${pedidas.join(' · ')}`)
  }
})
