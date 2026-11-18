#!/usr/bin/env node
// Base vigente de las copias de plantillas de producción (F12 · ADR-066). Node puro, sin dependencias.
//
//   node scripts/fabrica/base-vigente.mjs vigente <ruta> [--base <ref>]   versión vigente en la rama de integración
//   node scripts/fabrica/base-vigente.mjs revisar [--base <ref>] [--spec <archivo>]…   lo que la rama borra
// Opciones: --raiz <dir> · --git <ruta>. Base por defecto: origin/<repo.rama_integracion>.
// Salida: 0 = sin borrados fuera de alcance · 3 = HALLAZGOS (la primera línea lo dice) · 1 = error · 2 = uso.
//
// Por qué (6-nov-2026, tarea #265): la fábrica armó la plantilla v2 de un correo copiando la v1 del repo,
// que era anterior al logo de Value Property; el auditor comparó «v2 = v1 salvo la fila de títulos» contra esa copia
// y dio OK. Pegar la v2 tal cual habría quitado el logo de todos los correos. Dos reglas salen de ahí:
//   1. Una plantilla nueva (`…_v<N>_…`) parte de la versión MÁS ALTA que hay hoy en la rama de integración, nunca
//      de una copia local ni de una versión anterior: `vigente <ruta>` dice cuál es.
//   2. Un cambio que borra un elemento de la plantilla (imagen, `cid:`, `src`, `href`, variable `[[…]]`) que la spec
//      no nombra es un borrado fuera de alcance: `revisar` lo detecta y `alcance.mjs verificar` lo mide como CE4.
// Qué carpetas son copias de valores de producción lo dice `rutas.plantillas_produccion` de factory.config.json
// (ADR-031). La factory no lee producción (RO-30): por eso el PR siempre avisa que la copia puede estar atrasada.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { configFactory } from './config.mjs'
import { crearGit } from './frenos.mjs'
import { elegirGit, globARegex } from './riesgo.mjs'

const CFG = configFactory()
export const BASE = `origin/${CFG.repo.rama_integracion}`
export const PLANTILLAS = CFG.rutas.plantillas_produccion
export const HALLAZGOS = 3

class ErrorUso extends Error {}
const intentar = (fn) => { try { return fn() } catch { return null } }
const normalizar = (r) => String(r).replace(/\\/g, '/').replace(/^\.\//, '')

/** ¿La ruta es una copia de un valor de producción? (patrones de `rutas.plantillas_produccion`) */
export function esPlantilla(ruta, patrones = PLANTILLAS) {
  const r = normalizar(ruta)
  return patrones.some((p) => globARegex(p).test(r))
}

// «<raíz><sep>v<N>[_<AAAAMMDD>]<extensiones>»: C_…__email_asignacion_tasador__v2_20261105.html, PLANTILLA_MET_v7.docx
const RE_VERSION = /^(.*?)(_{1,2}|-)v(\d+)(?:_(\d{8}))?((?:\.[A-Za-z0-9]+)+)$/

/** Versión de un archivo: { carpeta, raiz, n, ext, clave } o null si el nombre no lleva versión. */
export function versionDe(ruta) {
  const r = normalizar(ruta)
  const m = RE_VERSION.exec(path.posix.basename(r))
  if (!m) return null
  const carpeta = path.posix.dirname(r)
  return { carpeta, raiz: m[1], n: Number(m[3]), ext: m[5], clave: `${carpeta}/${m[1]}${m[5]}`.toLowerCase() }
}

/** Versiones hermanas de `ruta` en la lista `archivos`, de la más alta a la más baja (sin la propia). */
export function hermanas(ruta, archivos) {
  const v = versionDe(ruta)
  if (!v) return []
  return archivos.map(normalizar).filter((a) => a !== normalizar(ruta))
    .map((a) => ({ ruta: a, v: versionDe(a) })).filter((x) => x.v && x.v.clave === v.clave)
    .sort((a, b) => b.v.n - a.v.n).map((x) => x.ruta)
}

/** La versión vigente (la más alta) entre las hermanas de `ruta`, o null si no hay ninguna. */
export function vigenteDe(ruta, archivos) {
  return hermanas(ruta, archivos)[0] ?? null
}

// Elementos que una plantilla no pierde sin que la spec lo pida: imágenes y adjuntos en línea, enlaces y variables.
const PATRONES_ELEMENTO = [
  ['imagen en línea', /\bcid:[\w.@-]+/gi],
  ['imagen', /<img\b[^>]*>/gi],
  ['src', /\bsrc\s*=\s*["']([^"']+)["']/gi],
  ['enlace', /\bhref\s*=\s*["']([^"']+)["']/gi],
  ['variable', /\[\[[^\]\n]{1,80}\]\]/g],
  ['variable', /\{\{[^}\n]{1,80}\}\}/g],
  ['variable Carbone', /\{d\.[^}\n]{1,80}\}/g],
]

/** Elementos de una plantilla: Map<texto, tipo>. El «texto» es lo que la spec debería nombrar para quitarlo. */
export function elementos(texto) {
  const out = new Map()
  for (const [tipo, re] of PATRONES_ELEMENTO) {
    for (const m of String(texto ?? '').matchAll(re)) {
      const clave = (m[1] ?? m[0]).trim()
      if (clave && !out.has(clave)) out.set(clave, tipo)
    }
  }
  return out
}

/** Líneas con contenido de `antes` que ya no están en `despues` (como multiconjunto, sin espacios a los lados). */
export function lineasPerdidas(antes, despues) {
  const quedan = new Map()
  for (const l of String(despues ?? '').split(/\r?\n/)) {
    const t = l.trim()
    if (t) quedan.set(t, (quedan.get(t) ?? 0) + 1)
  }
  const perdidas = []
  for (const l of String(antes ?? '').split(/\r?\n/)) {
    const t = l.trim()
    if (!t) continue
    const n = quedan.get(t) ?? 0
    if (n > 0) quedan.set(t, n - 1)
    else perdidas.push(t)
  }
  return perdidas
}

/**
 * Elementos de `antes` que `despues` ya no tiene y que la spec no nombra. Una `<img>` cuenta como nombrada si la spec
 * nombra su `src`/`cid:`; cualquier elemento, si la spec trae su texto (sin distinguir mayúsculas).
 */
export function borradosFueraDeAlcance(antes, despues, textoSpec = '') {
  const quedan = elementos(despues)
  const spec = String(textoSpec ?? '').toLowerCase()
  const nombrado = (clave) => {
    if (spec.includes(clave.toLowerCase())) return true
    const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(clave)?.[1]
    return Boolean(src && spec.includes(src.toLowerCase()))
  }
  return [...elementos(antes)].filter(([clave]) => !quedan.has(clave) && !nombrado(clave))
    .map(([clave, tipo]) => ({ tipo, elemento: clave }))
}

/**
 * Revisa las plantillas que la rama agrega o cambia frente a la base. → { ok, plantillas, hallazgos[], avisos[] }
 * - Cambiada (M): compara contra la base común con la rama de integración (lo que la rama borra).
 * - Nueva y versionada (A): compara contra la versión vigente en la PUNTA de la rama de integración (la más alta
 *   que hay hoy). Si no hay hermana, no hay con qué comparar.
 * `git(args)` devuelve el texto de la salida o lanza; `textoSpec` = las specs de la tarea juntas.
 */
export function revisar({ git, base = BASE, textoSpec = '', patrones = PLANTILLAS } = {}) {
  const estado = git(['diff', '--name-status', '--no-renames', `${base}...HEAD`])
  const cambios = String(estado).split(/\r?\n/).map((l) => l.split('\t')).filter((p) => p.length >= 2)
    .map(([s, r]) => ({ s: s[0], ruta: normalizar(r) })).filter((c) => esPlantilla(c.ruta, patrones))
  const hallazgos = []
  const avisos = []
  if (!cambios.length) return { ok: true, plantillas: [], hallazgos, avisos }
  const enBase = String(git(['ls-tree', '-r', '--name-only', base])).split(/\r?\n/).filter(Boolean)
  const comun = String(git(['merge-base', base, 'HEAD'])).trim()
  const leer = (ref, ruta) => intentar(() => git(['show', `${ref}:${ruta}`]))
  for (const { s, ruta } of cambios) {
    if (s === 'D') { hallazgos.push({ ruta, detalle: 'la rama borra la plantilla entera', desde: base }); continue }
    let desde = null
    let antes = null
    if (s === 'M') { desde = `${comun.slice(0, 7)}:${ruta}`; antes = leer(comun, ruta) }
    else if (s === 'A') {
      const vigente = vigenteDe(ruta, enBase)
      if (!vigente) { avisos.push(`${ruta}: plantilla nueva sin versión anterior en ${base}`); continue }
      const vN = versionDe(vigente).n
      if (versionDe(ruta).n <= vN) hallazgos.push({ ruta, detalle: `su versión no es mayor que la vigente ${vigente}`, desde: vigente })
      desde = vigente; antes = leer(base, vigente)
    }
    if (antes === null) continue
    const despues = leer('HEAD', ruta)
    if (despues === null) { hallazgos.push({ ruta, detalle: 'no pude leer la plantilla en HEAD', desde }); continue }
    if (antes.includes('\0') || despues.includes('\0')) { avisos.push(`${ruta}: binaria, no se compara`); continue }
    for (const b of borradosFueraDeAlcance(antes, despues, textoSpec))
      hallazgos.push({ ruta, detalle: `borra ${b.tipo} «${b.elemento.slice(0, 120)}» que estaba en ${desde} y la spec no lo nombra`, desde })
    const perdidas = lineasPerdidas(antes, despues).length
    if (perdidas) avisos.push(`${ruta}: ${perdidas} línea(s) de ${desde} ya no están (revisar que la spec las pida)`)
  }
  avisos.push(`copia de un valor de producción: el repo puede estar atrasado; antes de aplicarla, compárala con el valor vigente en producción (${cambios.map((c) => c.ruta).join(', ')})`)
  return { ok: hallazgos.length === 0, plantillas: cambios.map((c) => c.ruta), hallazgos, avisos }
}

export function textoRevisar(r) {
  if (!r.plantillas.length) return 'SIN PLANTILLAS · la rama no toca copias de valores de producción'
  return [
    r.ok ? `OK · ${r.plantillas.length} plantilla(s) sin borrados fuera de alcance` : `HALLAZGOS: ${r.hallazgos.length}`,
    ...r.hallazgos.map((h) => `  - ${h.ruta}: ${h.detalle}`),
    ...r.avisos.map((a) => `  aviso: ${a}`),
  ].join('\n')
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────
export function principal(argv, { git: gitInyectado } = {}) {
  const [orden, ...resto] = argv
  const o = { raiz: process.cwd(), base: BASE, git: undefined, spec: [], ruta: null }
  for (let i = 0; i < resto.length; i++) {
    const a = resto[i]
    if (['--raiz', '--base', '--git', '--spec'].includes(a)) {
      const v = resto[++i]
      if (!v) throw new ErrorUso(`falta el valor de ${a}`)
      if (a === '--spec') o.spec.push(v)
      else o[a.slice(2)] = v
    } else if (!o.ruta && !a.startsWith('--')) o.ruta = a
    else throw new ErrorUso(`opción desconocida «${a}»`)
  }
  if (!['vigente', 'revisar'].includes(orden)) throw new ErrorUso('uso: base-vigente.mjs vigente <ruta> | revisar [--spec <archivo>]… [--base <ref>]')
  const git = gitInyectado ?? crearGit(elegirGit({ explicito: o.git }), o.raiz)
  if (orden === 'vigente') {
    if (!o.ruta) throw new ErrorUso('vigente necesita la ruta de la plantilla')
    if (!versionDe(o.ruta)) return { codigo: 1, salida: `«${o.ruta}» no lleva versión en el nombre (…_v<N>_…)` }
    const archivos = String(git(['ls-tree', '-r', '--name-only', o.base])).split(/\r?\n/).filter(Boolean)
    // La más alta de todas las versiones en la base, contando la propia ruta si ya está ahí.
    const vigente = [normalizar(o.ruta), ...hermanas(o.ruta, archivos)]
      .filter((a) => archivos.includes(a)).sort((a, b) => versionDe(b).n - versionDe(a).n)[0]
    return vigente
      ? { codigo: 0, salida: `VIGENTE · ${vigente} (en ${o.base}): parte de esta, nunca de una copia local o anterior` }
      : { codigo: 1, salida: `SIN VERSIONES · no hay ninguna versión de ${o.ruta} en ${o.base}` }
  }
  const textoSpec = o.spec.map((f) => fs.readFileSync(path.resolve(o.raiz, f), 'utf8')).join('\n')
  const r = revisar({ git, base: o.base, textoSpec })
  return { codigo: r.ok ? 0 : HALLAZGOS, salida: textoRevisar(r) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { codigo, salida } = principal(process.argv.slice(2))
    console.log(salida)
    process.exitCode = codigo
  } catch (err) {
    if (err instanceof ErrorUso) { console.error(`Uso incorrecto: ${err.message}`); process.exitCode = 2 }
    else { console.error(`ERROR: ${err.message}`); process.exitCode = 1 }
  }
}
