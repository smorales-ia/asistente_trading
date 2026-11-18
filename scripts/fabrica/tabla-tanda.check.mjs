// Pruebas de scripts/fabrica/tabla-tanda.mjs (T7 · ADR-043). Runner de Node, sin dependencias ni red:
//   pnpm test:hooks
// La prueba con git real usa el git que elige riesgo.mjs (PATH, FABRICA_GIT o GitHub Desktop); si no hay, se salta.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

import { elegirGit, evaluar, principal as riesgo } from './riesgo.mjs'
import { armarTabla, celda, contarCasos, erroresDeTanda, principal } from './tabla-tanda.mjs'

// Ejemplo con el contrato compartido de la tanda (lo define estado.mjs).
const TANDA = {
  fase: 'integracion', rfs: ['RF-01', 'RF-02', 'RF-03'], bloque_actual: 4,
  bloques: [
    { k: 2, nombre: 'lista', rfs: ['RF-02'], base: false, etapa: 'cerrada', resultado: 'parcial', vueltas: 3, causa: 'falta el dato | de prueba', commit: 'b2c3d4e5f6', archivos: ['app/lista/page.tsx', 'components/lista.tsx', 'components/lista.test.tsx'] },
    { k: 1, nombre: 'acceso y rol', rfs: ['RF-01'], base: true, etapa: 'cerrada', resultado: 'listo', vueltas: 1, causa: null, commit: 'a1b2c3d4e5', archivos: ['app/inicio/page.tsx', 'lib/rol.ts', 'lib/rol.test.ts'] },
    { k: 3, nombre: 'acciones', rfs: ['RF-03'], base: false, etapa: 'construccion', resultado: null, vueltas: 0, causa: null, commit: null, archivos: ['app/api/aprobar/route.ts'] },
    { k: 4, nombre: 'integración', rfs: ['INT-1'], base: false, etapa: 'cerrada', resultado: 'bloqueado', vueltas: 3, causa: 'el PDF de prueba no llega', commit: null, archivos: [] },
  ],
}
const c = (ruta, agregadas, borradas = 0, estado = 'M') => ({ estado, ruta, agregadas, borradas })
const CAMBIOS = [
  c('app/inicio/page.tsx', 40, 2), c('lib/rol.ts', 30), c('lib/rol.test.ts', 25),
  c('app/lista/page.tsx', 60, 5), c('components/lista.tsx', 80), c('components/lista.test.tsx', 50),
  c('app/api/aprobar/route.ts', 20),
  c('lib/extra.ts', 7, 1),
  c('.fabrica/tareas/300/estado.json', 900), c('.fabrica/tareas/300/01-spec-RF-01.md', 300),
]
const TESTS = {
  'lib/rol.test.ts': "import { test } from 'vitest'\ntest('C1 · ve su rol', () => {})\ntest.each([1, 2])('C2 · %s', () => {})\n",
  'components/lista.test.tsx': "describe('x', () => {\n  it('C1', () => {})\n  it.skip('C2', () => {})\n  it('C3', () => {})\n})\n",
}
const CAPTURAS = {
  max_rutas: 6, comunes: [],
  rutas: [
    { ruta: '/inicio', nombre: 'inicio', archivos: ['app/inicio/**'] },
    { ruta: '/lista', nombre: 'lista', archivos: ['app/lista/**', 'components/lista.tsx'] },
  ],
}
const tabla = (extra = {}) => armarTabla({ tanda: TANDA, cambios: CAMBIOS, leerArchivo: (r) => TESTS[r], capturas: CAPTURAS, ...extra })
const filaDe = (md, inicio) => md.split('\n').find((l) => l.startsWith(`| ${inicio}`))

test('T7: una fila por bloque, en orden, con bloque · estado · líneas · pruebas · pantallas', () => {
  const md = tabla()
  assert.match(md, /^## Tanda · bloque por bloque\n/)
  assert.match(md, /\*\*4 bloques\*\* · fase \*\*integracion\*\* · ✅ 1 listos · ⚠️ 1 parciales · ⛔ 1 bloqueados · ⏳ 1 en curso/)
  assert.ok(md.includes('| Bloque | RF | Estado | Líneas | Pruebas | Pantallas |'))
  const filas = md.split('\n').filter((l) => /^\| \d/.test(l))
  assert.deepEqual(filas.map((l) => l.split(' | ')[0]), ['| 1 · acceso y rol (base)', '| 2 · lista', '| 3 · acciones', '| 4 · integración'])
  assert.equal(filaDe(md, '1 ·'), '| 1 · acceso y rol (base) | RF-01 | ✅ listo · 1 vuelta · `a1b2c3d` | +95 −2 · 3 archivos | 1 archivo · 2 casos | `/inicio` 📷 |')
})

test('T7: parcial y bloqueado muestran su causa; en curso, su etapa; «|» no corta la tabla', () => {
  const md = tabla()
  assert.match(filaDe(md, '2 ·'), /\| ⚠️ parcial: falta el dato \\\| de prueba · 3 vueltas · `b2c3d4e` \| \+190 −5 · 3 archivos \| 1 archivo · 3 casos \| `\/lista` 📷 \|$/)
  assert.match(filaDe(md, '3 ·'), /\| ⏳ en curso \(construccion\) \| \+20 −0 · 1 archivo \| sin pruebas \| — \|$/)
  assert.match(filaDe(md, '4 ·'), /\| ⛔ bloqueado: el PDF de prueba no llega · 3 vueltas \| — \| sin pruebas \| — \|$/)
  assert.equal(celda('a|b\nc'), 'a\\|b c')
  assert.equal(celda('x'.repeat(200)).length, 140)
})

test('T7: lo que ningún bloque declara sale aparte; el total no cuenta los informes de la tarea', () => {
  const md = tabla()
  assert.match(filaDe(md, '— · fuera'), /revisar: ningún bloque lo declara \| \+7 −1 · 1 archivo \|/)
  assert.ok(md.includes('Fuera de los bloques: `lib/extra.ts`.'))
  assert.match(filaDe(md, '**Total**'), /^\| \*\*Total\*\* \| 3 RF \|  \| \+312 −8 · 8 archivos \| 2 archivos · 5 casos \| 2 pantallas · 2 con foto \|$/)
})

test('T7: pantallas sin foto (pasado el tope del robot) y sin config de capturas', () => {
  const md = tabla({ capturas: { ...CAPTURAS, max_rutas: 1 } })
  assert.match(filaDe(md, '1 ·'), /`\/inicio` 📷 \|$/)
  assert.match(filaDe(md, '2 ·'), /`\/lista` sin foto \|$/)
  assert.match(filaDe(md, '**Total**'), /2 pantallas · 1 con foto \|$/)
  const sin = tabla({ capturas: null })
  assert.match(filaDe(sin, '1 ·'), /\| — \|$/)
  assert.ok(sin.includes('no pude leer .github/capturas.json'))
})

test('T7: el bloque de integración (INT-1) no suma RF; un bloque sin empezar sale «por hacer»', () => {
  const md = tabla()
  assert.match(filaDe(md, '4 ·'), /^\| 4 · integración \| INT-1 \|/)
  assert.match(filaDe(md, '**Total**'), /\| 3 RF \|/)
  const t = { ...TANDA, fase: 'construccion', bloques: [...TANDA.bloques, { k: 5, nombre: 'avisos', rfs: ['RF-04'], base: false, etapa: 'spec', resultado: null, vueltas: 0, causa: null, commit: null, archivos: [] }] }
  const md5 = armarTabla({ tanda: t, cambios: CAMBIOS, leerArchivo: (r) => TESTS[r], capturas: CAPTURAS })
  assert.match(filaDe(md5, '5 ·'), /\| 🕓 por hacer \|/)
  assert.match(md5, /⏳ 1 en curso · 🕓 1 por hacer/)
})

test('T7: arma la tabla con el ejemplo real del contrato (.fabrica/plantillas/estado-tanda.json · ADR-041)', () => {
  const ejemplo = JSON.parse(readFileSync(new URL('../../.fabrica/plantillas/estado-tanda.json', import.meta.url), 'utf8'))
  assert.deepEqual(erroresDeTanda(ejemplo.tanda), [])
  const cambios = [c('lib/acceso.ts', 10), c('lib/acceso.test.ts', 12), c('components/lista.tsx', 30)]
  const md = armarTabla({ tanda: ejemplo.tanda, cambios, leerArchivo: () => "it('C1', () => {})\n", capturas: null })
  assert.match(filaDe(md, '1 ·'), /^\| 1 · acceso y rol \(base\) \| RF-60 \| ✅ listo · 1 vuelta · `<sha de` \| \+22 −0 · 2 archivos \| 1 archivo · 1 caso \|/)
  assert.match(filaDe(md, '2 ·'), /\| ⏳ en curso \(gate\) · 1 vuelta \| \+30 −0 · 1 archivo \| sin pruebas \|/)
  assert.match(filaDe(md, '3 ·'), /\| ⚠️ parcial: spec: RF-62 BLOQUEADA — decisión de producto — <pregunta> \| — \|/)
  // y el mismo estado.json hace alto el riesgo del PR
  const r = evaluar([{ estado: 'M', ruta: 'lib/acceso.ts' }, { estado: 'A', ruta: '.fabrica/tareas/77/estado.json' }], { tanda: { estadoDe: () => ejemplo } })
  assert.equal(r.nivel, 'alto')
})

test('contarCasos: test(), it() y sus variantes al inicio de la línea', () => {
  assert.equal(contarCasos(TESTS['lib/rol.test.ts']), 2)
  assert.equal(contarCasos(TESTS['components/lista.test.tsx']), 3)
  assert.equal(contarCasos("const x = test('no al inicio')\n// test( comentario no\n"), 0)
  assert.equal(contarCasos(undefined), 0)
})

test('sin tanda o sin bloques no hay tabla (y dice por qué)', () => {
  assert.match(erroresDeTanda(undefined)[0], /no es una tanda/)
  assert.match(erroresDeTanda({ fase: 'specs', rfs: ['RF-01'] })[0], /no tiene bloques/)
  assert.deepEqual(erroresDeTanda({ bloques: [{ nombre: 'x' }, 3] }), ['bloques[0].k: falta el número del bloque', 'bloques[1]: no es un objeto'])
  assert.throws(() => armarTabla({ tanda: null, cambios: [] }), /no es una tanda/)
})

test('CLI: argumentos inválidos', () => {
  assert.throws(() => principal([]), /uso:/)
  assert.throws(() => principal(['../x']), /no válidos/)
  assert.throws(() => principal(['300', '--upload-pack=x', 'HEAD']), /no válidos/)
  assert.throws(() => principal(['no-existe-999'], { cwd: tmpdir() }), /no encontré/)
})

// «Listo cuando» de T7: el PR de una tanda muestra la tabla y sale riesgo alto (los dos scripts sobre el mismo repo).
const GIT = elegirGit()
const hayGit = spawnSync(GIT, ['--version'], { encoding: 'utf8' }).status === 0

test('T7 · git real: el PR de una tanda trae la tabla por bloque y sale riesgo alto', { skip: !hayGit && 'no hay git' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tabla-tanda-'))
  const g = (...args) => execFileSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=p@ejemplo.cl', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: dir, encoding: 'utf8' })
  const escribir = (ruta, txt) => { mkdirSync(dirname(join(dir, ruta)), { recursive: true }); writeFileSync(join(dir, ruta), txt) }
  try {
    g('init', '-q', '-b', 'base')
    escribir('README.md', 'base\n')
    g('add', '-A'); g('commit', '-q', '-m', 'base')
    g('checkout', '-q', '-b', 'tanda')
    escribir('lib/rol.ts', 'uno\ndos\n')
    escribir('lib/rol.test.ts', TESTS['lib/rol.test.ts'])
    escribir('components/lista.tsx', 'a\n')
    const tanda = { ...TANDA, bloques: [
      { ...TANDA.bloques[1], archivos: ['lib/rol.ts', 'lib/rol.test.ts'] },
      { ...TANDA.bloques[0], archivos: ['components/lista.tsx'] },
    ] }
    escribir('.fabrica/tareas/300/estado.json', JSON.stringify({ id: '300', etapa: 'auditoria', vueltas: 0, historial: [], tanda }, null, 2))
    g('add', '-A'); g('commit', '-q', '-m', 'bloque 1/2 y 2/2')
    const md = principal(['300', 'base', 'tanda', '--git', GIT], { cwd: dir })
    assert.match(md, /\| 1 · acceso y rol \(base\) \| RF-01 \| ✅ listo · 1 vuelta · `a1b2c3d` \| \+5 −0 · 2 archivos \| 1 archivo · 2 casos \| — \|/)
    assert.match(md, /\| 2 · lista \| RF-02 \| ⚠️ parcial: .* \| \+1 −0 · 1 archivo \| sin pruebas \|/)
    assert.ok(md.includes('no pude leer .github/capturas.json'), 'el repo de prueba no tiene capturas.json')
    const r = riesgo(['base', 'tanda', '--git', GIT], { cwd: dir })
    assert.deepEqual([r.nivel, r.auto_merge], ['alto', false])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
