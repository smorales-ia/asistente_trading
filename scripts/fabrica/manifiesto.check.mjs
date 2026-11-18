// Pruebas de scripts/fabrica/manifiesto.mjs (AA13 · ADR-039) con el runner de Node, sin dependencias.
// Corre en test:hooks, o sea en el gate. La última prueba es el chequeo del gate: el manifiesto guardado
// calza con los archivos de la factory de hoy (si cambias uno, regenera con «manifiesto.mjs generar»).
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { SKILLS_PROYECTO } from './config.mjs'
import {
  ARCHIVO, ErrorManifiesto, archivosDeLaFactory, calcular, canonico, diferencias, huella, huellaParcial,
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
    'cambiaste archivos de la factory: regenera el manifiesto con «node scripts/fabrica/manifiesto.mjs generar» y súbelo en el mismo PR (RO-150)')
  assert.ok(Object.keys(guardado.archivos).length >= 80, 'muy pocos archivos en el manifiesto')
  assert.equal(readFileSync(join(RAIZ, ARCHIVO), 'utf8'), serializar(calcular(RAIZ, guardado)), 'el manifiesto no está en su forma generada')
})
