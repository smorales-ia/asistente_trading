// Llave de tanda · la parte que decide permisos (ADR-107). Node puro, sin dependencias.
//
// Una «llave» es el archivo `.fabrica/llave.json`. Levanta algunos candados de la factory solo para las tandas que
// nombra y hasta la fecha que dice. Aquí vive lo que el candado usa para decidir, y por eso este archivo es del
// NÚCLEO: la llave nunca lo abre y no importa nada de las carpetas que sí abre (un agente que pudiera editar lo
// que este archivo carga decidiría sus propios permisos). `scripts/fabrica/llave.mjs` lo usa para lo demás
// (qué tanda toca, el juicio del auto-merge, la línea de comandos).
//
// Tres reglas que no cambian:
//   1. La llave vale SOLO leída de `refs/remotes/origin/<integración>` (dos saltos, igual que la config de la
//      guardia · ADR-039). Una llave en el árbol de trabajo no existe para nadie: una sesión no se fabrica una.
//   2. El núcleo (NUCLEO) no se abre nunca, ni con llave.
//   3. Ante cualquier duda (no hay git, la llave no se lee, venció, la rama no es de una tanda de la llave)
//      la respuesta es «cerrado»: todo queda como sin llave.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { REMOTO, ejecutorGit, leerConfigRemota } from './guardia-comandos.mjs'

export const ARCHIVO_LLAVE = '.fabrica/llave.json'

/** Lo que una llave puede abrir (nombres fijos; una llave con otro nombre es inválida). */
export const PERMISOS = Object.freeze([
  'requisitos-fb', // la tanda acepta los requisitos del documento que nombra la llave (estado.mjs)
  'rutas-fabrica', // el constructor escribe en RUTAS_ABIERTAS (candado.mjs)
  'pruebas-fabrica', // el probador en rojo escribe pruebas dentro de RUTAS_ABIERTAS (candado.mjs)
  'arranque-sin-etiqueta', // el issue de la tanda lo crea el workflow y vale aunque lo etiquete un bot (issue.mjs)
  'sin-pausa-specs', // sin pausa tras la fase «solo specs» si ninguna spec quedó bloqueada (frenos.mjs)
  'pr-listo', // el PR de la tanda se abre al final, ya listo (skill de la factory)
  'auto-merge-si-verde', // el PR entra solo a la rama de integración si todo calza (llave.mjs juzgar)
])

/** Las 4 skills de proyecto (nombre fijo, ADR-028): son del proyecto, la llave no las abre. */
export const SKILLS_DE_PROYECTO = Object.freeze(['reglas-proyecto', 'plataforma-datos', 'plataforma-automatizacion', 'stack-app'])

/** El núcleo: lo que juzga y lo que cierra. Nunca se abre. */
export const NUCLEO = Object.freeze([
  '.claude/hooks/**',
  '.claude/settings.json',
  '.claude/settings.local.json',
  ARCHIVO_LLAVE,
  '.github/workflows/gate.yml',
  '.github/workflows/auto-merge.yml',
  // El lector y juez de la llave: una tanda de la llave no cambia a quien la juzga.
  'scripts/fabrica/llave.mjs',
  'scripts/fabrica/llave.check.mjs',
])

/** Lo que la llave abre al constructor y, para sus pruebas, al probador en rojo (plan de la tanda §3.2). */
export const RUTAS_ABIERTAS = Object.freeze([
  'scripts/fabrica/**',
  'scripts/brain/**',
  '.claude/agents/**',
  '.claude/skills/**',
  '.fabrica/plantillas/**',
  '.fabrica/brain/**',
  '.fabrica/*.schema.json',
  '.fabrica/README.md',
  '.fabrica/manifiesto.json',
  // Datos de la factory que piden los requisitos FB-06 y FB-10 (agregados el 20-nov-2026 por la sesión autora del plan).
  '.fabrica/desvios.json',
  '.fabrica/proyectos.json',
  'plataformas/**',
  '.github/workflows/fabrica-*.yml',
  '.github/workflows/recolector.yml',
  '.github/actions/**',
  'docs/brain/reglas/**',
  'docs/brain/decisiones/**',
])

const norm = (p) => String(p).replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '')

function globARegex(patron) {
  let re = ''
  for (let i = 0; i < patron.length; i++) {
    const c = patron[i]
    if (c === '*' && patron[i + 1] === '*') {
      if ((i === 0 || patron[i - 1] === '/') && patron[i + 2] === '/') { re += '(?:.*/)?'; i += 2 } else { re += '.*'; i++ }
    } else if (c === '*') re += '[^/]*'
    else re += c.replace(/[.+^${}()|[\]\\?]/g, '\\$&')
  }
  return new RegExp(`^${re}$`, 'i')
}
const RE_NUCLEO = NUCLEO.map(globARegex)
const RE_ABIERTAS = RUTAS_ABIERTAS.map(globARegex)
const RE_SKILL_DE_PROYECTO = new RegExp(`^\\.claude/skills/(?:${SKILLS_DE_PROYECTO.join('|')})(?:/|$)`, 'i')
// Los CLAUDE.md son reglas de carpeta: el plan no los nombra entre lo que se abre.
const RE_REGLAS_DE_CARPETA = /(^|\/)CLAUDE(\.local)?\.md$/i

/** ¿La ruta (relativa a la raíz, con «/») es del núcleo? */
export function esNucleo(rel) {
  const r = norm(rel)
  return RE_NUCLEO.some((re) => re.test(r))
}

/** ¿Una llave vigente abre esta ruta? Solo mira la ruta: quién pregunta y si hay llave lo decide `permisoDeRama`. */
export function rutaAbierta(rel) {
  const r = norm(rel)
  if (r === '' || r.startsWith('../') || r === '..' || /^[A-Za-z]:|^\//.test(r)) return false
  if (r.split('/').includes('..')) return false
  if (esNucleo(r) || RE_SKILL_DE_PROYECTO.test(r) || RE_REGLAS_DE_CARPETA.test(r)) return false
  return RE_ABIERTAS.some((re) => re.test(r))
}

// ── forma de la llave ───────────────────────────────────────────────────────
const RE_ID = /^[a-z0-9][a-z0-9-]{2,79}$/
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/
const RE_DOCUMENTO = /^[A-Za-z0-9_][A-Za-z0-9_./-]*\.md$/
const RE_LETRA = /^[A-Z][A-Z0-9]{0,3}$/
const CLAVES = ['id', 'autorizo', 'vence', 'requisitos', 'tandas', 'abre']

/** Letra de una tanda: lo que va antes de « · » en su texto («A · base portable» → «A»); null si no la tiene. */
export function letraDeTanda(texto) {
  const letra = String(texto ?? '').split(' · ')[0].trim()
  return RE_LETRA.test(letra) ? letra : null
}

/** Hoy en AAAA-MM-DD (UTC). */
export const hoyUtc = (ahora = new Date()) => new Date(ahora).toISOString().slice(0, 10)

/**
 * Errores de forma de una llave cruda (lista vacía = bien). Sin valores por defecto y sin claves de más: una llave
 * que no se entiende entera no abre nada.
 */
export function erroresDeLlave(cruda) {
  if (!cruda || typeof cruda !== 'object' || Array.isArray(cruda)) return ['la raíz debe ser un objeto']
  const e = []
  for (const k of Object.keys(cruda)) if (!CLAVES.includes(k) && !k.startsWith('_')) e.push(`${k}: clave desconocida`)
  if (typeof cruda.id !== 'string' || !RE_ID.test(cruda.id)) e.push('id: minúsculas, dígitos y guiones (3 a 80)')
  if (typeof cruda.autorizo !== 'string' || !cruda.autorizo.trim()) e.push('autorizo: falta quién la autorizó y cuándo')
  if (typeof cruda.vence !== 'string' || !RE_FECHA.test(cruda.vence) || Number.isNaN(Date.parse(`${cruda.vence}T00:00:00Z`)))
    e.push('vence: fecha AAAA-MM-DD')
  if (typeof cruda.requisitos !== 'string' || !RE_DOCUMENTO.test(cruda.requisitos) || cruda.requisitos.split('/').includes('..'))
    e.push('requisitos: ruta relativa a un documento .md, sin «..»')
  if (!Array.isArray(cruda.tandas) || !cruda.tandas.length) e.push('tandas: lista con al menos una')
  else {
    const letras = cruda.tandas.map(letraDeTanda)
    if (letras.some((l) => l === null)) e.push('tandas: cada una empieza con su letra y « · » («A · nombre»)')
    else if (new Set(letras).size !== letras.length) e.push('tandas: hay una letra repetida')
  }
  if (!Array.isArray(cruda.abre) || !cruda.abre.length) e.push('abre: lista con al menos un permiso')
  else for (const p of cruda.abre) if (!PERMISOS.includes(p)) e.push(`abre: «${String(p).slice(0, 40)}» no es un permiso conocido`)
  return e
}

/** Llave ya validada, congelada: { id, autorizo, vence, requisitos, tandas: [{ letra, nombre }], abre }. */
export function normalizarLlave(cruda) {
  return Object.freeze({
    id: cruda.id,
    autorizo: cruda.autorizo.trim(),
    vence: cruda.vence,
    requisitos: cruda.requisitos,
    tandas: Object.freeze(cruda.tandas.map((t) => Object.freeze({ letra: letraDeTanda(t), nombre: String(t) }))),
    abre: Object.freeze([...cruda.abre]),
  })
}

/** ¿Venció? Vale hasta el día `vence` inclusive. */
export const vencida = (llave, hoy = hoyUtc()) => hoy > llave.vence

/**
 * Juzga el texto de una llave (de donde venga). → { estado: 'invalida' | 'vencida' | 'vigente', llave, motivo }.
 * De dónde sale el texto lo decide quien llama: para dar permisos, solo `leerLlaveRemota`.
 */
export function juzgarTexto(texto, { hoy = hoyUtc() } = {}) {
  let cruda
  try { cruda = JSON.parse(String(texto).replace(/^﻿/, '')) } catch (err) {
    return { estado: 'invalida', llave: null, motivo: `${ARCHIVO_LLAVE} ilegible: ${err.message}` }
  }
  const errores = erroresDeLlave(cruda)
  if (errores.length) return { estado: 'invalida', llave: null, motivo: `${ARCHIVO_LLAVE} inválida: ${errores.join(' · ')}` }
  const llave = normalizarLlave(cruda)
  if (vencida(llave, hoy)) return { estado: 'vencida', llave, motivo: `la llave «${llave.id}» venció el ${llave.vence}` }
  return { estado: 'vigente', llave, motivo: `llave «${llave.id}» vigente hasta el ${llave.vence}` }
}

const RE_RAMA = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/

/** Ref completa de la rama de integración en la copia local del remoto. */
export const refIntegracion = (integracion) => `refs/remotes/${REMOTO}/${integracion}`

/**
 * Lee la llave de la rama de integración DEL REMOTO. `git(args)` devuelve la salida o lanza.
 * Sin `integracion`, la saca de la config del remoto en dos saltos (como la guardia). Nunca lee el árbol de trabajo.
 * → { estado: 'sin-llave' | 'invalida' | 'vencida' | 'vigente', llave, integracion, motivo }. Nunca lanza.
 */
export function leerLlaveRemota(git, { integracion = null, hoy = hoyUtc() } = {}) {
  let rama = integracion
  if (rama === null) {
    try { rama = leerConfigRemota(git)?.repo?.rama_integracion } catch (e) {
      return { estado: 'sin-llave', llave: null, integracion: null, motivo: `no pude leer la config del remoto (${e?.message ?? e})` }
    }
  }
  if (typeof rama !== 'string' || !RE_RAMA.test(rama))
    return { estado: 'sin-llave', llave: null, integracion: null, motivo: 'la rama de integración no es válida' }
  let texto
  try { texto = git(['cat-file', 'blob', `${refIntegracion(rama)}:${ARCHIVO_LLAVE}`]) } catch {
    return { estado: 'sin-llave', llave: null, integracion: rama, motivo: `no hay ${ARCHIVO_LLAVE} en ${refIntegracion(rama)}` }
  }
  return { ...juzgarTexto(texto, { hoy }), integracion: rama }
}

// ── la huella: qué issue y qué tarea son de la llave ────────────────────────
/** Marca que el workflow deja en el cuerpo del issue de cada tanda de la llave. */
export const huella = (id, letra) => `<!-- llave:${id}:${letra} -->`
const RE_HUELLA = /<!--\s*llave:([a-z0-9][a-z0-9-]{2,79}):([A-Z][A-Z0-9]{0,3})\s*-->/g

/** Huellas de un texto: [{ id, letra }]. */
export function huellasDe(texto) {
  return [...String(texto ?? '').matchAll(RE_HUELLA)].map((m) => ({ id: m[1], letra: m[2] }))
}

/** Línea que `issue.mjs` deja en la cabecera de issue.md cuando la llave del remoto admitió el issue. */
export const lineaDeLlave = (id, letra) => `- **Llave de tanda:** \`${id}\` · tanda \`${letra}\``
const RE_LINEA_DE_LLAVE = /^- \*\*Llave de tanda:\*\* `([a-z0-9][a-z0-9-]{2,79})` · tanda `([A-Z][A-Z0-9]{0,3})`\s*$/

/**
 * { id, letra } si la CABECERA de un issue.md (lo que va antes de «## Cuerpo») trae la línea de la llave; null si no.
 * El cuerpo no cuenta: lo escribe quien abre el issue, y la cabecera solo `issue.mjs`.
 */
export function llaveDeIssueMd(texto) {
  const t = String(texto ?? '').replace(/^﻿/, '').replace(/\r\n/g, '\n')
  const fin = t.search(/^## Cuerpo/m)
  if (fin < 0) return null
  const lineas = t.slice(0, fin).split('\n').map((l) => RE_LINEA_DE_LLAVE.exec(l)).filter(Boolean)
  return lineas.length === 1 ? { id: lineas[0][1], letra: lineas[0][2] } : null
}

const leerJson = (ruta) => { try { return JSON.parse(readFileSync(ruta, 'utf8').replace(/^﻿/, '')) } catch { return null } }
const leerTexto = (ruta) => { try { return readFileSync(ruta, 'utf8') } catch { return null } }
const INACTIVAS = new Set(['cerrada', 'bloqueada'])

/**
 * La tarea de la llave que se trabaja en `rama`, mirando la carpeta de tareas del árbol de trabajo: una tanda viva
 * (ni cerrada ni bloqueada) cuyo estado.json dice esa rama y cuyo issue.md trae en la cabecera la línea de esta llave.
 * Esos dos archivos no los puede escribir ningún agente con candado. → { id, letra } o null.
 */
export function tandaDeLaRama(raiz, rama, llave) {
  if (!rama || !llave) return null
  const dir = join(raiz, '.fabrica', 'tareas')
  let ids = []
  try { ids = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) } catch { return null }
  const letras = new Set(llave.tandas.map((t) => t.letra))
  const halladas = []
  for (const id of ids) {
    const e = leerJson(join(dir, id, 'estado.json'))
    if (!e || e.rama !== rama || INACTIVAS.has(String(e.etapa))) continue
    if (!e.tanda || typeof e.tanda !== 'object' || Array.isArray(e.tanda)) continue
    const m = llaveDeIssueMd(leerTexto(join(dir, id, 'issue.md')))
    if (m && m.id === llave.id && letras.has(m.letra)) halladas.push({ id, letra: m.letra })
  }
  return halladas.length === 1 ? halladas[0] : null
}

/**
 * ¿La rama en que está `raiz` puede usar la llave? Junta todo: llave vigente en el remoto + rama actual + tarea de la
 * llave en esa rama. → { abierta, llave, tarea, motivo }. Nunca lanza: ante cualquier falla, `abierta: false`.
 */
export function permisoDeRama({ raiz, git = ejecutorGit(raiz), hoy = hoyUtc() } = {}) {
  const no = (motivo, llave = null) => ({ abierta: false, llave, tarea: null, motivo })
  if (!raiz || !existsSync(raiz)) return no('sin raíz del repo')
  const r = leerLlaveRemota(git, { hoy })
  if (r.estado !== 'vigente') return no(r.motivo, r.llave)
  let rama = ''
  try { rama = String(git(['symbolic-ref', '--short', '-q', 'HEAD'])).trim() } catch { /* sin rama (HEAD suelto) */ }
  if (!rama) return no('no pude saber la rama actual', r.llave)
  const tarea = tandaDeLaRama(raiz, rama, r.llave)
  if (!tarea) return no(`la rama «${rama}» no es la de una tanda de la llave «${r.llave.id}»`, r.llave)
  return { abierta: true, llave: r.llave, tarea, motivo: `tanda ${tarea.letra} de la llave «${r.llave.id}» (tarea ${tarea.id})` }
}
