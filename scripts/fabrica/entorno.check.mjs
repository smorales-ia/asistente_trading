// F1 · DF-068: las pruebas de la factory dan lo mismo en el PC, en la nube y en el motor de respaldo. Runner de
// Node, sin dependencias; corre en test:hooks.
//
// Causa raíz de F1 (#263, antes #280 y #281): `test:hooks` corre con el entorno de quien lo lanza, y algunas pruebas
// leían de él variables que cambian según dónde corre la factory (CLAUDE_CODE_REMOTE en la nube; FABRICA_SESION,
// FABRICA_MOTOR y FABRICA_SIN_HUMANO en el motor de respaldo de GitHub Actions, DF-060). En el PC pasaban y en la
// nube salían rojas: el aprobador veía un gate rojo en un archivo que la tarea no tocaba y bloqueaba un pedido sano.
// Se arregló `sin-humano.check.mjs` (92510f2), pero quedaba otra igual (estado.check.mjs · AM5 con FABRICA_SESION).
//
// Esta prueba corre, en un proceso aparte por entorno, cada `*.check.mjs` de la factory que lee el entorno y exige
// que pase en los tres. Una prueba nueva que dependa del entorno sale roja aquí, en el PR que la trae, y no semanas
// después en la tarea de otro.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const AQUI = fileURLToPath(import.meta.url)
const RAIZ = join(dirname(AQUI), '..', '..')
const CARPETAS = ['.claude/hooks', 'scripts/fabrica']

/** Variables que cambian según dónde corre la factory. */
export const VARIABLES = ['CLAUDE_CODE_REMOTE', 'CLAUDE_CODE_REMOTE_SESSION_ID', 'FABRICA_SIN_HUMANO', 'FABRICA_SESION',
  'FABRICA_MOTOR', 'GITHUB_ACTIONS']

/** Los tres lugares donde corre `test:hooks`. */
export const ENTORNOS = {
  pc: {},
  nube: { CLAUDE_CODE_REMOTE: 'true', CLAUDE_CODE_REMOTE_SESSION_ID: 'cse_prueba_entorno' },
  respaldo: { FABRICA_SIN_HUMANO: '1', FABRICA_MOTOR: 'respaldo', FABRICA_SESION: 'gha_1_1', GITHUB_ACTIONS: 'true' },
}

// El conjunto se elige por el NOMBRE de una variable de VARIABLES, no por un `process.env` a secas (DF-144).
// Lo que se pierde, dicho sin adorno: un `*.check.mjs` que dependa del entorno sin nombrar ninguna variable de
// VARIABLES deja de correr en los tres entornos simulados (sigue corriendo una vez, en el entorno real de quien
// lanza `test:hooks`). La mitigación es que VARIABLES es la lista única de lo que varía entre el PC, la nube y el
// respaldo: cuando aparezca una variable nueva se agrega ahí y todo lo que la nombre vuelve a quedar cubierto.
// Por qué se acotó: con `process.env` a secas entraban `instalar-nuevo`, `proyecto-minimo`, `ciclo-instalacion`,
// `vuelta-fabrica` y `relanzador`, que levantan proyectos de prueba completos y apenas le pasan el entorno a un hijo.
// El conjunto baja de 25 archivos a 14. Medido el 18-dic-2026: acotado, el archivo entero con sus tres pasadas corre
// en 280 s en el PC del responsable (una sola pasada del conjunto viejo pasaba de 10 min); en CI los tres pases
// costaban 14,8 de los 20,3 minutos de `test:hooks`.
const LEE_ENTORNO = new RegExp(VARIABLES.join('|'))

/** Pruebas de la factory que nombran una variable del entorno que cambia según dónde corre, sin esta misma. */
export function pruebasSensibles(raiz = RAIZ) {
  return CARPETAS.flatMap((c) => readdirSync(join(raiz, c)).filter((f) => f.endsWith('.check.mjs')).map((f) => join(raiz, c, f)))
    .filter((f) => basename(f) !== basename(AQUI) && LEE_ENTORNO.test(readFileSync(f, 'utf8')))
}

/** El entorno del proceso sin las variables de la factory, más las del lugar pedido. */
export function entornoDe(nombre, base = process.env) {
  const env = { ...base }
  for (const v of [...VARIABLES, 'NODE_TEST_CONTEXT']) delete env[v] // NODE_TEST_CONTEXT: sin esto el hijo no corre sus pruebas
  return { ...env, ...ENTORNOS[nombre] }
}

test('F1: la lista de pruebas sensibles al entorno incluye las que causaron la falla', () => {
  const rel = pruebasSensibles().map((f) => relative(RAIZ, f).replaceAll('\\', '/'))
  assert.ok(rel.includes('.claude/hooks/sin-humano.check.mjs'))
  assert.ok(rel.includes('scripts/fabrica/estado.check.mjs'))
  assert.ok(!rel.includes('scripts/fabrica/entorno.check.mjs'))
})

test('F1: entornoDe limpia las variables de la factory antes de poner las del lugar', () => {
  const base = { PATH: '/bin', CLAUDE_CODE_REMOTE: 'true', FABRICA_SESION: 'gha_9_9' }
  assert.deepEqual(entornoDe('pc', base), { PATH: '/bin' })
  assert.equal(entornoDe('respaldo', base).FABRICA_SESION, 'gha_1_1')
  assert.equal(entornoDe('respaldo', base).CLAUDE_CODE_REMOTE, undefined)
  assert.equal(entornoDe('nube', base).CLAUDE_CODE_REMOTE, 'true')
})

for (const nombre of Object.keys(ENTORNOS)) {
  test(`F1: las pruebas de la factory que leen el entorno pasan en «${nombre}»`, () => {
    const archivos = pruebasSensibles()
    const r = spawnSync(process.execPath, ['--test', ...archivos], { cwd: RAIZ, env: entornoDe(nombre), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    const fallas = (r.stdout ?? '').split(/\r?\n/).filter((l) => /^\s*not ok /.test(l))
    assert.equal(r.status, 0, `en «${nombre}» fallan:\n${fallas.join('\n') || r.stderr}`)
  })
}
