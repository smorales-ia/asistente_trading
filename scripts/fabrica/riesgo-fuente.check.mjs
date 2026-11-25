// Pruebas de las filas de la fuente de la fábrica en scripts/fabrica/riesgo.mjs (versión 1.1.0). Runner de Node, sin
// dependencias ni git:
//   node --test scripts/fabrica/riesgo-fuente.check.mjs
// En el repo de la fábrica el producto vive en la carpeta `rutas.fuente` de la config («fuente» si no está) y no tiene
// candado: un cambio ahí que toca el núcleo de la llave, los hooks, `.github/` o la tabla de riesgo es «alto» siempre.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { NUCLEO } from '../../.claude/hooks/llave.mjs'
import { configFactory } from './config.mjs'
import { evaluar, FILAS_FUENTE, FUENTE, reglaDeRuta } from './riesgo.mjs'

// Sin reglas del proyecto ni herramientas: la prueba no depende de la config del repo donde corre.
const SIN_PROYECTO = { reglasProyecto: [], herramientas: [] }
const regla = (ruta) => reglaDeRuta(ruta, SIN_PROYECTO)
const m = (ruta, extra = {}) => ({ estado: 'M', ruta, agregadas: 1, borradas: 0, ...extra })
/** Una ruta de ejemplo que calza con un patrón de NUCLEO («**» y «*» → nombres inventados). */
const ejemploDe = (patron) => patron.replace(/\*\*/g, 'sub/x.mjs').replace(/\*/g, 'x')

test('fuente · la carpeta sale de rutas.fuente, y es «fuente» si la config no la trae', () => {
  const declarada = configFactory().rutas.fuente
  assert.equal(FUENTE, declarada ? declarada.replace(/\/+$/, '') : 'fuente')
  assert.ok(FUENTE && !FUENTE.startsWith('/') && !FUENTE.endsWith('/'), FUENTE)
})

test('fuente · tocar el núcleo de la llave dentro de la fuente es alto, con su motivo', () => {
  for (const patron of NUCLEO) {
    const ruta = `${FUENTE}/${ejemploDe(patron)}`
    const r = regla(ruta)
    assert.equal(r?.nivel, 'alto', ruta)
    assert.match(r.regla, /fuente de la fábrica/, ruta)
  }
  const e = evaluar([m(`${FUENTE}/.claude/settings.json`), m(`${FUENTE}/scripts/fabrica/llave.check.mjs`)], SIN_PROYECTO)
  assert.equal(e.nivel, 'alto')
  assert.equal(e.auto_merge, false)
  assert.ok(e.motivos.every((x) => /fuente de la fábrica/.test(x.regla)), JSON.stringify(e.motivos))
})

test('fuente · hooks, .github y la tabla de riesgo de la fuente son altos, cada uno con su motivo', () => {
  const casos = {
    [`${FUENTE}/.claude/hooks/guardia-comandos.mjs`]: /núcleo de la llave/,
    [`${FUENTE}/.claude/hooks/sub/otro.check.mjs`]: /núcleo de la llave/,
    [`${FUENTE}/.github/workflows/gate.yml`]: /núcleo de la llave/,
    [`${FUENTE}/.github/workflows/fabrica-actualizar.yml`]: /CI, workflows y acciones/,
    [`${FUENTE}/.github/actions/actualizar/action.yml`]: /CI, workflows y acciones/,
    [`${FUENTE}/scripts/fabrica/riesgo.mjs`]: /tabla de riesgo/,
  }
  for (const [ruta, motivo] of Object.entries(casos)) {
    const r = regla(ruta)
    assert.equal(r?.nivel, 'alto', ruta)
    assert.match(r.regla, motivo, ruta)
  }
})

test('fuente · un renombre que saca un archivo de .github de la fuente también es alto', () => {
  const e = evaluar([{ estado: 'R100', rutaAnterior: `${FUENTE}/.github/workflows/gate.yml`, ruta: 'otra/gate.yml', agregadas: 0, borradas: 0 }], SIN_PROYECTO)
  assert.equal(e.nivel, 'alto')
  assert.ok(e.motivos.some((x) => x.archivo === `${FUENTE}/.github/workflows/gate.yml` && /fuente de la fábrica/.test(x.regla)), JSON.stringify(e.motivos))
})

test('fuente · lo demás de la fuente no sube por estas filas, y una ruta parecida fuera de ella tampoco', () => {
  for (const ruta of [`${FUENTE}/scripts/fabrica/estado.mjs`, `${FUENTE}/scripts/fabrica/riesgo.check.mjs`, `${FUENTE}/.fabrica/brain/reglas.md`,
    `otra/${FUENTE}/.github/workflows/gate.yml`, `${FUENTE}x/.claude/hooks/candado.mjs`]) {
    const r = regla(ruta)
    assert.ok(!r || !/fuente de la fábrica/.test(r.regla), `${ruta}: ${r?.regla}`)
  }
})

test('fuente · las filas de la fuente son todas «alto», sin patrones repetidos, y cubren todo NUCLEO', () => {
  assert.ok(FILAS_FUENTE.every(([nivel]) => nivel === 'alto'))
  const patrones = FILAS_FUENTE.map(([, p]) => p)
  assert.equal(new Set(patrones).size, patrones.length)
  for (const p of NUCLEO) assert.ok(patrones.includes(`${FUENTE}/${p}`), p)
  for (const p of ['.claude/hooks/**', '.github/**', 'scripts/fabrica/riesgo.mjs']) assert.ok(patrones.includes(`${FUENTE}/${p}`), p)
})
