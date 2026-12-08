#!/usr/bin/env node
// Prueba la fuente de la fábrica antes de publicarla (versión 1.1.0). Node puro, sin dependencias y sin red.
//
//   node scripts/fabrica/probar-fuente.mjs [--raiz <repo de la fábrica>]   0 = la fuente instala y pasa · 1 = no
//
// En el repo de la fábrica la raíz es la copia instalada que corre y la carpeta `rutas.fuente` de su config es el
// producto que se mejora y se publica. Este script arma con el instalador DE LA FUENTE un proyecto recién nacido
// (`instalar.mjs nuevo --desde <raíz>/<rutas.fuente>`) en una carpeta temporal, lo deja como repo git con un commit y
// corre ahí, con el runner de Node, todas sus pruebas `.claude/hooks/*.check.mjs` y `scripts/fabrica/*.check.mjs`, más
// el script `brain:check` de su package.json. Así un cambio a la fuente que rompe la instalación o las pruebas de un
// proyecto se ve en el PR que lo trae, antes de que una versión publicada lo lleve a todos los proyectos.
//
// Las ideas vienen de ciclo-instalacion.check.mjs (INT-1 · C5 y C8): el proyecto usa una carpeta temporal propia, las
// pruebas corren con la marca del proyecto mínimo (así las que arman otras copias no anidan), git se configura solo por
// comando y la carpeta se borra al terminar, pase o falle. El origen solo se lee.
// Las dos fichas del proyecto se eligen solas (la primera de `plataformas/` de la fuente y otra con una skill distinta),
// sin escribir aquí el nombre de ninguna plataforma.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { CLAVE_FUENTE, ErrorConfig, leerConfig } from './config.mjs'
import { CARPETA_TMP, entornoLimpio, MARCA } from './proyecto-minimo.mjs'

const RAIZ_FABRICA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
/** Carpetas del proyecto armado cuyas pruebas `*.check.mjs` se corren. */
export const CARPETAS_PRUEBAS = Object.freeze(['.claude/hooks', 'scripts/fabrica'])
/** Tope de toda la corrida de pruebas: una que se cuelga cuenta como fallida en vez de colgar el gate. */
const TOPE_MS = 30 * 60_000
const MB = 1024 * 1024

// Nombre y repo inventados, armados por partes (si quedaran literales, portabilidad.check.mjs del proyecto armado, que
// busca las palabras de SU config, los encontraría en este mismo archivo).
const NOMBRE = ['Ensayo', 'de', 'la', 'Fuente'].join(' ')
const REPO = ['demo', '-org', '/', 'ensayo', '-fuente'].join('')

class ErrorPrueba extends Error {}

/** Carpeta de la fuente declarada en la config de `raiz` (sin barra final). Sin la clave o config inválida: ErrorPrueba. */
export function carpetaFuente(raiz) {
  let config
  try { ({ config } = leerConfig({ raiz })) } catch (e) {
    if (e instanceof ErrorConfig) throw new ErrorPrueba(e.message)
    throw e
  }
  const rel = config.rutas?.[CLAVE_FUENTE]
  if (!rel) throw new ErrorPrueba(`factory.config.json no declara rutas.${CLAVE_FUENTE}: este repo no guarda una fuente de la fábrica`)
  const declarada = path.join(raiz, ...rel.replace(/\/+$/, '').split('/'))
  if (!fs.existsSync(path.join(declarada, '.fabrica', 'manifiesto.json')))
    throw new ErrorPrueba(`la fuente «${rel}» no trae .fabrica/manifiesto.json`)
  // Por la ruta real: un script de Node que se llama por un enlace simbólico no se reconoce como el principal y no corre.
  return { rel, desde: fs.realpathSync(declarada) }
}

/** Dos fichas de la fuente con skills distintas (como «A» y «B» de ciclo-instalacion.check.mjs). Ninguna: ErrorPrueba. */
export function elegirFichas(desde) {
  const dir = path.join(desde, 'plataformas')
  let nombres = []
  try { nombres = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() } catch { /* sin fichas */ }
  const skill = (n) => {
    try { return JSON.parse(fs.readFileSync(path.join(dir, n, 'ficha.json'), 'utf8').replace(/^﻿/, '')).skill } catch { return null }
  }
  const conFicha = nombres.filter((n) => fs.existsSync(path.join(dir, n, 'ficha.json')))
  const a = conFicha[0]
  if (!a) throw new ErrorPrueba('la fuente no trae ninguna ficha en plataformas/')
  const b = conFicha.find((n) => skill(n) !== skill(a))
  return b ? [a, b] : [a]
}

/** Las pruebas `*.check.mjs` de CARPETAS_PRUEBAS en `raiz`, relativas y ordenadas. */
export function pruebasDe(raiz) {
  return CARPETAS_PRUEBAS.flatMap((d) => {
    let nombres = []
    try { nombres = fs.readdirSync(path.join(raiz, ...d.split('/'))) } catch { /* carpeta ausente: sin pruebas */ }
    return nombres.filter((n) => n.endsWith('.check.mjs')).sort().map((n) => `${d}/${n}`)
  })
}

/** Cifra «# <nombre> N» de una salida TAP, o null. */
export function cifra(salida, nombre) {
  const m = new RegExp(`^# ${nombre} (\\d+)$`, 'm').exec(salida)
  return m ? Number(m[1]) : null
}

function git(cwd, ...args) {
  const r = spawnSync('git', ['-c', 'user.name=probar-fuente', '-c', 'user.email=probar-fuente@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', '-c', 'init.defaultBranch=main', ...args],
  { cwd, encoding: 'utf8', env: entornoLimpio() })
  if (r.status !== 0) {
    const detalle = (r.stderr || r.stdout || r.error?.message || '').trim() || `código ${r.status}${r.signal ? ` · señal ${r.signal}` : ''}`
    throw new ErrorPrueba(`git ${args.join(' ')}: ${detalle}`)
  }
  return r.stdout
}

const cola = (texto, n = 60) => texto.trimEnd().split(/\r?\n/).slice(-n).map((l) => `  | ${l}`).join('\n')
const fallas = (salida) => salida.split(/\r?\n/).filter((l) => /^\s*not ok /.test(l)).map((l) => `  ${l.trim()}`)

/**
 * Arma el proyecto con el instalador de la fuente y corre sus pruebas y su brain:check. → { codigo, salida }.
 * La carpeta temporal se borra siempre.
 */
export function probar({ raiz = RAIZ_FABRICA } = {}) {
  const lineas = []
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-fuente-'))
  try {
    const { rel, desde } = carpetaFuente(path.resolve(raiz))
    const version = fs.readFileSync(path.join(desde, '.fabrica', 'VERSION'), 'utf8').trim()
    const fichas = elegirFichas(desde)
    const destino = path.join(tmp, 'proyecto')
    fs.mkdirSync(destino)
    lineas.push(`fuente: ${rel} · versión ${version} · fichas: ${fichas.join(', ')}`)

    // 1. El proyecto recién nacido, con el instalador de la fuente (el que se va a publicar).
    const ins = spawnSync(process.execPath, [path.join(desde, ...'scripts/fabrica/instalar.mjs'.split('/')), 'nuevo', '--nombre', NOMBRE, '--repo', REPO,
      '--plataformas', fichas.join(','), '--destino', destino, '--desde', desde], { cwd: destino, encoding: 'utf8', env: entornoLimpio(), maxBuffer: 64 * MB })
    if (ins.status !== 0 || !fs.existsSync(path.join(destino, 'factory.config.json'))) {
      lineas.push(`instalar: falla (código ${ins.status})`, cola(`${ins.stdout ?? ''}${ins.stderr ?? ''}${ins.error?.message ?? ''}`))
      return { codigo: 1, salida: `${lineas.join('\n')}\n` }
    }
    lineas.push('instalar: ok')

    // 2. Repo git con un commit (las pruebas de git lo esperan); la carpeta temporal de las pruebas, fuera de git.
    git(destino, 'init', '-q')
    fs.appendFileSync(path.join(destino, '.git', 'info', 'exclude'), `/${CARPETA_TMP}/\n`)
    git(destino, 'add', '-A')
    git(destino, 'commit', '-q', '--no-verify', '-m', 'proyecto armado desde la fuente')
    const tmpPruebas = path.join(destino, CARPETA_TMP)
    fs.mkdirSync(tmpPruebas)
    const env = entornoLimpio({ [MARCA]: '1', TMPDIR: tmpPruebas, TMP: tmpPruebas, TEMP: tmpPruebas })

    // 3. Las pruebas del proyecto armado.
    const pruebas = pruebasDe(destino)
    let pruebasOk = false
    if (!pruebas.length) lineas.push('pruebas: falla (el proyecto armado no trae ninguna prueba *.check.mjs)')
    else {
      const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...pruebas],
        { cwd: destino, encoding: 'utf8', env, maxBuffer: 512 * MB, timeout: TOPE_MS, killSignal: 'SIGKILL' })
      const salida = `${r.stdout ?? ''}${r.stderr ?? ''}`
      const [pasan, fallan, saltadas] = ['pass', 'fail', 'skipped'].map((n) => cifra(salida, n))
      pruebasOk = r.status === 0 && fallan === 0 && !r.error
      lineas.push(`pruebas: ${pruebasOk ? 'ok' : 'falla'} · archivos ${pruebas.length} · pasan ${pasan ?? '?'} · fallan ${fallan ?? '?'} · saltadas ${saltadas ?? '?'}`)
      if (!pruebasOk) {
        const no = fallas(salida)
        lineas.push(...(no.length ? no : [cola(salida)]))
        if (r.error) lineas.push(`  (${r.error.code === 'ETIMEDOUT' ? `superó el tope de ${TOPE_MS / 60_000} minutos` : r.error.message})`)
      }
    }

    // 4. El brain:check del proyecto armado, tal como lo declara su package.json.
    let brainOk = false
    let script = null
    try { script = JSON.parse(fs.readFileSync(path.join(destino, 'package.json'), 'utf8')).scripts?.['brain:check'] ?? null } catch { /* sin package.json */ }
    if (!script) lineas.push('brain:check: falla (el package.json del proyecto armado no lo trae)')
    else {
      const b = spawnSync(script, { cwd: destino, encoding: 'utf8', env: entornoLimpio(), shell: true, maxBuffer: 64 * MB })
      brainOk = b.status === 0
      lineas.push(`brain:check: ${brainOk ? 'ok' : `falla (código ${b.status})`}`)
      if (!brainOk) lineas.push(cola(`${b.stdout ?? ''}${b.stderr ?? ''}`))
    }
    // 5. El libro mayor sembrado y el cerebro de la fábrica medido en el proyecto armado (issue #10): las pruebas corren
    // con la marca del proyecto mínimo, así que el caso de proyecto-minimo.check.mjs que lo mide no se registra aquí.
    const libro = fs.existsSync(path.join(destino, '.fabrica', 'aprendizajes', 'registro.json'))
    const c = spawnSync(process.execPath, [path.join(destino, ...'scripts/fabrica/cerebro.mjs'.split('/')), 'comprobar', '--raiz', destino],
      { cwd: destino, encoding: 'utf8', env: entornoLimpio(), maxBuffer: 64 * MB })
    const cerebroOk = libro && c.status === 0
    lineas.push(`libro mayor: ${libro ? 'ok' : 'falla (instalar.mjs nuevo no lo sembró)'}`, `cerebro: ${c.status === 0 ? 'ok' : `falla (código ${c.status})`}`)
    if (c.status !== 0) lineas.push(cola(`${c.stdout ?? ''}${c.stderr ?? ''}`))
    return { codigo: pruebasOk && brainOk && cerebroOk ? 0 : 1, salida: `${lineas.join('\n')}\n` }
  } catch (e) {
    if (!(e instanceof ErrorPrueba)) throw e
    lineas.push(`no se pudo probar la fuente: ${e.message}`)
    return { codigo: 1, salida: `${lineas.join('\n')}\n` }
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }) } catch { /* no tapa el resultado */ }
  }
}

// ── Línea de comandos ───────────────────────────────────────────────────────────────────────────
const USO = 'Uso: probar-fuente.mjs [--raiz <repo de la fábrica>]\n'

export function principal(argv, { escribir = (t) => process.stdout.write(t), error = (t) => process.stderr.write(t) } = {}) {
  let raiz = RAIZ_FABRICA
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--raiz' && argv[i + 1] !== undefined) raiz = argv[++i]
    else { error(`opción desconocida o sin valor «${argv[i]}»\n${USO}`); return 1 }
  }
  const { codigo, salida } = probar({ raiz })
  ;(codigo === 0 ? escribir : error)(salida)
  return codigo
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) process.exitCode = principal(process.argv.slice(2))
