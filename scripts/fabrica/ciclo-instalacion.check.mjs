// Integración de la tanda C (INT-1 · DF-107): herramientas, instalar y actualizar solo. Runner de Node, sin
// dependencias, sin red y con datos inventados. Arma en carpetas temporales (borradas al terminar) una «fábrica» con
// la versión siguiente, un proyecto «viejo» y un proyecto «nuevo» con dos fichas, y recorre en local, en el orden de
// la acción de actualización, los pasos que no son de red (decidir, cuerpo, instalador, comprobar, commit y carril).
// Dentro del proyecto mínimo no registra ningún caso: no anida.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { principal as actualizarPrincipal } from './actualizar.mjs'
import { leerConfig, principal as configPrincipal, SKILLS_PROYECTO } from './config.mjs'
import { principal as instalarPrincipal } from './instalar.mjs'
import { principal as manifiestoPrincipal } from './manifiesto.mjs'
import { armar, MARCA } from './proyecto-minimo.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const AQUI = fileURLToPath(import.meta.url)
const RAIZ = join(dirname(AQUI), '..', '..')
const PREFIJO = 'ciclo-instalacion-'
const NOMBRE = 'Tienda de Ensayo'
const REPO = 'acme-demo/tienda-nueva'
const LARGO = 30 * 60_000

// En una copia de la fábrica (factory.config.json con proyecto.es_fabrica false) estas pruebas de integración no
// aplican: arman la fábrica desde la carpeta propia, y eso solo se puede en el repo de la fábrica.
const ES_COPIA = (() => {
  try {
    return JSON.parse(readFileSync(join(RAIZ, 'factory.config.json'), 'utf8').replace(/^\uFEFF/, '')).proyecto?.es_fabrica === false
  } catch {
    return false
  }
})()
const MOTIVO_COPIA = 'copia de la fábrica (es_fabrica false): la integración corre en el repo de la fábrica'

// ── Utilidades ──────────────────────────────────────────────────────────────────────────────────
const leer = (raiz, rel) => readFileSync(join(raiz, ...rel.split('/')), 'utf8')
const escribir = (raiz, rel, texto) => writeFileSync(join(raiz, ...rel.split('/')), texto)
const leerJson = (raiz, rel) => JSON.parse(leer(raiz, rel).replace(/^﻿/, ''))
const escribirJson = (raiz, rel, obj) => escribir(raiz, rel, `${JSON.stringify(obj, null, 2)}\n`)

function entorno(extra = {}) {
  const e = { ...process.env, ...extra }
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'NODE_TEST_CONTEXT']) delete e[k]
  return e
}

/** Corre node con `args` en `cwd`: { codigo, salida (stdout + stderr), stdout }. */
function node(cwd, args, extra = {}) {
  const r = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: entorno(extra), maxBuffer: 256 * 1024 * 1024 })
  return { codigo: r.status, salida: `${r.stdout ?? ''}${r.stderr ?? ''}`, stdout: r.stdout ?? '' }
}

function git(cwd, ...args) {
  const r = spawnSync('git', ['-c', 'user.name=ensayo', '-c', 'user.email=ensayo@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args],
    { cwd, encoding: 'utf8', env: entorno() })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}
const commitear = (cwd, mensaje) => { git(cwd, 'add', '-A'); git(cwd, 'commit', '-q', '--no-verify', '-m', mensaje); return git(cwd, 'rev-parse', 'HEAD') }

/** Llama el `principal` de un script y junta sus dos salidas. */
function llamar(principal, argv) {
  let salida = ''
  const codigo = principal(argv, { escribir: (t) => { salida += t }, error: (t) => { salida += t } })
  return { codigo, salida }
}

/** Todos los archivos bajo `rel` (o el archivo mismo): { ruta relativa → texto }; vacío si no existe. */
function archivosDe(raiz, rel) {
  const abs = join(raiz, ...rel.replace(/^\.\//, '').replace(/\/$/, '').split('/'))
  if (!existsSync(abs)) return {}
  if (!statSync(abs).isDirectory()) return { [rel]: readFileSync(abs, 'utf8') }
  const out = {}
  for (const n of readdirSync(abs, { recursive: true }).map(String).sort()) {
    const f = join(abs, n)
    if (statSync(f).isFile()) out[`${rel.replace(/\/$/, '')}/${n.replace(/\\/g, '/')}`] = readFileSync(f, 'utf8')
  }
  return out
}
const foto = (raiz, rels) => Object.assign({}, ...rels.map((r) => archivosDe(raiz, r)))
/** Todo el árbol de trabajo (sin .git ni .tmp): { ruta → texto }. */
function arbol(raiz) {
  const out = {}
  for (const n of readdirSync(raiz, { recursive: true }).map(String).sort()) {
    const rel = n.replace(/\\/g, '/')
    if (/^\.git(\/|$)/.test(rel) || /^\.tmp(\/|$)/.test(rel)) continue
    if (statSync(join(raiz, n)).isFile()) out[rel] = readFileSync(join(raiz, n), 'utf8')
  }
  return out
}
const cuenta = (texto, trozo) => texto.split(trozo).length - 1
const pruebasDe = (raiz, carpetas) => carpetas.flatMap((d) => readdirSync(join(raiz, d)).filter((n) => n.endsWith('.check.mjs')).sort().map((n) => `${d}/${n}`))

/** Versión de este repo (V) y la siguiente (V+): el número del medio más 1 y el último en 0. */
const V = readFileSync(join(RAIZ, '.fabrica', 'VERSION'), 'utf8').trim()
const MAS = (() => { const [a, b] = V.split('.'); return `${a}.${Number(b) + 1}.0` })()

/** Las dos fichas «A» y «B»: sin escribir ningún nombre de plataforma. */
function dosFichas() {
  let nombres = []
  try { nombres = readdirSync(join(RAIZ, 'plataformas'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() } catch { /* sin fichas */ }
  const ficha = (n) => JSON.parse(readFileSync(join(RAIZ, 'plataformas', n, 'ficha.json'), 'utf8'))
  const A = nombres[0]
  const B = A && nombres.find((n) => ficha(n).skill !== ficha(A).skill)
  return { A, B, ficha }
}
const textoFicha = (n, archivo) => readFileSync(join(RAIZ, 'plataformas', n, archivo), 'utf8').trimEnd()

// ── Las tres carpetas, armadas una sola vez y solo si un caso las pide ─────────────────────────────
const memo = {}
const una = (clave, f) => () => (memo[clave] ??= f())

/** «fábrica»: un armar con la versión siguiente y tres archivos del manifiesto cambiados. */
const fabrica = una('fabrica', () => {
  const d = tmpLimpio(`${PREFIJO}fabrica-`)
  armar({ origen: RAIZ, destino: d })
  escribir(d, '.fabrica/VERSION', `${MAS}\n`)
  writeFileSync(join(d, '.fabrica', 'README.md'), `${leer(d, '.fabrica/README.md')}\nLínea inventada de la versión siguiente.\n`)
  const wf = '.github/workflows/fabrica-actualizar.yml'
  escribir(d, wf, `${leer(d, wf)}\n# comentario inventado de la versión siguiente\n`)
  const r = leerJson(d, '.fabrica/brain/respuestas.json')
  r.respuestas = { ...r.respuestas, 'factory/ejemplo-instala': 'FA-150' }
  escribirJson(d, '.fabrica/brain/respuestas.json', r)
  const g = llamar(manifiestoPrincipal, ['generar', '--raiz', d])
  assert.equal(g.codigo, 0, `no pude rehacer el manifiesto de la fábrica: ${g.salida}`)
  return d
})

/** Lo que una copia debe conservar, para comparar antes y después. */
function rutasPropias(raiz) {
  const c = leerConfig({ raiz }).config
  return ['factory.config.json', ...SKILLS_PROYECTO.map((s) => `.claude/skills/${s}/SKILL.md`), c.rutas.indice, c.rutas.reglas_proyecto, c.rutas.decisiones,
    dirname(c.rutas.spec), c.rutas.spec_mapa, '.github/workflows', '.claude/settings.json']
}

/** «viejo»: un armar en la versión V, copia (es_fabrica falso), con skills propias y un segundo commit («base»). */
const viejo = una('viejo', () => {
  const d = tmpLimpio(`${PREFIJO}viejo-`)
  armar({ origen: RAIZ, destino: d })
  const c = leerJson(d, 'factory.config.json')
  c.proyecto = { ...c.proyecto, es_fabrica: false }
  escribirJson(d, 'factory.config.json', c)
  for (const s of SKILLS_PROYECTO) {
    mkdirSync(join(d, '.claude', 'skills', s), { recursive: true })
    escribir(d, `.claude/skills/${s}/SKILL.md`, `---\nname: ${s}\ndescription: Skill propia inventada de la copia vieja.\n---\n\nTexto propio inventado de la skill ${s}.\n`)
  }
  const base = commitear(d, 'base')
  return { d, base, antes: foto(d, rutasPropias(d)) }
})

/** C1: decidir y cuerpo desde la fábrica hacia «viejo». */
const decision = una('decision', () => {
  const f = fabrica()
  const { d } = viejo()
  const dec = llamar(actualizarPrincipal, ['decidir', '--fabrica', f, '--proyecto', d])
  const salida = join(tmpLimpio(`${PREFIJO}cuerpo-`), 'cuerpo.md')
  const cue = llamar(actualizarPrincipal, ['cuerpo', '--fabrica', f, '--proyecto', d, '--salida', salida])
  return { dec, cue, json: dec.codigo === 0 ? JSON.parse(dec.salida) : null, cuerpo: existsSync(salida) ? readFileSync(salida, 'utf8') : '' }
})

/** C2: la rama y el instalador como los llama la acción (carpeta actual = el proyecto). */
const instalado = una('instalado', () => {
  const f = fabrica()
  const { d } = viejo()
  const { json } = decision()
  assert.ok(json?.rama, 'decidir no dio una rama')
  git(d, 'checkout', '-q', '-b', json.rama)
  const ins = node(d, [join(f, 'scripts', 'fabrica', 'instalar.mjs'), '--desde', f, '--sin-workflows'])
  const comp = llamar(actualizarPrincipal, ['comprobar', '--fabrica', f, '--proyecto', d])
  return { ins, comp, rama: json.rama }
})

/** C4: todo en un commit sobre la rama y el carril de la propia copia. */
const carrilado = una('carrilado', () => {
  const f = fabrica()
  const { d, base } = viejo()
  const { rama, ins } = instalado()
  assert.equal(ins.codigo, 0, ins.salida)
  const punta = commitear(d, 'actualiza la fábrica')
  const cambiadas = git(d, 'diff', '--name-only', `${base}..${punta}`).split('\n').filter(Boolean)
  const carril = node(d, ['scripts/fabrica/carril-actualizacion.mjs', base, rama])
  return { carril, cambiadas, punta, rama, f }
})

const CARRIL = (cwd, base, head) => {
  const r = node(cwd, ['scripts/fabrica/carril-actualizacion.mjs', base, head])
  return { ...r, json: JSON.parse(r.stdout) }
}

/** «nuevo»: `instalar.mjs nuevo` con las dos fichas, en una carpeta vacía. */
const nuevo = una('nuevo', () => {
  const { A, B } = dosFichas()
  const d = tmpLimpio(`${PREFIJO}nuevo-`)
  const r = llamar(instalarPrincipal, ['nuevo', '--nombre', NOMBRE, '--repo', REPO, '--plataformas', `${A},${B}`, '--destino', d, '--desde', RAIZ])
  return { d, ...r }
})

/** C8: «nuevo» como repo git y sus pruebas. */
const nuevoVerde = una('nuevoVerde', () => {
  const { d } = nuevo()
  git(d, 'init', '-q')
  writeFileSync(join(d, '.git', 'info', 'exclude'), '/.tmp/\n', { flag: 'a' })
  const commit = commitear(d, 'proyecto nuevo')
  const tmp = join(d, '.tmp')
  mkdirSync(tmp, { recursive: true })
  const env = { [MARCA]: '1', TMPDIR: tmp, TMP: tmp, TEMP: tmp }
  const archivos = ['herramientas', 'fichas', 'portabilidad', 'config', 'riesgo', 'gitleaks', 'actualizar'].map((n) => `scripts/fabrica/${n}.check.mjs`)
  const runner = node(d, ['--test', '--test-reporter=tap', ...archivos], env)
  const otros = [
    ['brain', node(d, [join(d, 'scripts/brain/verificar-brain.mjs'), '--repo', d])],
    ['mapa', node(d, [join(d, 'scripts/brain/spec-mapa.mjs'), '--check', '--root', d])],
    ['refs', node(d, [join(d, 'scripts/brain/spec-mapa.mjs'), '--refs', '--root', d])],
  ]
  const man = llamar(manifiestoPrincipal, ['verificar', '--raiz', d])
  return { d, commit, runner, otros, man }
})

const fallas = (salida) => salida.split('\n').filter((l) => /^\s*not ok/.test(l)).join('\n') || salida.slice(-2000)

// ── Los casos ───────────────────────────────────────────────────────────────────────────────────
// Dentro del proyecto mínimo no se registra ninguno (C10): no anida y no suma omitidas.
if (ES_COPIA && !process.env[MARCA]) test('ciclo de instalación', { skip: MOTIVO_COPIA }, () => {})
if (!process.env[MARCA] && !ES_COPIA) {
  test('INT-1 · C1 · la copia vieja ve la versión nueva y sus lecciones', () => {
    const { dec, cue, json, cuerpo } = decision()
    const c = leerConfig({ raiz: viejo().d }).config
    assert.equal(dec.codigo, 0, dec.salida)
    assert.equal(cue.codigo, 0, cue.salida)
    assert.equal(json.actualizar, true)
    assert.equal(json.actual, V)
    assert.equal(json.nueva, MAS)
    assert.equal(json.rama, `${c.repo.prefijos_tarea[0]}/actualiza-${MAS}`)
    assert.equal(json.integracion, c.repo.rama_integracion)
    assert.ok(cuerpo.startsWith(`Actualiza la fábrica de la versión ${V} a la ${MAS}.`), cuerpo.slice(0, 120))
    const lineas = cuerpo.split(/\r?\n/)
    assert.ok(lineas.includes('## Lecciones de esta versión'), 'falta el título de las lecciones')
    assert.ok(lineas.includes('- factory/ejemplo-instala → FA-150'), 'falta la respuesta que viaja con la versión')
    assert.deepEqual(lineas.filter((l) => l.startsWith('- FA-')), [], 'no debe listar FA que el proyecto ya tiene')
  })

  test('INT-1 · C2 · el instalador, como lo llama la acción, deja la versión nueva', () => {
    const f = fabrica()
    const { d } = viejo()
    const { ins, comp } = instalado()
    assert.equal(ins.codigo, 0, ins.salida)
    assert.equal(comp.codigo, 0, comp.salida)
    assert.equal(leer(d, '.fabrica/VERSION').trim(), MAS)
    assert.equal(leerJson(d, '.fabrica/manifiesto.json').version, MAS)
    for (const rel of ['.fabrica/README.md', '.fabrica/brain/respuestas.json']) assert.equal(leer(d, rel), leer(f, rel), rel)
    assert.equal(llamar(manifiestoPrincipal, ['verificar', '--raiz', d]).codigo, 0)
    // La acción de este repo llama al mismo instalador, con las mismas opciones.
    const accion = leer(RAIZ, '.github/actions/actualizar/action.yml').split(/\r?\n/).filter((l) => /instalar\.mjs/.test(l) && !/^\s*#/.test(l))
    assert.equal(accion.length, 1, `una sola línea que corre instalar.mjs (hay ${accion.length})`)
    const opciones = accion[0].match(/--[a-z][a-z-]*/g) ?? []
    assert.ok(opciones.includes('--desde') && opciones.includes('--sin-workflows'), accion[0])
    for (const o of opciones) assert.ok(['--desde', '--raiz', '--plataformas', '--sin-workflows'].includes(o), `opción no prevista en la acción: ${o}`)
  })

  test('INT-1 · C3 · la copia conserva su config, sus skills, su brain y sus workflows', () => {
    const f = fabrica()
    const { d, antes } = viejo()
    assert.equal(instalado().ins.codigo, 0)
    const despues = foto(d, rutasPropias(d))
    const sinSettings = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== '.claude/settings.json'))
    assert.deepEqual(sinSettings(despues), sinSettings(antes), 'cambió algo que es de la copia')
    const wf = '.github/workflows/fabrica-actualizar.yml'
    assert.equal(leer(d, wf), antes[wf], 'el workflow de la copia no debe cambiar')
    assert.notEqual(leer(d, wf), leer(f, wf), 'en la fábrica el workflow trae una línea más')
    const a = JSON.parse(antes['.claude/settings.json'])
    const s = leerJson(d, '.claude/settings.json')
    const fs_ = leerJson(f, '.claude/settings.json')
    assert.deepEqual(s.permissions, a.permissions)
    assert.deepEqual(s.hooks, fs_.hooks)
    assert.deepEqual(s.env, fs_.env)
  })

  test('INT-1 · C4 · el carril actualización acepta lo que dejó el instalador', () => {
    const f = fabrica()
    const { d, base } = viejo()
    const { carril, cambiadas, rama } = carrilado()
    assert.equal(carril.codigo, 0, carril.salida)
    const r = JSON.parse(carril.stdout)
    assert.equal(r.ok, true, JSON.stringify(r.motivos))
    assert.deepEqual(r.motivos, [])
    assert.equal(r.archivos, cambiadas.length)
    for (const rel of ['.fabrica/VERSION', '.fabrica/manifiesto.json', '.fabrica/README.md', '.fabrica/brain/respuestas.json']) assert.ok(cambiadas.includes(rel), `falta ${rel} en el diff`)
    const permitidas = ['.fabrica/VERSION', '.fabrica/manifiesto.json', '.fabrica/README.md', '.fabrica/brain/respuestas.json', '.claude/settings.json', '.fabrica/aprendizajes/registro.json', 'CLAUDE.md']
    assert.deepEqual(cambiadas.filter((x) => !permitidas.includes(x)), [], 'el diff trae rutas de más')
    assert.equal(git(d, 'rev-parse', '--abbrev-ref', 'HEAD'), rama)
    assert.notEqual(git(d, 'rev-parse', 'HEAD'), base)
    const otra = node(d, [join(f, 'scripts', 'fabrica', 'instalar.mjs'), '--desde', f, '--sin-workflows'])
    assert.equal(otra.codigo, 0, otra.salida)
    assert.equal(git(d, 'status', '--porcelain'), '', 'la segunda corrida cambió el árbol de trabajo')
  })

  test('INT-1 · C5 · la copia actualizada pasa sus pruebas', { timeout: LARGO }, () => {
    const { d } = viejo()
    carrilado()
    const tmp = join(d, '.tmp')
    mkdirSync(tmp, { recursive: true })
    const pruebas = pruebasDe(d, ['.claude/hooks', 'scripts/fabrica'])
    const runner = node(d, ['--test', '--test-reporter=tap', ...pruebas], { [MARCA]: '1', TMPDIR: tmp, TMP: tmp, TEMP: tmp })
    assert.equal(runner.codigo, 0, fallas(runner.salida))
    assert.match(runner.salida, /^# fail 0$/m)
    const brain = node(d, [join(d, 'scripts/brain/verificar-brain.mjs'), '--repo', d])
    assert.equal(brain.codigo, 0, brain.salida)
    assert.doesNotMatch(brain.salida, /\bERROR\b/)
    for (const op of ['--check', '--refs']) {
      const m = node(d, [join(d, 'scripts/brain/spec-mapa.mjs'), op, '--root', d])
      assert.equal(m.codigo, 0, `spec-mapa ${op}: ${m.salida}`)
    }
  })

  test('INT-1 · C6 · una copia no rehace su manifiesto ni cuela archivos propios o editados', { timeout: LARGO }, () => {
    const f = fabrica()
    const { d } = viejo()
    const { rama, punta } = carrilado()
    const { A, B } = dosFichas()
    const responsable = leerConfig({ raiz: d }).config.proyecto.responsable
    try {
      // (a) una copia no rehace su manifiesto
      const m0 = leer(d, '.fabrica/manifiesto.json')
      assert.equal(llamar(manifiestoPrincipal, ['generar', '--raiz', d]).codigo, 2)
      assert.equal(leer(d, '.fabrica/manifiesto.json'), m0)
      // (b) `nuevo` no pisa un proyecto
      const antes = arbol(d)
      const n = llamar(instalarPrincipal, ['nuevo', '--nombre', NOMBRE, '--repo', REPO, '--plataformas', `${A},${B}`, '--destino', d, '--desde', RAIZ])
      assert.equal(n.codigo, 1, n.salida)
      assert.deepEqual(arbol(d), antes)
      // (c) no se actualiza dos veces
      const c = llamar(actualizarPrincipal, ['decidir', '--fabrica', f, '--proyecto', d])
      assert.equal(c.codigo, 0, c.salida)
      const dc = JSON.parse(c.salida)
      assert.equal(dc.actualizar, false)
      assert.match(dc.motivo, /al día/)
      // (d) un cambio de la config propia no entra solo
      git(d, 'checkout', '-q', '-b', 'prueba-d', punta)
      const cfg = leerJson(d, 'factory.config.json')
      cfg.proyecto = { ...cfg.proyecto, nombre: `${cfg.proyecto.nombre} (otro)` }
      escribirJson(d, 'factory.config.json', cfg)
      commitear(d, 'cambia el nombre')
      const rd = CARRIL(d, punta, 'prueba-d').json
      assert.equal(rd.ok, false)
      const md = rd.motivos.find((x) => x.archivo === 'factory.config.json')
      assert.ok(md, JSON.stringify(rd.motivos))
      assert.ok(md.regla.includes('manifiesto') && md.regla.includes(responsable), md.regla)
      // (e) un archivo de la fábrica editado a mano no entra solo
      git(d, 'checkout', '-q', rama)
      git(d, 'checkout', '-q', '-b', 'prueba-e', punta)
      writeFileSync(join(d, '.fabrica', 'README.md'), `${leer(d, '.fabrica/README.md')}\nLínea inventada a mano.\n`)
      commitear(d, 'edita un archivo de la fábrica')
      const re = CARRIL(d, punta, 'prueba-e').json
      assert.equal(re.ok, false)
      const me = re.motivos.find((x) => x.archivo === '.fabrica/README.md')
      assert.ok(me, JSON.stringify(re.motivos))
      assert.ok(me.regla.includes('huella') && me.regla.includes(MAS), me.regla)
    } finally {
      spawnSync('git', ['checkout', '-q', '-f', rama], { cwd: d, env: entorno() })
    }
  })

  test('INT-1 · C7 · el proyecto nuevo nace con las herramientas, las skills y la regla de sus dos fichas', () => {
    const { A, B, ficha } = dosFichas()
    assert.ok(A && B, 'este repo necesita dos fichas con skills distintas')
    const { d, codigo, salida } = nuevo()
    assert.equal(codigo, 0, salida)
    assert.equal(configPrincipal(['validar', '--raiz', d], { escribir: () => {}, error: () => {} }), 0)
    const h = leerConfig({ raiz: d }).config.herramientas ?? []
    assert.deepEqual(h.map((x) => x.clave).sort(), [A, B].sort())
    for (const n of [A, B]) {
      const e = h.find((x) => x.clave === n)
      const fi = ficha(n)
      for (const k of ['hosts_api', 'secretos', 'riesgo']) assert.deepEqual(e[k], fi[k], `${n}.${k}`)
    }
    const skills = Object.fromEntries(SKILLS_PROYECTO.map((s) => [s, leer(d, `.claude/skills/${s}/SKILL.md`)]))
    for (const n of [A, B]) {
      const seccion = textoFicha(n, 'skill.md')
      for (const [s, t] of Object.entries(skills)) assert.equal(cuenta(t, seccion), s === ficha(n).skill ? 1 : 0, `${n} en la skill ${s}`)
    }
    const tomls = ['.github/gitleaks.toml', 'gitleaks.toml'].filter((r) => existsSync(join(d, r)))
    assert.equal(tomls.length, 1, `un solo gitleaks.toml (hay: ${tomls.join(', ') || 'ninguno'})`)
    for (const n of [A, B]) assert.equal(cuenta(leer(d, tomls[0]), textoFicha(n, 'gitleaks.toml')), 1, `gitleaks de ${n}`)
    const rev = node(d, ['scripts/fabrica/fichas.mjs', 'revisar', '--raiz', d])
    assert.equal(rev.codigo, 0, rev.salida)
    assert.match(rev.salida.split('\n')[0], /^OK/)
    assert.equal(leer(d, '.github/workflows/fabrica-actualizar.yml'), leer(RAIZ, '.github/workflows/fabrica-actualizar.yml'))
    const dec = llamar(actualizarPrincipal, ['decidir', '--fabrica', RAIZ, '--proyecto', d])
    assert.equal(dec.codigo, 0, dec.salida)
    const j = JSON.parse(dec.salida)
    assert.equal(j.actualizar, false)
    assert.match(j.motivo, /al día/)
  })

  test('INT-1 · C8 · el proyecto nuevo con dos fichas nace verde', { timeout: LARGO }, () => {
    const { runner, otros, man } = nuevoVerde()
    assert.equal(runner.codigo, 0, fallas(runner.salida))
    assert.match(runner.salida, /^# fail 0$/m)
    const linea = runner.salida.split('\n').find((l) => /^\s*ok \d+ - C7 · las reglas de las herramientas van al final de la tabla/.test(l))
    assert.ok(linea, 'no aparece el caso C7 de las herramientas como ok')
    assert.ok(!linea.includes('# SKIP'), `el caso C7 se saltó: ${linea}`)
    for (const [nombre, r] of otros) assert.equal(r.codigo, 0, `${nombre}: ${r.salida}`)
    assert.equal(man.codigo, 0, man.salida)
  })

  test('INT-1 · C9 · el proyecto nuevo recibe la versión siguiente sin perder lo que le dieron sus fichas', { timeout: LARGO }, () => {
    const f = fabrica()
    const { d, commit } = nuevoVerde()
    const rutas = ['factory.config.json', ...SKILLS_PROYECTO.map((s) => `.claude/skills/${s}/SKILL.md`), '.github/gitleaks.toml', 'gitleaks.toml', 'docs/brain/puesta-en-marcha.md', dirname(leerConfig({ raiz: d }).config.rutas.spec)]
    const antes = foto(d, rutas)
    assert.ok(Object.keys(antes).some((k) => k.endsWith('gitleaks.toml')), 'el proyecto nuevo trae su gitleaks.toml')
    assert.ok(JSON.parse(antes['factory.config.json']).herramientas?.length === 2, 'la config trae herramientas')
    const dec = llamar(actualizarPrincipal, ['decidir', '--fabrica', f, '--proyecto', d])
    assert.equal(dec.codigo, 0, dec.salida)
    const j = JSON.parse(dec.salida)
    assert.equal(j.actualizar, true, dec.salida)
    assert.equal(j.nueva, MAS)
    const cuerpo = join(tmpLimpio(`${PREFIJO}cuerpo-nuevo-`), 'cuerpo.md')
    assert.equal(llamar(actualizarPrincipal, ['cuerpo', '--fabrica', f, '--proyecto', d, '--salida', cuerpo]).codigo, 0)
    git(d, 'checkout', '-q', '-b', j.rama)
    const ins = node(d, [join(f, 'scripts', 'fabrica', 'instalar.mjs'), '--desde', f, '--sin-workflows'])
    assert.equal(ins.codigo, 0, ins.salida)
    const comp = llamar(actualizarPrincipal, ['comprobar', '--fabrica', f, '--proyecto', d])
    assert.equal(comp.codigo, 0, comp.salida)
    commitear(d, 'actualiza la fábrica')
    const carril = CARRIL(d, commit, j.rama)
    assert.equal(carril.json.ok, true, JSON.stringify(carril.json.motivos))
    assert.deepEqual(carril.json.motivos, [])
    assert.deepEqual(foto(d, rutas), antes, 'cambió algo que le dieron sus fichas')
  })

  test('INT-1 · C10 · dentro del proyecto mínimo la integración no anida', () => {
    const tmp = tmpLimpio(`${PREFIJO}propia-`)
    const propias = () => readdirSync(tmpdir()).filter((n) => n.startsWith(PREFIJO)).length
    const antes = propias()
    const r = node(RAIZ, ['--test', '--test-reporter=tap', AQUI], { [MARCA]: '1', TMPDIR: tmp, TMP: tmp, TEMP: tmp })
    assert.equal(r.codigo, 0, r.salida)
    assert.doesNotMatch(r.salida, /INT-1 ·/, 'dentro del proyecto mínimo no se registra ningún caso INT-1')
    assert.match(r.salida, /^# fail 0$/m)
    assert.match(r.salida, /^# skipped 0$/m)
    assert.deepEqual(readdirSync(tmp), [], 'la corrida anidada dejó carpetas en su temporal')
    assert.equal(propias(), antes, 'la corrida anidada dejó carpetas en la temporal del sistema')
  })
}
