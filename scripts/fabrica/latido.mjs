#!/usr/bin/env node
// Latido y lease de una tarea de la factory (DF-109). Node puro, sin dependencias.
//
//   node scripts/fabrica/latido.mjs tomar   <N> [--rama <rama>] [--etapa <etapa>]   toma el lease (o sale 3: es de otra sesión)
//   node scripts/fabrica/latido.mjs latir   <N> [--si-toca] [--etapa <etapa>]       un latido (con --si-toca, solo cada latido_min)
//   node scripts/fabrica/latido.mjs liberar <N> [--motivo "<texto>"]                suelta el lease (estado «libre»)
//   node scripts/fabrica/latido.mjs ver     <N> [--json]                            quién lo tiene y hace cuánto latió
//   node scripts/fabrica/latido.mjs robar   <N> --motivo "<texto>"                  SOLO una persona: quita un lease vivo
// Opciones: --raiz <dir> · --git <ruta> · --ahora <ISO> (pruebas) · --vence <min> · --sesion <id> (pruebas).
// Salida: 0 = bien · 3 = no (lease de otra sesión, o perdido) · 1 = error (red, git) · 2 = uso incorrecto.
//
// El lease vive FUERA de la rama de la tarea, en la rama `fabrica-latido/<N>` (por número de issue: dos ramas del mismo
// issue comparten lease). Es una cadena de commits de árbol vacío; cada mensaje es un JSON
//   { tipo: "latido", id, sesion, nonce, rama, etapa, estado: "vivo"|"libre", hora, motivo }
// y se sube SIN force: el push fast-forward es el compare-and-swap (si otro subió antes, el nuestro se rechaza).
// Plan B del diseño: el proxy git de la nube rechaza (HTTP 403) las refs fuera de refs/heads (ensayo del 7-dic-2026),
// así que es una rama; ningún workflow `on: push` la mira (branches-ignore, workflows.check.mjs).
// Dueño = la punta remota es MI último latido (el sha de la marca local), no «mi id de sesión»: una sesión revivida
// con el mismo id no se cree dueña. Vence a los `motores.vigia.vence_min` (20) minutos sin latido.
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { borrarMarca, dirGit, escribirMarca, esMarcaDeRama, leerMarca } from '../../.claude/hooks/lease-marca.mjs'
import { sinHumano } from '../../.claude/hooks/sin-humano.mjs'
import { configFactory } from './config.mjs'

export const PREFIJO_LATIDO = 'fabrica-latido'
export const ramaLatido = (id) => `${PREFIJO_LATIDO}/${id}`
const RE_ID = /^[a-z0-9][a-z0-9-]{0,59}$/
export const SIGUE = 0
export const NO = 3
const MIN = 60e3

/** Minutos de latido y de vencimiento (factory.config.json → motores.vigia). */
export function tiempos(cfg = null) {
  let v = {}
  try { v = (cfg ?? configFactory()).motores?.vigia ?? {} } catch { /* sin config: los de siempre */ }
  return { latidoMin: Number(v.latido_min) || 5, venceMin: Number(v.vence_min) || 20 }
}

class ErrorUso extends Error {}

/** Corre git: devuelve stdout; lanza con stderr en el mensaje. `input` va por stdin. */
export function crearGitLatido(git = process.env.FABRICA_GIT || 'git', cwd = process.cwd()) {
  return (args, { input } = {}) => {
    try {
      return execFileSync(git, args, { cwd, encoding: 'utf8', input: input ?? '', stdio: ['pipe', 'pipe', 'pipe'],
        timeout: 60e3, maxBuffer: 16 * 1024 * 1024,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_AUTHOR_NAME: 'fabrica-latido', GIT_AUTHOR_EMAIL: 'latido@fabrica.invalid',
          GIT_COMMITTER_NAME: 'fabrica-latido', GIT_COMMITTER_EMAIL: 'latido@fabrica.invalid' } })
    } catch (e) {
      const err = new Error(`git ${args[0]}: ${String(e.stderr || e.message).trim().split('\n').slice(-3).join(' · ')}`)
      err.stderr = String(e.stderr ?? '')
      throw err
    }
  }
}

/** Sesión que toma el lease: la de la nube, la del motor de respaldo o, en el PC, una local con el nombre del equipo. */
export function sesionPropia(env = process.env) {
  for (const v of [env.CLAUDE_CODE_REMOTE_SESSION_ID, env.FABRICA_SESION]) {
    const s = String(v ?? '').trim()
    if (/^[A-Za-z0-9_-]{1,100}$/.test(s)) return s
  }
  return `local-${String(os.hostname()).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || 'pc'}`
}

/** JSON de un mensaje de latido, o null si no es uno. */
export function leerMensaje(texto) {
  try {
    const d = JSON.parse(String(texto ?? '').trim())
    return d && d.tipo === 'latido' && typeof d.hora === 'string' ? d : null
  } catch { return null }
}

/**
 * Estado de un lease según su último latido: 'ninguno' (nunca tuvo), 'libre' (lo soltaron), 'vencido' (vivo pero sin
 * latir hace `venceMin` o más) o 'vivo'. Una hora ilegible cuenta como vencida.
 */
export function estadoLease(datos, { ahora = Date.now(), venceMin = tiempos().venceMin } = {}) {
  if (!datos) return 'ninguno'
  if (datos.estado !== 'vivo') return 'libre'
  const h = Date.parse(datos.hora ?? '')
  if (!Number.isFinite(h) || ahora - h >= venceMin * MIN) return 'vencido'
  return 'vivo'
}
export const minutosDesde = (iso, ahora = Date.now()) => {
  const h = Date.parse(iso ?? '')
  return Number.isFinite(h) ? Math.max(0, Math.round((ahora - h) / MIN)) : null
}

/** Punta remota del lease: { sha, datos } o null (la rama no existe). Trae el objeto si falta. */
export function leerPunta(git, id) {
  const ref = `refs/heads/${ramaLatido(id)}`
  const linea = git(['ls-remote', 'origin', ref]).trim().split('\n').find((l) => l.endsWith(`\t${ref}`))
  if (!linea) return null
  const sha = linea.split('\t')[0]
  let hay = true
  try { git(['cat-file', '-e', `${sha}^{commit}`]) } catch { hay = false }
  if (!hay) git(['fetch', '--quiet', '--no-tags', 'origin', `+${ref}:refs/remotes/origin/${ramaLatido(id)}`])
  return { sha, datos: leerMensaje(git(['log', '-1', '--format=%B', sha])) }
}

/** Último latido ya traído (refs/remotes/origin/fabrica-latido/<id>), sin red: lo usa frenos.mjs. null si no hay. */
export function latidoLocal(git, id) {
  try {
    const sha = git(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${ramaLatido(id)}`]).trim()
    if (!sha) return null
    const d = leerMensaje(git(['log', '-1', '--format=%B', sha]))
    return d ? { sha, hora: d.hora, estado: d.estado, sesion: d.sesion ?? null, motivo: d.motivo ?? null } : null
  } catch { return null }
}

/** Commit de árbol vacío con el JSON en el mensaje; hijo de `padre` si viene. */
export function crearLatido(git, { padre = null, datos }) {
  const arbol = git(['mktree'], { input: '' }).trim()
  return git(['commit-tree', arbol, ...(padre ? ['-p', padre] : []), '-F', '-'], { input: JSON.stringify(datos) }).trim()
}

/** Sube el latido sin force. → 'ok' | 'rechazado' (otro subió antes: CAS perdido) | 'error' (red u otra falla). */
export function subirLatido(git, sha, id) {
  try {
    git(['push', '--quiet', 'origin', `${sha}:refs/heads/${ramaLatido(id)}`])
    return { r: 'ok' }
  } catch (e) {
    const t = String(e.stderr || e.message)
    if (/\[rejected\]|non-fast-forward|fetch first|\(stale info\)|cannot lock ref|failed to update ref|reference already exists/i.test(t)) return { r: 'rechazado', detalle: t.trim().split('\n').pop() }
    return { r: 'error', detalle: t.trim().split('\n').pop() }
  }
}

const datosLatido = ({ id, sesion, nonce, rama, etapa, estado, hora, motivo }) =>
  ({ tipo: 'latido', id: String(id), sesion, nonce, rama: rama ?? null, etapa: etapa ?? null, estado, hora, motivo: motivo ?? null })

const validarId = (id) => { if (!RE_ID.test(String(id ?? ''))) throw new ErrorUso(`id inválido «${id ?? ''}»: el número del issue`) }

/** Toma el lease. { codigo, salida }. 3 = vivo de otra sesión o perdí la carrera. */
export function tomar({ git, raiz, id, sesion = sesionPropia(), rama = null, etapa = null, ahora = Date.now(), venceMin = tiempos().venceMin, robo = null }) {
  validarId(id)
  const punta = leerPunta(git, id)
  const est = estadoLease(punta?.datos, { ahora, venceMin })
  const marcaPrevia = leerMarca(raiz, id)
  const esMia = punta && marcaPrevia && !marcaPrevia.perdido && marcaPrevia.ultimo === punta.sha
  if (est === 'vivo' && !esMia && !robo && punta.datos.sesion !== sesion) {
    return { codigo: NO, salida: `OCUPADA · el lease de #${id} es de la sesión ${punta.datos.sesion} (latió hace ${minutosDesde(punta.datos.hora, ahora)} min, ` +
      `rama ${punta.datos.rama ?? '—'}): otra sesión trabaja la tarea. Termina sin tocar nada (o pasa a la siguiente).` }
  }
  const hora = new Date(ahora).toISOString()
  const nonce = randomBytes(8).toString('hex')
  const motivo = robo ? `robo: ${robo}` : est === 'vencido' ? `toma tras ${minutosDesde(punta.datos.hora, ahora)} min sin latido` : 'toma'
  const sha = crearLatido(git, { padre: punta?.sha ?? null, datos: datosLatido({ id, sesion, nonce, rama, etapa, estado: 'vivo', hora, motivo }) })
  const s = subirLatido(git, sha, id)
  if (s.r === 'rechazado') return { codigo: NO, salida: `PERDIDA · otra sesión tomó el lease de #${id} al mismo tiempo: termina sin tocar nada.` }
  if (s.r === 'error') return { codigo: 1, salida: `ERROR · no pude subir el lease de #${id} (${s.detalle}): no trabajes la tarea sin lease.` }
  escribirMarca(raiz, { id: String(id), sesion, nonce, rama, ultimo: sha, latido: hora, perdido: null, motivo: null })
  return { codigo: SIGUE, salida: `TOMADA · #${id} es tuya (sesión ${sesion}${est === 'vencido' ? `; el lease anterior estaba vencido` : ''}). ` +
    'Sigue con el commit de toma («retoma»/«inicia») y su push enseguida.' }
}

/** Candado local para que dos latidos de la misma sesión no compitan (hooks en paralelo). */
function conCandado(raiz, id, fn) {
  const g = dirGit(raiz)
  const lock = path.join(g, `fabrica-latido-${id}.lock`)
  try {
    const st = fs.statSync(lock)
    if (Date.now() - st.mtimeMs > 2 * MIN) fs.rmSync(lock, { force: true })
  } catch { /* no hay */ }
  let fd
  try { fd = fs.openSync(lock, 'wx') } catch { return { codigo: SIGUE, salida: `OCUPADO · otro latido de #${id} está en curso` } }
  try { return fn() } finally { fs.closeSync(fd); fs.rmSync(lock, { force: true }) }
}

/** Un latido. Rechazado = perdí el lease: la marca queda «perdido» y sale 3. */
export function latir({ git, raiz, id, siToca = false, etapa = null, ahora = Date.now(), latidoMin = tiempos().latidoMin }) {
  validarId(id)
  const m = leerMarca(raiz, id)
  if (!m) return { codigo: NO, salida: `SIN LEASE · esta sesión no tiene el lease de #${id} (usa «tomar»)` }
  if (m.perdido) return { codigo: NO, salida: `PERDIDA · ${m.motivo ?? 'otra sesión tomó el lease'}` }
  if (siToca && ahora - Date.parse(m.latido ?? '') < latidoMin * MIN) return { codigo: SIGUE, salida: `NO TOCA · latió hace menos de ${latidoMin} min` }
  return conCandado(raiz, id, () => {
    const actual = leerMarca(raiz, id) ?? m
    const hora = new Date(ahora).toISOString()
    // Si la rama del lease ya no existe (la borró fabrica-cierre al cerrar el PR), no es mía: no la revivo.
    let punta
    try { punta = leerPunta(git, id) } catch (e) { return { codigo: 1, salida: `ERROR · no pude leer el lease de #${id} (${e.message})` } }
    if (!punta || punta.sha !== actual.ultimo) return perder(raiz, actual, punta ? `la punta del lease es de la sesión ${punta.datos?.sesion ?? '?'}` : 'la rama del lease ya no existe')
    // La sesión toma el lease antes de crear o cambiar a su rama (SKILL §1): el latido anota la rama de la tarea en cuanto está en ella.
    const enRama = ramaActual(git)
    const rama = enRama && esMarcaDeRama(raiz, actual, enRama) ? enRama : actual.rama
    const sha = crearLatido(git, { padre: actual.ultimo, datos: datosLatido({ id, sesion: actual.sesion, nonce: actual.nonce, rama, etapa, estado: 'vivo', hora, motivo: 'latido' }) })
    const s = subirLatido(git, sha, id)
    if (s.r === 'rechazado') return perder(raiz, actual, 'un latido fue rechazado: otra sesión subió al lease')
    if (s.r === 'error') return { codigo: 1, salida: `ERROR · el latido de #${id} no subió (${s.detalle}): se reintenta en el próximo` }
    escribirMarca(raiz, { ...actual, rama, ultimo: sha, latido: hora })
    return { codigo: SIGUE, salida: `LATIDO · #${id} · ${hora}` }
  })
}

function perder(raiz, marca, motivo) {
  escribirMarca(raiz, { ...marca, perdido: new Date().toISOString(), motivo })
  return { codigo: NO, salida: `PERDIDA · ${motivo}. Esta sesión ya no es dueña de #${marca.id}: termina sin tocar nada.` }
}

/** Suelta el lease (latido «libre»). Sin marca: nada que soltar. Rama borrada: solo borra la marca. */
export function liberar({ git, raiz, id, motivo = 'liberado', ahora = Date.now() }) {
  validarId(id)
  const m = leerMarca(raiz, id)
  if (!m) return { codigo: SIGUE, salida: `SIN LEASE · esta sesión no tenía el lease de #${id}: nada que soltar` }
  if (m.perdido) return { codigo: NO, salida: `PERDIDA · el lease de #${id} ya no era tuyo (${m.motivo ?? '—'})` }
  return conCandado(raiz, id, () => {
    let punta
    try { punta = leerPunta(git, id) } catch (e) { return { codigo: 1, salida: `ERROR · no pude leer el lease de #${id} (${e.message})` } }
    if (!punta) { borrarMarca(raiz, id); return { codigo: SIGUE, salida: `LIBRE · la rama del lease de #${id} ya no existe (tarea cerrada)` } }
    if (punta.sha !== m.ultimo) return perder(raiz, m, `la punta del lease es de la sesión ${punta.datos?.sesion ?? '?'}`)
    const sha = crearLatido(git, { padre: m.ultimo, datos: datosLatido({ id, sesion: m.sesion, nonce: m.nonce, rama: m.rama, estado: 'libre', hora: new Date(ahora).toISOString(), motivo }) })
    const s = subirLatido(git, sha, id)
    if (s.r === 'rechazado') return perder(raiz, m, 'al soltarlo, otra sesión ya lo tenía')
    if (s.r === 'error') return { codigo: 1, salida: `ERROR · no pude soltar el lease de #${id} (${s.detalle}); vence solo en ${tiempos().venceMin} min` }
    borrarMarca(raiz, id)
    return { codigo: SIGUE, salida: `LIBRE · soltaste el lease de #${id} (${motivo})` }
  })
}

/**
 * Para el relanzador de Actions (DF-109): si el lease de #id está vencido (o libre), sube un latido «libre» encima,
 * por CAS. → 'tomado' (seguro pasar la tarea a relevo) | 'vivo' (la sesión late: no se toca) | 'rechazado' (latió
 * mientras tanto) | 'ninguno' (nunca tuvo lease) | 'error'.
 */
export function soltarVencido({ git, id, sesion, ahora = Date.now(), venceMin = tiempos().venceMin, motivo = 'vencido: relevo del vigía' }) {
  let punta
  try { punta = leerPunta(git, id) } catch { return 'error' }
  const est = estadoLease(punta?.datos, { ahora, venceMin })
  if (est === 'ninguno') return 'ninguno'
  if (est === 'vivo') return 'vivo'
  const sha = crearLatido(git, { padre: punta.sha, datos: datosLatido({ id, sesion, nonce: randomBytes(8).toString('hex'), rama: punta.datos.rama, estado: 'libre', hora: new Date(ahora).toISOString(), motivo }) })
  const s = subirLatido(git, sha, id)
  return s.r === 'ok' ? 'tomado' : s.r
}

export function ver({ git, raiz, id, ahora = Date.now(), venceMin = tiempos().venceMin, json = false }) {
  validarId(id)
  const punta = leerPunta(git, id)
  const est = estadoLease(punta?.datos, { ahora, venceMin })
  const m = leerMarca(raiz, id)
  const mia = Boolean(punta && m && !m.perdido && m.ultimo === punta.sha)
  if (json) return { codigo: SIGUE, salida: JSON.stringify({ id: String(id), estado: est, mia, perdido: m?.perdido ?? null, punta }, null, 2) }
  if (!punta) return { codigo: SIGUE, salida: `#${id} · sin lease (nunca lo tomó nadie, o la tarea ya cerró)` }
  const d = punta.datos ?? {}
  return { codigo: SIGUE, salida: `#${id} · ${est.toUpperCase()} · sesión ${d.sesion ?? '?'} · latió hace ${minutosDesde(d.hora, ahora) ?? '?'} min` +
    ` · rama ${d.rama ?? '—'} · etapa ${d.etapa ?? '—'}${mia ? ' · es tuyo' : ''}${m?.perdido ? ` · PERDIDO (${m.motivo})` : ''}` }
}

// ── línea de comandos ──────────────────────────────────────────────────────────────────────────
export function principal(argv, { env = process.env } = {}) {
  const args = [...argv]
  const op = { raiz: process.cwd(), git: env.FABRICA_GIT || 'git', ahora: Date.now(), json: false, siToca: false, rama: null, etapa: null, motivo: null, sesion: null, vence: null }
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    const valor = () => { const v = args[i + 1]; if (v === undefined) throw new ErrorUso(`${a} necesita un valor`); args.splice(i, 2); i--; return v }
    if (a === '--raiz') op.raiz = path.resolve(valor())
    else if (a === '--git') op.git = valor()
    else if (a === '--ahora') { const v = valor(); op.ahora = Date.parse(v); if (!Number.isFinite(op.ahora)) throw new ErrorUso(`--ahora inválido «${v}»`) }
    else if (a === '--rama') op.rama = valor()
    else if (a === '--etapa') op.etapa = valor()
    else if (a === '--motivo') op.motivo = valor()
    else if (a === '--sesion') op.sesion = valor()
    else if (a === '--vence') op.vence = Number(valor())
    else if (a === '--json') { op.json = true; args.splice(i, 1); i-- }
    else if (a === '--si-toca') { op.siToca = true; args.splice(i, 1); i-- }
  }
  const [sub, id] = args
  if (!['tomar', 'latir', 'liberar', 'ver', 'robar'].includes(sub))
    throw new ErrorUso('usa: tomar <N> [--rama <r>] [--etapa <e>] · latir <N> [--si-toca] · liberar <N> [--motivo "<t>"] · ver <N> [--json] · robar <N> --motivo "<t>"')
  if (args.length !== 2) throw new ErrorUso(`«${sub}» lleva el número del issue y nada más`)
  const git = crearGitLatido(op.git, op.raiz)
  const t = tiempos()
  const venceMin = Number.isFinite(op.vence) && op.vence > 0 ? op.vence : t.venceMin
  const sesion = op.sesion ?? sesionPropia(env)
  const base = { git, raiz: op.raiz, id, ahora: op.ahora }
  if (sub === 'tomar') return tomar({ ...base, sesion, rama: op.rama ?? ramaActual(git), etapa: op.etapa, venceMin })
  if (sub === 'latir') return latir({ ...base, siToca: op.siToca, etapa: op.etapa, latidoMin: t.latidoMin })
  if (sub === 'liberar') return liberar({ ...base, motivo: op.motivo ?? 'liberado' })
  if (sub === 'ver') return ver({ ...base, venceMin, json: op.json })
  // robar: solo una persona (nunca una sesión sin humano), con motivo, y también por CAS.
  if (sinHumano(env)) return { codigo: NO, salida: 'NO · robar un lease vivo es solo para una persona (desde el PC): una sesión sin humano no lo hace' }
  if (!op.motivo || !op.motivo.trim()) throw new ErrorUso('«robar» necesita --motivo "<por qué>"')
  return tomar({ ...base, sesion: op.sesion ?? `humano-${sesion}`, rama: op.rama ?? ramaActual(git), venceMin, robo: op.motivo.trim() })
}

function ramaActual(git) { try { return git(['branch', '--show-current']).trim() || null } catch { return null } }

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
