// Pruebas de FB-03 (sin rastros del origen). Runner de Node, sin dependencias, sin red, datos inventados:
//   node --test scripts/fabrica/sin-rastros.check.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { configFactory, esOrigenDeLosValores, validar } from './config.mjs'
import { principal } from './recolector-sentry.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const leerRepo = (r) => readFileSync(join(RAIZ, r), 'utf8')
// La lista de red de hoy es la del origen de la factory: en otro proyecto la config trae la suya. Desde la 1.1.0 la
// fábrica tiene su propio repo y su propia lista: el origen es el repo del que salieron los valores por defecto.
const EN_ORIGEN = esOrigenDeLosValores(configFactory())
const SOLO_ORIGEN = EN_ORIGEN ? {} : { skip: 'fuera del origen de la factory: la lista de red es la del proyecto, no la de hoy' }
const node = (args, cwd = RAIZ) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' })

/** Pasos de un workflow: cada «      - …» (seis espacios) abre uno. */
function pasos(texto) {
  const lineas = texto.split(/\r?\n/)
  const salida = []
  for (const l of lineas) {
    if (/^ {6}- /.test(l)) salida.push([l])
    else if (salida.length) salida[salida.length - 1].push(l)
  }
  return salida.map((ls) => ls.join('\n'))
}

const RED_DE_HOY = [
  'api.anthropic.com:443', 'github.com:443', 'api.github.com:443', 'codeload.github.com:443', 'uploads.github.com:443',
  '*.githubusercontent.com:443', '*.actions.githubusercontent.com:443', 'registry.npmjs.org:443', 'nodejs.org:443',
  'api.doppler.com:443', 'cli.doppler.com:443', 'api.airtable.com:443', 'dl.airtable.com:443',
  '*.airtableusercontent.com:443', 'hook.eu1.make.com:443', 'eu1.make.com:443', 'api.clerk.com:443',
  '*.clerk.accounts.dev:443', 'img.clerk.com:443', 'api.carbone.io:443', '*.dropbox.com:443',
  '*.dropboxusercontent.com:443', '*.dropboxapi.com:443', 'fonts.googleapis.com:443', 'fonts.gstatic.com:443',
  '*.up.railway.app:443',
]

test('C1 · recolector.yml toma organización y proyecto solo de variables del repo', () => {
  const paso = pasos(leerRepo('.github/workflows/recolector.yml')).find((p) => p.includes('Recolectar errores de Sentry'))
  assert.ok(paso, 'existe el paso «Recolectar errores de Sentry»')
  const valorDe = (clave) => {
    const m = new RegExp(`^\\s*${clave}:\\s*(.*?)\\s*$`, 'm').exec(paso)
    assert.ok(m, `${clave} está en el env del paso`)
    return m[1].replace(/\s+#.*$/, '')
  }
  assert.equal(valorDe('SENTRY_ORG'), '${{ vars.SENTRY_ORG }}')
  assert.equal(valorDe('SENTRY_PROJECT'), '${{ vars.SENTRY_PROJECT }}')
})

test('C3 · sin variables de organización y proyecto no llama a ninguna API', async () => {
  let llamadas = 0
  const fetchFn = async () => { llamadas++; throw new Error('no debía llamarse') }
  const env = { SENTRY_AUTH_TOKEN: 'token-de-prueba', GITHUB_TOKEN: 'gh-de-prueba', GITHUB_REPOSITORY: 'dueno-prueba/repo-prueba' }
  const r = await principal({ fetchFn, env, ahora: new Date('2026-10-30T15:00:00Z') })
  assert.ok(r.errores.includes('SENTRY_ORG o SENTRY_PROJECT vacío o con caracteres no válidos'), JSON.stringify(r.errores))
  assert.deepEqual(r.creados, [])
  assert.equal(llamadas, 0)
})

test('C6 · config.mjs acepta rutas.pantallas y rechaza una lista vacía', () => {
  assert.deepEqual(validar({ rutas: { pantallas: ['src/ui/**'] } }), [])
  const vacia = validar({ rutas: { pantallas: [] } })
  assert.ok(vacia.length > 0 && vacia.some((e) => e.includes('rutas.pantallas')), JSON.stringify(vacia))
  const r = node(['scripts/fabrica/config.mjs', 'ver', '--clave', 'rutas.pantallas'])
  assert.equal(r.status, 0, r.stderr)
  const lista = JSON.parse(r.stdout)
  assert.ok(Array.isArray(lista) && lista.length > 0)
})

test('C7 · la lista de red por defecto es la de hoy, entrada por entrada', SOLO_ORIGEN, () => {
  assert.equal(RED_DE_HOY.length, 26)
  const r = node(['scripts/fabrica/config.mjs', 'ver', '--clave', 'motores.red_respaldo'])
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), RED_DE_HOY)
})

test('C8 · una entrada de red sin la forma host:puerto es error', () => {
  const con = (v) => validar({ motores: { red_respaldo: [v] } })
  assert.deepEqual(con('*.ejemplo.com:443'), [])
  for (const malo of ['api.ejemplo.com:443 otro.ejemplo.com:443', 'api.ejemplo.com']) {
    const e = con(malo)
    assert.ok(e.some((x) => x.includes('motores.red_respaldo[0]')), `${malo}: ${JSON.stringify(e)}`)
  }
})

test('C9 · harden-runner toma su lista de un paso que la lee de la config', () => {
  const texto = leerRepo('.github/workflows/fabrica-motor.yml')
  assert.ok(!texto.includes(':443'), 'ninguna entrada de red escrita en el workflow')
  const lista = pasos(texto)
  const iHarden = lista.findIndex((p) => p.includes('step-security/harden-runner'))
  assert.ok(iHarden >= 0, 'existe el paso harden-runner')
  const m = /allowed-endpoints:\s*(?:[>|][-+]?\s*)?(\$\{\{\s*steps\.([\w-]+)\.[^}]*\}\})/.exec(lista[iHarden])
  assert.ok(m, 'allowed-endpoints es una expresión ${{ steps.… }}')
  const previo = lista.slice(0, iHarden).find((p) => new RegExp(`^\\s*(?:- )?id:\\s*${m[2]}\\s*$`, 'm').test(p))
  assert.ok(previo, `un paso anterior a harden-runner tiene id ${m[2]}`)
  assert.ok(previo.includes('config.mjs ver --clave motores.red_respaldo'), 'ese paso lee la lista de la config')
})

test('C10 · antes de harden-runner no corre nada con secretos ni dependencias', () => {
  const lista = pasos(leerRepo('.github/workflows/fabrica-motor.yml'))
  const iHarden = lista.findIndex((p) => p.includes('step-security/harden-runner'))
  assert.ok(iHarden > 0, 'hay pasos antes de harden-runner (el que lee la lista de la config)')
  for (const p of lista.slice(0, iHarden))
    for (const prohibido of ['secrets.', 'pnpm', 'npm install', 'claude'])
      assert.ok(!p.toLowerCase().includes(prohibido), `paso previo con «${prohibido}»: ${p.split('\n')[0]}`)
  for (const l of lista.join('\n').split('\n')) {
    const m = /^\s*(?:- )?uses:\s*(\S+)/.exec(l)
    if (m && !m[1].startsWith('./')) assert.match(m[1], /@[0-9a-f]{40}$/, `uses sin SHA: ${m[1]}`)
  }
})

test('C12 · el mapa de la config no se revisa como vivo', () => {
  const raiz = tmpLimpio('sin-rastros-brain-')
  mkdirSync(join(raiz, 'docs', 'brain'), { recursive: true })
  writeFileSync(join(raiz, 'factory.config.json'), JSON.stringify({ version: 1, rutas: { spec_mapa: 'docs/brain/mapa-de-prueba.md' } }))
  const linea = 'Ver `docs/brain/falta-esto.md`\n'
  writeFileSync(join(raiz, 'docs', 'brain', 'mapa-de-prueba.md'), linea)
  writeFileSync(join(raiz, 'docs', 'brain', 'otro.md'), linea)
  const r = node(['scripts/brain/verificar-brain.mjs', '--repo', raiz, '--json'])
  const salida = JSON.parse(r.stdout)
  const de = (lista, archivo) => lista.filter((h) => h.archivo === archivo)
  assert.ok(de(salida.errores, 'docs/brain/otro.md').some((h) => h.regla === 'ruta'), 'otro.md sí se revisa')
  assert.deepEqual(de(salida.errores, 'docs/brain/mapa-de-prueba.md'), [])
  assert.deepEqual(de(salida.avisos, 'docs/brain/mapa-de-prueba.md'), [])
})

test('C13 · spec-mapa --refs no revisa archivos de prueba', () => {
  const raiz = tmpLimpio('sin-rastros-mapa-')
  for (const d of ['docs/_md', 'scripts/fabrica', 'lib']) mkdirSync(join(raiz, d), { recursive: true })
  writeFileSync(join(raiz, 'factory.config.json'), JSON.stringify({ version: 1, rutas: { spec: 'docs/_md/Prueba_Especificacion_v*.md' } }))
  writeFileSync(join(raiz, 'docs', '_md', 'Prueba_Especificacion_v1_0_0.md'), '**v1.0.0**\n\n## 1. Alcance\n\nTexto.\n')
  writeFileSync(join(raiz, 'scripts', 'fabrica', 'a.check.mjs'), '// Spec §99\n')
  writeFileSync(join(raiz, 'lib', 'b.test.ts'), '// Spec §99\n')
  const correr = () => node(['scripts/brain/spec-mapa.mjs', '--refs', '--root', raiz])
  const lineas = (r) => r.stdout.split('\n')
  let r = correr()
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.ok(!lineas(r).some((l) => l.startsWith('ERROR  scripts/fabrica/a.check.mjs') || l.startsWith('ERROR  lib/b.test.ts')), r.stdout)
  // gemelo de presencia: un archivo que no es de prueba con la misma línea sí falla
  writeFileSync(join(raiz, 'scripts', 'fabrica', 'a.mjs'), '// Spec §99\n')
  r = correr()
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.ok(lineas(r).some((l) => l.startsWith('ERROR  scripts/fabrica/a.mjs:1')), r.stdout)
})
