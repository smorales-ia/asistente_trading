// Pruebas de scripts/fabrica/manifiesto.mjs (AA13 · DF-039) con el runner de Node, sin dependencias.
// Corre en test:hooks, o sea en el gate. La última prueba es el chequeo del gate: el manifiesto guardado
// calza con los archivos de la factory de hoy (si cambias uno, regenera con «manifiesto.mjs generar»).
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { SKILLS_PROYECTO } from './config.mjs'
import {
  ARCHIVO, CARPETAS, ErrorManifiesto, archivosDeLaFactory, calcular, canonico, diferencias, huella, huellaParcial,
  leerManifiesto, principal, serializar,
} from './manifiesto.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const temporales = []
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }) })

/** Un repo de juguete con algo de factory, una skill de proyecto, un archivo del proyecto y settings.json. */
function repoDeJuguete() {
  const raiz = mkdtempSync(join(tmpdir(), 'manifiesto-'))
  temporales.push(raiz)
  const escribir = (rel, t) => { mkdirSync(dirname(join(raiz, rel)), { recursive: true }); writeFileSync(join(raiz, rel), t) }
  escribir('.fabrica/VERSION', '1.2.3\n')
  escribir('.fabrica/README.md', '# factory\n')
  escribir('.claude/hooks/guardia.mjs', 'export const x = 1\n')
  escribir('.claude/agents/a.md', '---\nname: a\n---\n')
  escribir('.claude/skills/fabrica/SKILL.md', 'skill de la factory\n')
  escribir(`.claude/skills/${SKILLS_PROYECTO[0]}/SKILL.md`, 'skill del proyecto\n')
  escribir('scripts/fabrica/uno.mjs', 'console.log(1)\n')
  escribir('scripts/fabrica/sub/dos.mjs', 'console.log(2)\n')
  escribir('.github/workflows/propio.yml', 'name: propio\n')
  escribir('app/page.tsx', 'export default 1\n')
  escribir('.claude/settings.json', JSON.stringify({ env: { A: '1' }, permissions: { allow: ['x'] }, hooks: { Stop: [] } }))
  return { raiz, escribir }
}

const silencio = { escribir: () => {}, error: () => {} }

test('la huella no cambia con los saltos de línea de Windows', () => {
  assert.equal(huella('a\r\nb\r\n'), huella('a\nb\n'))
  assert.notEqual(huella('a\nb\n'), huella('a\nc\n'))
  assert.match(huella(''), /^sha256-[A-Za-z0-9+/]{43}=$/)
  assert.doesNotMatch(huella('x'), /[0-9a-f]{40}/, 'sin hex largo: gitleaks lo confunde con un token')
})

test('un parcial solo mira sus claves y no depende del orden', () => {
  assert.equal(canonico({ b: 1, a: [2, { d: 1, c: 2 }] }), '{"a":[2,{"c":2,"d":1}],"b":1}')
  const base = huellaParcial('{"hooks":{"x":1},"env":{"A":"1"},"permissions":{"allow":[]}}', ['env', 'hooks'])
  assert.equal(huellaParcial('{"env":{"A":"1"},"permissions":{"allow":["otra"]},"hooks":{"x":1}}', ['hooks', 'env']), base, 'los permisos son del proyecto')
  assert.notEqual(huellaParcial('{"env":{"A":"1"},"hooks":{"x":2}}', ['env', 'hooks']), base, 'un hook distinto cambia la huella')
  assert.throws(() => huellaParcial('{malo', ['env']), ErrorManifiesto)
})

test('qué es de la factory: carpetas y sueltos, sin skills de proyecto, ni deriva, ni parciales, ni lo demás', () => {
  const { raiz } = repoDeJuguete()
  assert.deepEqual(archivosDeLaFactory(raiz), [
    '.claude/agents/a.md', '.claude/hooks/guardia.mjs', '.claude/skills/fabrica/SKILL.md', '.fabrica/README.md',
    '.github/workflows/propio.yml', 'scripts/fabrica/sub/dos.mjs', 'scripts/fabrica/uno.mjs',
  ])
  assert.ok(!archivosDeLaFactory(raiz, { deriva: { '.github/workflows/propio.yml': 'del proyecto' } }).includes('.github/workflows/propio.yml'))
})

test('generar y verificar: calza, y detecta archivo cambiado, nuevo, borrado, parcial y versión', () => {
  const { raiz, escribir } = repoDeJuguete()
  assert.equal(principal(['verificar', '--raiz', raiz], silencio), 1, 'sin manifiesto no calza')
  assert.equal(principal(['generar', '--raiz', raiz], silencio), 0)
  assert.equal(principal(['verificar', '--raiz', raiz], silencio), 0)
  const m = leerManifiesto(raiz)
  assert.equal(m.version, '1.2.3')
  assert.deepEqual(Object.keys(m.parciales), ['.claude/settings.json'])
  assert.ok(!Object.hasOwn(m.archivos, '.claude/settings.json') && !Object.hasOwn(m.archivos, 'app/page.tsx'))

  const tipos = () => diferencias(leerManifiesto(raiz), calcular(raiz)).map((d) => `${d.tipo} ${d.ruta}`).sort()
  escribir('scripts/fabrica/uno.mjs', 'console.log(10)\n')
  escribir('scripts/fabrica/tres.mjs', 'x\n')
  unlinkSync(join(raiz, '.claude/agents/a.md'))
  escribir('app/page.tsx', 'cambio del proyecto: no cuenta\n')
  escribir('.claude/settings.json', JSON.stringify({ env: { A: '1' }, permissions: { allow: ['y', 'z'] }, hooks: { Stop: [] } }))
  assert.deepEqual(tipos(), ['cambio scripts/fabrica/uno.mjs', 'falta .claude/agents/a.md', 'nuevo scripts/fabrica/tres.mjs'], 'los permisos del proyecto no cuentan')
  escribir('.claude/settings.json', JSON.stringify({ env: { A: '1' }, permissions: {}, hooks: { Stop: [{ hooks: [] }] } }))
  escribir('.fabrica/VERSION', '1.3.0\n')
  assert.ok(tipos().includes('parcial .claude/settings.json'))
  assert.ok(tipos().includes('version .fabrica/VERSION'))

  let salida = ''
  assert.equal(principal(['verificar', '--raiz', raiz], { escribir: (t) => { salida += t }, error: () => {} }), 1)
  assert.match(salida, /manifiesto\.mjs generar/, 'el aviso dice cómo arreglarlo')
  assert.equal(principal(['generar', '--raiz', raiz], silencio), 0)
  assert.equal(principal(['verificar', '--raiz', raiz], silencio), 0)
})

test('generar conserva la deriva y las claves de los parciales que se declararon a mano', () => {
  const { raiz } = repoDeJuguete()
  principal(['generar', '--raiz', raiz], silencio)
  const m = leerManifiesto(raiz)
  m.deriva = { '.github/workflows/propio.yml': 'workflow del proyecto' }
  m.parciales['.claude/settings.json'].claves = ['hooks']
  writeFileSync(join(raiz, ARCHIVO), serializar(m))
  principal(['generar', '--raiz', raiz], silencio)
  const n = leerManifiesto(raiz)
  assert.deepEqual(n.deriva, { '.github/workflows/propio.yml': 'workflow del proyecto' })
  assert.deepEqual(n.parciales['.claude/settings.json'].claves, ['hooks'])
  assert.ok(!Object.hasOwn(n.archivos, '.github/workflows/propio.yml'))
  assert.equal(principal(['verificar', '--raiz', raiz], silencio), 0)
})

test('un manifiesto o una versión mal formados fallan con un motivo, nunca calzan', () => {
  const { raiz, escribir } = repoDeJuguete()
  escribir(ARCHIVO, '{malo')
  assert.throws(() => leerManifiesto(raiz), /ilegible/)
  escribir(ARCHIVO, JSON.stringify({ version: '1', archivos: { a: 'x' }, parciales: {}, deriva: { b: '' } }))
  assert.throws(() => leerManifiesto(raiz), (e) => /version/.test(e.message) && /huella inválida/.test(e.message) && /motivo/.test(e.message))
  assert.equal(principal(['verificar', '--raiz', raiz], silencio), 1)
  escribir('.fabrica/VERSION', 'uno\n')
  rmSync(join(raiz, ARCHIVO))
  assert.equal(principal(['generar', '--raiz', raiz], silencio), 1)
  assert.equal(principal(['otra'], silencio), 2)
  assert.equal(principal(['verificar', '--nada'], silencio), 2)
})

test('gate: el manifiesto de la factory calza con los archivos de hoy', () => {
  const guardado = leerManifiesto(RAIZ)
  assert.ok(guardado, `falta ${ARCHIVO}: créalo con «node scripts/fabrica/manifiesto.mjs generar»`)
  const d = diferencias(guardado, calcular(RAIZ, guardado))
  assert.deepEqual(d.map((x) => `${x.tipo} ${x.ruta}`), [],
    'cambiaste archivos de la factory: regenera el manifiesto con «node scripts/fabrica/manifiesto.mjs generar» y súbelo en el mismo PR')
  assert.ok(Object.keys(guardado.archivos).length >= 80, 'muy pocos archivos en el manifiesto')
  assert.equal(readFileSync(join(RAIZ, ARCHIVO), 'utf8'), serializar(calcular(RAIZ, guardado)), 'el manifiesto no está en su forma generada')
})

// FB-06 · una copia nunca edita la fábrica: un cambio solo calza si está declarado, con motivo, en desvios.json.
const DESVIOS = '.fabrica/desvios.json'

/** Repo de juguete con el manifiesto recién generado. */
function repoGenerado() {
  const r = repoDeJuguete()
  assert.equal(principal(['generar', '--raiz', r.raiz], silencio), 0)
  return r
}

/** Corre «verificar» y devuelve código y salidas. */
function verificar(raiz, extra = []) {
  let salida = ''
  let errores = ''
  const codigo = principal(['verificar', '--raiz', raiz, ...extra], { escribir: (t) => { salida += t }, error: (t) => { errores += t } })
  return { codigo, salida, errores }
}

/** La comprobación del gate (la misma de «gate: el manifiesto…»): diferencias que quedan tras aplicar los desvíos. */
function chequeoDelGate(raiz) {
  const { codigo, salida } = verificar(raiz, ['--json'])
  const json = JSON.parse(salida)
  assert.equal(codigo === 0, json.calza)
  return json.diferencias.map((x) => `${x.tipo} ${x.ruta}`)
}

test('FB-06 · C1 · un archivo cambiado sin desvío hace fallar verificar', () => {
  const { raiz, escribir } = repoGenerado()
  escribir('scripts/fabrica/uno.mjs', 'console.log(10)\n')
  const r = verificar(raiz)
  assert.equal(r.codigo, 1)
  assert.match(r.salida, /scripts\/fabrica\/uno\.mjs/)
})

test('FB-06 · C2 · un cambio declarado en desvíos calza y se informa', () => {
  const { raiz, escribir } = repoGenerado()
  escribir('scripts/fabrica/uno.mjs', 'console.log(10)\n')
  escribir(DESVIOS, JSON.stringify({ 'scripts/fabrica/uno.mjs': 'ajuste local de prueba' }))
  const r = verificar(raiz)
  assert.equal(r.codigo, 0)
  assert.match(r.salida, /scripts\/fabrica\/uno\.mjs/)
  assert.match(r.salida, /ajuste local de prueba/)
  const j = verificar(raiz, ['--json'])
  assert.equal(j.codigo, 0)
  assert.equal(JSON.parse(j.salida).calza, true)
})

test('FB-06 · C3 · el desvío de un archivo no excusa a otro', () => {
  const { raiz, escribir } = repoGenerado()
  escribir('scripts/fabrica/uno.mjs', 'console.log(10)\n')
  escribir('scripts/fabrica/sub/dos.mjs', 'console.log(20)\n')
  escribir(DESVIOS, JSON.stringify({ 'scripts/fabrica/sub/dos.mjs': 'ajuste local de prueba' }))
  const r = verificar(raiz)
  assert.equal(r.codigo, 1)
  assert.match(r.salida, /scripts\/fabrica\/uno\.mjs/)
  const lineaUno = r.salida.split('\n').find((l) => l.includes('scripts/fabrica/uno.mjs')) ?? ''
  assert.doesNotMatch(lineaUno, /ajuste local de prueba/, 'uno.mjs no se presenta como desvío declarado')
  assert.doesNotMatch(lineaUno, /desv[ií]o/i)
})

test('FB-06 · C4 · un desvío no excusa un archivo borrado', () => {
  const { raiz, escribir } = repoGenerado()
  unlinkSync(join(raiz, '.claude/agents/a.md'))
  escribir(DESVIOS, JSON.stringify({ '.claude/agents/a.md': 'ajuste local de prueba' }))
  const r = verificar(raiz)
  assert.equal(r.codigo, 1)
  assert.match(r.salida, /\.claude\/agents\/a\.md/)
})

test('FB-06 · C5 · desvíos ilegibles o sin motivo fallan con un motivo', () => {
  const { raiz, escribir } = repoGenerado()
  escribir(DESVIOS, 'esto no es json {')
  const a = verificar(raiz)
  assert.equal(a.codigo, 1)
  assert.match(a.errores, /desvios\.json/)
  escribir(DESVIOS, JSON.stringify({ 'scripts/fabrica/uno.mjs': '' }))
  const b = verificar(raiz)
  assert.equal(b.codigo, 1)
  assert.match(b.errores, /desvios\.json/)
})

test('FB-06 · C6 · el chequeo del gate aplica los desvíos', () => {
  const { raiz, escribir } = repoGenerado()
  escribir('scripts/fabrica/uno.mjs', 'console.log(10)\n')
  assert.deepEqual(chequeoDelGate(raiz), ['cambio scripts/fabrica/uno.mjs'], 'sin la entrada falla nombrando la ruta')
  escribir(DESVIOS, JSON.stringify({ 'scripts/fabrica/uno.mjs': 'ajuste local de prueba' }))
  assert.deepEqual(chequeoDelGate(raiz), [], 'con la entrada pasa')
})

// El nombre del archivo de una decisión se arma por partes: este archivo está en el manifiesto y no debe traer una
// cita escrita entera (FB-04 · S1).
const DECISION = 'D' + 'F-950-prueba.md'

test('FB-04 · C11 · el cerebro de la fábrica entra al manifiesto', () => {
  assert.ok(CARPETAS.includes('.fabrica/brain'), 'CARPETAS incluye .fabrica/brain')

  // En un repo de juguete: todo lo que cuelga de .fabrica/brain es de la factory.
  const { raiz, escribir } = repoDeJuguete()
  escribir('.fabrica/brain/README.md', '# cerebro\n')
  escribir('.fabrica/brain/reglas.md', '# reglas\n')
  escribir(`.fabrica/brain/decisiones/${DECISION}`, '# decisión\n')
  assert.deepEqual(archivosDeLaFactory(raiz).filter((r) => r.startsWith('.fabrica/brain/')),
    ['.fabrica/brain/README.md', `.fabrica/brain/decisiones/${DECISION}`, '.fabrica/brain/reglas.md'])

  // En la factory real: el manifiesto guardado trae el cerebro y calza con los archivos de hoy.
  const guardado = leerManifiesto(RAIZ)
  const claves = Object.keys(guardado.archivos)
  assert.ok(claves.includes('.fabrica/brain/README.md'), 'el manifiesto trae .fabrica/brain/README.md')
  assert.ok(claves.includes('.fabrica/brain/reglas.md'), 'el manifiesto trae .fabrica/brain/reglas.md')
  const decisiones = readdirSync(join(RAIZ, '.fabrica/brain/decisiones')).filter((n) => /^DF-\d{3}-.+\.md$/.test(n))
  assert.ok(decisiones.length >= 1, 'hay al menos una decisión en .fabrica/brain/decisiones')
  for (const n of decisiones) assert.ok(claves.includes(`.fabrica/brain/decisiones/${n}`), `el manifiesto trae ${n}`)
  assert.equal(principal(['verificar', '--raiz', RAIZ], silencio), 0, 'manifiesto.mjs verificar sale 0')
})

// FB-15 · C13 · en una copia de la fábrica (`proyecto.es_fabrica` = false) «generar» no escribe: sale 2.
test('C13 · generar en una copia sale 2', () => {
  const { raiz, escribir } = repoGenerado()
  const antes = readFileSync(join(raiz, ARCHIVO), 'utf8')
  escribir('scripts/fabrica/uno.mjs', 'console.log(10)\n')
  escribir('factory.config.json', JSON.stringify({ proyecto: { es_fabrica: false } }))
  let errores = ''
  assert.equal(principal(['generar', '--raiz', raiz], { escribir: () => {}, error: (t) => { errores += t } }), 2)
  assert.ok(errores.length > 0, 'dice por qué')
  assert.equal(readFileSync(join(raiz, ARCHIVO), 'utf8'), antes, 'el manifiesto queda igual byte a byte')
  escribir('factory.config.json', JSON.stringify({ proyecto: { es_fabrica: true } }))
  assert.equal(principal(['generar', '--raiz', raiz], silencio), 0, 'con es_fabrica = true sigue como hoy')
  unlinkSync(join(raiz, 'factory.config.json'))
  escribir('scripts/fabrica/uno.mjs', 'console.log(11)\n')
  assert.equal(principal(['generar', '--raiz', raiz], silencio), 0, 'sin config sigue como hoy')
})

// FB-18 · C9 · una copia no rehace su manifiesto: la huella del manifiesto sigue siendo la de la versión publicada.
test('FB-18 · C9 · una copia no rehace su manifiesto', () => {
  const { raiz, escribir } = repoGenerado()
  const antes = readFileSync(join(raiz, ARCHIVO), 'utf8')
  escribir('factory.config.json', JSON.stringify({ proyecto: { es_fabrica: false } }))
  let errores = ''
  assert.equal(principal(['generar', '--raiz', raiz], { escribir: () => {}, error: (t) => { errores += t } }), 2)
  assert.ok(errores.includes('copia'), errores)
  assert.equal(readFileSync(join(raiz, ARCHIVO), 'utf8'), antes, 'el manifiesto queda idéntico')
  assert.equal(principal(['verificar', '--raiz', raiz], silencio), 0, 'verificar sigue igual en una copia')
  escribir('factory.config.json', JSON.stringify({ proyecto: { es_fabrica: true } }))
  assert.equal(principal(['generar', '--raiz', raiz], silencio), 0, 'con es_fabrica = true, generar como hoy')
  unlinkSync(join(raiz, 'factory.config.json'))
  assert.equal(principal(['generar', '--raiz', raiz], silencio), 0, 'sin factory.config.json, generar como hoy')
})
