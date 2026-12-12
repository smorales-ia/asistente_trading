// Pruebas de la orden `nuevo` de scripts/fabrica/instalar.mjs (FB-16 · DF-107) con el runner de Node, sin
// dependencias y sin red. El proyecto nuevo se arma en carpetas temporales desde la fábrica donde vive esta prueba,
// con sus dos primeras fichas (orden alfabético).
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { esPalabraDeLaFabrica, leerConfig, principal as configPrincipal, SKILLS_PROYECTO } from './config.mjs'
import { principal } from './instalar.mjs'
import { principal as manifiestoPrincipal } from './manifiesto.mjs'
import { MARCA, SCRIPTS_ANFITRION } from './proyecto-minimo.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const NOMBRE = 'Tienda de Ensayo'
const REPO = 'acme-demo/tienda-nueva'
const DUENO = 'acme-demo'
const SIN_FICHAS = 'sin fichas de plataforma suficientes en la carpeta'

const fichas = (() => {
  try { return readdirSync(join(RAIZ, 'plataformas'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort().slice(0, 2) } catch { return [] }
})()
const hayFichas = fichas.length >= 2
const saltoFichas = hayFichas ? false : SIN_FICHAS
const datosFicha = (clave) => JSON.parse(readFileSync(join(RAIZ, 'plataformas', clave, 'ficha.json'), 'utf8'))
const textoFicha = (clave, archivo) => readFileSync(join(RAIZ, 'plataformas', clave, archivo), 'utf8')

const leer = (raiz, rel) => readFileSync(join(raiz, rel), 'utf8')
const archivos = (raiz) => readdirSync(raiz, { recursive: true }).map(String).sort()

/** Llama la orden `nuevo` por su línea de comandos y junta ambas salidas. */
function nuevo(argv) {
  let salida = ''
  const codigo = principal(['nuevo', ...argv], { escribir: (t) => { salida += t }, error: (t) => { salida += t } })
  return { codigo, salida }
}
const argumentos = (destino, extra = {}) => {
  const a = { '--nombre': NOMBRE, '--repo': REPO, '--plataformas': fichas.join(','), '--destino': destino, '--desde': RAIZ, ...extra }
  return Object.entries(a).filter(([, v]) => v !== undefined).flat()
}

let memo = null
/** El proyecto nuevo de C3, armado una sola vez. */
function proyecto() {
  if (!memo) {
    const destino = tmpLimpio('instalar-nuevo-')
    memo = { destino, ...nuevo(argumentos(destino)) }
  }
  return memo
}

function node(destino, args, env = {}) {
  const e = { ...process.env, ...env }
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'NODE_TEST_CONTEXT']) delete e[k]
  const r = spawnSync(process.execPath, args, { cwd: destino, encoding: 'utf8', env: e })
  return { codigo: r.status, salida: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

test('C1 · argumentos malos salen 2 sin escribir', { skip: saltoFichas }, () => {
  const casos = [
    ['sin nombre', { '--nombre': undefined }, 'nombre'],
    ['repo sin barra', { '--repo': 'sin-barra' }, 'repo'],
    ['plataforma sin ficha', { '--plataformas': 'no-existe-xyz' }, 'no-existe-xyz'],
  ]
  for (const [caso, extra, nombra] of casos) {
    const destino = tmpLimpio('instalar-nuevo-vacio-')
    const r = nuevo(argumentos(destino, extra))
    assert.equal(r.codigo, 2, `${caso}: ${r.salida}`)
    assert.ok(r.salida.includes(nombra), `${caso}: la salida no nombra «${nombra}»: ${r.salida}`)
    assert.deepEqual(readdirSync(destino), [], `${caso}: la carpeta no quedó vacía`)
  }
})

test('C2 · no pisa un proyecto existente', { skip: saltoFichas }, () => {
  const destino = tmpLimpio('instalar-nuevo-existente-')
  writeFileSync(join(destino, 'factory.config.json'), 'no-tocar')
  const antes = archivos(destino)
  const r = nuevo(argumentos(destino))
  assert.equal(r.codigo, 1, r.salida)
  assert.match(r.salida, /ya es un proyecto/i)
  assert.deepEqual(archivos(destino), antes)
  assert.equal(leer(destino, 'factory.config.json'), 'no-tocar')
})

test('C3 · config propia válida con las herramientas de las fichas', { skip: saltoFichas }, () => {
  const { destino, codigo, salida } = proyecto()
  assert.equal(codigo, 0, salida)
  assert.equal(configPrincipal(['validar', '--raiz', destino], { escribir: () => {}, error: () => {} }), 0)
  const c = leerConfig({ raiz: destino }).config
  assert.equal(c.proyecto.nombre, NOMBRE)
  assert.equal(c.repo.github, REPO)
  assert.equal(c.proyecto.responsable, DUENO)
  assert.equal(c.proyecto.mencion_github, DUENO)
  assert.equal(c.proyecto.es_fabrica, false)
  assert.equal(c.repo_fabrica, leerConfig({ raiz: RAIZ }).config.repo_fabrica)
  assert.deepEqual((c.herramientas ?? []).map((h) => h.clave).sort(), [...fichas].sort())
})

test('C4 · nada del proyecto de origen en el proyecto nuevo', { skip: saltoFichas }, () => {
  const { destino } = proyecto()
  const o = leerConfig({ raiz: RAIZ }).config
  // Lo que esta misma prueba le pasa a `nuevo` no es «del origen»: dentro del proyecto nuevo de C9 el origen ya es ese.
  // Una palabra de la propia fábrica («Fábrica») tampoco: la guía y las skills hablan de la fábrica (1.1.0).
  const propios = new Set([NOMBRE, REPO, DUENO])
  const prohibidos = [o.proyecto.nombre, o.proyecto.responsable, o.proyecto.mencion_github, o.repo.github, o.plataformas?.datos?.base_produccion, o.plataformas?.datos?.base_pruebas].filter((v) => Boolean(v) && !propios.has(v) && !esPalabraDeLaFabrica(v))
  const alOrigen = [o.proyecto.nombre, o.repo.github].some((v) => !propios.has(v))
  if (alOrigen) assert.ok(prohibidos.length >= 4, 'la config de origen trae lo que se busca')
  const { repo_fabrica: _fuera, ...efectiva } = leerConfig({ raiz: destino }).config
  const textos = {
    'config efectiva': JSON.stringify(efectiva),
    'docs/brain/puesta-en-marcha.md': leer(destino, 'docs/brain/puesta-en-marcha.md'),
    ...Object.fromEntries(SKILLS_PROYECTO.map((s) => [`skill ${s}`, leer(destino, `.claude/skills/${s}/SKILL.md`)])),
  }
  for (const [donde, texto] of Object.entries(textos))
    for (const p of prohibidos) assert.ok(!texto.includes(p), `${donde} trae «${p}» del proyecto de origen`)
})

test('C5 · manifiesto, skills desde fichas y scripts del anfitrión', { skip: saltoFichas }, () => {
  const { destino } = proyecto()
  let salida = ''
  assert.equal(manifiestoPrincipal(['verificar', '--raiz', destino], { escribir: (t) => { salida += t }, error: (t) => { salida += t } }), 0, salida)
  const skills = Object.fromEntries(SKILLS_PROYECTO.map((s) => {
    const ruta = `.claude/skills/${s}/SKILL.md`
    assert.ok(existsSync(join(destino, ruta)), `falta ${ruta}`)
    const t = leer(destino, ruta)
    assert.match(t, new RegExp(`^name: ${s}$`, 'm'))
    return [s, t]
  }))
  for (const f of fichas) {
    const seccion = textoFicha(f, 'skill.md').trim()
    const en = Object.entries(skills).filter(([, t]) => t.includes(seccion)).map(([s]) => s)
    assert.equal(en.length, 1, `la sección de ${f} debe estar en una sola skill (está en: ${en.join(', ') || 'ninguna'})`)
  }
  assert.ok(existsSync(join(destino, '.github/gitleaks.toml')), 'falta .github/gitleaks.toml')
  const scripts = JSON.parse(leer(destino, 'package.json')).scripts
  assert.equal(scripts['test:hooks'], 'node --test ".claude/hooks/*.check.mjs" "scripts/fabrica/*.check.mjs"')
  assert.equal(scripts['brain:check'], 'node scripts/brain/verificar-brain.mjs')
  assert.equal(scripts['spec:check'], 'node scripts/brain/spec-mapa.mjs --check && node scripts/brain/spec-mapa.mjs --refs')
  assert.equal(scripts['spec:mapa'], 'node scripts/brain/spec-mapa.mjs')
  for (const s of SCRIPTS_ANFITRION) assert.ok(typeof scripts[s] === 'string' && scripts[s].length > 0, `falta el script ${s}`)
})

test('C6 · Spec vacía con capítulos y spec:check en verde', { skip: saltoFichas }, () => {
  const { destino } = proyecto()
  const c = leerConfig({ raiz: destino }).config
  const carpeta = dirname(c.rutas.spec)
  const raizSpec = c.rutas.spec.split('/').pop().replace('_v*.md', '')
  const specs = readdirSync(join(destino, carpeta)).filter((n) => n.startsWith(`${raizSpec}_v`) && n.endsWith('.md'))
  assert.equal(specs.length, 1, `un solo archivo de Spec (hay: ${specs.join(', ')})`)
  assert.ok(specs[0].endsWith('_v0_1_0.md'), specs[0])
  const texto = leer(destino, `${carpeta}/${specs[0]}`)
  for (const i of c.interfaces) assert.ok(texto.split('\n').includes(`# ${i.capitulo_spec}. ${i.nombre}`), `falta el capítulo de ${i.id}`)
  assert.ok(!texto.split('\n').some((l) => /^\| (RF|RN)-/.test(l)), 'la Spec vacía no trae filas de RF ni de RN')
  const mapa = join(destino, 'scripts/brain/spec-mapa.mjs')
  for (const opcion of ['--check', '--refs']) {
    const r = node(destino, [mapa, opcion, '--root', destino])
    assert.equal(r.codigo, 0, `spec-mapa ${opcion}: ${r.salida}`)
  }
})

test('C7 · brain:check en verde en el proyecto nuevo', { skip: saltoFichas }, () => {
  const { destino } = proyecto()
  const r = node(destino, [join(destino, 'scripts/brain/verificar-brain.mjs'), '--repo', destino])
  assert.equal(r.codigo, 0, r.salida)
  assert.doesNotMatch(r.salida, /\bERROR\b/)
})

test('C8 · guía de puesta en marcha con su botón exacto', { skip: saltoFichas }, () => {
  const { destino, salida } = proyecto()
  const guia = leer(destino, 'docs/brain/puesta-en-marcha.md')
  const numeradas = guia.split('\n').filter((l) => /^\d+\.\s/.test(l))
  assert.ok(numeradas.length >= 6, `al menos 6 pasos numerados (hay ${numeradas.length})`)
  for (const l of numeradas) assert.ok(l.includes('Botón:'), `un paso sin «Botón:»: ${l.slice(0, 60)}`)
  for (const t of ['Create repository', 'Ambientes', 'Add API trigger', 'Generate token', 'Cada hora', 'New environment', 'New branch ruleset', 'FABRICA_FIRE_URL', 'FABRICA_FIRE_TOKEN'])
    assert.ok(guia.includes(t), `la guía no trae «${t}»`)
  const orden = ['Create repository', 'Ambientes', 'Add API trigger', 'Cada hora', 'New environment', 'New branch ruleset'].map((t) => guia.indexOf(t))
  assert.deepEqual([...orden].sort((a, b) => a - b), orden, 'los pasos no van en el orden de la spec')
  const c = leerConfig({ raiz: destino }).config
  const dominios = fichas.flatMap((f) => datosFicha(f).dominios_nube)
  const secretos = fichas.flatMap((f) => datosFicha(f).secretos)
  for (const t of [REPO, c.repo.rama_integracion, ...c.repo.ramas_promocion, ...dominios, ...secretos]) assert.ok(guia.includes(t), `la guía no trae «${t}»`)
  assert.ok(!guia.split('\n').some((l) => /<[A-Za-zÁ-ú_-]+>/.test(l)), 'la guía deja un hueco «<palabra>» por llenar')
  for (const t of [...dominios, ...secretos, 'docs/brain/puesta-en-marcha.md']) assert.ok(salida.includes(t), `la salida de nuevo no nombra «${t}»`)
})

test('C10 · siembra el libro mayor: el barrido lo lee y la siembra y el cerebro quedan en verde (issue #10)', { skip: saltoFichas }, () => {
  const { destino, salida } = proyecto()
  const rel = '.fabrica/aprendizajes/registro.json'
  assert.ok(existsSync(join(destino, rel)), `nuevo no sembró ${rel}`)
  assert.ok(salida.includes(rel), 'la salida de nuevo nombra el libro mayor')
  const s = node(destino, [join(destino, 'scripts/fabrica/sembrar-registro.mjs'), '--raiz', destino, '--comprobar'])
  assert.equal(s.codigo, 0, s.salida)
  const c = node(destino, [join(destino, 'scripts/fabrica/cerebro.mjs'), 'comprobar', '--raiz', destino])
  assert.equal(c.codigo, 0, c.salida)
  // el barrido lee el libro de la rama de integración (en una copia con git, para no tocar la carpeta compartida)
  const copia = tmpLimpio('instalar-nuevo-barrido-')
  const git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=ensayo', '-c', 'user.email=ensayo@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd: copia, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr) }
  for (const r of ['factory.config.json', rel]) { mkdirSync(dirname(join(copia, r)), { recursive: true }); writeFileSync(join(copia, r), leer(destino, r)) }
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '--no-verify', '-m', 'semilla')
  git('update-ref', `refs/remotes/origin/${leerConfig({ raiz: destino }).config.repo.rama_integracion}`, 'HEAD')
  const b = node(copia, [join(destino, 'scripts/fabrica/frenos.mjs'), 'barrido', '--raiz', copia, '--sin-fetch', '--json'])
  assert.equal(b.codigo, 0, b.salida)
  assert.equal(JSON.parse(b.salida).tipo, 'completo', b.salida)
})

const anidada = process.env[MARCA] ? 'no aplica · prueba anidada' : saltoFichas
test('C9 · test:hooks en verde en el proyecto nuevo', { skip: anidada, timeout: 30 * 60_000 }, () => {
  const { destino } = proyecto()
  const git = (...a) => {
    const r = spawnSync('git', ['-c', 'user.name=ensayo', '-c', 'user.email=ensayo@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd: destino, encoding: 'utf8' })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
  }
  git('init', '-q')
  writeFileSync(join(destino, '.git', 'info', 'exclude'), '/.tmp/\n', { flag: 'a' })
  git('add', '-A')
  git('commit', '-q', '--no-verify', '-m', 'proyecto nuevo')
  const tmp = join(destino, '.tmp')
  mkdirSync(tmp, { recursive: true })
  const pruebas = ['.claude/hooks', 'scripts/fabrica'].flatMap((d) => readdirSync(join(destino, d)).filter((n) => n.endsWith('.check.mjs')).sort().map((n) => `${d}/${n}`))
  const r = node(destino, ['--test', '--test-reporter=tap', ...pruebas], { [MARCA]: '1', TMPDIR: tmp, TMP: tmp, TEMP: tmp })
  assert.equal(r.codigo, 0, r.salida.split('\n').filter((l) => /^\s*not ok/.test(l)).join('\n') || r.salida.slice(-2000))
  assert.match(r.salida, /^# fail 0$/m)
})
