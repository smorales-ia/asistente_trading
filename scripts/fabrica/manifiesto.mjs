#!/usr/bin/env node
// Manifiesto de la Software Factory (AA13 · DF-039). Node puro, sin dependencias.
//
//   node scripts/fabrica/manifiesto.mjs generar   [--raiz <dir>]          escribe .fabrica/manifiesto.json
//   node scripts/fabrica/manifiesto.mjs verificar [--raiz <dir>] [--json] 0 = calza · 1 = no calza
//
// Dice qué archivos son de la factory y la huella (sha256) de cada uno, para poder actualizarla después en
// otro proyecto sin pisar lo propio de él. La versión de la factory está en .fabrica/VERSION.
//
// Qué es de la factory: todo lo que hay bajo CARPETAS (menos las 4 skills de proyecto, que escribe cada
// proyecto) y los archivos SUELTOS. De un archivo PARCIAL solo cuentan algunas claves JSON: el resto es del
// proyecto. Lo que está en `deriva` (ruta → motivo) es del proyecto aunque viva en una carpeta de la factory.
// `deriva` y las claves de cada parcial son datos del propio manifiesto: `generar` los conserva.
//
// La huella normaliza los saltos de línea (CRLF → LF): un checkout en Windows no cambia la huella.
// scripts/fabrica/manifiesto.check.mjs (en test:hooks, o sea en el gate) falla si el manifiesto no calza.
//
// Desvíos (FB-06): una copia de la factory no cambia en silencio un archivo suyo. `.fabrica/desvios.json`
// (opcional, del proyecto) es un objeto «ruta → motivo» (motivo = texto no vacío), con la forma de `deriva`:
//   { "scripts/fabrica/uno.mjs": "por qué esta copia lo cambió" }
// Un archivo del manifiesto que cambió y figura ahí no hace fallar `verificar`: se informa como desvío declarado,
// y `calcular` conserva la huella guardada (la de la factory), así que `generar` no tapa el cambio. Solo excusa un
// archivo que cambió: uno nuevo, uno borrado, un parcial o la versión siguen fallando. Sin el archivo no hay
// desvíos; ilegible o con un motivo vacío, `verificar` y `generar` salen 1 nombrándolo.
//
// En una copia (FB-15 · `proyecto.es_fabrica` = false en factory.config.json) `generar` sale 2 sin escribir: el
// manifiesto de una copia lo regenera scripts/fabrica/instalar.mjs (con `calcular`, como previo el del origen).
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ARCHIVO as ARCHIVO_CONFIG, SKILLS_PROYECTO } from './config.mjs'

export const ARCHIVO = '.fabrica/manifiesto.json'
export const ARCHIVO_VERSION = '.fabrica/VERSION'
export const ARCHIVO_DESVIOS = '.fabrica/desvios.json'

/** Carpetas de la factory: todo lo que cuelga de ellas (recursivo). */
export const CARPETAS = Object.freeze([
  '.claude/agents',
  '.claude/hooks',
  '.claude/skills',
  // El cerebro de la factory (FB-04): sus reglas FA, sus decisiones DF y la tabla de equivalencias.
  '.fabrica/brain',
  '.fabrica/plantillas',
  // La acción que trae cada versión a los proyectos (FB-17). Desde la 1.1.0 la fábrica vive en su propio repo y los
  // proyectos la llaman desde ahí: viaja con la versión para que publicar (instalar --desde la fuente) la deje en la raíz.
  '.github/actions',
  '.github/workflows',
  // Las fichas de plataforma (FB-14): viven con la fábrica y se versionan con ella; las revisa fichas.mjs.
  'plataformas',
  'scripts/brain',
  'scripts/fabrica',
])
/** Archivos sueltos de la factory. */
export const SUELTOS = Object.freeze(['.fabrica/README.md', '.fabrica/aprendizajes.schema.json', '.fabrica/metodologia.md'])
/** Valores iniciales de los datos del manifiesto (si todavía no existe). */
export const PARCIALES_INICIALES = Object.freeze({ '.claude/settings.json': ['env', 'hooks'] })
export const DERIVA_INICIAL = Object.freeze({})

const RAIZ_FACTORY = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
/** Forma de una versión de la factory («X.Y.Z»): la de .fabrica/VERSION y la de `version` del manifiesto. */
export const RE_VERSION = /^\d+\.\d+\.\d+$/
// Huella en formato «sha256-<base64>» (como la integridad de subrecursos): un hex de 64 al lado de un nombre de
// archivo con la palabra de una plataforma lo toma gitleaks por un token de esa plataforma (PR #169).
const RE_HUELLA = /^sha256-[A-Za-z0-9+/]{43}=$/

export class ErrorManifiesto extends Error {}

const sha256 = (texto) => `sha256-${createHash('sha256').update(texto).digest('base64')}`
/** Huella de un texto: sha256 con los saltos de línea normalizados. */
export const huella = (texto) => sha256(String(texto).replace(/\r\n/g, '\n'))

/** JSON con las claves ordenadas a todo nivel (la huella de un parcial no depende del orden). */
export function canonico(v) {
  if (Array.isArray(v)) return `[${v.map(canonico).join(',')}]`
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonico(v[k])}`).join(',')}}`
  return JSON.stringify(v)
}

/** Huella de las claves de la factory dentro de un JSON del proyecto (las que falten cuentan como null). */
export function huellaParcial(texto, claves) {
  let json
  try { json = JSON.parse(String(texto).replace(/^﻿/, '')) } catch (e) { throw new ErrorManifiesto(`JSON ilegible: ${e.message}`) }
  return sha256(canonico(Object.fromEntries([...claves].sort().map((k) => [k, json?.[k] ?? null]))))
}

/** Archivos de la factory (rutas relativas con «/», ordenadas), sin parciales ni deriva. */
export function archivosDeLaFactory(raiz, { deriva = {}, parciales = {} } = {}) {
  const out = []
  const recorrer = (rel) => {
    let entradas = []
    try { entradas = fs.readdirSync(path.join(raiz, rel), { withFileTypes: true }) } catch { return }
    for (const e of entradas) {
      const r = `${rel}/${e.name}`
      if (e.name === 'node_modules') continue
      if (rel === '.claude/skills' && e.isDirectory() && SKILLS_PROYECTO.includes(e.name)) continue
      if (e.isDirectory()) recorrer(r)
      else if (e.isFile()) out.push(r)
    }
  }
  for (const c of CARPETAS) recorrer(c)
  for (const s of SUELTOS) if (fs.existsSync(path.join(raiz, s))) out.push(s)
  return [...new Set(out)].filter((r) => !Object.hasOwn(deriva, r) && !Object.hasOwn(parciales, r)).sort()
}

const esObj = (v) => v && typeof v === 'object' && !Array.isArray(v)

/**
 * Problemas de forma de un manifiesto ya parseado (lista vacía = bien). La usan leerManifiesto y el carril
 * «actualización» (FB-18), que valida el manifiesto de head como texto. Nombra claves, nunca un valor.
 */
export function erroresDeManifiesto(m) {
  if (!esObj(m)) return ['la raíz debe ser un objeto']
  const errores = []
  if (typeof m.version !== 'string' || !RE_VERSION.test(m.version)) errores.push('version: debe ser «X.Y.Z»')
  if (!esObj(m.archivos)) errores.push('archivos: debe ser un objeto ruta → huella')
  else for (const [r, h] of Object.entries(m.archivos)) if (!RE_HUELLA.test(h)) errores.push(`archivos «${r}»: huella inválida`)
  if (!esObj(m.parciales)) errores.push('parciales: debe ser un objeto')
  else for (const [r, p] of Object.entries(m.parciales))
    if (!esObj(p) || !Array.isArray(p.claves) || !p.claves.length || !p.claves.every((k) => typeof k === 'string') || !RE_HUELLA.test(p.huella ?? ''))
      errores.push(`parciales «${r}»: debe tener claves (lista de textos) y huella`)
  if (!esObj(m.deriva)) errores.push('deriva: debe ser un objeto ruta → motivo')
  else for (const [r, motivo] of Object.entries(m.deriva)) if (typeof motivo !== 'string' || !motivo.trim()) errores.push(`deriva «${r}»: falta el motivo`)
  return errores
}

/** Lee el manifiesto guardado (o null si no existe). Uno ilegible o con forma mala lanza ErrorManifiesto. */
export function leerManifiesto(raiz) {
  const ruta = path.join(raiz, ARCHIVO)
  if (!fs.existsSync(ruta)) return null
  let m
  try { m = JSON.parse(fs.readFileSync(ruta, 'utf8').replace(/^﻿/, '')) } catch (e) { throw new ErrorManifiesto(`${ARCHIVO} ilegible: ${e.message}`) }
  if (!esObj(m)) throw new ErrorManifiesto(`${ARCHIVO}: la raíz debe ser un objeto`)
  const errores = erroresDeManifiesto(m)
  if (errores.length) throw new ErrorManifiesto(`${ARCHIVO} inválido: ${errores.join(' · ')}`)
  return m
}

/** Versión de la factory (.fabrica/VERSION). */
export function leerVersion(raiz) {
  let v
  try { v = fs.readFileSync(path.join(raiz, ARCHIVO_VERSION), 'utf8').trim() } catch { throw new ErrorManifiesto(`falta ${ARCHIVO_VERSION}`) }
  if (!RE_VERSION.test(v)) throw new ErrorManifiesto(`${ARCHIVO_VERSION}: debe ser «X.Y.Z» (vino «${v}»)`)
  return v
}

/** Desvíos declarados (.fabrica/desvios.json, ruta → motivo); {} si no existe. Uno ilegible o sin motivo lanza ErrorManifiesto. */
export function leerDesvios(raiz) {
  const ruta = path.join(raiz, ARCHIVO_DESVIOS)
  if (!fs.existsSync(ruta)) return {}
  let d
  try { d = JSON.parse(fs.readFileSync(ruta, 'utf8').replace(/^﻿/, '')) } catch (e) { throw new ErrorManifiesto(`${ARCHIVO_DESVIOS} ilegible: ${e.message}`) }
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new ErrorManifiesto(`${ARCHIVO_DESVIOS}: debe ser un objeto ruta → motivo`)
  const sinMotivo = Object.entries(d).filter(([, motivo]) => typeof motivo !== 'string' || !motivo.trim()).map(([r]) => `«${r}»`)
  if (sinMotivo.length) throw new ErrorManifiesto(`${ARCHIVO_DESVIOS} inválido: falta el motivo de ${sinMotivo.join(', ')}`)
  return d
}

/** Desvíos que de verdad excusan algo: archivos del manifiesto guardado que cambiaron y están declarados. */
export function desviosDeclarados(raiz, guardado, desvios = leerDesvios(raiz)) {
  if (!guardado) return []
  return Object.keys(desvios).sort()
    .filter((r) => Object.hasOwn(guardado.archivos, r) && fs.existsSync(path.join(raiz, r))
      && huella(fs.readFileSync(path.join(raiz, r), 'utf8')) !== guardado.archivos[r])
    .map((r) => ({ ruta: r, motivo: desvios[r] }))
}

/**
 * Calcula el manifiesto de hoy. Conserva `deriva` y las claves de los parciales del guardado, y la huella guardada
 * de un archivo declarado en desvíos (el cambio es de la copia, no de la factory).
 */
export function calcular(raiz, previo = leerManifiesto(raiz), desvios = leerDesvios(raiz)) {
  const deriva = previo?.deriva ?? { ...DERIVA_INICIAL }
  const clavesParciales = previo
    ? Object.fromEntries(Object.entries(previo.parciales).map(([r, p]) => [r, p.claves]))
    : { ...PARCIALES_INICIALES }
  const archivos = {}
  for (const r of archivosDeLaFactory(raiz, { deriva, parciales: clavesParciales }))
    archivos[r] = Object.hasOwn(desvios, r) && previo && Object.hasOwn(previo.archivos, r)
      ? previo.archivos[r]
      : huella(fs.readFileSync(path.join(raiz, r), 'utf8'))
  const parciales = {}
  for (const [r, claves] of Object.entries(clavesParciales).sort(([a], [b]) => (a < b ? -1 : 1))) {
    let texto
    try { texto = fs.readFileSync(path.join(raiz, r), 'utf8') } catch { throw new ErrorManifiesto(`falta el archivo parcial ${r}`) }
    parciales[r] = { claves: [...claves], huella: huellaParcial(texto, claves) }
  }
  return {
    _leeme: 'Archivos de la Software Factory y su huella (DF-039). Se regenera con: node scripts/fabrica/manifiesto.mjs generar. A mano solo se edita «deriva» (lo del proyecto que vive en una carpeta de la factory: ruta → motivo) y las claves de «parciales» (los JSON del proyecto donde solo esas claves son de la factory); generar los conserva.',
    version: leerVersion(raiz),
    archivos,
    parciales,
    deriva: Object.fromEntries(Object.entries(deriva).sort(([a], [b]) => (a < b ? -1 : 1))),
  }
}

export const serializar = (m) => `${JSON.stringify(m, null, 2)}\n`

/** Diferencias entre el guardado y el de hoy: [{ tipo: 'nuevo'|'falta'|'cambio'|'version'|'parcial', ruta }]. */
export function diferencias(guardado, hoy) {
  const d = []
  if (!guardado) return [{ tipo: 'sin-manifiesto', ruta: ARCHIVO }]
  if (guardado.version !== hoy.version) d.push({ tipo: 'version', ruta: ARCHIVO_VERSION, detalle: `${guardado.version} → ${hoy.version}` })
  for (const r of Object.keys(hoy.archivos)) {
    if (!Object.hasOwn(guardado.archivos, r)) d.push({ tipo: 'nuevo', ruta: r })
    else if (guardado.archivos[r] !== hoy.archivos[r]) d.push({ tipo: 'cambio', ruta: r })
  }
  for (const r of Object.keys(guardado.archivos)) if (!Object.hasOwn(hoy.archivos, r)) d.push({ tipo: 'falta', ruta: r })
  for (const [r, p] of Object.entries(hoy.parciales))
    if (guardado.parciales[r]?.huella !== p.huella) d.push({ tipo: 'parcial', ruta: r, detalle: `claves ${p.claves.join(', ')}` })
  return d
}

const TEXTO_TIPO = {
  'sin-manifiesto': 'no existe el manifiesto',
  version: 'la versión de la factory cambió',
  nuevo: 'archivo nuevo de la factory',
  falta: 'ya no existe',
  cambio: 'cambió',
  parcial: 'cambiaron las claves de la factory',
}

/**
 * ¿La raíz lleva una copia de la fábrica? Solo si su config dice `proyecto.es_fabrica` = false. Sin config, o con una
 * ilegible, vale lo de hoy (es la fábrica): esta pregunta no reemplaza a `config.mjs validar`.
 */
export function esCopia(raiz) {
  try {
    const cruda = JSON.parse(fs.readFileSync(path.join(raiz, ARCHIVO_CONFIG), 'utf8').replace(/^﻿/, ''))
    return cruda?.proyecto?.es_fabrica === false
  } catch { return false }
}

// ── Línea de comandos ───────────────────────────────────────────────────────────────────────────
class ErrorUso extends Error {}

export function principal(argv, { escribir = (t) => process.stdout.write(t), error = (t) => process.stderr.write(t) } = {}) {
  try {
    const [orden, ...resto] = argv
    const o = { raiz: RAIZ_FACTORY, json: false }
    for (let i = 0; i < resto.length; i++) {
      if (resto[i] === '--raiz') { o.raiz = resto[++i]; if (o.raiz === undefined) throw new ErrorUso('falta el valor de --raiz') }
      else if (resto[i] === '--json') o.json = true
      else throw new ErrorUso(`opción desconocida «${resto[i]}»`)
    }
    if (orden === 'generar') {
      // FB-15 · C13: en una copia (`proyecto.es_fabrica` = false) el manifiesto es el de la versión instalada y lo
      // regenera el instalador; `generar` aquí taparía un cambio local. Sale 2 sin escribir.
      if (esCopia(o.raiz)) {
        error(`esta carpeta lleva una copia de la fábrica (proyecto.es_fabrica es false en ${ARCHIVO_CONFIG}): generar no escribe aquí; el manifiesto lo regenera instalar.mjs al instalar o actualizar\n`)
        return 2
      }
      const m = calcular(o.raiz)
      fs.writeFileSync(path.join(o.raiz, ARCHIVO), serializar(m))
      escribir(`OK · ${ARCHIVO} con ${Object.keys(m.archivos).length} archivos y ${Object.keys(m.parciales).length} parcial(es) · versión ${m.version}\n`)
      return 0
    }
    if (orden === 'verificar') {
      const guardado = leerManifiesto(o.raiz)
      const desvios = leerDesvios(o.raiz)
      const d = diferencias(guardado, calcular(o.raiz, guardado, desvios))
      const declarados = desviosDeclarados(o.raiz, guardado, desvios)
      const textoDesvios = declarados.length
        ? `Desvíos declarados en ${ARCHIVO_DESVIOS} (${declarados.length}):\n${declarados.map((x) => `- ${x.ruta}: ${x.motivo}`).join('\n')}\n`
        : ''
      if (o.json) escribir(`${JSON.stringify({ calza: d.length === 0, diferencias: d, desvios: declarados }, null, 2)}\n`)
      else if (!d.length) escribir(`OK · el manifiesto calza (${Object.keys(guardado.archivos).length} archivos)\n${textoDesvios}`)
      else escribir(`El manifiesto no calza (${d.length}):\n${d.map((x) => `- ${x.ruta}: ${TEXTO_TIPO[x.tipo]}${x.detalle ? ` (${x.detalle})` : ''}`).join('\n')}\nRegenéralo: node scripts/fabrica/manifiesto.mjs generar\n${textoDesvios}`)
      return d.length ? 1 : 0
    }
    throw new ErrorUso(`orden desconocida «${orden ?? ''}»`)
  } catch (e) {
    if (e instanceof ErrorUso) { error(`${e.message}\nUso: manifiesto.mjs generar [--raiz <dir>] · manifiesto.mjs verificar [--raiz <dir>] [--json]\n`); return 2 }
    if (e instanceof ErrorManifiesto) { error(`${e.message}\n`); return 1 }
    throw e
  }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) process.exitCode = principal(process.argv.slice(2))
