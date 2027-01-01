// Pruebas de scripts/fabrica/carril-actualizacion.mjs (FB-18 · DF-107) con el runner de Node, sin dependencias, sin
// red y con datos inventados: el manifiesto se arma aquí con `huella`; un repo git temporal y local cubre la línea de
// comandos.
//   node --test scripts/fabrica/carril-actualizacion.check.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { leerConfig } from './config.mjs'
import { huella, huellaParcial } from './manifiesto.mjs'
import { conSeccion, CUERPO_METODOLOGIA, MARCAS_CLAUDE } from './instalar.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const RESPONSABLE = leerConfig({ raiz: RAIZ }).config.proyecto.responsable
const NOMBRE = leerConfig({ raiz: RAIZ }).config.proyecto.nombre
const METODOLOGIA = '.fabrica/metodologia.md'
const METODOLOGIA_TXT = '# Metodología de ensayo\n'
const seccion = (base) => conSeccion(base, 'metodologia', CUERPO_METODOLOGIA, { comentario: () => MARCAS_CLAUDE })

// El módulo se importa dentro de cada caso: su falta rompe cada caso por su cuenta.
const modulo = () => import('./carril-actualizacion.mjs')

const UNO = 'scripts/fabrica/uno.mjs'
const TRES = 'scripts/fabrica/tres.mjs'
const CUATRO = 'scripts/fabrica/cuatro.mjs'
const VERSION = '.fabrica/VERSION'
const MANIFIESTO = '.fabrica/manifiesto.json'
const RESPUESTAS = '.fabrica/brain/respuestas.json'
const SETTINGS = '.claude/settings.json'
const MARCA = 'CONTENIDO-INVENTADO-QUE-NO-SE-COPIA'

const UNO_TXT = 'export const uno = 1\n'
const TRES_TXT = 'export const tres = 3\n'
const CUATRO_TXT = 'export const cuatro = 4\n'

const m = (ruta) => ({ estado: 'M', ruta, agregadas: 1, borradas: 1 })
const a = (ruta) => ({ estado: 'A', ruta, agregadas: 1, borradas: 0 })
const d = (ruta) => ({ estado: 'D', ruta, agregadas: 0, borradas: 1 })

/** Un manifiesto de head válido con la forma que exige `leerManifiesto`. */
const manifiestoTxt = ({ version = '1.1.0', archivos = {}, parciales = {}, deriva = {} } = {}) =>
  `${JSON.stringify({ _leeme: 'x', version, archivos, parciales, deriva }, null, 2)}\n`

/**
 * Un escenario: lo que hay en head (ruta → texto) y en la base. `textos(ruta)` → { antes, despues }.
 * `head` y `base` se pueden pisar por ruta.
 */
function escenario({ head = {}, base = {}, manifiesto } = {}) {
  const manifiestoHead = manifiesto ?? manifiestoTxt({ archivos: { [UNO]: huella(UNO_TXT), [TRES]: huella(TRES_TXT), [CUATRO]: huella(CUATRO_TXT) } })
  const enHead = { [UNO]: UNO_TXT, [TRES]: TRES_TXT, [CUATRO]: CUATRO_TXT, [VERSION]: '1.1.0\n', [MANIFIESTO]: manifiestoHead, [RESPUESTAS]: '{"respuestas":{}}\n', ...head }
  const enBase = { [UNO]: 'export const uno = 0\n', [VERSION]: '1.0.0\n', [MANIFIESTO]: manifiestoTxt({ version: '1.0.0' }), [RESPUESTAS]: '{}\n', ...base }
  const textos = (ruta) => ({ antes: enBase[ruta] ?? null, despues: enHead[ruta] ?? null })
  return { textos, enHead, enBase }
}

/** El diff de una versión que solo trae lo publicado. */
const diffBueno = () => [m(UNO), a(TRES), m(VERSION), m(MANIFIESTO), m(RESPUESTAS)]

test('C1 · una versión que solo trae lo publicado entra', async () => {
  const { evaluarActualizacion } = await modulo()
  const { textos } = escenario()
  assert.deepEqual(evaluarActualizacion(diffBueno(), { textos }), { ok: true, motivos: [], archivos: 5 })
  // el contenido de head con saltos CRLF tiene la misma huella
  const crlf = escenario({ head: { [UNO]: UNO_TXT.replace(/\n/g, '\r\n') } })
  assert.deepEqual(evaluarActualizacion(diffBueno(), { textos: crlf.textos }), { ok: true, motivos: [], archivos: 5 })
})

test('C2 · un archivo fuera del manifiesto no entra', async () => {
  const { evaluarActualizacion } = await modulo()
  const DERIVADO = 'scripts/fabrica/propio.mjs'
  const manifiesto = manifiestoTxt({
    archivos: { [UNO]: huella(UNO_TXT), [TRES]: huella(TRES_TXT) },
    deriva: { [DERIVADO]: 'es del proyecto' },
  })
  const rutas = ['factory.config.json', '.claude/skills/reglas-proyecto/SKILL.md', '.fabrica/desvios.json', 'lib/uno.ts', DERIVADO]
  const { textos } = escenario({ manifiesto, head: Object.fromEntries(rutas.map((r) => [r, `${MARCA}\n`])) })
  // gemelo de presencia: el mismo diff sin el archivo extra entra
  assert.equal(evaluarActualizacion(diffBueno(), { textos }).ok, true)
  for (const ruta of rutas) {
    const r = evaluarActualizacion([...diffBueno(), m(ruta)], { textos })
    assert.equal(r.ok, false, ruta)
    const motivo = r.motivos.find((x) => x.archivo === ruta)
    assert.ok(motivo, `${ruta}: ${JSON.stringify(r.motivos)}`)
    assert.ok(motivo.regla.includes('manifiesto'), motivo.regla)
  }
})

test('C3 · una huella que no calza no entra', async () => {
  const { evaluarActualizacion } = await modulo()
  const { textos } = escenario({ head: { [UNO]: `${UNO_TXT}// una línea de más ${MARCA}\n` } })
  const r = evaluarActualizacion(diffBueno(), { textos })
  assert.equal(r.ok, false)
  const motivo = r.motivos.find((x) => x.archivo === UNO)
  assert.ok(motivo, JSON.stringify(r.motivos))
  assert.ok(motivo.regla.includes('huella') && motivo.regla.includes('1.1.0'), motivo.regla)
  assert.ok(!motivo.regla.includes(MARCA), 'la regla no copia el contenido')
  // el otro archivo, que sí calza, no genera motivo
  assert.ok(!r.motivos.some((x) => x.archivo === TRES), JSON.stringify(r.motivos))
})

test('C4 · manifiesto o versión que no se entienden no entran', async () => {
  const { evaluarActualizacion } = await modulo()
  const buenos = { [UNO]: huella(UNO_TXT), [TRES]: huella(TRES_TXT) }
  const casos = [
    ['no es JSON', escenario({ manifiesto: 'esto no es json {' }), MANIFIESTO],
    ['huella con otra forma', escenario({ manifiesto: manifiestoTxt({ archivos: { ...buenos, [UNO]: 'abc' } }) }), MANIFIESTO],
    ['versión distinta de VERSION', escenario({ manifiesto: manifiestoTxt({ version: '1.2.0', archivos: buenos }) }), MANIFIESTO],
    ['VERSION ilegible', escenario({ head: { [VERSION]: 'uno\n' } }), VERSION],
  ]
  for (const [nombre, { textos }, archivo] of casos) {
    const r = evaluarActualizacion(diffBueno(), { textos })
    assert.equal(r.ok, false, nombre)
    assert.ok(r.motivos.some((x) => x.archivo === archivo), `${nombre}: ${JSON.stringify(r.motivos)}`)
  }
  // aunque el manifiesto o la versión no vengan en el diff, se leen de head y también frenan
  const sinVersionEnElDiff = escenario({ head: { [VERSION]: 'uno\n' } })
  assert.equal(evaluarActualizacion([m(UNO)], { textos: sinVersionEnElDiff.textos }).ok, false)
})

test('C5 · borrar o renombrar no entra solo', async () => {
  const { evaluarActualizacion } = await modulo()
  const { textos } = escenario()
  const casos = [
    [[d(UNO)], UNO],
    [[d(VERSION)], VERSION],
    [[{ estado: 'R100', ruta: CUATRO, rutaAnterior: UNO, agregadas: 0, borradas: 0 }], CUATRO],
  ]
  for (const [cambios, ruta] of casos) {
    const r = evaluarActualizacion(cambios, { textos })
    assert.equal(r.ok, false, ruta)
    assert.ok(r.motivos.some((x) => x.archivo === ruta), `${ruta}: ${JSON.stringify(r.motivos)}`)
  }
})

/** Un `settings.json` del proyecto con lo de la fábrica (env, hooks) y lo propio (permissions). */
const settings = ({ hooks = { Stop: [] }, permissions = { allow: ['x'] } } = {}) => `${JSON.stringify({ env: { A: '1' }, hooks, permissions })}\n`

test('C6 · el parcial entra solo con sus claves', async () => {
  const { evaluarActualizacion } = await modulo()
  const claves = ['env', 'hooks']
  const base = settings()
  const conParcial = (huellaParcialDe) => manifiestoTxt({
    archivos: { [UNO]: huella(UNO_TXT) },
    parciales: { [SETTINGS]: { claves, huella: huellaParcialDe } },
  })
  // (a) solo cambia `hooks` y la huella parcial calza
  const hooksNuevos = settings({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo nuevo' }] }] } })
  const ok = escenario({ head: { [SETTINGS]: hooksNuevos }, base: { [SETTINGS]: base }, manifiesto: conParcial(huellaParcial(hooksNuevos, claves)) })
  const ra = evaluarActualizacion([m(SETTINGS)], { textos: ok.textos })
  assert.equal(ra.ok, true, JSON.stringify(ra.motivos))
  assert.equal(ra.archivos, 1)
  // (b) cambia `hooks` (la huella calza) y además `permissions`: lo propio del proyecto no puede cambiar
  const conPermisos = settings({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo nuevo' }] }] }, permissions: { allow: ['x', 'otro'] } })
  const malo = escenario({ head: { [SETTINGS]: conPermisos }, base: { [SETTINGS]: base }, manifiesto: conParcial(huellaParcial(conPermisos, claves)) })
  const rb = evaluarActualizacion([m(SETTINGS)], { textos: malo.textos })
  assert.equal(rb.ok, false)
  assert.ok(rb.motivos.some((x) => x.archivo === SETTINGS), JSON.stringify(rb.motivos))
  // (c) cambia `hooks` y la huella parcial no calza
  const sinHuella = escenario({ head: { [SETTINGS]: hooksNuevos }, base: { [SETTINGS]: base }, manifiesto: conParcial(huellaParcial(base, claves)) })
  const rc = evaluarActualizacion([m(SETTINGS)], { textos: sinHuella.textos })
  assert.equal(rc.ok, false)
  assert.ok(rc.motivos.some((x) => x.archivo === SETTINGS), JSON.stringify(rc.motivos))
})

test('C7 · sin cambios o sin poder leer, falla cerrado', async () => {
  const { evaluarActualizacion } = await modulo()
  const { textos } = escenario()
  const lanza = () => { throw new Error(`no se pudo leer ${MARCA}`) }
  const casos = [
    evaluarActualizacion([], { textos }),
    evaluarActualizacion(diffBueno()),
    evaluarActualizacion(diffBueno(), { textos: lanza }),
  ]
  for (const r of casos) {
    assert.equal(r.ok, false)
    assert.ok(r.motivos.length >= 1, JSON.stringify(r))
  }
  // en todos los motivos de los casos malos la regla nombra al responsable y no copia contenido
  const malos = [
    ...casos,
    evaluarActualizacion([...diffBueno(), m('factory.config.json')], { textos: escenario({ head: { 'factory.config.json': `${MARCA}\n` } }).textos }),
    evaluarActualizacion(diffBueno(), { textos: escenario({ head: { [UNO]: `${UNO_TXT}${MARCA}\n` } }).textos }),
    evaluarActualizacion(diffBueno(), { textos: escenario({ manifiesto: 'no es json' }).textos }),
    evaluarActualizacion(diffBueno(), { textos: escenario({ head: { [VERSION]: 'uno\n' } }).textos }),
    evaluarActualizacion([d(UNO)], { textos }),
  ]
  for (const r of malos) {
    assert.equal(r.ok, false)
    for (const motivo of r.motivos) {
      assert.ok(motivo.regla.includes(RESPONSABLE), `no nombra a ${RESPONSABLE}: ${motivo.regla}`)
      assert.ok(!motivo.regla.includes(MARCA), 'la regla copia contenido de un archivo')
    }
  }
})

/** git en un repo temporal, sin firma ni configuración global. */
test('C9 · CLAUDE.md entra solo con la sección de la metodología tal como la deja el instalador (DF-112)', async () => {
  const { evaluarActualizacion } = await modulo()
  const conMetodologia = manifiestoTxt({ archivos: { [UNO]: huella(UNO_TXT), [METODOLOGIA]: huella(METODOLOGIA_TXT) } })
  const propio = '# CLAUDE.md — Mío\n\n## Cómo trabajar\n1. Lo mío.\n'
  // (a) existía: el texto del proyecto entero más la sección → entra
  let { textos } = escenario({ manifiesto: conMetodologia, head: { [METODOLOGIA]: METODOLOGIA_TXT, 'CLAUDE.md': seccion(propio) }, base: { 'CLAUDE.md': propio } })
  let r = evaluarActualizacion([m(UNO), a(METODOLOGIA), m('CLAUDE.md'), m(VERSION), m(MANIFIESTO), m(RESPUESTAS)], { textos })
  assert.equal(r.ok, true, JSON.stringify(r.motivos))
  // (a2) con CRLF en el proyecto, igual entra
  ;({ textos } = escenario({ manifiesto: conMetodologia, head: { [METODOLOGIA]: METODOLOGIA_TXT, 'CLAUDE.md': seccion(propio).replace(/\n/g, '\r\n') }, base: { 'CLAUDE.md': propio.replace(/\n/g, '\r\n') } }))
  r = evaluarActualizacion([m('CLAUDE.md'), m(VERSION), m(MANIFIESTO), m(RESPUESTAS)], { textos })
  assert.equal(r.ok, true, JSON.stringify(r.motivos))
  // (b) no existía: el título del proyecto y la sección → entra
  ;({ textos } = escenario({ manifiesto: conMetodologia, head: { [METODOLOGIA]: METODOLOGIA_TXT, 'CLAUDE.md': seccion(`# CLAUDE.md — ${NOMBRE}\n`) } }))
  r = evaluarActualizacion([a('CLAUDE.md'), m(VERSION), m(MANIFIESTO), m(RESPUESTAS)], { textos })
  assert.equal(r.ok, true, JSON.stringify(r.motivos))
  // (c) cambia algo más del archivo → no entra, y la regla lo dice sin copiar contenido
  ;({ textos } = escenario({ manifiesto: conMetodologia, head: { [METODOLOGIA]: METODOLOGIA_TXT, 'CLAUDE.md': seccion(propio).replace('Lo mío', 'Lo otro') }, base: { 'CLAUDE.md': propio } }))
  r = evaluarActualizacion([m('CLAUDE.md'), m(VERSION), m(MANIFIESTO), m(RESPUESTAS)], { textos })
  assert.equal(r.ok, false)
  assert.match(r.motivos[0].regla, /más que la sección de la metodología/)
  assert.ok(!r.motivos[0].regla.includes('Lo otro'))
  // (d) una versión que no trae la metodología no puede tocar CLAUDE.md
  ;({ textos } = escenario({ head: { 'CLAUDE.md': seccion(propio) }, base: { 'CLAUDE.md': propio } }))
  r = evaluarActualizacion([m('CLAUDE.md'), m(VERSION), m(MANIFIESTO), m(RESPUESTAS)], { textos })
  assert.equal(r.ok, false)
  assert.match(r.motivos[0].regla, /no trae \.fabrica\/metodologia\.md/)
})

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=prueba', '-c', 'user.email=prueba@example.com', '-c', 'commit.gpgsign=false', ...args],
  { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const escribirEn = (raiz, rel, texto) => {
  mkdirSync(dirname(join(raiz, rel)), { recursive: true })
  writeFileSync(join(raiz, rel), texto)
}

test('C8 · la línea de comandos lee el diff de git', async () => {
  const { principal } = await modulo()
  const raiz = tmpLimpio('carril-act-')
  git(raiz, 'init', '-q', '-b', 'base')
  escribirEn(raiz, MANIFIESTO, manifiestoTxt({ version: '1.0.0', archivos: { [UNO]: huella('export const uno = 0\n') } }))
  escribirEn(raiz, VERSION, '1.0.0\n')
  escribirEn(raiz, UNO, 'export const uno = 0\n')
  git(raiz, 'add', '-A')
  git(raiz, 'commit', '-q', '-m', 'base')
  const rama = (nombre, extra) => {
    git(raiz, 'checkout', '-q', '-b', nombre, 'base')
    escribirEn(raiz, UNO, UNO_TXT)
    escribirEn(raiz, MANIFIESTO, manifiestoTxt({ version: '1.1.0', archivos: { [UNO]: huella(UNO_TXT) } }))
    escribirEn(raiz, VERSION, '1.1.0\n')
    if (extra) escribirEn(raiz, extra, 'export const x = 1\n')
    git(raiz, 'add', '-A')
    git(raiz, 'commit', '-q', '-m', nombre)
  }
  rama('buena')
  rama('mala', 'lib/uno.ts')
  const buena = principal(['base', 'buena'], { cwd: raiz })
  assert.equal(buena.ok, true, JSON.stringify(buena.motivos))
  assert.equal(buena.archivos, 3)
  const mala = principal(['base', 'mala'], { cwd: raiz })
  assert.equal(mala.ok, false)
  assert.ok(mala.motivos.some((x) => x.archivo === 'lib/uno.ts'), JSON.stringify(mala.motivos))
  assert.throws(() => principal(['origin/dev', 'HEAD;rm'], { cwd: raiz }), /no válidos/)
  assert.throws(() => principal(['solo'], { cwd: raiz }), /uso/)
})
