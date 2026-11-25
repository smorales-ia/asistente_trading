// Pruebas de `rutas.fuente` en scripts/fabrica/config.mjs (versión 1.1.0). Runner de Node, sin dependencias:
//   node --test scripts/fabrica/config-fuente.check.mjs
// La clave es opcional: solo la declara el repo de la fábrica (carpeta de la fuente, aparte de la copia que corre).
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { ARCHIVO, CLAVE_FUENTE, leerConfig, POR_DEFECTO, principal, validar } from './config.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const conFuente = (v) => ({ version: 1, rutas: { [CLAVE_FUENTE]: v } })

/** Corre la línea de comandos de config.mjs sobre una carpeta con esa config: { codigo, salida, error }. */
function cli(argv, cruda) {
  const raiz = tmpLimpio('config-fuente-')
  mkdirSync(raiz, { recursive: true })
  if (cruda !== undefined) writeFileSync(join(raiz, ARCHIVO), `${JSON.stringify(cruda, null, 2)}\n`)
  let salida = ''
  let error = ''
  const codigo = principal([...argv, '--raiz', raiz], { escribir: (t) => { salida += t }, error: (t) => { error += t } })
  return { codigo, salida, error }
}

test('rutas.fuente · no está en los valores por defecto: sin la clave, la config es la de siempre', () => {
  assert.equal(Object.hasOwn(POR_DEFECTO.rutas, CLAVE_FUENTE), false)
  assert.deepEqual(validar({ version: 1 }), [])
  const r = cli(['ver', '--clave', 'rutas.fuente'], { version: 1 })
  assert.equal(r.codigo, 1)
  assert.match(r.error, /no existe la clave «rutas\.fuente»/)
})

test('rutas.fuente · acepta una ruta relativa y `ver --clave rutas.fuente` la devuelve', () => {
  for (const v of ['fuente', 'fuente/', 'producto/fuente']) {
    assert.deepEqual(validar(conFuente(v)), [], v)
    const r = cli(['ver', '--clave', 'rutas.fuente'], conFuente(v))
    assert.equal(r.codigo, 0, r.error)
    assert.equal(r.salida, `${v}\n`)
  }
  assert.equal(cli(['validar'], conFuente('fuente')).codigo, 0)
})

test('rutas.fuente · se suma a las demás rutas sin borrarlas', () => {
  const raiz = tmpLimpio('config-fuente-')
  writeFileSync(join(raiz, ARCHIVO), `${JSON.stringify(conFuente('fuente'))}\n`)
  const { config } = leerConfig({ raiz })
  assert.equal(config.rutas.fuente, 'fuente')
  for (const k of Object.keys(POR_DEFECTO.rutas)) assert.deepEqual(config.rutas[k], POR_DEFECTO.rutas[k], k)
})

test('rutas.fuente · rechaza lo que no es una ruta relativa sin «..»', () => {
  const malas = ['', '   ', '../fuera', 'a/../b', '..', '/absoluta', './fuente', 'a//b', 'C:/fuente', 'a\\b', ' fuente', 'fuente/.']
  for (const v of malas) {
    const e = validar(conFuente(v))
    assert.ok(e.length === 1 && e[0].startsWith('rutas.fuente:'), `${JSON.stringify(v)} → ${JSON.stringify(e)}`)
  }
  for (const v of [3, null, true, ['fuente'], { a: 'b' }]) {
    const e = validar(conFuente(v))
    assert.ok(e.length === 1 && /rutas\.fuente: se esperaba string/.test(e[0]), `${JSON.stringify(v)} → ${JSON.stringify(e)}`)
  }
  const r = cli(['validar'], conFuente('../fuera'))
  assert.equal(r.codigo, 1)
  assert.match(r.error, /rutas\.fuente/)
})

test('rutas.fuente · solo dentro de `rutas`: en otra parte sigue siendo una clave desconocida', () => {
  assert.deepEqual(validar({ version: 1, fuente: 'fuente' }), ['fuente: clave desconocida'])
  assert.deepEqual(validar({ version: 1, repo: { fuente: 'fuente' } }), ['repo.fuente: clave desconocida'])
})
