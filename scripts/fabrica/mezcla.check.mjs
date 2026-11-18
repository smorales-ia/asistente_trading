// Pruebas de scripts/fabrica/mezcla.mjs con el runner de Node (sin dependencias):
//   node --test scripts/fabrica/mezcla.check.mjs
// Cada prueba arma un «origin» falso (repo desnudo) y un clon en una carpeta temporal: nunca toca GitHub ni el repo.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { configFactory } from './config.mjs'
import { CONFLICTO, INTEGRACION, mezclar, principal, rutaSinUnion, SIGUE, trozosDiff3 } from './mezcla.mjs'
import { elegirGit } from './riesgo.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const SCRIPT = fileURLToPath(new URL('./mezcla.mjs', import.meta.url))
const GIT = elegirGit()
const hayGit = !spawnSync(GIT, ['--version'], { stdio: 'ignore' }).error
const sinGit = { skip: !hayGit && 'sin git' }
const INT = configFactory().repo.rama_integracion
const RAMA = `${configFactory().repo.prefijos_tarea[0]}/250-pruebas-detalle`
const ID = ['-c', 'user.name=prueba', '-c', 'user.email=prueba@ejemplo.invalid', '-c', 'core.autocrlf=false']

// El test del caso #250: los dos lados agregan un caso distinto en el mismo lugar.
const TEST_BASE = "describe('detalle', () => {\n  it('uno', () => {})\n})\n"
const conCaso = (nombre) => TEST_BASE.replace("  it('uno', () => {})\n", `  it('uno', () => {})\n  it('${nombre}', () => {})\n`)

/** origin falso con la rama de integración, un «trabajo» que sube a ella y el clon de la tarea. */
function armar(inicial = { 'README.md': 'hola\n', 'lib/detalle.test.ts': TEST_BASE }) {
  const base = tmpLimpio('fabrica-mezcla-')
  const g = (cwd, ...a) => {
    const r = spawnSync(GIT, [...ID, ...a], { cwd, encoding: 'utf8' })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
    return r.stdout.trim()
  }
  const escribir = (raiz, archivos) => {
    for (const [ruta, contenido] of Object.entries(archivos)) {
      mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
      writeFileSync(join(raiz, ruta), contenido)
    }
  }
  const origen = join(base, 'origen.git')
  const trabajo = join(base, 'trabajo')
  const clon = join(base, 'clon')
  g(base, 'init', '-q', '--bare', origen)
  g(base, 'init', '-q', '-b', INT, trabajo)
  g(trabajo, 'config', 'core.autocrlf', 'false')
  escribir(trabajo, inicial)
  g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'inicio')
  g(trabajo, 'remote', 'add', 'origin', origen)
  g(trabajo, 'push', '-q', 'origin', INT)
  g(base, 'clone', '-q', '-b', INT, origen, clon)
  g(clon, 'config', 'core.autocrlf', 'false')
  // El script corre su propio git en el clon: sin identidad local, el runner de CI (sin user.name global)
  // responde «Committer identity unknown» al mezclar. La sesión de la factory sí la tiene.
  g(clon, 'config', 'user.name', 'prueba')
  g(clon, 'config', 'user.email', 'prueba@ejemplo.invalid')
  g(clon, 'switch', '-q', '-c', RAMA)
  /** Un commit en la rama de integración (subido al origin) y otro en la tarea; luego el fetch del director. */
  const cambios = ({ integracion = {}, tarea = {}, borrarEnTarea = [] }) => {
    if (Object.keys(integracion).length) {
      escribir(trabajo, integracion); g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'entra otra tarea'); g(trabajo, 'push', '-q', 'origin', INT)
    }
    if (Object.keys(tarea).length || borrarEnTarea.length) {
      escribir(clon, tarea)
      for (const f of borrarEnTarea) g(clon, 'rm', '-q', f)
      g(clon, 'add', '-A'); g(clon, 'commit', '-q', '-m', 'trabajo de la tarea')
    }
    g(clon, 'fetch', '-q', 'origin', INT)
  }
  const hayMerge = () => spawnSync(GIT, ['rev-parse', '--verify', '--quiet', 'MERGE_HEAD'], { cwd: clon }).status === 0
  const leer = (ruta) => readFileSync(join(clon, ruta), 'utf8').replace(/\r\n/g, '\n')
  return { base, origen, trabajo, clon, g, cambios, hayMerge, leer }
}

test('rutaSinUnion: nunca *.json, el lockfile ni .fabrica/**; el resto lo decide el contenido', () => {
  assert.match(rutaSinUnion('package.json'), /json/)
  assert.match(rutaSinUnion('app/datos/x.JSON'), /json/)
  assert.match(rutaSinUnion('pnpm-lock.yaml'), /lockfile/)
  assert.match(rutaSinUnion('.fabrica/tareas/250/estado.md'), /\.fabrica/)
  assert.equal(rutaSinUnion('components/console/detalle.test.tsx'), null)
  assert.equal(rutaSinUnion('docs/fabrica/notas.md'), null)
})

test('trozosDiff3: «solo agregados» exige la base vacía en cada trozo', () => {
  const trozo = (base) => `a\n<<<<<<< tarea\nx\n||||||| base\n${base}=======\ny\n>>>>>>> integracion\nb\n`
  assert.deepEqual(trozosDiff3(trozo('')), { trozos: 1, soloAgregados: true })
  assert.deepEqual(trozosDiff3(trozo('vieja\n')), { trozos: 1, soloAgregados: false })
  assert.deepEqual(trozosDiff3(trozo('') + trozo('vieja\n')), { trozos: 2, soloAgregados: false })
  assert.deepEqual(trozosDiff3('a\nb\n'), { trozos: 0, soloAgregados: false })
  assert.deepEqual(trozosDiff3('<<<<<<< tarea\nx\n=======\ny\n>>>>>>> integracion\n'), { trozos: 1, soloAgregados: false }, 'sin sección base no se adivina')
  assert.deepEqual(trozosDiff3(trozo('').replace(/\n/g, '\r\n')), { trozos: 1, soloAgregados: true }, 'CRLF')
})

test('(1) sin cambios comunes → LIMPIA: el merge queda armado y sin commit', sinGit, () => {
  const t = armar()
  t.cambios({ integracion: { 'README.md': 'hola de la otra tarea\n' }, tarea: { 'lib/b.ts': 'b\n' } })
  const antes = t.g(t.clon, 'rev-parse', 'HEAD')
  const r = mezclar({ raiz: t.clon, git: GIT })
  assert.deepEqual([r.codigo, r.estado], [SIGUE, 'limpia'])
  assert.match(r.salida, new RegExp(`^LIMPIA · origin/${INT} `))
  assert.ok(t.hayMerge(), 'MERGE_HEAD listo para el commit')
  assert.equal(t.g(t.clon, 'rev-parse', 'HEAD'), antes, 'no commitea')
  assert.equal(t.leer('README.md'), 'hola de la otra tarea\n')
})

test('(2) ya incluido → AL DÍA, sin tocar nada', sinGit, () => {
  const t = armar()
  t.cambios({ tarea: { 'lib/b.ts': 'b\n' } })
  let r = mezclar({ raiz: t.clon, git: GIT })
  assert.deepEqual([r.codigo, r.estado], [SIGUE, 'al-dia'])
  assert.match(r.salida, /^AL DÍA · /)
  assert.ok(!t.hayMerge())
  // tras mezclar y commitear, también queda al día
  t.cambios({ integracion: { 'README.md': 'otra\n' } })
  assert.equal(mezclar({ raiz: t.clon, git: GIT }).estado, 'limpia')
  t.g(t.clon, 'commit', '-q', '--no-edit')
  r = mezclar({ raiz: t.clon, git: GIT })
  assert.equal(r.estado, 'al-dia')
})

test('(3) caso #250: dos bloques distintos agregados en el mismo lugar → UNIÓN con ambos y sin marcas', sinGit, () => {
  const t = armar()
  t.cambios({ integracion: { 'lib/detalle.test.ts': conCaso('dos (otra tarea)') }, tarea: { 'lib/detalle.test.ts': conCaso('tres (esta tarea)') } })
  const r = mezclar({ raiz: t.clon, git: GIT })
  assert.deepEqual([r.codigo, r.estado, r.archivos], [SIGUE, 'union', ['lib/detalle.test.ts']])
  assert.match(r.salida, /^UNIÓN: lib\/detalle\.test\.ts\n/)
  const f = t.leer('lib/detalle.test.ts')
  assert.ok(f.includes("it('dos (otra tarea)'") && f.includes("it('tres (esta tarea)'"), f)
  assert.ok(f.startsWith("describe('detalle', () => {\n  it('uno', () => {})\n") && f.endsWith('})\n'), f)
  assert.doesNotMatch(f, /^(<{7}|={7}|>{7}|\|{7})/m)
  assert.equal(t.g(t.clon, 'diff', '--name-only', '--diff-filter=U'), '', 'nada sin resolver')
  assert.equal(t.g(t.clon, 'diff', '--name-only'), '', 'todo quedó en el índice')
  assert.ok(t.hayMerge(), 'el merge queda listo para el commit')
  t.g(t.clon, 'commit', '-q', '--no-edit')
  assert.equal(mezclar({ raiz: t.clon, git: GIT }).estado, 'al-dia')
})

test('(4) la misma línea cambiada en los dos lados → CONFLICTO (3): abortado, sin MERGE_HEAD y árbol limpio', sinGit, () => {
  const t = armar()
  // README cambia la misma línea; el test solo agrega (sería unión), pero un archivo malo aborta todo
  t.cambios({
    integracion: { 'README.md': 'hola desde la integración\n', 'lib/detalle.test.ts': conCaso('dos') },
    tarea: { 'README.md': 'hola desde la tarea\n', 'lib/detalle.test.ts': conCaso('tres') },
  })
  const antes = t.g(t.clon, 'rev-parse', 'HEAD')
  const r = mezclar({ raiz: t.clon, git: GIT })
  assert.deepEqual([r.codigo, r.estado, r.archivos], [CONFLICTO, 'conflicto', ['README.md', 'lib/detalle.test.ts']])
  assert.match(r.salida, /^CONFLICTO: README\.md, lib\/detalle\.test\.ts\n/)
  assert.match(r.salida, /README\.md: algún trozo cambia o borra líneas/)
  assert.ok(!t.hayMerge(), 'sin MERGE_HEAD')
  assert.equal(t.g(t.clon, 'status', '--porcelain'), '', 'árbol limpio')
  assert.equal(t.g(t.clon, 'rev-parse', 'HEAD'), antes)
  assert.equal(t.leer('lib/detalle.test.ts'), conCaso('tres'), 'el archivo que se podía unir quedó como estaba')
})

test('(5) el mismo archivo nuevo en los dos lados, o borrado en uno → CONFLICTO', sinGit, () => {
  let t = armar()
  t.cambios({ integracion: { 'lib/nuevo.ts': 'export const a = 1\n' }, tarea: { 'lib/nuevo.ts': 'export const b = 2\n' } })
  let r = mezclar({ raiz: t.clon, git: GIT })
  assert.deepEqual([r.codigo, r.archivos], [CONFLICTO, ['lib/nuevo.ts']])
  assert.match(r.salida, /nuevo en los dos lados/)
  assert.ok(!t.hayMerge())
  assert.equal(t.g(t.clon, 'status', '--porcelain'), '')

  t = armar()
  t.cambios({ integracion: { 'lib/detalle.test.ts': conCaso('dos') }, borrarEnTarea: ['lib/detalle.test.ts'] })
  r = mezclar({ raiz: t.clon, git: GIT })
  assert.deepEqual([r.codigo, r.archivos], [CONFLICTO, ['lib/detalle.test.ts']])
  assert.match(r.salida, /borrado en la tarea/)
  assert.ok(!t.hayMerge())
})

test('(6) un .json con solo agregados → CONFLICTO (nunca se une)', sinGit, () => {
  const json = (extra) => `{\n${extra}  "a": 1\n}\n`
  const t = armar({ 'datos.json': json('') })
  t.cambios({ integracion: { 'datos.json': json('  "b": 2,\n') }, tarea: { 'datos.json': json('  "c": 3,\n') } })
  const r = mezclar({ raiz: t.clon, git: GIT })
  assert.deepEqual([r.codigo, r.archivos], [CONFLICTO, ['datos.json']])
  assert.match(r.salida, /\*\.json nunca se une/)
  assert.ok(!t.hayMerge())
  assert.equal(t.g(t.clon, 'status', '--porcelain'), '')
})

test('(7) nunca empuja ni commitea: las refs del origin no cambian en ningún caso', sinGit, () => {
  const t = armar()
  t.cambios({ integracion: { 'lib/detalle.test.ts': conCaso('dos') }, tarea: { 'lib/detalle.test.ts': conCaso('tres') } })
  t.g(t.clon, 'push', '-q', 'origin', RAMA)
  const refs = () => t.g(t.origen, 'for-each-ref', '--format=%(refname) %(objectname)')
  const antes = refs()
  const head = t.g(t.clon, 'rev-parse', 'HEAD')
  assert.equal(mezclar({ raiz: t.clon, git: GIT }).estado, 'union')
  assert.equal(refs(), antes)
  assert.equal(t.g(t.clon, 'rev-parse', 'HEAD'), head)
  assert.equal(t.g(t.clon, 'rev-parse', `origin/${RAMA}`), head)
})

test('(8) la rama de integración sale de la config; la línea de comandos y sus códigos', sinGit, () => {
  assert.equal(INTEGRACION, INT)
  const fuente = readFileSync(SCRIPT, 'utf8')
  assert.ok(fuente.includes('configFactory().repo.rama_integracion'), 'mezcla.mjs lee la config')
  const t = armar()
  t.cambios({ tarea: { 'lib/b.ts': 'b\n' } })
  // con otra rama (la de otro proyecto) busca esa, no la de hoy
  assert.throws(() => mezclar({ raiz: t.clon, git: GIT, integracion: 'develop' }), /no existe origin\/develop: corre antes «git fetch origin develop»/)
  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a], { encoding: 'utf8' })
  let r = corre('250', '--raiz', t.clon, '--git', GIT)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, new RegExp(`^AL DÍA · origin/${INT} ya está en HEAD`))
  assert.equal(corre('--raiz', t.clon).status, 2, 'sin id')
  assert.equal(corre('../x', '--raiz', t.clon).status, 2, 'id inválido')
  writeFileSync(join(t.clon, 'lib/b.ts'), 'cambio sin commit\n')
  r = corre('250', '--raiz', t.clon, '--git', GIT)
  assert.equal(r.status, 1)
  assert.match(r.stderr, /ERROR: el árbol tiene cambios sin commit/)
  t.g(t.clon, 'checkout', '--', 'lib/b.ts')
  // conflicto por la línea de comandos: código 3
  t.cambios({ integracion: { 'lib/b.ts': 'b de la integración\n' } })
  r = corre('250', '--raiz', t.clon, '--git', GIT)
  assert.equal(r.status, 3, r.stderr)
  assert.match(r.stdout, /^CONFLICTO: lib\/b\.ts/)
  assert.deepEqual(principal(['250', '--raiz', t.clon, '--git', GIT]).codigo, CONFLICTO)
})
