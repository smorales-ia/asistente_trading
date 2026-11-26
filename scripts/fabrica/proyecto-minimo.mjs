#!/usr/bin/env node
// Proyecto mínimo de prueba (FB-01 · DF-107). Node puro, sin dependencias.
//
//   node scripts/fabrica/proyecto-minimo.mjs probar [--raiz <carpeta de origen>]   0 = ninguna prueba falló · 1 = alguna falló
//
// Arma en una carpeta nueva bajo la temporal del sistema un repo de mentira con los archivos del manifiesto del
// origen (sin la app ni su código), con una config propia (otro nombre de proyecto, otras bases, otro repo, otras
// ramas, otros topes, otro scope, otro gate, otras reglas de riesgo y otras plantillas: FB-02 · C6), con el esqueleto
// que la fábrica espera de cualquier anfitrión (`package.json` con sus scripts y las rutas de su config: FB-05) y corre ahí, con
// el runner de Node, cada prueba `*.check.mjs` del manifiesto. Así «la factory es portable» deja de ser una promesa
// y pasa a ser algo que se prueba en cada PR (dentro de test:hooks).
//
// No escribe fuera de la carpeta temporal: el origen solo se lee, las pruebas usan como carpeta temporal una que
// cuelga del proyecto mínimo, git se configura solo por comando (nunca la config del usuario) y la carpeta se borra
// al terminar, pase o falle (la razón está en tmp-limpio.mjs).
//
// EXCLUSIONES (ruta → motivo, con el criterio de FB-02) declara las pruebas que aún no pasan en el proyecto mínimo:
// no se corren, pero se cuentan y se listan. Llevarla a cero es FB-02 · C5. Ningún caso se salta por nombre desde
// fuera del archivo. Un caso que el propio archivo salta se cuenta en «no aplican» si su motivo empieza con una forma
// de FORMAS_NO_APLICA (se lista con su archivo y su motivo) y, si no trae motivo o trae otro, en «omitidas».
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ARCHIVO as ARCHIVO_CONFIG, CLAVE_FUENTE, POR_DEFECTO } from './config.mjs'
import { ARCHIVO as ARCHIVO_MANIFIESTO, ARCHIVO_VERSION, leerManifiesto } from './manifiesto.mjs'

const RAIZ_FACTORY = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Variable que reciben las pruebas que corren dentro del proyecto mínimo (así la propia prueba no anida, C10). */
export const MARCA = 'FABRICA_PROYECTO_MINIMO'
/** Carpeta temporal de las pruebas, dentro del proyecto mínimo (fuera de git: va en .git/info/exclude). */
export const CARPETA_TMP = '.tmp'
/** Tope por archivo de prueba: una que se cuelga cuenta como fallida en vez de colgar el gate. */
const TOPE_MS = 15 * 60_000

/**
 * Pruebas del manifiesto que aún no pasan en el proyecto mínimo (ruta → motivo con el criterio de FB-02 que la
 * devuelve). Una excluida no se corre. FB-02 · C5 la deja vacía. Se vació en la autoreparación de la tanda #894
 * (FA-187, 22-nov-2026): el caso #408 de ceguera.check.mjs (núcleo) arma su propia raíz, lo que destraba también
 * entorno.check.mjs; al-dia.check.mjs ya no compara a mano la rama del origen (lo hace config.check.mjs, «igual al
 * origen ·»); alcance.mjs no sube más allá de la carpeta temporal; y formularios.check.mjs pasó a «deriva» del
 * manifiesto (es del proyecto y no viaja).
 */
export const EXCLUSIONES = Object.freeze({})

// Los valores inventados se arman por partes: si quedaran literales en este archivo, portabilidad.check.mjs (que
// dentro del proyecto mínimo busca las palabras de SU config) los encontraría aquí.
const inventado = (...partes) => partes.join(' ')
const pegado = (...partes) => partes.join('')
const NOMBRE_MINIMO = inventado('Proyecto', 'de', 'ensayo')
// Sin guiones: la guardia exige que el identificador de la base sea una sola palabra (\w+).
const BASE_PRODUCCION = pegado('base', 'Ficticia', 'Uno')
const BASE_PRUEBAS = pegado('base', 'Ficticia', 'Dos')
// Distintos también de los «otros valores» que las pruebas ya usan como fixture (acme/tienda, develop, trunk).
const REPO = pegado('demo', '-org', '/', 'vitri', 'na')
const INTEGRACION = pegado('desa', 'rrollo')
const PREPRODUCCION = pegado('pre', 'prod')
const PRODUCCION = pegado('esta', 'ble')
const SCOPE = pegado('mod', '-', 'ensayo')
// Spec de juguete (INT-1 · C3 y C4): todo proyecto con la fábrica tiene `rutas.spec`; el mínimo trae una inventada,
// con otro nombre que la del origen y pocas líneas. Nunca una copia de la Spec ni de otro documento del origen.
const SPEC_RAIZ = pegado('Ensayo', '_Especificacion')
export const SPEC_VERSION = '0.1.0'

const leerJson = (ruta) => JSON.parse(fs.readFileSync(ruta, 'utf8').replace(/^﻿/, ''))

/**
 * Config del proyecto mínimo: la del origen (o la de por defecto) con otro nombre, otras bases y, desde FB-02 · C6,
 * otro repo, otras ramas, otros topes, otro scope, otro gate, otras reglas de riesgo y otras plantillas. Las ramas
 * protegidas del origen se conservan y se suman las nuevas (la config exige que las de integración, producción y
 * promoción estén protegidas). `repo_fabrica` sigue siendo el del origen: el proyecto mínimo es una copia.
 */
export function configMinima(origen) {
  const ruta = path.join(origen, ARCHIVO_CONFIG)
  const c = fs.existsSync(ruta) ? leerJson(ruta) : JSON.parse(JSON.stringify(POR_DEFECTO))
  c.proyecto = { ...(c.proyecto ?? {}), nombre: NOMBRE_MINIMO }
  c.plataformas = c.plataformas ?? {}
  c.plataformas.datos = { ...(c.plataformas.datos ?? {}), base_produccion: BASE_PRODUCCION, base_pruebas: BASE_PRUEBAS }
  const repo = { ...POR_DEFECTO.repo, ...(c.repo ?? {}) }
  const promocion = [PREPRODUCCION, PRODUCCION]
  c.repo = {
    ...repo, github: REPO, rama_integracion: INTEGRACION, rama_produccion: PRODUCCION, ramas_promocion: promocion,
    ramas_protegidas: [...new Set([...repo.ramas_protegidas, INTEGRACION, ...promocion])],
  }
  const frenos = { ...POR_DEFECTO.frenos, ...(c.frenos ?? {}) }
  c.frenos = { ...frenos, tope_pr: frenos.tope_pr + 2, tope_revision: frenos.tope_revision + 3 }
  c.commits = { ...POR_DEFECTO.commits, ...(c.commits ?? {}), scope_por_defecto: SCOPE }
  c.gate = { ...(c.gate ?? {}), completo: ['typecheck', 'test', 'test:hooks'], liviano: ['test:hooks'],
    entorno: [{ paso: 'test', variable: 'ENSAYO_PUBLICO', valor: 'uno' }] }
  c.riesgo = {
    ...(c.riesgo ?? {}),
    reglas_proyecto: [
      { nivel: 'alto', patron: 'infra/pagos/**', motivo: 'cobros con dinero real (inventada)', excepto_tests: false },
      { nivel: 'medio', patron: 'src/cliente-api.ts', motivo: 'cliente de la API externa (inventada)', excepto_tests: true },
    ],
  }
  const rutas = { ...(c.rutas ?? {}) }
  // `rutas.fuente` es solo del repo de la fábrica (su carpeta de la fuente): el proyecto mínimo es una copia y no la trae,
  // así su estado de aprendizaje queda en su raíz (config.mjs · raizDeLaFabrica).
  delete rutas[CLAVE_FUENTE]
  const dirSpec = (rutas.spec ?? POR_DEFECTO.rutas.spec).split('/').slice(0, -1).join('/')
  c.rutas = { ...rutas, spec: `${dirSpec ? `${dirSpec}/` : ''}${SPEC_RAIZ}_v*.md`, plantillas_produccion: ['plantillas/correo/**'] }
  return c
}

/** Texto de la Spec de juguete: datos inventados, pocas líneas; la versión del cuerpo calza con la del nombre. */
function textoSpec(nombre) {
  return [
    `# ${nombre} · Especificación de ensayo`, '',
    `**v${SPEC_VERSION}** · documento inventado para probar la fábrica en el proyecto mínimo`, '',
    '# 1. Alcance', '',
    'Un proyecto de mentira: no tiene pantallas ni datos reales.', '',
    '## 1.1 Requisitos', '',
    '| ID | Requisito |', '|---|---|',
    '| RF-01 | El ensayo responde con un dato inventado |', '',
    '# 2. Reglas', '',
    '| ID | Regla |', '|---|---|',
    '| RN-01 | Ningún dato sale de la carpeta del ensayo |', '',
  ].join('\n')
}

/**
 * Escribe en `destino` la Spec de juguete en la ruta de `rutas.spec` de `config` y, si la carpeta trae
 * `scripts/brain/spec-mapa.mjs`, su mapa en `rutas.spec_mapa` (generado con esa copia, como `pnpm spec:mapa`).
 * `texto` (FB-16): otro cuerpo para la Spec, con la misma versión (la Spec vacía de `instalar.mjs nuevo`); sin él,
 * la de juguete de siempre.
 */
export function specDeJuguete(destino, config, texto = textoSpec(config.proyecto.nombre)) {
  const rel = config.rutas.spec.replace('*', SPEC_VERSION.replace(/\./g, '_'))
  const abs = path.join(destino, ...rel.split('/'))
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, texto)
  const mapa = path.join(destino, 'scripts', 'brain', 'spec-mapa.mjs')
  if (!fs.existsSync(mapa)) return
  const out = path.join(destino, ...(config.rutas.spec_mapa ?? POR_DEFECTO.rutas.spec_mapa).split('/'))
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const r = spawnSync(process.execPath, [mapa, '--root', destino, '--out', out], { cwd: destino, encoding: 'utf8', env: entornoLimpio() })
  if (r.status !== 0) throw new Error(`spec-mapa.mjs en la carpeta: ${(r.stderr || r.stdout || r.error?.message || '').trim()}`)
}

/**
 * Scripts de `package.json` que la fábrica llama en cualquier proyecto (los pasos del gate, el verificador del brain y
 * el mapa de la Spec): el esqueleto del anfitrión los trae todos (FB-05 · autoreparación FA-187).
 */
export const SCRIPTS_ANFITRION = Object.freeze(['test', 'test:hooks', 'brain:check', 'spec:check', 'spec:mapa', 'typecheck', 'lint', 'build'])
/** Carpeta de las tareas de la fábrica (fija: no es una clave de la config). */
const CARPETA_TAREAS = '.fabrica/tareas/'

/**
 * Esqueleto del anfitrión (FB-05 · autoreparación FA-187): lo que la fábrica espera de cualquier proyecto donde se
 * instala. Un `package.json` con cada script de SCRIPTS_ANFITRION (un comando de juguete que sale 0) y un archivo de
 * una línea en cada ruta que declara la config de la carpeta (`rutas.indice`, `rutas.reglas_proyecto`,
 * `rutas.decisiones`) y en la carpeta de tareas; una ruta que termina en «/» es carpeta y recibe un archivo adentro.
 * Nada más: ninguna regla ni decisión del origen, y ninguna ruta que la config no declare. No pisa un archivo que ya
 * vino del manifiesto.
 */
export function esqueletoAnfitrion(destino, config) {
  const escribir = (rel, texto) => {
    const abs = path.join(destino, ...rel.split('/'))
    if (fs.existsSync(abs)) return
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, texto)
  }
  const juguete = 'node -e "process.exit(0)"'
  const scripts = Object.fromEntries(SCRIPTS_ANFITRION.map((s) => [s, juguete]))
  escribir('package.json', `${JSON.stringify({ private: true, scripts }, null, 2)}\n`)
  const rutas = { ...POR_DEFECTO.rutas, ...(config.rutas ?? {}) }
  // Títulos sin el nombre inventado del proyecto (portabilidad.check.mjs lo busca en este archivo dentro de la carpeta).
  // La carpeta de reglas recibe `comandos.md` y no un README: brain:check exige ese archivo en cuanto la carpeta existe
  // (es el que se lee antes del primer comando).
  const lugares = [
    [rutas.indice, 'README.md', 'Índice del anfitrión (esqueleto)'],
    [rutas.reglas_proyecto, 'comandos.md', 'Reglas de comandos del anfitrión (esqueleto)'],
    [rutas.decisiones, 'README.md', 'Decisiones del anfitrión (esqueleto)'],
    [CARPETA_TAREAS, 'README.md', 'Tareas de la fábrica (esqueleto)'],
  ]
  for (const [ruta, enCarpeta, titulo] of lugares) {
    const rel = String(ruta).replace(/\\/g, '/').replace(/^\.\//, '')
    escribir(rel.endsWith('/') ? `${rel}${enCarpeta}` : rel, `# ${titulo}\n`)
  }
}

/** Entorno de git sin lo que apunta a otro repo (un hook o una prueba del origen pudo dejarlo puesto). */
export function entornoLimpio(extra = {}) {
  const env = { ...process.env, ...extra }
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_COMMON_DIR', 'GIT_PREFIX', 'NODE_TEST_CONTEXT'])
    delete env[k]
  return env
}

function git(cwd, ...args) {
  const r = spawnSync('git', ['-c', 'user.name=proyecto-minimo', '-c', 'user.email=proyecto-minimo@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8', env: entornoLimpio() })
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${(r.stderr || r.error?.message || '').trim()}`)
  return r.stdout
}

function copiar(origen, destino, rel) {
  const de = path.join(origen, ...rel.split('/'))
  if (!fs.existsSync(de)) throw new Error(`falta en el origen: ${rel}`)
  const a = path.join(destino, ...rel.split('/'))
  fs.mkdirSync(path.dirname(a), { recursive: true })
  fs.copyFileSync(de, a)
}

/**
 * Arma el proyecto mínimo en `destino` (una carpeta ya creada): los archivos y parciales del manifiesto del origen
 * copiados tal cual, el manifiesto y la versión, la config propia, la Spec de juguete con su mapa, el esqueleto del
 * anfitrión (FB-05 · FA-187) y un repo git con un commit. Sin app ni lib. No corre las pruebas (eso es `probar`).
 */
export function armar({ origen = RAIZ_FACTORY, destino }) {
  if (!destino) throw new Error('falta la carpeta de destino')
  const m = leerManifiesto(origen)
  if (!m) throw new Error(`el origen no tiene ${ARCHIVO_MANIFIESTO}`)
  for (const rel of [...Object.keys(m.archivos), ...Object.keys(m.parciales), ARCHIVO_MANIFIESTO, ARCHIVO_VERSION])
    copiar(origen, destino, rel)
  const config = configMinima(origen)
  fs.writeFileSync(path.join(destino, ARCHIVO_CONFIG), `${JSON.stringify(config, null, 2)}\n`)
  specDeJuguete(destino, config)
  esqueletoAnfitrion(destino, config)
  git(destino, 'init', '-q')
  fs.appendFileSync(path.join(destino, '.git', 'info', 'exclude'), `\n/${CARPETA_TMP}/\n`)
  git(destino, 'add', '-A')
  git(destino, 'commit', '-q', '--no-verify', '-m', 'proyecto mínimo')
  return m
}

/** Cifras del resumen TAP de un archivo («# fail N», «# skipped N»); null si no lo trae. */
function cifra(salida, clave) {
  const m = new RegExp(`^# ${clave} (\\d+)\\s*$`, 'm').exec(salida)
  return m ? Number(m[1]) : null
}

/**
 * Lista cerrada de las formas con que empieza el motivo de un caso que «no aplica» en el proyecto mínimo (FB-02 ·
 * autoreparación FA-187): «fuera del origen» (los casos «igual al origen ·» de config.check.mjs), «sin» seguido del
 * archivo o la herramienta que el proyecto no instala (capturas, gitleaks, git) y «no aplica ·» seguido del archivo
 * del proyecto que falta. Un caso saltado sin motivo, o con un motivo que no empieza así, es una «omitida».
 */
export const FORMAS_NO_APLICA = Object.freeze([/^fuera del origen\b/, /^sin\s+\S/, /^no aplica · \S/])

/** ¿El motivo de un salto es de la lista cerrada? */
export const noAplica = (motivo) => FORMAS_NO_APLICA.some((re) => re.test(motivo))

/** TAP escapa «\» y «#» del nombre y del motivo con una barra: se la quita para mostrarlos. */
const sinEscape = (t) => t.replace(/\\([\\#])/g, '$1')

/** Casos saltados de una salida TAP (también los anidados): [{ nombre, motivo }], motivo '' si no trae. */
function saltosDe(salida) {
  return [...salida.matchAll(/^[ \t]*ok \d+ - (.*?) # SKIP(?: (.*?))?[ \t]*$/gm)]
    .map((m) => ({ nombre: sinEscape(m[1]), motivo: sinEscape(m[2] ?? '').trim() }))
}

/** Corre un archivo de prueba con el runner de Node: { ok, saltados (cifra «# skipped»), saltos, salida }. */
function correr(ruta, { cwd, env }) {
  return new Promise((resolver) => {
    let salida = ''
    let vencida = false
    const hijo = spawn(process.execPath, ['--test', '--test-reporter=tap', ruta], { cwd, env })
    const reloj = setTimeout(() => { vencida = true; hijo.kill('SIGKILL') }, TOPE_MS)
    hijo.stdout.on('data', (d) => { salida += d })
    hijo.stderr.on('data', (d) => { salida += d })
    const fin = (codigo, error) => {
      clearTimeout(reloj)
      if (error) salida += `\n${error.message}`
      if (vencida) salida += `\nsuperó el tope de ${TOPE_MS / 60_000} minutos`
      const fallas = cifra(salida, 'fail')
      resolver({ ok: codigo === 0 && fallas === 0 && !vencida, saltados: cifra(salida, 'skipped') ?? 0, saltos: saltosDe(salida), salida })
    }
    hijo.on('error', (e) => fin(null, e))
    hijo.on('close', (codigo) => fin(codigo))
  })
}

/** Corre `tareas` (funciones que devuelven promesas) con a lo más `n` a la vez; los resultados, en el orden de `tareas`. */
async function enParalelo(tareas, n) {
  const out = new Array(tareas.length)
  let siguiente = 0
  const obrero = async () => { while (siguiente < tareas.length) { const i = siguiente++; out[i] = await tareas[i]() } }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(n, tareas.length)) }, obrero))
  return out
}

const cola = (texto, n = 40) => texto.trimEnd().split(/\r?\n/).slice(-n).map((l) => `  | ${l}`).join('\n')

/**
 * Arma el proyecto mínimo desde `raiz` y corre ahí las pruebas del manifiesto. Devuelve { codigo, salida }:
 * 0 si ninguna de las que corrió falló; 1 si alguna falló o no se pudo armar la carpeta. La carpeta se borra siempre.
 */
export async function probar({ raiz = RAIZ_FACTORY, exclusiones = EXCLUSIONES } = {}) {
  const destino = fs.mkdtempSync(path.join(os.tmpdir(), 'proyecto-minimo-'))
  try {
    let m
    try {
      m = armar({ origen: path.resolve(raiz), destino })
    } catch (e) {
      return { codigo: 1, salida: `no se pudo armar el proyecto mínimo: ${e.message}\n` }
    }
    const tmp = path.join(destino, CARPETA_TMP)
    fs.mkdirSync(tmp)
    const env = entornoLimpio({ [MARCA]: '1', TMPDIR: tmp, TMP: tmp, TEMP: tmp })
    const pruebas = Object.keys(m.archivos).filter((r) => r.endsWith('.check.mjs')).sort()
    const excluidas = pruebas.filter((r) => Object.hasOwn(exclusiones, r))
    const aCorrer = pruebas.filter((r) => !Object.hasOwn(exclusiones, r))
    const n = Math.max(1, (os.availableParallelism?.() ?? os.cpus().length) - 1)
    const resultados = await enParalelo(aCorrer.map((r) => () => correr(r, { cwd: destino, env })), n)
    // «No aplican»: saltados por el propio archivo con un motivo de FORMAS_NO_APLICA (quedan a la vista, con su
    // archivo y su motivo). «Omitidas»: el resto de los saltados, incluidos los que la cifra «# skipped» cuenta y
    // la lectura caso a caso no encontró (así ninguno se pierde).
    const aplican = []
    const omitidas = []
    aCorrer.forEach((r, i) => {
      const { saltos, saltados } = resultados[i]
      for (const s of saltos) (noAplica(s.motivo) ? aplican : omitidas).push(`- ${r} › ${s.nombre} · ${s.motivo || '(saltado sin motivo)'}`)
      for (let k = saltos.length; k < saltados; k++) omitidas.push(`- ${r} › (caso saltado que la salida no detalla)`)
    })
    const lineas = [`pruebas: ${aCorrer.length}`, `excluidas: ${excluidas.length}`,
      ...excluidas.map((r) => `- ${r} · ${exclusiones[r]}`),
      `no aplican: ${aplican.length}`, ...aplican,
      `omitidas: ${omitidas.length}`, ...omitidas]
    const fallidas = aCorrer.map((r, i) => [r, resultados[i]]).filter(([, x]) => !x.ok)
    for (const [r, x] of fallidas) lineas.push(`falla: ${r}`, cola(x.salida))
    return { codigo: fallidas.length ? 1 : 0, salida: `${lineas.join('\n')}\n` }
  } finally {
    try { fs.rmSync(destino, { recursive: true, force: true, maxRetries: 3 }) } catch { /* no tapa el resultado */ }
  }
}

// ── Línea de comandos ───────────────────────────────────────────────────────────────────────────
const USO = 'Uso: proyecto-minimo.mjs probar [--raiz <carpeta de origen>]\n'

export async function principal(argv, { escribir = (t) => process.stdout.write(t), error = (t) => process.stderr.write(t) } = {}) {
  const [orden, ...resto] = argv
  let raiz = RAIZ_FACTORY
  for (let i = 0; i < resto.length; i++) {
    if (resto[i] === '--raiz' && resto[i + 1] !== undefined) raiz = resto[++i]
    else { error(`opción desconocida o sin valor «${resto[i]}»\n${USO}`); return 2 }
  }
  if (orden !== 'probar') { error(`orden desconocida «${orden ?? ''}»\n${USO}`); return 2 }
  const { codigo, salida } = await probar({ raiz })
  escribir(salida)
  return codigo
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) process.exitCode = await principal(process.argv.slice(2))
