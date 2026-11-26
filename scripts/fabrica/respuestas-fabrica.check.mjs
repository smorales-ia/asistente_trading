// Pruebas de scripts/fabrica/respuestas-fabrica.mjs (FB-12 · la respuesta de la fábrica vuelve con la versión).
// Runner de Node, sin dependencias ni red:
//   node --test scripts/fabrica/respuestas-fabrica.check.mjs
// Todo con carpetas temporales y datos inventados; solo el caso C1 lee el archivo del repo (nunca el libro mayor real).
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { raizDeLaFabrica } from './config.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'
import { principal } from './respuestas-fabrica.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Corre principal y junta lo que imprime; acepta que devuelva un número o { codigo, salida }. */
function correr(argv) {
  let out = ''
  let err = ''
  const salvar = (t) => { out += `${t}` }
  const r = principal(argv, { escribir: salvar, log: (t) => salvar(`${t}\n`), error: (t) => { err += `${t}` } })
  const codigo = typeof r === 'number' ? r : (r?.codigo ?? 0)
  const salida = out || (typeof r === 'object' && r ? (r.salida ?? '') : '')
  return { codigo, salida, texto: `${salida}${err}` }
}

const firma = (escalon, extra = {}) => ({
  destino_actual: null, alias: [], escalon, critica: false, guarda: null, alcance: 'factory', ro: null,
  ocurrencias: [{ issue: 901, fecha: '2026-11-01', fuga: false, agente: 'constructor' }], fugas: 0, ultima_cita: '2026-11-01', ...extra,
})

const LIBRO = (extraBarrido = { version_fabrica: '1.0.0' }) => ({
  _descripcion: 'libro mayor de ejemplo', version: 1, actualizado: '2026-11-20',
  barrido: { ultimo: '2026-11-20', ultimo_completo: '2026-11-19', ...extraBarrido },
  firmas: {
    'a/uno': firma('enviada'), 'b/dos': firma('enviada'), 'c/tres': firma('enviada'),
    'd/cuatro': firma('regla', { destino_actual: 'regla' }),
  },
  lapidas: {}, otra_clave: { x: 1 },
})

/** Raíz temporal: VERSION, reglas.md (solo FA-07), respuestas y libro mayor. Devuelve { raiz, registro, leer }. */
function escenario({ version = '1.1.0', respuestas, libro = LIBRO(), reglas = '## comandos\n- **FA-07 · Una regla de ejemplo.** Texto.\n' } = {}) {
  const raiz = tmpLimpio('fb12-')
  const w = (ruta, t) => { mkdirSync(dirname(join(raiz, ruta)), { recursive: true }); writeFileSync(join(raiz, ruta), t) }
  if (version !== null) w('.fabrica/VERSION', `${version}\n`)
  w('.fabrica/brain/reglas.md', reglas)
  if (respuestas !== undefined) w('.fabrica/brain/respuestas.json', typeof respuestas === 'string' ? respuestas : JSON.stringify({ _leeme: 'ejemplo', version: 1, respuestas }, null, 2))
  const registro = join(raiz, '.fabrica', 'aprendizajes', 'registro.json')
  w('.fabrica/aprendizajes/registro.json', `${JSON.stringify(libro, null, 2)}\n`)
  return { raiz, registro, leer: () => readFileSync(registro, 'utf8') }
}

const RESP_C3 = { 'a/uno': 'FA-07', 'b/dos': 'es tuya', 'd/cuatro': 'FA-07' }

test('FB-12 · C1 · el respuestas.json del repo es válido', () => {
  const r = correr(['validar', '--raiz', REPO])
  assert.equal(r.codigo, 0, r.texto)
  assert.match(r.salida.trim().split('\n')[0], /^OK/)
  // estado de la fábrica: en su repo, bajo rutas.fuente (lo mismo que acaba de validar)
  const j = JSON.parse(readFileSync(join(raizDeLaFabrica(REPO), '.fabrica', 'brain', 'respuestas.json'), 'utf8'))
  assert.equal(j.version, 1)
  assert.equal(typeof j._leeme, 'string')
  assert.equal(typeof j.respuestas, 'object')
})

test('FB-12 · C2 · validar acepta las tres formas y nombra cada entrada mala', () => {
  const malas = escenario({ respuestas: { 'a/uno': `FA-${9999}`, 'b/dos': 'quizás', 'sin-barra': 'FA-07' } })
  const r = correr(['validar', '--raiz', malas.raiz])
  assert.equal(r.codigo, 1)
  for (const f of ['a/uno', 'b/dos', 'sin-barra']) assert.ok(r.texto.includes(f), `falta ${f} en: ${r.texto}`)
  const buenas = escenario({ respuestas: { 'c/tres': 'FA-07', 'd/cuatro': 'ficha:base-datos', 'e/cinco': 'es tuya' } })
  const ok = correr(['validar', '--raiz', buenas.raiz])
  assert.equal(ok.codigo, 0, ok.texto)
  assert.match(ok.salida, /^OK/)
})

test('FB-12 · C3 · al cambiar la versión las firmas enviadas se cierran con su respuesta', () => {
  const e = escenario({ respuestas: RESP_C3 })
  const antes = JSON.parse(e.leer())
  const r = correr(['aplicar', '--raiz', e.raiz, '--fecha', '2026-12-01', '--escribir'])
  assert.equal(r.codigo, 0, r.texto)
  const d = JSON.parse(e.leer())
  const a = d.firmas['a/uno']
  assert.equal(a.escalon, 'fabrica')
  assert.equal(a.fa, 'FA-07')
  assert.equal(a.destino_actual, 'FA-07')
  assert.equal(a.respondida, '2026-12-01')
  assert.equal(a.version_respuesta, '1.1.0')
  const b = d.firmas['b/dos']
  assert.equal(b.escalon, 'captura')
  assert.equal(b.respuesta, 'es tuya')
  assert.equal(b.respondida, '2026-12-01')
  assert.equal(b.version_respuesta, '1.1.0')
  assert.deepEqual(d.firmas['c/tres'], antes.firmas['c/tres'])
  assert.equal(d.firmas['c/tres'].escalon, 'enviada')
  assert.deepEqual(d.firmas['d/cuatro'], antes.firmas['d/cuatro'])
  assert.equal(d.barrido.version_fabrica, '1.1.0')
  assert.equal(d.barrido.ultimo, antes.barrido.ultimo)
  assert.equal(d.barrido.ultimo_completo, antes.barrido.ultimo_completo)
  for (const k of ['a/uno', 'b/dos']) {
    for (const c of ['ro', 'alcance', 'ocurrencias', 'fugas', 'ultima_cita', 'critica', 'alias']) assert.deepEqual(d.firmas[k][c], antes.firmas[k][c], `${k}.${c}`)
  }
  assert.deepEqual(d.otra_clave, antes.otra_clave)
  assert.deepEqual(d.lapidas, antes.lapidas)
  assert.equal(d._descripcion, antes._descripcion)
})

test('FB-12 · C4 · una respuesta de ficha cierra la firma hacia su ficha', () => {
  const e = escenario({ respuestas: { ...RESP_C3, 'a/uno': 'ficha:base-datos' } })
  const r = correr(['aplicar', '--raiz', e.raiz, '--fecha', '2026-12-01', '--escribir'])
  assert.equal(r.codigo, 0, r.texto)
  const a = JSON.parse(e.leer()).firmas['a/uno']
  assert.equal(a.escalon, 'fabrica')
  assert.equal(a.ficha, 'base-datos')
  assert.equal(a.destino_actual, 'ficha:base-datos')
  assert.ok(!('fa' in a), 'una ficha no lleva fa')
  assert.equal(a.respondida, '2026-12-01')
  assert.equal(a.version_respuesta, '1.1.0')
})

test('FB-12 · C5 · sin cambio de versión no se cierra nada', () => {
  const igual = escenario({ respuestas: RESP_C3, libro: LIBRO({ version_fabrica: '1.1.0' }) })
  const antes = igual.leer()
  const r = correr(['aplicar', '--raiz', igual.raiz, '--escribir'])
  assert.equal(r.codigo, 0, r.texto)
  const s = JSON.parse(r.salida)
  assert.equal(s.cambio_version, false)
  assert.deepEqual(s.cambios, [])
  assert.equal(igual.leer(), antes)
  // falta el campo = cambió
  const sin = escenario({ respuestas: RESP_C3, libro: LIBRO({}) })
  const r2 = correr(['aplicar', '--raiz', sin.raiz, '--fecha', '2026-12-01', '--escribir'])
  assert.equal(r2.codigo, 0, r2.texto)
  const d = JSON.parse(sin.leer())
  assert.equal(d.firmas['a/uno'].escalon, 'fabrica')
  assert.equal(d.barrido.version_fabrica, '1.1.0')
})

test('FB-12 · C6 · sin escribir solo informa', () => {
  const e = escenario({ respuestas: RESP_C3 })
  const antes = e.leer()
  const r = correr(['aplicar', '--raiz', e.raiz, '--fecha', '2026-12-01'])
  assert.equal(r.codigo, 0, r.texto)
  const s = JSON.parse(r.salida)
  assert.equal(s.cambio_version, true)
  assert.equal(s.version_anterior, '1.0.0')
  assert.equal(s.version, '1.1.0')
  assert.equal(s.cambios.length, 2)
  const a = s.cambios.find((c) => c.firma === 'a/uno')
  const b = s.cambios.find((c) => c.firma === 'b/dos')
  assert.equal(a.de, 'enviada'); assert.equal(a.a, 'fabrica'); assert.equal(a.respuesta, 'FA-07')
  assert.equal(b.de, 'enviada'); assert.equal(b.a, 'captura'); assert.equal(b.respuesta, 'es tuya')
  assert.equal(e.leer(), antes)
})

test('FB-12 · C7 · respuestas o versión malas no escriben nada', () => {
  const malas = escenario({ respuestas: 'esto no es json {' })
  const antesM = malas.leer()
  assert.equal(correr(['aplicar', '--raiz', malas.raiz, '--escribir']).codigo, 1)
  assert.equal(malas.leer(), antesM)

  const sinVersion = escenario({ respuestas: RESP_C3, version: null })
  const antesV = sinVersion.leer()
  assert.equal(correr(['aplicar', '--raiz', sinVersion.raiz, '--escribir']).codigo, 1)
  assert.equal(sinVersion.leer(), antesV)

  const sinArchivo = escenario({})
  const r = correr(['aplicar', '--raiz', sinArchivo.raiz, '--fecha', '2026-12-01', '--escribir'])
  assert.equal(r.codigo, 0, r.texto)
  assert.deepEqual(JSON.parse(r.salida).cambios, [])
  const d = JSON.parse(sinArchivo.leer())
  assert.equal(d.barrido.version_fabrica, '1.1.0')
  assert.equal(d.firmas['a/uno'].escalon, 'enviada')
})
