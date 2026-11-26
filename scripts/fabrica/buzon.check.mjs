// Pruebas de scripts/fabrica/buzon.mjs (FB-08). Runner de Node, sin dependencias ni red:
//   node --test scripts/fabrica/buzon.check.mjs
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { BUZON, principal, revisarBuzon, validarBuzon } from './buzon.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const pedido = (extra = {}) => ({
  firma: 'factory/ejemplo-buzon',
  alcance: 'plataforma:cartero',
  resumen: 'Un resumen corto de ejemplo',
  sintoma: 'Algo se rompió en el ejemplo',
  causa_raiz: 'La causa inventada del ejemplo',
  prevencion: 'La prevención inventada del ejemplo',
  evidencia: [{ ruta: 'scripts/fabrica/uno.mjs', linea: 3 }],
  tarea: 4242,
  version_fabrica: '1.0.0',
  ...extra,
})
const buzon = (...pedidos) => ({ version: 1, pedidos })
const texto = (...pedidos) => JSON.stringify(buzon(...pedidos))
const hay = (problemas, palabra) => problemas.some((p) => String(p).includes(palabra))

test('FB-08 · C1 · un pedido completo es válido', () => {
  assert.deepEqual(validarBuzon(buzon(pedido())), [])
})

test('FB-08 · C2 · falta o sobra una clave del pedido', () => {
  const claves = ['firma', 'alcance', 'resumen', 'sintoma', 'causa_raiz', 'prevencion', 'evidencia', 'tarea', 'version_fabrica']
  for (const k of claves) {
    const p = pedido()
    delete p[k]
    const r = validarBuzon(buzon(p))
    assert.ok(r.length > 0 && hay(r, k), `sin ${k}: ${JSON.stringify(r)}`)
  }
  const r = validarBuzon(buzon(pedido({ extracto: 'algo' })))
  assert.ok(r.length > 0 && hay(r, 'extracto'), JSON.stringify(r))
})

test('FB-08 · C3 · la evidencia es solo ruta y línea', () => {
  const casos = [
    pedido({ evidencia: [] }),
    pedido({ evidencia: [{ ruta: 'scripts/fabrica/uno.mjs' }] }),
    pedido({ evidencia: [{ ruta: 'scripts/fabrica/uno.mjs', linea: 3, extracto: 'texto' }] }),
  ]
  for (const p of casos) {
    const r = validarBuzon(buzon(p))
    assert.ok(hay(r, 'evidencia'), JSON.stringify(r))
  }
})

test('FB-08 · C4 · solo viaja lo de fábrica y de plataforma', () => {
  assert.deepEqual(validarBuzon(buzon(pedido({ alcance: 'factory' }))), [])
  assert.deepEqual(validarBuzon(buzon(pedido({ alcance: 'plataforma:cartero' }))), [])
  for (const alcance of ['proyecto', 'plataforma:']) {
    const r = validarBuzon(buzon(pedido({ alcance })))
    assert.ok(hay(r, 'alcance'), `${alcance}: ${JSON.stringify(r)}`)
  }
})

test('FB-08 · C5 · versión, tarea, resumen y raíz con forma fija', () => {
  assert.ok(validarBuzon(buzon(pedido({ version_fabrica: '1.0' }))).length > 0)
  assert.ok(validarBuzon(buzon(pedido({ tarea: 0 }))).length > 0)
  assert.ok(validarBuzon(buzon(pedido({ resumen: 'x'.repeat(201) }))).length > 0)
  assert.ok(validarBuzon({ ...buzon(pedido()), otra: 1 }).length > 0)
  // gemelos de presencia: el borde y la tarea con nombre de captura sí valen
  assert.deepEqual(validarBuzon(buzon(pedido({ resumen: 'x'.repeat(200) }))), [])
  assert.deepEqual(validarBuzon(buzon(pedido({ tarea: '2026-11-20-sesion-uno' }))), [])
})

test('FB-08 · C6 · el buzón solo agrega al final', () => {
  const A = pedido()
  const B = pedido({ firma: 'factory/otro-buzon' })
  const antes = texto(A)
  assert.deepEqual(revisarBuzon(antes, texto(A, B)), [])
  const malos = [texto(B), texto({ ...A, resumen: 'Otro resumen distinto' }), texto(B, A)]
  for (const despues of malos) {
    const r = revisarBuzon(antes, despues)
    assert.ok(hay(r, 'factory/ejemplo-buzon'), `${despues}: ${JSON.stringify(r)}`)
  }
})

test('FB-08 · C7 · un pedido por clave', () => {
  const A = pedido()
  const r1 = revisarBuzon(null, texto(A, pedido({ resumen: 'otro' })))
  assert.ok(hay(r1, 'factory/ejemplo-buzon'), JSON.stringify(r1))
  const r2 = revisarBuzon(texto(A), texto(A, pedido({ resumen: 'otro' })))
  assert.ok(hay(r2, 'factory/ejemplo-buzon'), JSON.stringify(r2))
  // gemelo: un buzón nuevo con firmas distintas está bien
  assert.deepEqual(revisarBuzon(undefined, texto(A, pedido({ firma: 'factory/otro-buzon' }))), [])
})

test('FB-08 · C12 · revisar sale 0, 1 o 2', () => {
  const dir = tmpLimpio('buzon-')
  const bueno = join(dir, 'bueno.json')
  const malo = join(dir, 'malo.json')
  const sinFirma = pedido()
  delete sinFirma.firma
  writeFileSync(bueno, texto(pedido()))
  writeFileSync(malo, texto(sinFirma))
  const a = principal(['revisar', '--buzon', bueno])
  assert.equal(a.codigo, 0, a.salida)
  const b = principal(['revisar', '--buzon', malo])
  assert.equal(b.codigo, 1)
  assert.ok(String(b.salida).includes('firma'), b.salida)
  const c = principal(['revisar', '--buzon', join(dir, 'no-existe.json')])
  assert.equal(c.codigo, 0)
  assert.ok(String(c.salida).includes('sin buzón'), c.salida)
  assert.equal(principal(['revisar', '--buzon', bueno, 'sobra']).codigo, 2)
  assert.equal(typeof BUZON, 'string')
})

// Vuelta 2 · la firma y el nombre de una clave son texto del proyecto: ningún mensaje los repite si traen una clave.
const FICHA = 'gh' + 'p_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8'
const sinFicha = (x) => !JSON.stringify(x).includes(FICHA)

test('FB-08 · C16 · la firma con forma de clave no sale en validarBuzon ni en revisarBuzon', () => {
  const sucio = pedido({ firma: FICHA })
  const v = validarBuzon(buzon(sucio))
  assert.ok(v.length > 0 && hay(v, 'firma'), JSON.stringify(v))
  assert.ok(sinFicha(v), 'validarBuzon repite la firma')
  const dos = revisarBuzon(null, texto(sucio, pedido({ firma: FICHA })))
  assert.ok(dos.length > 0 && sinFicha(dos), 'revisarBuzon repite la firma (nuevo)')
  const cambiado = revisarBuzon(texto(sucio), texto(pedido()))
  assert.ok(cambiado.length > 0 && sinFicha(cambiado), 'revisarBuzon repite la firma (antes)')
  const agregado = revisarBuzon(texto(pedido()), texto(pedido(), sucio))
  assert.ok(agregado.length > 0 && sinFicha(agregado), 'revisarBuzon repite la firma (agregado)')
  // gemelo de presencia: una firma válida sí se nombra
  assert.ok(hay(revisarBuzon(texto(pedido()), texto(pedido({ resumen: 'otro' }))), 'factory/ejemplo-buzon'))
})

test('FB-08 · C17 · un nombre de clave con forma de clave no sale en los mensajes', () => {
  const sucio = pedido({ [FICHA]: 'algo', evidencia: [{ ruta: 'scripts/fabrica/uno.mjs', linea: 3, [FICHA]: 'x' }] })
  const v = validarBuzon(buzon(sucio))
  assert.ok(hay(v, 'clave de más'), JSON.stringify(v))
  assert.ok(sinFicha(v), 'validarBuzon repite el nombre de la clave')
  const raiz = validarBuzon({ version: 1, pedidos: [], [FICHA]: 1 })
  assert.ok(raiz.length > 0 && sinFicha(raiz), 'la raíz repite el nombre de la clave')
  // gemelo de presencia: un nombre normal sí se cita
  assert.ok(hay(validarBuzon(buzon(pedido({ extracto: 'a' }))), 'extracto'))
})

test('FB-08 · C18 · revisar por la CLI no imprime la firma ni la clave con forma de clave', () => {
  const dir = tmpLimpio('buzon-ficha')
  const f = join(dir, 'buzon.json')
  writeFileSync(f, texto(pedido({ firma: FICHA, [FICHA]: 'x' })))
  const r = principal(['revisar', '--buzon', f])
  assert.equal(r.codigo, 1)
  assert.ok(sinFicha(r), String(r.salida))
})
