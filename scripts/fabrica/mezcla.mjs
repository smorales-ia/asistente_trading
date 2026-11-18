#!/usr/bin/env node
// Mezcla de la rama de integración en la rama de una tarea (ADR-020). Node puro, sin dependencias. Lo usa el
// director (skill `fabrica`): antes de las pruebas, al retomar una espera y antes del PR (§5.0).
//
//   node scripts/fabrica/mezcla.mjs <id> [--raiz <dir>] [--git <ruta>]
//
// Por qué (5-nov-2026, tarea #250): la tarea esperó archivos reservados por otra, la otra entró a la rama de
// integración y la primera chocó con ella en §5.0 aunque los dos lados solo habían AGREGADO bloques distintos en
// el mismo lugar de un test. Quedó bloqueada y necesitó a una persona. Ese caso ahora se resuelve solo.
//
// El script NO trae nada (el `git fetch origin <integración>` lo hace antes el director), nunca hace commit ni
// push. La rama de integración sale de factory.config.json (AA11 · ADR-031), nunca escrita a mano.
// Salida (primera línea) y código:
//   0 · AL DÍA      origin/<integración> ya está en HEAD: nada que mezclar.
//   0 · LIMPIA      se mezcló sin conflictos: el merge queda armado (MERGE_HEAD), listo para el commit.
//   0 · UNIÓN: <archivos>  hubo conflictos, pero en cada trozo los dos lados solo agregaron líneas (la base del
//                   trozo está vacía): se conservan ambos (`git merge-file --union`), se agregan al índice y el
//                   merge queda listo para el commit, sin marcas de conflicto.
//   3 · CONFLICTO: <archivos>  algún archivo no cumple (líneas cambiadas en los dos lados, archivo nuevo en ambos
//                   o borrado en uno, *.json, pnpm-lock.yaml, .fabrica/**, binario): `git merge --abort`, el
//                   árbol queda como estaba. Las líneas siguientes dicen el motivo de cada archivo.
//   1 · error (sin origin/<integración>, árbol con cambios sin commit, git falló) · 2 · uso incorrecto.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { configFactory } from './config.mjs'
import { elegirGit } from './riesgo.mjs'

export const INTEGRACION = configFactory().repo.rama_integracion
export const SIGUE = 0
export const CONFLICTO = 3
const RE_ID = /^[a-z0-9][a-z0-9-]{0,59}$/
// Marcas de conflicto de git (7 caracteres al inicio de la línea).
const RE_MARCA = /^(?:<{7}|>{7}|\|{7})(?: |\r?$)|^={7}\r?$/m

class ErrorUso extends Error {}
class ErrorMezcla extends Error {}

/** Corre git: { status, out (texto o Buffer), err }. Nunca lanza por un código distinto de 0. */
function crearCorredor(git, cwd) {
  return (args, { binario = false } = {}) => {
    const r = spawnSync(git, ['-c', 'core.quotepath=off', ...args], {
      cwd, encoding: binario ? 'buffer' : 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_MERGE_AUTOEDIT: 'no', GIT_TERMINAL_PROMPT: '0' },
    })
    if (r.error) throw new ErrorMezcla(`no pude correr git (${r.error.message})`)
    return { status: r.status, out: r.stdout, err: String(r.stderr ?? '').trim() }
  }
}
const primeraLinea = (t) => String(t ?? '').split(/\r?\n/).find((l) => l.trim()) ?? ''

/** ¿Este archivo puede resolverse por unión? Motivo del «no» por la ruta, o null si la ruta no lo impide. */
export function rutaSinUnion(ruta) {
  const r = String(ruta).replace(/\\/g, '/')
  if (/\.json$/i.test(r)) return '*.json nunca se une (un objeto duplicado o mal cerrado rompe el archivo)'
  if (path.posix.basename(r) === 'pnpm-lock.yaml') return 'el lockfile nunca se une: se regenera'
  if (/^\.fabrica\//.test(r)) return '.fabrica/** es estado de la factory: nunca se une'
  return null
}

/**
 * Lee la salida de `git merge-file -p --diff3`: ¿todos los trozos en conflicto tienen la base vacía (los dos lados
 * solo agregaron)? → { trozos, soloAgregados }.
 */
export function trozosDiff3(texto) {
  let trozos = 0
  let soloAgregados = true
  let estado = null // null · ours · base · theirs
  for (const l of String(texto).split('\n')) {
    const linea = l.replace(/\r$/, '')
    if (/^<{7}(?: |$)/.test(linea) && estado === null) { estado = 'ours'; trozos++; continue }
    if (/^\|{7}(?: |$)/.test(linea) && estado === 'ours') { estado = 'base'; continue }
    if (/^={7}$/.test(linea) && (estado === 'base' || estado === 'ours')) {
      if (estado === 'ours') soloAgregados = false // sin sección base: no es diff3, no se puede saber
      estado = 'theirs'; continue
    }
    if (/^>{7}(?: |$)/.test(linea) && estado === 'theirs') { estado = null; continue }
    if (estado === 'base') soloAgregados = false // la base del trozo trae líneas: alguien cambió o borró algo
  }
  if (estado !== null) soloAgregados = false
  return { trozos, soloAgregados: trozos > 0 && soloAgregados }
}

/** Entradas en conflicto del índice: Map<ruta, { 1?: sha, 2?: sha, 3?: sha }> (`git ls-files -u -z`). */
function entradasEnConflicto(correr) {
  const r = correr(['ls-files', '-u', '-z'])
  if (r.status !== 0) throw new ErrorMezcla(`git ls-files -u falló: ${primeraLinea(r.err)}`)
  const mapa = new Map()
  for (const reg of r.out.split('\0').filter(Boolean)) {
    const m = /^(\d+) ([0-9a-f]+) ([123])\t(.+)$/s.exec(reg)
    if (!m) continue
    const e = mapa.get(m[4]) ?? {}
    e[m[3]] = { modo: m[1], sha: m[2] }
    mapa.set(m[4], e)
  }
  return mapa
}

/**
 * Decide un archivo en conflicto: { ruta, union: Buffer | null, motivo }. Unión solo si existe en la base y en los
 * dos lados, es texto, la ruta lo permite y cada trozo en conflicto es «solo agregados» en ambos lados.
 */
function decidirArchivo(correr, git, tmp, ruta, etapas) {
  const no = (motivo) => ({ ruta, union: null, motivo })
  const porRuta = rutaSinUnion(ruta)
  if (porRuta) return no(porRuta)
  if (!etapas[1]) return no('archivo nuevo en los dos lados (sin base común)')
  if (!etapas[2] || !etapas[3]) return no(`borrado en ${etapas[2] ? 'la rama de integración' : 'la tarea'} y cambiado en el otro lado`)
  if (![1, 2, 3].every((k) => /^100(644|755)$/.test(etapas[k].modo))) return no('no es un archivo de texto normal (enlace o submódulo)')
  const blobs = {}
  for (const k of [1, 2, 3]) {
    const r = correr(['cat-file', 'blob', etapas[k].sha], { binario: true })
    if (r.status !== 0) throw new ErrorMezcla(`no pude leer ${ruta} (etapa ${k}): ${primeraLinea(r.err)}`)
    if (r.out.includes(0)) return no('es binario')
    if (RE_MARCA.test(r.out.toString('utf8'))) return no('ya trae líneas que parecen marcas de conflicto')
    blobs[k] = r.out
  }
  const base = path.join(tmp, 'base'); const nuestro = path.join(tmp, 'nuestro'); const suyo = path.join(tmp, 'suyo')
  fs.writeFileSync(base, blobs[1]); fs.writeFileSync(nuestro, blobs[2]); fs.writeFileSync(suyo, blobs[3])
  const mf = (modo) => spawnSync(git, ['merge-file', '-p', modo, '-L', 'tarea', '-L', 'base', '-L', 'integracion', nuestro, base, suyo],
    { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  const d3 = mf('--diff3')
  if (d3.error || d3.status < 0 || d3.status > 127) throw new ErrorMezcla(`git merge-file falló en ${ruta}`)
  const { trozos, soloAgregados } = trozosDiff3(d3.stdout.toString('utf8'))
  if (!trozos || d3.status === 0) return no('git lo marcó en conflicto, pero merge-file no ve trozos: no se adivina')
  if (!soloAgregados) return no('algún trozo cambia o borra líneas de la base en los dos lados')
  const un = mf('--union')
  if (un.error || un.status !== 0) throw new ErrorMezcla(`git merge-file --union falló en ${ruta}`)
  if (RE_MARCA.test(un.stdout.toString('utf8'))) return no('la unión dejó marcas de conflicto')
  return { ruta, union: un.stdout, motivo: null }
}

/** Mezcla origin/<integración> en HEAD. → { codigo, salida, estado: al-dia|limpia|union|conflicto, archivos } */
export function mezclar({ raiz = process.cwd(), git = elegirGit(), integracion = INTEGRACION } = {}) {
  const correr = crearCorredor(git, raiz)
  const ref = `origin/${integracion}`
  if (correr(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]).status !== 0)
    throw new ErrorMezcla(`no existe ${ref}: corre antes «git fetch origin ${integracion}»`)
  if (correr(['rev-parse', '--verify', '--quiet', 'MERGE_HEAD']).status === 0)
    throw new ErrorMezcla('ya hay un merge a medias (MERGE_HEAD): termínalo o «git merge --abort» antes')
  const sucio = correr(['status', '--porcelain', '--untracked-files=no'])
  if (sucio.status !== 0) throw new ErrorMezcla(`git status falló: ${primeraLinea(sucio.err)}`)
  if (sucio.out.trim()) throw new ErrorMezcla(`el árbol tiene cambios sin commit (${primeraLinea(sucio.out).trim()}…): commitea antes de mezclar`)

  if (correr(['merge-base', '--is-ancestor', ref, 'HEAD']).status === 0)
    return { codigo: SIGUE, estado: 'al-dia', archivos: [], salida: `AL DÍA · ${ref} ya está en HEAD: nada que mezclar` }

  const m = correr(['merge', '--no-commit', '--no-ff', ref])
  if (m.status === 0)
    return { codigo: SIGUE, estado: 'limpia', archivos: [], salida: `LIMPIA · ${ref} se mezcló sin conflictos: el merge queda listo para el commit` }

  const entradas = entradasEnConflicto(correr)
  const enDiff = correr(['diff', '--name-only', '--diff-filter=U'])
  const archivos = [...new Set([...entradas.keys(), ...String(enDiff.out ?? '').split(/\r?\n/).filter(Boolean)])].sort()
  const abortar = () => {
    if (correr(['rev-parse', '--verify', '--quiet', 'MERGE_HEAD']).status !== 0) return
    const a = correr(['merge', '--abort'])
    if (a.status !== 0) throw new ErrorMezcla(`git merge --abort falló: ${primeraLinea(a.err)}`)
  }
  if (!archivos.length) {
    abortar()
    throw new ErrorMezcla(`git merge falló sin conflictos que resolver: ${primeraLinea(m.err) || primeraLinea(m.out)}`)
  }

  const conflicto = (motivos) => {
    abortar()
    return {
      codigo: CONFLICTO, estado: 'conflicto', archivos,
      salida: [`CONFLICTO: ${archivos.join(', ')}`, ...motivos.map((x) => `  - ${x.ruta}: ${x.motivo}`),
        `  (merge abortado: la rama quedó como estaba; nada se commiteó ni se subió)`].join('\n'),
    }
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-mezcla-'))
  let decisiones
  try {
    decisiones = archivos.map((ruta) => decidirArchivo(correr, git, tmp, ruta, entradas.get(ruta) ?? {}))
  } catch (err) {
    abortar(); throw err
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
  const malos = decisiones.filter((d) => !d.union)
  if (malos.length) return conflicto(malos)

  try {
    for (const d of decisiones) {
      fs.writeFileSync(path.join(raiz, d.ruta), d.union)
      const add = correr(['add', '--', d.ruta])
      if (add.status !== 0) throw new ErrorMezcla(`git add ${d.ruta} falló: ${primeraLinea(add.err)}`)
    }
  } catch (err) {
    abortar(); throw err
  }
  // Comprobación final: nada sin resolver y ninguna marca en lo que quedó en el índice.
  const quedan = correr(['diff', '--name-only', '--diff-filter=U']).out.trim()
  const conMarcas = decisiones.filter((d) => {
    const r = correr(['show', `:0:${d.ruta}`], { binario: true })
    return r.status !== 0 || RE_MARCA.test(r.out.toString('utf8'))
  })
  if (quedan || conMarcas.length)
    return conflicto((conMarcas.length ? conMarcas : decisiones).map((d) => ({ ruta: d.ruta, motivo: 'tras la unión quedaron marcas o archivos sin resolver' })))
  return {
    codigo: SIGUE, estado: 'union', archivos,
    salida: [`UNIÓN: ${archivos.join(', ')}`,
      `  (${ref} mezclado: en esos archivos los dos lados solo agregaron líneas y se conservan ambos; el merge queda listo para el commit)`].join('\n'),
  }
}

// ── línea de comandos ────────────────────────────────────────────────────────
export function principal(argv, { git: gitInyectado } = {}) {
  const args = [...argv]
  const op = { raiz: process.cwd(), git: null }
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== '--raiz' && args[i] !== '--git') continue
    if (!args[i + 1]) throw new ErrorUso(`${args[i]} necesita un valor`)
    op[args[i].slice(2)] = args[i] === '--raiz' ? path.resolve(args[i + 1]) : args[i + 1]
    args.splice(i, 2); i--
  }
  if (args.length !== 1) throw new ErrorUso('mezcla.mjs <id> [--raiz <dir>] [--git <ruta>] (la rama de integración sale de la config)')
  if (!RE_ID.test(args[0])) throw new ErrorUso(`id inválido «${args[0]}»: usa el número del issue`)
  const r = mezclar({ raiz: op.raiz, git: gitInyectado ?? elegirGit({ explicito: op.git }) })
  return { codigo: r.codigo, salida: `${r.salida}\n  tarea ${args[0]}` }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) {
  try {
    const { codigo, salida } = principal(process.argv.slice(2))
    console.log(salida)
    process.exit(codigo)
  } catch (err) {
    if (err instanceof ErrorUso) { console.error(`Uso incorrecto: ${err.message}`); process.exit(2) }
    console.error(`ERROR: ${err.message}`); process.exit(1)
  }
}
