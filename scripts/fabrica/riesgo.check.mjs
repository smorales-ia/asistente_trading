// Pruebas de scripts/fabrica/riesgo.mjs. Runner de Node, sin dependencias:
//   node --test scripts/fabrica/riesgo.check.mjs
// La prueba con git real usa el git que elige el script (PATH, FABRICA_GIT o GitHub Desktop); si no hay, se salta.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, win32 } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  buscarGitDeGitHubDesktop, elegirGit, evaluar, globARegex, leerJson, MARCA_SIN_REVISION, parsearNameStatus, parsearNumstat, principal, reglaDeRuta,
  RODAJE_ADJUNTOS,
} from './riesgo.mjs'
import { MARCA_CON_REVISION, MARCA_SIN_REVISION as MARCA_DE_ADJUNTOS } from './adjuntos.mjs'

import { configFactory } from './config.mjs'

// FB-02 · C3: reglas del proyecto de juguete. Son datos de esta prueba (copiados de las del proyecto de origen al
// 1-nov-2026), no las de la config del repo donde corre: así la prueba pasa igual en cualquier proyecto. Que las de
// la config se apliquen lo prueba «las reglas del proyecto de la config se suman al final y solo suben».
const JUGUETE = [
  { nivel: 'alto', patron: 'scripts/adaptadores/**', motivo: 'adaptadores (juguete)', excepto_tests: false },
  { nivel: 'alto', patron: 'airtable/esquema/**', motivo: 'esquema (juguete)', excepto_tests: false },
  { nivel: 'alto', patron: 'airtable/motor/**', motivo: 'motor (juguete)', excepto_tests: false },
  { nivel: 'alto', patron: 'docs/_artefactos/airtable/**', motivo: 'scripts pegados en la base (juguete)', excepto_tests: false },
  { nivel: 'alto', patron: 'docs/_artefactos/make/**', motivo: 'blueprints del orquestador (juguete)', excepto_tests: false },
  { nivel: 'medio', patron: 'airtable/reglas/**', motivo: 'reglas del motor (juguete)', excepto_tests: true },
  { nivel: 'medio', patron: 'lib/airtable-client.ts', motivo: 'cliente de la base (juguete)', excepto_tests: false },
  { nivel: 'medio', patron: 'lib/make-client.ts', motivo: 'cliente del orquestador (juguete)', excepto_tests: false },
  { nivel: 'medio', patron: 'lib/**/*airtable*', motivo: 'código que habla con la base (juguete)', excepto_tests: true },
  { nivel: 'medio', patron: 'lib/tasador/auditoria.ts', motivo: 'auditoría (juguete)', excepto_tests: false },
  { nivel: 'medio', patron: 'docs/_evidencia/**', motivo: 'scripts contra servicios reales (juguete)', excepto_tests: false },
]
const nivelDe = (ruta) => reglaDeRuta(ruta, { reglasProyecto: JUGUETE })?.nivel ?? 'bajo'
const m = (ruta, extra = {}) => ({ estado: 'M', ruta, agregadas: 1, borradas: 0, ...extra })
/** evaluar con las reglas de juguete del proyecto. */
const evaluarJ = (cambios, contexto = {}) => evaluar(cambios, { reglasProyecto: JUGUETE, ...contexto })

test('las reglas del proyecto de la config se suman al final y solo suben (sin reglasProyecto, las de la config)', () => {
  const propias = configFactory().riesgo.reglas_proyecto
  for (const r of propias) {
    const ejemplo = r.patron.replace(/\*\*\/?/g, 'x/').replace(/\*/g, 'x')
    const regla = reglaDeRuta(ejemplo)
    assert.ok(regla && ['alto', 'medio'].includes(regla.nivel), `${ejemplo}: la regla de la config aplica`)
  }
  // con reglas de juguete, las de la config dejan de aplicar y las de juguete sí (la tabla de la factory sigue igual)
  const otra = [{ nivel: 'medio', patron: 'zona-de-juguete/**', motivo: 'juguete', excepto_tests: false }]
  assert.equal(reglaDeRuta('zona-de-juguete/a.txt', { reglasProyecto: otra })?.nivel, 'medio')
  assert.equal(reglaDeRuta('zona-de-juguete/a.txt'), null)
  assert.equal(reglaDeRuta('scripts/fabrica/x.mjs', { reglasProyecto: otra })?.nivel, 'alto')
  for (const r of propias) {
    const ejemplo = r.patron.replace(/\*\*\/?/g, 'x/').replace(/\*/g, 'x')
    if (!reglaDeRuta(ejemplo, { reglasProyecto: [] })) assert.equal(reglaDeRuta(ejemplo, { reglasProyecto: otra }), null, ejemplo)
  }
})

test('alto: rutas del contrato', () => {
  for (const r of [
    '.github/workflows/gate.yml', '.github/README.md', '.claude/settings.json', '.claude/agents/constructor.md',
    '.claude/hooks/candado.mjs', 'scripts/fabrica/riesgo.mjs', 'scripts/fabrica/estado.mjs', 'scripts/brain/verificar-brain.mjs',
    'next.config.mjs', 'next.config.ts', 'package.json', 'pnpm-lock.yaml', 'middleware.ts', 'vercel.json', '.gitignore',
    'docs/_md/VProperty_Especificacion_Proyecto_v1_9_55.md', 'docs/_md/audios/x.txt', 'docs/brain/reglas/comandos.md',
    `docs/brain/decisiones/${'AD' + 'R-'}006-repo-privado-ramas-protegidas.md`, '.env', '.env.local', '.env.example',
  ]) assert.equal(nivelDe(r), 'alto', r)
})

test('alto: CLAUDE.md en cualquier carpeta, sin importar mayúsculas', () => {
  for (const r of ['CLAUDE.md', 'app/api/CLAUDE.md', 'components/ui/deep/CLAUDE.md', 'docs/claude.md', 'lib/CLAUDE.local.md'])
    assert.equal(nivelDe(r), 'alto', r)
  assert.equal(nivelDe('docs/CLAUDE_notas.md'), 'bajo')
})

test('alto: extras que podrían debilitar el gate o los permisos', () => {
  for (const r of ['vitest.config.mts', 'eslint.config.mjs', 'tsconfig.json', 'tsconfig.build.json', '.mcp.json',
    'pnpm-workspace.yaml', 'proxy.ts', '.fabrica/aprendizajes/registro.json', '.fabrica/aprendizajes.schema.json',
    'app/.env.production', 'sub/package.json', 'app/.gitignore'])
    assert.equal(nivelDe(r), 'alto', r)
})

test('F7 · AM2: adaptadores, esquema, motor y todo Make → alto; reglas del motor → medio (nunca entran solas)', () => {
  for (const r of ['scripts/adaptadores/airtable.mjs', 'scripts/adaptadores/make.mjs', 'scripts/adaptadores/airtable.check.mjs',
    'scripts/adaptadores/armar-motor.mjs', 'airtable/esquema/C_Transiciones.json', 'airtable/motor/nucleo.mjs',
    'airtable/motor/nucleo.check.mjs', 'docs/_artefactos/airtable/MOTOR_script.js', 'docs/_artefactos/make/escenarios.json',
    'docs/_artefactos/make/SC-Asignar.blueprint.json', 'docs/_artefactos/make/SC01 - Crear solicitud.blueprint.json',
    'docs/_artefactos/make/generar-pruebas.mjs'])
    assert.equal(nivelDe(r), 'alto', r)
  for (const r of ['airtable/reglas/asignar.json', 'airtable/reglas/sub/x.json', 'airtable/reglas/validar.mjs'])
    assert.equal(nivelDe(r), 'medio', r)
  assert.equal(nivelDe('airtable/reglas/validar.check.mjs'), 'bajo') // la prueba sola no se aplica en ningún lado
  const r = evaluarJ([m('airtable/reglas/asignar.json'), m('airtable/reglas/visar.json')])
  assert.deepEqual([r.nivel, r.auto_merge], ['medio', true])
  assert.equal(evaluarJ([m('airtable/reglas/asignar.json'), m('airtable/motor/nucleo.mjs')]).nivel, 'alto')
})

test('DF-107: la llave de tanda, el cerebro de la factory y las fichas de plataforma → alto (una llave nunca entra sola)', () => {
  for (const r of ['.fabrica/llave.json', '.FABRICA/Llave.json', '.fabrica/brain/reglas.md', '.fabrica/brain/decisiones/DF-039-x.md',
    'plataformas/datos/ficha.json', 'plataformas/datos/gitleaks.toml', '.fabrica/desvios.json', '.fabrica/proyectos.json'])
    assert.equal(nivelDe(r), 'alto', r)
  // agregarla, cambiarla o borrarla: siempre alto, nunca auto-merge por el camino normal
  for (const estado of ['A', 'M', 'D']) {
    const r = evaluar([{ estado, ruta: '.fabrica/llave.json', agregadas: 1, borradas: 0 }, m('components/a.tsx')])
    assert.deepEqual([r.nivel, r.auto_merge], ['alto', false], estado)
  }
  assert.equal(nivelDe('lib/plataformas/x.ts'), 'bajo', 'solo la carpeta de la raíz')
  assert.equal(nivelDe('.fabrica/README.md'), 'bajo', 'lo demás de .fabrica sigue como estaba')
})

test('AA3: lo que mide y guía el aprendizaje → alto', () => {
  for (const r of ['docs/brain/pruebas/bateria-ciega.json', 'docs/brain/INDICE.md', '.fabrica/metricas/bateria-2026-11-02.json', 'factory.config.json'])
    assert.equal(nivelDe(r), 'alto', r)
  // un tema del brain sigue siendo bajo (los datos fechados los corrige el carril registro)
  assert.equal(nivelDe('docs/brain/make.md'), 'bajo')
})

test('medio: servidor, Airtable y Make', () => {
  for (const r of ['app/api/tasaciones/route.ts', 'app/api/x/helpers.ts',
    'lib/airtable-client.ts', 'lib/make-client.ts', 'lib/tasador/airtable-writes.ts', 'lib/coordinacion-airtable.ts',
    'lib/tasador/auditoria.ts', 'app/consola/algo/route.ts', 'docs/_evidencia/script.mjs'])
    assert.equal(nivelDe(r), 'medio', r)
})

test('bajo: componentes, lib pura, tests puros y docs no listados', () => {
  for (const r of ['components/ui/button.tsx', 'lib/utils.ts', 'lib/tasador/formato.ts', 'lib/airtable-client.test.ts',
    'lib/tasador/airtable-writes.test.ts', 'components/x.test.tsx', 'docs/brain/make.md', 'docs/aprendizajes.md',
    'docs/_notas/x.md', 'README.md', '.fabrica/tareas/12/02-pruebas.md', '.fabrica/README.md', 'app/consola/page.tsx',
    'middleware.test.ts', 'scripts/otro/x.mjs'])
    assert.equal(nivelDe(r), 'bajo', r)
})

test('nivel = máximo de todos los archivos; auto_merge salvo alto (DF-057)', () => {
  const bajo = evaluar([m('components/a.tsx'), m('lib/b.test.ts')])
  assert.equal(bajo.nivel, 'bajo')
  assert.equal(bajo.auto_merge, true)
  assert.deepEqual(bajo.motivos, [])
  const medio = evaluar([m('components/a.tsx'), m('app/api/x/route.ts')])
  assert.equal(medio.nivel, 'medio')
  assert.equal(medio.auto_merge, true)
  assert.equal(evaluar([m('.claude/settings.json')]).auto_merge, false)
  const alto = evaluar([m('components/a.tsx'), m('app/api/x/route.ts'), m('.claude/settings.json')])
  assert.equal(alto.nivel, 'alto')
  assert.equal(alto.motivos[0].nivel, 'alto') // ordenados de mayor a menor
  assert.equal(alto.motivos.length, 2)
  assert.deepEqual(Object.keys(alto).slice(0, 4), ['nivel', 'auto_merge', 'motivos', 'lineas'])
  assert.equal(Object.keys(alto).at(-1), 'confirmacion') // #472: siempre presente y al final
})

test('borrar archivos → medio (y alto si la ruta ya lo era)', () => {
  assert.equal(evaluar([{ estado: 'D', ruta: 'components/viejo.tsx' }]).nivel, 'medio')
  assert.equal(evaluar([{ estado: 'D', ruta: 'lib/x.test.ts' }]).nivel, 'medio')
  assert.equal(evaluar([{ estado: 'D', ruta: '.github/workflows/gate.yml' }]).nivel, 'alto')
})

test('más de 400 líneas → medio; exactamente 400 sigue bajo; los informes de .fabrica/tareas no cuentan', () => {
  assert.equal(evaluar([m('components/a.tsx', { agregadas: 300, borradas: 100 })]).nivel, 'bajo')
  const r = evaluar([m('components/a.tsx', { agregadas: 300, borradas: 101 })])
  assert.equal(r.nivel, 'medio')
  assert.equal(r.lineas, 401)
  const f = evaluar([m('components/a.tsx', { agregadas: 100 }), m('.fabrica/tareas/7/02-pruebas.md', { agregadas: 900 })])
  assert.equal(f.nivel, 'bajo')
  assert.equal(f.lineas, 100)
  assert.equal(f.lineas_fabrica, 900)
})

test('#410: las líneas de tests van aparte y no suben el nivel', () => {
  const r = evaluar([m('components/a.tsx', { agregadas: 30 }), m('components/a.test.tsx', { agregadas: 600, borradas: 15 }),
    m('lib/x.spec.ts', { agregadas: 200 }), m('scripts/otro/y.check.mjs', { agregadas: 100 })])
  assert.deepEqual([r.nivel, r.lineas, r.lineas_tests, r.lineas_fabrica], ['bajo', 30, 915, 0])
  assert.deepEqual(Object.keys(r), ['nivel', 'auto_merge', 'motivos', 'lineas', 'lineas_fabrica', 'lineas_tests', 'archivos', 'confirmacion'])
  // #88 y #114: casi todo eran tests; lo que queda de código está bajo el límite.
  assert.equal(evaluar([m('lib/a.ts', { agregadas: 32 }), m('lib/a.test.ts', { agregadas: 1015 })]).nivel, 'bajo')
  // el código sigue contando: más de 400 líneas fuera de los tests → medio
  const c = evaluar([m('components/a.tsx', { agregadas: 401 }), m('components/a.test.tsx', { agregadas: 900 })])
  assert.deepEqual([c.nivel, c.lineas, c.lineas_tests], ['medio', 401, 900])
  // un archivo que solo se parece a un test sí es código
  for (const r2 of ['lib/test.ts', 'lib/x.test.md', 'docs/a.spec.md', 'lib/x.check.ts', 'lib/x.tests.ts'])
    assert.equal(evaluar([m(r2, { agregadas: 401 })]).nivel, 'medio', r2)
  // los informes de .fabrica/tareas siguen en lineas_fabrica, aunque se llamen como un test
  assert.equal(evaluar([m('.fabrica/tareas/7/x.test.ts', { agregadas: 5 })]).lineas_fabrica, 5)
})

test('#410: un route.test.ts no es un Route Handler; el Route Handler sigue medio', () => {
  for (const r of ['app/api/tasaciones/route.test.ts', 'app/api/x/helpers.test.ts', 'app/api/x/route.spec.tsx',
    'app/consola/algo/route.test.ts', 'app/api/x/y.check.mjs'])
    assert.equal(nivelDe(r), 'bajo', r)
  for (const r of ['app/api/tasaciones/route.ts', 'app/api/x/helpers.ts', 'app/consola/algo/route.ts', 'app/api/x/route.test.ts.bak'])
    assert.equal(nivelDe(r), 'medio', r)
  // #112: el PR con el handler y su test sigue medio por el handler, no por el test
  const r = evaluar([m('app/api/x/route.ts'), m('app/api/x/route.test.ts')])
  assert.equal(r.nivel, 'medio')
  assert.deepEqual(r.motivos.map((x) => x.archivo), ['app/api/x/route.ts'])
  // sacar un test del patrón dentro de app/api sigue medio
  assert.equal(evaluar([{ estado: 'R100', rutaAnterior: 'app/api/x/route.test.ts', ruta: 'app/api/x/route.test.bak' }]).nivel, 'medio')
})

test('#410: lo que hoy es alto sigue alto aunque sea un test', () => {
  for (const r of ['scripts/fabrica/riesgo.check.mjs', '.claude/hooks/candado.check.mjs', 'scripts/brain/x.check.mjs',
    'airtable/motor/nucleo.check.mjs', 'scripts/adaptadores/airtable.check.mjs', '.github/x.test.ts'])
    assert.equal(nivelDe(r), 'alto', r)
  assert.equal(evaluar([m('scripts/fabrica/riesgo.check.mjs', { agregadas: 900 })]).nivel, 'alto')
  assert.equal(evaluar([{ estado: 'D', ruta: 'lib/x.test.ts', agregadas: 0, borradas: 30 }]).nivel, 'medio', 'borrar un test sigue medio')
})

test('renombres: cuenta la ruta de antes y la de después', () => {
  assert.equal(evaluar([{ estado: 'R100', rutaAnterior: '.claude/hooks/x.mjs', ruta: 'lib/x.mjs' }]).nivel, 'alto')
  assert.equal(evaluar([{ estado: 'R090', rutaAnterior: 'lib/x.ts', ruta: 'app/api/x.ts' }]).nivel, 'medio')
  assert.equal(evaluar([{ estado: 'R100', rutaAnterior: 'components/a.tsx', ruta: 'components/b.tsx' }]).nivel, 'bajo')
  // Sacar un test del patrón lo esconde del gate.
  const t = evaluar([{ estado: 'R100', rutaAnterior: 'lib/x.test.ts', ruta: 'lib/x.test.ts.bak' }])
  assert.equal(t.nivel, 'medio')
  assert.match(t.motivos[0].regla, /renombra un test/)
  assert.equal(evaluar([{ estado: 'R100', rutaAnterior: 'lib/x.test.ts', ruta: 'lib/y.test.ts' }]).nivel, 'bajo')
})

test('cambio de tipo (enlace simbólico) → medio; estado raro → alto', () => {
  assert.equal(evaluar([{ estado: 'T', ruta: 'components/a.tsx' }]).nivel, 'medio')
  assert.equal(evaluar([{ estado: 'U', ruta: 'components/a.tsx' }]).nivel, 'alto')
})

test('rutas con barra invertida o «./» se normalizan', () => {
  assert.equal(nivelDe('.github\\workflows\\gate.yml'), 'alto')
  assert.equal(nivelDe('./package.json'), 'alto')
})

test('globARegex: * no cruza carpetas, ** sí', () => {
  assert.ok(globARegex('next.config.*').test('next.config.mjs'))
  assert.ok(!globARegex('next.config.*').test('sub/next.config.mjs'))
  assert.ok(globARegex('**/CLAUDE.md').test('CLAUDE.md'))
  assert.ok(globARegex('**/CLAUDE.md').test('a/b/CLAUDE.md'))
  assert.ok(!globARegex('.github/**').test('x/.github/a'))
  assert.ok(!globARegex('app/api/**').test('app/apix/a.ts'))
})

test('parseo de la salida -z de git (renombres, espacios, binarios)', () => {
  const ns = parsearNameStatus('M\0a b/c.ts\0R087\0viejo.ts\0nuevo.ts\0D\0borrado.ts\0')
  assert.deepEqual(ns, [
    { estado: 'M', ruta: 'a b/c.ts' },
    { estado: 'R087', rutaAnterior: 'viejo.ts', ruta: 'nuevo.ts' },
    { estado: 'D', ruta: 'borrado.ts' },
  ])
  const nu = parsearNumstat('3\t1\ta b/c.ts\x002\t2\t\0viejo.ts\0nuevo.ts\0-\t-\timg.png\0')
  assert.deepEqual(nu.get('a b/c.ts'), { agregadas: 3, borradas: 1 })
  assert.deepEqual(nu.get('nuevo.ts'), { agregadas: 2, borradas: 2 })
  assert.deepEqual(nu.get('img.png'), { agregadas: 0, borradas: 0 })
})

test('CLI de prueba: --archivos, --lineas, --borrados', () => {
  assert.equal(principal(['--archivos', 'components/a.tsx,lib/b.ts']).nivel, 'bajo')
  assert.equal(principal(['--archivos', 'components/a.tsx', '--lineas', '401']).nivel, 'medio')
  assert.equal(principal(['--archivos', 'components/a.tsx', '--borrados', 'lib/x.ts']).nivel, 'medio')
  assert.equal(principal(['--archivos', 'components/a.tsx,.github/x.yml']).nivel, 'alto')
  assert.throws(() => principal(['solo-uno']))
  assert.throws(() => principal(['--upload-pack=x', 'HEAD']))
})

test('CLI real: si git falla responde alto con código 1', () => {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'riesgo.mjs')
  const r = spawnSync(process.execPath, [script, 'aaaa', 'bbbb', '--git', 'git-que-no-existe-xyz'], { encoding: 'utf8' })
  assert.equal(r.status, 1)
  const salida = JSON.parse(r.stdout)
  assert.equal(salida.nivel, 'alto')
  assert.equal(salida.auto_merge, false)
})

// ── Qué git usar (sin depender de que GitHub Desktop exista: todo inyectado) ────────────────────
const LAD = 'C:\\Users\\x\\AppData\\Local'
const exeDe = (v) => win32.join(LAD, 'GitHubDesktop', v, 'resources', 'app', 'git', 'cmd', 'git.exe')

test('elegirGit: --git y FABRICA_GIT mandan; en Linux/CI siempre «git» sin buscar nada', () => {
  const nunca = () => { throw new Error('no debió buscar') }
  assert.equal(elegirGit({ explicito: '/x/git', env: { FABRICA_GIT: '/y/git' }, buscar: nunca }), '/x/git')
  assert.equal(elegirGit({ env: { FABRICA_GIT: '/y/git' }, plataforma: 'win32', hayEnPath: nunca, buscar: nunca }), '/y/git')
  assert.equal(elegirGit({ env: {}, plataforma: 'linux', hayEnPath: nunca, buscar: nunca }), 'git')
  assert.equal(elegirGit({ env: {}, plataforma: 'win32', hayEnPath: () => true, buscar: nunca }), 'git')
})

test('elegirGit: en Windows sin git en el PATH usa el de GitHub Desktop; si no hay, «git» (→ alto)', () => {
  const env = { LOCALAPPDATA: LAD }
  assert.equal(elegirGit({ env, plataforma: 'win32', hayEnPath: () => false, buscar: () => exeDe('app-3.6.10') }), exeDe('app-3.6.10'))
  assert.equal(elegirGit({ env, plataforma: 'win32', hayEnPath: () => false, buscar: () => null }), 'git')
})

test('buscarGitDeGitHubDesktop: la versión mayor que tenga git.exe; null si no hay', () => {
  const env = { LOCALAPPDATA: LAD }
  const carpetas = ['app-3.6.9', 'app-3.10.0', 'app-3.9.12', 'packages', 'app-4.0.0-beta', 'Update.exe']
  const todas = new Set(carpetas.map(exeDe))
  const leerDir = () => carpetas
  assert.equal(buscarGitDeGitHubDesktop({ env, leerDir, existe: (r) => todas.has(r) }), exeDe('app-3.10.0'))
  // la mayor no trae git.exe (actualización a medias) → la siguiente
  assert.equal(buscarGitDeGitHubDesktop({ env, leerDir, existe: (r) => todas.has(r) && r !== exeDe('app-3.10.0') }), exeDe('app-3.9.12'))
  assert.equal(buscarGitDeGitHubDesktop({ env, leerDir, existe: () => false }), null)
  assert.equal(buscarGitDeGitHubDesktop({ env: {}, leerDir, existe: () => true }), null)
  assert.equal(buscarGitDeGitHubDesktop({ env, leerDir: () => { throw new Error('ENOENT') }, existe: () => true }), null)
})

test('CLI real: sin git en el PATH ni GitHub Desktop responde alto con código 1', () => {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'riesgo.mjs')
  const vacio = mkdtempSync(join(tmpdir(), 'sin-git-'))
  try {
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(path|fabrica_git|localappdata)$/i.test(k)))
    const r = spawnSync(process.execPath, [script, 'aaaa', 'bbbb'], { encoding: 'utf8', cwd: vacio, env: { ...env, PATH: vacio, LOCALAPPDATA: vacio } })
    assert.equal(r.status, 1)
    const salida = JSON.parse(r.stdout)
    assert.equal(salida.nivel, 'alto')
    assert.equal(salida.auto_merge, false)
  } finally {
    rmSync(vacio, { recursive: true, force: true })
  }
})

// ── AD4 · DF-035: adjuntos de un pedido (DD1 y DD5) ────────────────────────────────────────────
const INDICE = '.fabrica/tareas/12/adjuntos/INDICE.md'
const limpio = { previas: RODAJE_ADJUNTOS, primeraLinea: () => MARCA_SIN_REVISION }

test('AD4: un adjunto commiteado a la fuerza sale riesgo alto; el índice no cae en esa fila', () => {
  for (const r of ['.fabrica/tareas/12/adjuntos/01-pedido.md', '.fabrica/tareas/12/adjuntos/01-pedido.oculto.md', '.fabrica/tareas/12/adjuntos/01-pedido/img-01.png',
    '.fabrica/tareas/12/adjuntos/02-informe.pdf', '.fabrica/tareas/12/adjuntos/indice.md', '.fabrica/tareas/12/adjuntos/Indice.md',
    '.fabrica/tareas/12/adjuntos/sub/INDICE.md', '.fabrica/tareas/12/x/adjuntos/INDICE.md', '.FABRICA/tareas/12/ADJUNTOS/a.md'])
    assert.equal(nivelDe(r), 'alto', r)
  assert.equal(nivelDe(INDICE), 'bajo', 'el índice generado no cae en la fila de lo convertido')
  assert.equal(nivelDe('.fabrica/tareas/12/00-adjuntos.md'), 'bajo', 'el resumen limpio de la recepción no es un adjunto')
  const r = evaluar([m('.fabrica/tareas/12/02-pruebas.md'), { estado: 'A', ruta: '.fabrica/tareas/12/adjuntos/01-pedido.md', agregadas: 0, borradas: 0 }], { adjuntos: limpio })
  assert.equal(r.nivel, 'alto')
  assert.equal(r.auto_merge, false)
  assert.match(r.motivos[0].regla, /adjunto de un pedido/)
})

test('AD4 · DD5: el índice sale medio en el rodaje (5 primeras, DF-063: entra solo), alto con revisión o sin contexto; después, bajo', () => {
  assert.equal(MARCA_SIN_REVISION, MARCA_DE_ADJUNTOS, 'riesgo.mjs y adjuntos.mjs usan la misma marca')
  const con = (adjuntos) => evaluar([m(INDICE)], { adjuntos })
  assert.equal(con(limpio).nivel, 'bajo', 'pasado el rodaje y sin nada que revisar: bajo')
  const rodaje = con({ ...limpio, previas: RODAJE_ADJUNTOS - 1 })
  assert.equal(rodaje.nivel, 'medio', 'el rodaje avisa pero no frena el auto-merge (6-nov-2026: llenó el cupo con 4 PR en alto)')
  assert.equal(rodaje.auto_merge, true)
  assert.match(rodaje.motivos[0].regla, /rodaje de pedidos con archivo: van 4 de 5 \(DD5\)/)
  const rodajeConRevision = con({ ...limpio, previas: RODAJE_ADJUNTOS - 1, primeraLinea: () => MARCA_CON_REVISION })
  assert.equal(rodajeConRevision.nivel, 'alto', 'rodaje más marca de revisión sigue en alto')
  for (const linea of [MARCA_CON_REVISION, '# Adjuntos', undefined, `${MARCA_SIN_REVISION} `]) {
    const r = con({ ...limpio, primeraLinea: () => linea })
    assert.equal(r.nivel, 'alto', String(linea))
    assert.match(r.motivos[0].regla, /texto escondido o frases con forma de orden/)
  }
  assert.match(evaluar([m(INDICE)]).motivos[0].regla, /no pude revisar el rodaje/, 'sin contexto (--archivos): alto')
  assert.equal(evaluar([{ estado: 'D', ruta: INDICE }], { adjuntos: { previas: 0 } }).nivel, 'medio', 'borrar un índice no pide rodaje')
  assert.equal(principal(['--archivos', INDICE]).nivel, 'alto')
})

// ── T7 · DF-043: una tanda sale riesgo alto siempre ───────────────────────────────────────────
const ESTADO = '.fabrica/tareas/300/estado.json'
// Ejemplo con el contrato compartido de la tanda (lo define estado.mjs): fase, rfs, bloque_actual y bloques[].
const TANDA = {
  fase: 'integracion', rfs: ['RF-01', 'RF-02'], bloque_actual: 3,
  bloques: [
    { k: 1, nombre: 'acceso y rol', rfs: ['RF-01'], base: true, etapa: 'cerrada', resultado: 'listo', vueltas: 1, causa: null, commit: 'a1b2c3d', archivos: ['components/a.tsx'] },
    { k: 2, nombre: 'lista', rfs: ['RF-02'], base: false, etapa: 'cerrada', resultado: 'parcial', vueltas: 3, causa: 'falta un dato de prueba', commit: 'b2c3d4e', archivos: ['components/b.tsx'] },
    { k: 3, nombre: 'integración', rfs: [], base: false, etapa: 'auditoria', resultado: null, vueltas: 0, causa: null, commit: null, archivos: [] },
  ],
}
const estadoNormal = { id: '300', titulo: 'x', rama: 'r', etapa: 'auditoria', vueltas: 0, riesgo: null, bloqueo: null, historial: [] }
const conEstado = (e) => ({ estadoDe: () => e })

test('T7: una tanda sale alto aunque sus archivos sean bajos; sin «tanda», igual que hoy', () => {
  const cambios = [m('components/a.tsx'), m(ESTADO)]
  const t = evaluar(cambios, { tanda: conEstado({ ...estadoNormal, tanda: TANDA }) })
  assert.deepEqual([t.nivel, t.auto_merge], ['alto', false])
  assert.equal(t.motivos[0].archivo, ESTADO)
  assert.match(t.motivos[0].regla, /tanda .*nunca entra sola.* · 3 bloques$/)
  const n = evaluar(cambios, { tanda: conEstado(estadoNormal) })
  assert.deepEqual([n.nivel, n.auto_merge, n.motivos], ['bajo', true, []], 'una tarea normal no cambia')
  assert.equal(evaluar(cambios).nivel, 'bajo', 'sin contexto (--archivos) no se mira el estado')
  assert.equal(evaluar([m('components/a.tsx'), m('.fabrica/tareas/300/01-spec.md')], { tanda: conEstado({ tanda: TANDA }) }).nivel, 'bajo', 'solo cuenta un estado.json')
  assert.equal(evaluar([m('components/a.tsx'), m('.fabrica/tareas/300/sub/estado.json')], { tanda: conEstado({ tanda: TANDA }) }).nivel, 'bajo', 'solo el estado.json de la carpeta de la tarea')
  assert.equal(evaluar([{ estado: 'D', ruta: ESTADO }], { tanda: conEstado({ tanda: TANDA }) }).nivel, 'medio', 'borrar un estado no es una tanda')
  // Cualquier fase y aunque falten los bloques: la sola clave «tanda» basta.
  assert.equal(evaluar([m(ESTADO)], { tanda: conEstado({ tanda: { fase: 'specs', rfs: ['RF-01'] } }) }).nivel, 'alto')
  assert.match(evaluar([m(ESTADO)], { tanda: conEstado({ tanda: { fase: 'specs' } }) }).motivos[0].regla, / · 0 bloques$/)
})

test('T7: un estado.json ilegible sale alto (no se puede saber si es una tanda)', () => {
  for (const e of [null, undefined, 'texto', 7, ['tanda']]) {
    const r = evaluar([m(ESTADO)], { tanda: conEstado(e) })
    assert.equal(r.nivel, 'alto', String(e))
    assert.match(r.motivos[0].regla, /estado\.json ilegible/)
  }
  assert.deepEqual(leerJson('﻿{"tanda":{}}'), { tanda: {} })
  assert.equal(leerJson('{roto'), null)
})

// ── #409: el código no cambia después del gate ──────────────────────────────────────────────────
const GATE = '.fabrica/tareas/300/04-gate.json'
const SHA = '780c462abcdef0123456789abcdef0123456789a'

test('#409: un archivo del cambio que cambió después del gate sube a medio; los informes de la tarea no', () => {
  const cambios = [m('components/a.tsx'), m('lib/b.ts'), m(GATE), m('.fabrica/tareas/300/05-rev-codigo.json')]
  const limpio = evaluar(cambios, { gate: [{ archivo: GATE, sha: SHA, rutas: ['.fabrica/tareas/300/05-rev-codigo.json', '.fabrica/tareas/300/estado.json'] }] })
  assert.deepEqual([limpio.nivel, limpio.motivos], ['bajo', []], 'después del gate solo informes: sigue bajo')
  const r = evaluar(cambios, { gate: [{ archivo: GATE, sha: SHA, rutas: ['components/a.tsx', '.fabrica/tareas/300/06-aprobacion.json'] }] })
  assert.deepEqual([r.nivel, r.auto_merge], ['medio', true])
  assert.deepEqual(r.motivos.map((x) => x.archivo), ['components/a.tsx'])
  assert.match(r.motivos[0].regla, /cambió después del gate.* \(sha 780c462 de \.fabrica\/tareas\/300\/04-gate\.json\)$/)
  // fuera de .fabrica/tareas/ cuenta, aunque esté en .fabrica/
  assert.equal(evaluar([m('.fabrica/README.md'), m(GATE)], { gate: [{ archivo: GATE, sha: SHA, rutas: ['.fabrica/README.md'] }] }).nivel, 'medio')
  // un test cambiado después del gate también: el gate no lo corrió así
  assert.equal(evaluar([m('lib/b.test.ts'), m(GATE)], { gate: [{ archivo: GATE, sha: SHA.slice(0, 7), rutas: ['lib/b.test.ts'] }] }).nivel, 'medio')
  // la ruta de antes de un renombre es del cambio
  assert.equal(evaluar([{ estado: 'R100', rutaAnterior: 'lib/x.ts', ruta: 'lib/y.ts' }, m(GATE)], { gate: [{ archivo: GATE, sha: SHA, rutas: ['lib/x.ts'] }] }).nivel, 'medio')
})

test('#409: lo que trajo una mezcla de la integración y el cambio no toca no cuenta', () => {
  const r = evaluar([m('components/a.tsx'), m(GATE)], { gate: [{ archivo: GATE, sha: SHA, rutas: ['components/de-otra-tarea.tsx', 'lib/otra.ts'] }] })
  assert.deepEqual([r.nivel, r.motivos], ['bajo', []])
})

test('#409: sha que no se puede comprobar → medio; sin «sha» o sin contexto, igual que antes', () => {
  for (const g of [{ sha: SHA, rutas: null }, { sha: 'HEAD~1', rutas: [] }, { sha: '--output=x', rutas: [] }, { sha: null, rutas: null }]) {
    const r = evaluar([m('components/a.tsx'), m(GATE)], { gate: [{ archivo: GATE, ...g }] })
    assert.equal(r.nivel, 'medio', JSON.stringify(g))
    assert.match(r.motivos[0].regla, /no pude comprobar si el código cambió después del gate/)
  }
  assert.equal(evaluar([m('components/a.tsx'), m(GATE)]).nivel, 'bajo', 'sin contexto (--archivos o gate sin «sha»): no se mira')
  assert.equal(evaluar([m('components/a.tsx'), m(GATE)], { gate: [] }).nivel, 'bajo')
  // lo alto sigue alto
  assert.equal(evaluar([m('.claude/settings.json'), m(GATE)], { gate: [{ archivo: GATE, sha: SHA, rutas: ['.claude/settings.json'] }] }).nivel, 'alto')
})

// ── #472: confirmar «bajo» cuando todo el código del cambio es un módulo puro de lib/ ─────────────
// Solo informa: nunca sube ni baja el nivel. Las rutas de informes son de una tarea ficticia 7.
const CONFIRMADO = 'bajo confirmado: todo el código del cambio es un módulo puro de lib/ (no importa airtable-client, make-client ni orquestador-client y no lee process.env)'
const PURO = "export const dos = (n) => String(n).padStart(2, '0')"
/** Doble de `contenido`: devuelve el texto indicado por ruta (undefined → null, como un archivo ilegible). */
const contenidoDe = (textos) => ({ de: (ruta) => textos[ruta] ?? null })

test('C1 · lib puro con su test e informes: bajo confirmado', () => {
  const cambios = [m('lib/formato-fecha.ts', { agregadas: 10 }), m('lib/formato-fecha.test.ts'), m('.fabrica/tareas/7/01-spec.md')]
  const contenido = contenidoDe({ 'lib/formato-fecha.ts': PURO, 'lib/formato-fecha.test.ts': "vi.mock('@/lib/airtable-client')" })
  const r = evaluar(cambios, { contenido })
  assert.deepEqual([r.nivel, r.auto_merge, r.motivos], ['bajo', true, []])
  assert.equal(r.confirmacion, CONFIRMADO)
  assert.deepEqual(Object.keys(r), ['nivel', 'auto_merge', 'motivos', 'lineas', 'lineas_fabrica', 'lineas_tests', 'archivos', 'confirmacion'])
})

test('C2 · lib que importa un cliente o lee process.env: sin confirmación y el nivel no cambia', () => {
  for (const texto of ["import { x } from '@/lib/airtable-client'", "import { y } from './make-client'",
    "import { z } from '@/lib/orquestador-client'", 'const k = process.env.ALGO']) {
    const r = evaluar([m('lib/a.ts')], { contenido: contenidoDe({ 'lib/a.ts': texto }) })
    assert.equal(r.confirmacion, null, texto)
    assert.equal(r.nivel, 'bajo', texto)
  }
})

test('C3 · código fuera de lib/: sin confirmación', () => {
  for (const otro of ['components/b.tsx', 'docs/notas.md']) {
    const r = evaluar([m('lib/a.ts'), m(otro)], { contenido: contenidoDe({ 'lib/a.ts': PURO, [otro]: PURO }) })
    assert.equal(r.nivel, 'bajo', otro)
    assert.equal(r.confirmacion, null, otro)
  }
})

test('C4 · nivel distinto de bajo: sin confirmación', () => {
  const largo = evaluar([m('lib/a.ts', { agregadas: 401 })], { contenido: contenidoDe({ 'lib/a.ts': PURO }) })
  assert.deepEqual([largo.nivel, largo.confirmacion], ['medio', null])
  const cliente = evaluarJ([m('lib/airtable-client.ts')], { contenido: contenidoDe({ 'lib/airtable-client.ts': PURO }) })
  assert.deepEqual([cliente.nivel, cliente.confirmacion], ['medio', null])
})

test('C5 · contenido ilegible o sin contexto: sin confirmación', () => {
  for (const r of [evaluar([m('lib/a.ts')], { contenido: { de: () => null } }), evaluar([m('lib/a.ts')]),
    principal(['--archivos', 'lib/a.ts'])])
    assert.deepEqual([r.nivel, r.confirmacion], ['bajo', null])
})

test('C6 · renombre desde fuera de lib/: sin confirmación', () => {
  const r = evaluar([{ estado: 'R100', rutaAnterior: 'components/a.tsx', ruta: 'lib/a.ts' }], { contenido: contenidoDe({ 'lib/a.ts': PURO }) })
  assert.deepEqual([r.nivel, r.confirmacion], ['bajo', null])
})

test('C7 · solo tests e informes: sin módulo, sin confirmación', () => {
  const r = evaluar([m('lib/a.test.ts'), m('.fabrica/tareas/7/08-auditoria.md')], { contenido: contenidoDe({ 'lib/a.test.ts': PURO }) })
  assert.deepEqual([r.nivel, r.confirmacion], ['bajo', null])
})

// La prueba con git real usa el mismo git que el script (en el PC de Sergio, el de GitHub Desktop).
const GIT = elegirGit()
const hayGit = spawnSync(GIT, ['--version'], { encoding: 'utf8' }).status === 0

test('AD4 · git real: cuenta los índices de la base y lee la primera línea del índice del PR', { skip: !hayGit && 'no hay git' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'riesgo-adj-'))
  const g = (...args) => execFileSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=p@ejemplo.cl', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: dir, encoding: 'utf8' })
  const escribir = (ruta, txt) => { mkdirSync(dirname(join(dir, ruta)), { recursive: true }); writeFileSync(join(dir, ruta), txt) }
  const indice = (n, marca) => escribir(`.fabrica/tareas/${n}/adjuntos/INDICE.md`, `${marca}\n# Adjuntos del issue #${n}\n`)
  try {
    g('init', '-q', '-b', 'base')
    for (const n of [1, 2, 3, 4]) indice(n, MARCA_SIN_REVISION)
    escribir('.fabrica/tareas/9/adjuntos-no/INDICE.md', 'no cuenta\n')
    g('add', '-A'); g('commit', '-q', '-m', 'base con 4 tareas con archivo')
    g('checkout', '-q', '-b', 'pr')
    indice(20, MARCA_SIN_REVISION)
    g('add', '-A'); g('commit', '-q', '-m', 'quinta')
    const r4 = principal(['base', 'pr', '--git', GIT], { cwd: dir })
    assert.equal(r4.nivel, 'medio', 'rodaje: medio (DF-063)')
    assert.match(r4.motivos[0].regla, /van 4 de 5/)

    g('checkout', '-q', 'base')
    indice(5, MARCA_SIN_REVISION)
    g('add', '-A'); g('commit', '-q', '-m', 'quinta en la base')
    g('checkout', '-q', '-b', 'pr2')
    indice(21, MARCA_SIN_REVISION)
    g('add', '-A'); g('commit', '-q', '-m', 'sexta')
    assert.equal(principal(['base', 'pr2', '--git', GIT], { cwd: dir }).nivel, 'bajo', 'pasado el rodaje, un índice limpio no frena')
    indice(21, MARCA_CON_REVISION)
    g('add', '-A'); g('commit', '-q', '-m', 'con revisión')
    assert.equal(principal(['base', 'pr2', '--git', GIT], { cwd: dir }).nivel, 'alto')
    escribir('.fabrica/tareas/21/adjuntos/01-pedido.md', 'texto completo\n')
    g('add', '-f', '.fabrica/tareas/21/adjuntos/01-pedido.md'); g('commit', '-q', '-m', 'a la fuerza')
    assert.ok(principal(['base', 'pr2', '--git', GIT], { cwd: dir }).motivos.some((x) => x.archivo.endsWith('01-pedido.md') && x.nivel === 'alto'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('T7 · git real: lee el estado.json del PR; una tanda sale alto, una tarea normal sigue bajo', { skip: !hayGit && 'no hay git' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'riesgo-tanda-'))
  const g = (...args) => execFileSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=p@ejemplo.cl', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: dir, encoding: 'utf8' })
  const escribir = (ruta, txt) => { mkdirSync(dirname(join(dir, ruta)), { recursive: true }); writeFileSync(join(dir, ruta), txt) }
  const rama = (nombre, estado) => {
    g('checkout', '-q', 'base'); g('checkout', '-q', '-b', nombre)
    escribir('components/a.tsx', `${nombre}\n`)
    escribir(ESTADO, typeof estado === 'string' ? estado : JSON.stringify(estado, null, 2))
    g('add', '-A'); g('commit', '-q', '-m', nombre)
    return principal(['base', nombre, '--git', GIT], { cwd: dir })
  }
  try {
    g('init', '-q', '-b', 'base')
    escribir('components/a.tsx', 'base\n')
    g('add', '-A'); g('commit', '-q', '-m', 'base')
    const tanda = rama('tanda', { ...estadoNormal, tanda: TANDA })
    assert.deepEqual([tanda.nivel, tanda.auto_merge], ['alto', false])
    assert.ok(tanda.motivos.some((x) => x.archivo === ESTADO && /nunca entra sola/.test(x.regla)))
    assert.equal(rama('normal', estadoNormal).nivel, 'bajo', 'una tarea normal no cambia')
    assert.match(rama('rota', '{ "tanda": ').motivos[0].regla, /estado\.json ilegible/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('#409 · git real: lee el sha de 04-gate.json y compara con head', { skip: !hayGit && 'no hay git' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'riesgo-gate-'))
  const g = (...args) => execFileSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=p@ejemplo.cl', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: dir, encoding: 'utf8' })
  const escribir = (ruta, txt) => { mkdirSync(dirname(join(dir, ruta)), { recursive: true }); writeFileSync(join(dir, ruta), txt) }
  const commit = (msg) => { g('add', '-A'); g('commit', '-q', '-m', msg); return g('rev-parse', 'HEAD').trim() }
  const gate = (extra) => escribir(GATE, JSON.stringify({ ok: true, pasos: [], fecha: '2026-11-09T12:00:00Z', ...extra }))
  const riesgo = (rama) => principal(['base', rama, '--git', GIT], { cwd: dir })
  try {
    g('init', '-q', '-b', 'base')
    escribir('components/a.tsx', 'base\n'); escribir('lib/otra.ts', 'base\n')
    commit('base')
    g('checkout', '-q', '-b', 'pr')
    escribir('components/a.tsx', 'construido\n')
    const probado = commit('construcción')
    gate({ sha: probado }); commit('gate')
    escribir('.fabrica/tareas/300/07-riesgo.json', '{}\n'); commit('informes')
    assert.deepEqual([riesgo('pr').nivel, riesgo('pr').motivos], ['bajo', []], 'después del gate solo informes')

    // la integración avanza en un archivo que la tarea no toca y se mezcla: no cuenta
    g('checkout', '-q', 'base'); escribir('lib/otra.ts', 'otra tarea\n'); commit('otra tarea')
    g('checkout', '-q', 'pr'); g('merge', '-q', '--no-edit', 'base')
    assert.equal(riesgo('pr').nivel, 'bajo', 'una mezcla de la integración no es código de la tarea')

    escribir('components/a.tsx', 'arreglo sin gate\n'); commit('arreglo después del gate')
    const r = riesgo('pr')
    assert.equal(r.nivel, 'medio')
    assert.ok(r.motivos.some((x) => x.archivo === 'components/a.tsx' && /cambió después del gate.* \(sha [0-9a-f]{7} de /.test(x.regla)))

    gate({ sha: 'f'.repeat(40) }); commit('sha que no existe')
    assert.ok(riesgo('pr').motivos.some((x) => x.archivo === GATE && /no pude comprobar/.test(x.regla)))
    gate({}); commit('gate sin sha')
    assert.equal(riesgo('pr').nivel, 'bajo', 'un gate sin «sha» (de antes de #409) no se mira')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('C8 · git real: lee el contenido de lib/ en head y confirma solo el puro', { skip: !hayGit && 'no hay git' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'riesgo-lib-'))
  const g = (...args) => execFileSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=p@ejemplo.cl', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: dir, encoding: 'utf8' })
  const escribir = (ruta, txt) => { mkdirSync(dirname(join(dir, ruta)), { recursive: true }); writeFileSync(join(dir, ruta), txt) }
  const rama = (nombre, ruta, texto) => {
    g('checkout', '-q', 'base'); g('checkout', '-q', '-b', nombre)
    escribir(ruta, `${texto}\n`)
    g('add', '-A'); g('commit', '-q', '-m', nombre)
    return principal(['base', nombre, '--git', GIT], { cwd: dir })
  }
  try {
    g('init', '-q', '-b', 'base')
    escribir('README.md', 'base\n')
    g('add', '-A'); g('commit', '-q', '-m', 'base')
    const puro = rama('puro', 'lib/puro.ts', 'export const uno = 1')
    assert.deepEqual([puro.nivel, puro.confirmacion], ['bajo', CONFIRMADO])
    const conEnv = rama('con-env', 'lib/con-env.ts', 'export const url = process.env.ALGO')
    assert.deepEqual([conEnv.nivel, conEnv.confirmacion], ['bajo', null])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('git real: diff base...head con renombre, borrado y CLAUDE.md anidado', { skip: !hayGit && 'no hay git' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'riesgo-'))
  const g = (...args) => execFileSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=p@ejemplo.cl', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: dir, encoding: 'utf8' })
  const escribir = (ruta, txt) => { mkdirSync(dirname(join(dir, ruta)), { recursive: true }); writeFileSync(join(dir, ruta), txt) }
  try {
    g('init', '-q', '-b', 'base')
    escribir('components/a.tsx', 'uno\ndos\ntres\ncuatro\ncinco\n')
    escribir('components/viejo nombre.tsx', 'x\ny\nz\nw\nv\nu\n')
    escribir('lib/borrar.ts', 'b\n')
    g('add', '-A'); g('commit', '-q', '-m', 'base')
    const base = g('rev-parse', 'HEAD').trim()
    g('checkout', '-q', '-b', 'pr')
    escribir('components/a.tsx', 'uno\ndos\ntres\ncuatro\nseis\n')
    g('mv', 'components/viejo nombre.tsx', 'components/nuevo nombre.tsx')
    g('rm', '-q', 'lib/borrar.ts')
    escribir('components/ui/CLAUDE.md', 'regla\n')
    g('add', '-A'); g('commit', '-q', '-m', 'pr')
    const head = g('rev-parse', 'HEAD').trim()
    // La base avanza con un cambio alto que NO es del PR: «base...head» no debe verlo.
    g('checkout', '-q', 'base')
    escribir('.github/workflows/x.yml', 'on: push\n')
    g('add', '-A'); g('commit', '-q', '-m', 'base avanza')
    const baseNueva = g('rev-parse', 'HEAD').trim()

    const r = principal([baseNueva, head, '--git', GIT], { cwd: dir })
    assert.equal(r.nivel, 'alto')
    assert.equal(r.archivos, 4)
    const archivos = r.motivos.map((x) => x.archivo)
    assert.ok(archivos.includes('components/ui/CLAUDE.md'))
    assert.ok(archivos.includes('lib/borrar.ts'))
    assert.ok(!archivos.some((a) => a.startsWith('.github/')), 'no debe culpar al PR de cambios de la base')
    assert.equal(r.lineas, 2 + 1 + 1) // a.tsx (+1 −1), borrar.ts (−1), CLAUDE.md (+1); el renombre puro suma 0
    assert.equal(principal([base, head, '--git', GIT], { cwd: dir }).nivel, 'alto')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
