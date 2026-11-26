// Pruebas de scripts/fabrica/base-vigente.mjs (F12 · DF-066) con el runner de Node (sin dependencias). Corre en
// test:hooks. El caso real: la v2 del correo al tasador se armó desde una copia sin el logo (#265, 6-nov-2026).
// Cada prueba con git usa un repo temporal: nunca toca el repo ni .fabrica/.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

import {
  borradosFueraDeAlcance, elementos, esPlantilla, hermanas, lineasPerdidas, PLANTILLAS, principal, revisar, versionDe, vigenteDe,
} from './base-vigente.mjs'
import { verificar } from './alcance.mjs'
import { configFactory } from './config.mjs'
import { crearGit } from './frenos.mjs'
import { elegirGit } from './riesgo.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const GIT = elegirGit()
const sinGit = { skip: spawnSync(GIT, ['--version'], { stdio: 'ignore' }).error ? 'sin git' : false }
const INT = configFactory().repo.rama_integracion
const ID = ['-c', 'user.name=prueba', '-c', 'user.email=prueba@ejemplo.invalid', '-c', 'core.autocrlf=false']
// FB-02 · C3: la carpeta de las plantillas sale de `rutas.plantillas_produccion` de la config del repo donde corre (la
// primera de la forma «<carpeta>/**»), no de la del origen; los archivos son de juguete, en un repo temporal.
const CARPETA = PLANTILLAS.find((p) => /^[^*?]+\/\*\*$/.test(p))
const DIR = CARPETA ? CARPETA.slice(0, -3) : null
const conCarpeta = CARPETA ? {} : { skip: 'rutas.plantillas_produccion no trae ningún patrón «<carpeta>/**» donde armar la plantilla de juguete' }
const sinGitOCarpeta = sinGit.skip ? sinGit : conCarpeta
const V =(n, fecha = '20260803') => `${DIR}/C_NotificacionesConfig__email_asignacion_tasador__v${n}_${fecha}.html`

const SIN_LOGO = '<html>\n<p>Estimado/a [[nombre_tasador]]</p>\n<table><tr><th>Nombre</th><th>Rol</th></tr></table>\n</html>\n'
const CON_LOGO = SIN_LOGO.replace('<p>', '<img src="cid:logo-vproperty" alt="Value Property">\n<p>')
const TITULOS_NUEVOS = (t) => t.replace('<th>Nombre</th><th>Rol</th>', '<th>Nombre de contacto</th><th>Correo</th>')

test('versionDe y hermanas: reconoce …__v<N>_<fecha>.<ext> y separa .html de .subject.txt', () => {
  const v = versionDe(V(2, '20261105'))
  assert.equal(v.n, 2)
  assert.equal(v.ext, '.html')
  assert.equal(versionDe(`${DIR}/C_x__v1_20260803.subject.txt`).ext, '.subject.txt')
  assert.equal(versionDe('docs/_artefactos/carbone/PLANTILLA_MET_v7.docx').n, 7)
  assert.equal(versionDe(`${DIR}/AT02_Asignar_Tasador.js`), null)
  const archivos = [V(0), V(1), `${DIR}/C_NotificacionesConfig__email_asignacion_tasador__v1_20260803.subject.txt`, V(2, '20261105')]
  assert.deepEqual(hermanas(V(3, '20261201'), archivos), [V(2, '20261105'), V(1), V(0)])
  assert.equal(vigenteDe(V(3, '20261201'), archivos), V(2, '20261105'))
  assert.equal(vigenteDe(`${DIR}/otra__v1_20260101.html`, archivos), null)
})

test('esPlantilla: usa rutas.plantillas_produccion de la config', conCarpeta, () => {
  assert.ok(esPlantilla(V(2)))
  assert.ok(!esPlantilla('lib/airtable-client.ts'))
  assert.ok(esPlantilla('x/y.html', ['x/**']))
})

test('elementos y borrados: perder el logo sin que la spec lo nombre es un hallazgo; nombrado en la spec, no', () => {
  assert.deepEqual([...elementos(CON_LOGO).keys()].sort(),
    ['<img src="cid:logo-vproperty" alt="Value Property">', '[[nombre_tasador]]', 'cid:logo-vproperty'].sort())
  const b = borradosFueraDeAlcance(CON_LOGO, TITULOS_NUEVOS(SIN_LOGO), 'cambia solo la fila de títulos')
  assert.ok(b.some((x) => x.elemento === 'cid:logo-vproperty'), JSON.stringify(b))
  assert.ok(b.some((x) => x.tipo === 'imagen'))
  assert.deepEqual(borradosFueraDeAlcance(CON_LOGO, TITULOS_NUEVOS(CON_LOGO), ''), [])
  assert.deepEqual(borradosFueraDeAlcance(CON_LOGO, SIN_LOGO, 'quitar el logo cid:logo-vproperty del encabezado'), [])
  assert.deepEqual(lineasPerdidas('a\nb\nb\n', 'b\nc\n'), ['a', 'b'])
})

/** Repo temporal con la rama de integración (origin/<INT> como ref) y una rama de tarea. */
function armar(inicial) {
  const raiz = tmpLimpio('fabrica-base-vigente-')
  const g = (...a) => {
    const r = spawnSync(GIT, [...ID, ...a], { cwd: raiz, encoding: 'utf8' })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
    return r.stdout
  }
  const escribir = (archivos) => {
    for (const [ruta, t] of Object.entries(archivos)) {
      mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
      writeFileSync(join(raiz, ruta), t)
    }
  }
  g('init', '-q', '-b', INT)
  escribir(inicial); g('add', '-A'); g('commit', '-q', '-m', 'inicio')
  g('update-ref', `refs/remotes/origin/${INT}`, 'HEAD')
  g('switch', '-q', '-c', 'fabrica/265-plantilla')
  const tarea = (archivos) => { escribir(archivos); g('add', '-A'); g('commit', '-q', '-m', 'tarea') }
  return { raiz, tarea, git: crearGit(GIT, raiz) }
}

test('revisar · caso #265: la v2 copiada de una versión sin logo → HALLAZGOS contra la vigente (la que tiene logo)', sinGitOCarpeta, () => {
  const { tarea, git } = armar({ [V(0)]: SIN_LOGO, [V(1)]: CON_LOGO })
  tarea({ [V(2, '20261105')]: TITULOS_NUEVOS(SIN_LOGO) }) // partió de la v0, no de la vigente v1
  const r = revisar({ git, textoSpec: 'La v2 cambia solo la fila de títulos de la tabla de contactos.' })
  assert.equal(r.ok, false)
  assert.ok(r.hallazgos.some((h) => /cid:logo-vproperty/.test(h.detalle) && h.desde === V(1)), JSON.stringify(r.hallazgos))
  assert.ok(r.avisos.some((a) => /compárala con el valor vigente en producción/.test(a)))
})

test('revisar: la v2 que parte de la vigente y cambia solo lo pedido → OK, con el aviso de producción', sinGitOCarpeta, () => {
  const { tarea, git } = armar({ [V(0)]: SIN_LOGO, [V(1)]: CON_LOGO })
  tarea({ [V(2, '20261105')]: TITULOS_NUEVOS(CON_LOGO) })
  const r = revisar({ git, textoSpec: 'fila de títulos' })
  assert.equal(r.ok, true, JSON.stringify(r.hallazgos))
  assert.deepEqual(r.plantillas, [V(2, '20261105')])
  assert.ok(r.avisos.some((a) => /producción/.test(a)))
})

test('revisar: una plantilla cambiada que pierde una variable fuera de alcance; una versión que no sube; un borrado', sinGitOCarpeta, () => {
  const { tarea, git } = armar({ [V(1)]: CON_LOGO, [V(2, '20261105')]: CON_LOGO, [`${DIR}/C_otra__v1_20260101.html`]: CON_LOGO })
  tarea({ [V(1)]: CON_LOGO.replace('[[nombre_tasador]]', 'tasador') })
  let r = revisar({ git, textoSpec: '' })
  assert.ok(r.hallazgos.some((h) => /\[\[nombre_tasador\]\]/.test(h.detalle)), JSON.stringify(r.hallazgos))
  assert.ok(revisar({ git, textoSpec: 'quitar [[nombre_tasador]]' }).ok)
  const otro = armar({ [V(1)]: CON_LOGO, [V(2, '20261105')]: CON_LOGO })
  otro.tarea({ [V(2, '20261104').replace('v2', 'v1')]: CON_LOGO })
  r = revisar({ git: otro.git })
  assert.ok(r.hallazgos.some((h) => /no es mayor que la vigente/.test(h.detalle)), JSON.stringify(r.hallazgos))
})

test('revisar: sin plantillas no corre git más allá del diff', () => {
  const llamadas = []
  const git = (a) => { llamadas.push(a[0]); return 'M\tlib/x.ts\n' }
  assert.deepEqual(revisar({ git }), { ok: true, plantillas: [], hallazgos: [], avisos: [] })
  assert.deepEqual(llamadas, ['diff'])
})

test('alcance.mjs verificar mide CE4 (FALLA en el caso #265; no aparece si la rama no toca plantillas)', sinGitOCarpeta, () => {
  const { raiz, tarea, git } = armar({ [V(0)]: SIN_LOGO, [V(1)]: CON_LOGO })
  const spec = `# Spec\n\n## 4. Archivos a tocar\n| Ruta | Acción | Qué |\n|---|---|---|\n| \`${V(2, '20261105')}\` | crear | v2 |\n`
  tarea({ '.fabrica/tareas/265/01-spec.md': spec, [V(2, '20261105')]: TITULOS_NUEVOS(SIN_LOGO) })
  const v = verificar(raiz, '265', { git })
  const ce4 = v.criterios.find((c) => c.id === 'CE4')
  assert.equal(ce4?.ok, false, JSON.stringify(v.criterios))
  assert.match(ce4.detalle, /cid:logo-vproperty/)
  assert.equal(v.ok, false)
  const limpio = armar({ 'lib/x.ts': 'a\n' })
  limpio.tarea({ '.fabrica/tareas/7/01-spec.md': spec.replace(V(2, '20261105'), 'lib/x.ts'), 'lib/x.ts': 'b\n' })
  assert.equal(verificar(limpio.raiz, '7', { git: limpio.git }).criterios.find((c) => c.id === 'CE4'), undefined)
})

test('CLI: vigente dice la versión más alta de la rama de integración; uso incorrecto lanza', sinGitOCarpeta, () => {
  const { git } = armar({ [V(0)]: SIN_LOGO, [V(1)]: CON_LOGO })
  const r = principal(['vigente', V(5, '20270101')], { git })
  assert.equal(r.codigo, 0)
  assert.match(r.salida, /^VIGENTE · .*__v1_20260803\.html/)
  assert.equal(principal(['vigente', `${DIR}/AT02.js`], { git }).codigo, 1)
  assert.throws(() => principal(['otra'], { git }), /uso/)
})
