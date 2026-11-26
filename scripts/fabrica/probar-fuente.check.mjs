// Pruebas de scripts/fabrica/probar-fuente.mjs (versión 1.1.0). Runner de Node, sin dependencias ni red:
//   node --test scripts/fabrica/probar-fuente.check.mjs
// Solo las partes rápidas: de dónde sale la fuente, qué fichas elige, qué pruebas junta, cómo lee el TAP y los errores
// que cortan antes de instalar. La corrida entera (instalar y correr todas las pruebas de un proyecto) es el paso
// `fuente:probar` del gate del repo de la fábrica; aquí no se anida.
import assert from 'node:assert/strict'
import { mkdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { ARCHIVO } from './config.mjs'
import { CARPETAS_PRUEBAS, carpetaFuente, cifra, elegirFichas, principal, probar, pruebasDe } from './probar-fuente.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const escribir = (raiz, rel, texto) => {
  const ruta = join(raiz, ...rel.split('/'))
  mkdirSync(join(ruta, '..'), { recursive: true })
  writeFileSync(ruta, texto)
}
const config = (rutas) => `${JSON.stringify({ version: 1, ...(rutas ? { rutas } : {}) }, null, 2)}\n`
/** Un repo de juguete con la config dada y, si `fuente`, una carpeta de fuente con su manifiesto. */
function repo({ rutas, fuente } = {}) {
  const raiz = tmpLimpio('probar-fuente-')
  escribir(raiz, ARCHIVO, config(rutas))
  if (fuente) escribir(raiz, `${fuente}/.fabrica/manifiesto.json`, '{}\n')
  return raiz
}

test('carpetaFuente · sale de rutas.fuente (con o sin barra final) y exige el manifiesto de la fuente', () => {
  for (const rel of ['fuente', 'fuente/']) {
    const raiz = repo({ rutas: { fuente: rel }, fuente: 'fuente' })
    const r = carpetaFuente(raiz)
    assert.equal(r.rel, rel)
    assert.match(r.desde.replace(/\\/g, '/'), /\/fuente$/)
  }
  assert.throws(() => carpetaFuente(repo({ rutas: { fuente: 'fuente' } })), /no trae \.fabrica\/manifiesto\.json/)
  assert.throws(() => carpetaFuente(repo()), /no declara rutas\.fuente/)
})

test('carpetaFuente · una fuente que es un enlace simbólico se usa por su ruta real', (t) => {
  const real = tmpLimpio('probar-fuente-real-')
  escribir(real, '.fabrica/manifiesto.json', '{}\n')
  const raiz = repo({ rutas: { fuente: 'enlace' } })
  try { symlinkSync(real, join(raiz, 'enlace'), 'dir') } catch { t.skip('no aplica · el sistema no deja crear enlaces simbólicos'); return }
  assert.equal(carpetaFuente(raiz).desde, realpathSync(real))
})

test('probar · sin rutas.fuente, con config inválida o sin manifiesto en la fuente sale 1 sin instalar nada', () => {
  const casos = [
    [repo(), /no declara rutas\.fuente/],
    [repo({ rutas: { fuente: '../fuera' } }), /rutas\.fuente/],
    [repo({ rutas: { fuente: 'fuente' } }), /no trae \.fabrica\/manifiesto\.json/],
  ]
  for (const [raiz, motivo] of casos) {
    const r = probar({ raiz })
    assert.equal(r.codigo, 1, r.salida)
    assert.match(r.salida, motivo)
    assert.doesNotMatch(r.salida, /instalar: ok/)
  }
})

test('elegirFichas · la primera ficha y otra con una skill distinta; sin fichas, error', () => {
  const desde = tmpLimpio('probar-fuente-fichas-')
  escribir(desde, 'plataformas/b-dos/ficha.json', JSON.stringify({ skill: 'plataforma-datos' }))
  escribir(desde, 'plataformas/a-uno/ficha.json', JSON.stringify({ skill: 'plataforma-datos' }))
  escribir(desde, 'plataformas/c-tres/ficha.json', JSON.stringify({ skill: 'stack-app' }))
  mkdirSync(join(desde, 'plataformas', 'sin-ficha'), { recursive: true })
  assert.deepEqual(elegirFichas(desde), ['a-uno', 'c-tres'])
  const una = tmpLimpio('probar-fuente-fichas-')
  escribir(una, 'plataformas/sola/ficha.json', JSON.stringify({ skill: 'stack-app' }))
  assert.deepEqual(elegirFichas(una), ['sola'])
  assert.throws(() => elegirFichas(tmpLimpio('probar-fuente-fichas-')), /ninguna ficha/)
})

test('pruebasDe · junta los *.check.mjs de las carpetas de pruebas, ordenados, y nada más', () => {
  assert.deepEqual(CARPETAS_PRUEBAS, ['.claude/hooks', 'scripts/fabrica'])
  const raiz = tmpLimpio('probar-fuente-pruebas-')
  for (const rel of ['.claude/hooks/b.check.mjs', '.claude/hooks/a.check.mjs', '.claude/hooks/a.mjs', 'scripts/fabrica/z.check.mjs',
    'scripts/brain/fuera.check.mjs', 'scripts/fabrica/sub/fuera.check.mjs']) escribir(raiz, rel, '\n')
  assert.deepEqual(pruebasDe(raiz), ['.claude/hooks/a.check.mjs', '.claude/hooks/b.check.mjs', 'scripts/fabrica/z.check.mjs'])
  assert.deepEqual(pruebasDe(tmpLimpio('probar-fuente-vacio-')), [])
})

test('cifra · lee las cifras del resumen TAP', () => {
  const tap = 'ok 1 - a\n# tests 12\n# pass 10\n# fail 1\n# skipped 1\n'
  assert.equal(cifra(tap, 'pass'), 10)
  assert.equal(cifra(tap, 'fail'), 1)
  assert.equal(cifra(tap, 'skipped'), 1)
  assert.equal(cifra(tap, 'todo'), null)
  assert.equal(cifra('# subtest: # pass 3', 'pass'), null)
})

test('línea de comandos · una opción desconocida o sin valor sale 1 con el uso', () => {
  for (const argv of [['--otra'], ['--raiz']]) {
    let error = ''
    const codigo = principal(argv, { escribir: () => {}, error: (t) => { error += t } })
    assert.equal(codigo, 1)
    assert.match(error, /Uso: probar-fuente\.mjs/)
  }
})
