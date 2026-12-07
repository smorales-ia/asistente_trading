#!/usr/bin/env node
// Actualización que llega sola (FB-17 · DF-107). Node puro, sin dependencias y sin lanzar procesos.
//
//   node scripts/fabrica/actualizar.mjs decidir   --fabrica <dir> --proyecto <dir>
//   node scripts/fabrica/actualizar.mjs cuerpo    --fabrica <dir> --proyecto <dir> --salida <archivo>
//   node scripts/fabrica/actualizar.mjs comprobar --fabrica <dir> --proyecto <dir>
//
// Lo corre la acción `.github/actions/actualizar` (la llama fabrica-actualizar.yml de cada proyecto) desde la copia
// del repo de la fábrica que baja GitHub: `--fabrica` = la raíz de ese repo; `--proyecto` = el proyecto.
//   decidir   → imprime { actualizar, actual, nueva, rama, integracion, scope, motivo } y sale 0. Actualiza solo si la
//               fábrica publicó una versión mayor y el proyecto no es la fuente de la fábrica (repo.github = repo_fabrica
//               en su config; no se mira proyecto.es_fabrica, que vale true por defecto). Una .fabrica/VERSION ausente o
//               sin forma «X.Y.Z» sale 1 sin imprimir el JSON.
//   cuerpo    → escribe el cuerpo del PR ANTES de instalar: las FA de la fábrica que el proyecto no tiene y las respuestas
//               que no tiene o tiene con otro valor («## Lecciones de esta versión»).
//   comprobar → DESPUÉS de instalar: sale 0 solo si .fabrica/VERSION y el manifiesto del proyecto dicen la versión nueva.
// Salida: 0 = bien · 1 = error de datos · 2 = uso incorrecto.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ErrorConfig, leerConfig } from './config.mjs'
import { ARCHIVO as ARCHIVO_MANIFIESTO, ARCHIVO_VERSION, ErrorManifiesto, leerManifiesto, leerVersion } from './manifiesto.mjs'
import { avisoWorkflows, workflowsQueReaccionan } from './workflows-latido.mjs'

export const ARCHIVO_REGLAS = '.fabrica/brain/reglas.md'
export const ARCHIVO_RESPUESTAS = '.fabrica/brain/respuestas.json'
export const TITULO_LECCIONES = '## Lecciones de esta versión'
export const SIN_LECCIONES = 'Sin lecciones nuevas en esta versión.'

class ErrorUso extends Error {}
class ErrorDatos extends Error {}

/** −1 · 0 · 1 comparando «X.Y.Z» número a número (1.10.0 > 1.9.0). */
export function compararVersiones(a, b) {
  const x = String(a).split('.').map(Number)
  const y = String(b).split('.').map(Number)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d) return d > 0 ? 1 : -1
  }
  return 0
}

/** La versión de una carpeta, con un error que dice de cuál de las dos es. */
function versionDe(raiz, quien) {
  try { return leerVersion(raiz) } catch (e) {
    if (e instanceof ErrorManifiesto) throw new ErrorDatos(`${e.message} · es la ${ARCHIVO_VERSION} ${quien} (${raiz})`)
    throw e
  }
}
const versiones = ({ fabrica, proyecto }) => ({
  actual: versionDe(proyecto, 'del proyecto'),
  nueva: versionDe(fabrica, 'de la fábrica'),
})

/** ¿Hay que actualizar el proyecto? → { actualizar, actual, nueva, rama, integracion, scope, motivo }. */
export function decidir({ fabrica, proyecto }) {
  const { actual, nueva } = versiones({ fabrica, proyecto })
  const { config } = leerConfig({ raiz: proyecto })
  const base = {
    actual,
    nueva,
    rama: `${config.repo.prefijos_tarea[0]}/actualiza-${nueva}`,
    integracion: config.repo.rama_integracion,
    scope: config.commits.scope_por_defecto,
  }
  if (config.repo.github === config.repo_fabrica)
    return { actualizar: false, ...base, motivo: 'este repo es la fuente de la fábrica: no se actualiza' }
  if (compararVersiones(nueva, actual) <= 0) return { actualizar: false, ...base, motivo: `la copia está al día (${actual})` }
  return { actualizar: true, ...base, motivo: `hay versión nueva ${actual} → ${nueva}` }
}

/** Las FA definidas en un reglas.md (líneas «- **FA-<n> · <título>**…»): [{ id, titulo }]. Sin archivo, []. */
function reglasDe(raiz) {
  let texto
  try { texto = fs.readFileSync(path.join(raiz, ARCHIVO_REGLAS), 'utf8') } catch { return [] }
  const out = []
  for (const l of texto.split(/\r?\n/)) {
    const m = /^- \*\*(FA-\d+) · (.+?)\*\*/.exec(l)
    if (m) out.push({ id: m[1], titulo: m[2].trim() })
  }
  return out
}

/** Las respuestas de un respuestas.json (firma → respuesta). Sin archivo, {}; ilegible, ErrorDatos. */
function respuestasDe(raiz, quien) {
  const ruta = path.join(raiz, ARCHIVO_RESPUESTAS)
  if (!fs.existsSync(ruta)) return {}
  let r
  try { r = JSON.parse(fs.readFileSync(ruta, 'utf8').replace(/^﻿/, '')) } catch {
    throw new ErrorDatos(`${ARCHIVO_RESPUESTAS} ${quien} no es JSON válido`)
  }
  const respuestas = r?.respuestas
  return respuestas && typeof respuestas === 'object' && !Array.isArray(respuestas) ? respuestas : {}
}

/** Lo nuevo de la versión: { fa: [{ id, titulo }], respuestas: [{ firma, respuesta }] }. */
export function lecciones({ fabrica: dirFabrica, proyecto }) {
  const tiene = new Set(reglasDe(proyecto).map((x) => x.id))
  const fa = reglasDe(dirFabrica).filter((x) => !tiene.has(x.id))
  const delProyecto = respuestasDe(proyecto, 'del proyecto')
  const respuestas = Object.entries(respuestasDe(dirFabrica, 'de la fábrica'))
    .filter(([firma, respuesta]) => !Object.hasOwn(delProyecto, firma) || delProyecto[firma] !== respuesta)
    .map(([firma, respuesta]) => ({ firma, respuesta: String(respuesta) }))
  return { fa, respuestas }
}

/** El cuerpo del PR de actualización. */
export function cuerpoPR({ actual, nueva, lecciones: l, avisos = [] }) {
  const lineas = [
    ...l.fa.map((x) => `- ${x.id} · ${x.titulo}`),
    ...l.respuestas.map((x) => `- ${x.firma} → ${x.respuesta}`),
  ]
  return [
    `Actualiza la fábrica de la versión ${actual} a la ${nueva}.`,
    '',
    TITULO_LECCIONES,
    '',
    ...(lineas.length ? lineas : [SIN_LECCIONES]),
    '',
    ...(avisos.length ? ['## Revisar en este proyecto', '', ...avisos.map((a) => `- ${a}`), ''] : []),
  ].join('\n')
}

/** Después de instalar: null si VERSION y el manifiesto del proyecto dicen la versión de la fábrica; si no, el motivo. */
export function comprobar({ fabrica, proyecto }) {
  const nueva = versionDe(fabrica, 'de la fábrica')
  const malos = []
  let version
  try { version = leerVersion(proyecto) } catch { version = 'ilegible' }
  if (version !== nueva) malos.push(`${ARCHIVO_VERSION} dice «${version}»`)
  let manifiesto
  try { manifiesto = leerManifiesto(proyecto)?.version ?? 'ausente' } catch { manifiesto = 'ilegible' }
  if (manifiesto !== nueva) malos.push(`${ARCHIVO_MANIFIESTO} dice «${manifiesto}»`)
  return malos.length ? `el instalador no dejó la versión ${nueva}: ${malos.join(' · ')}` : null
}

// ── Línea de comandos ───────────────────────────────────────────────────────────────────────────
const USO = 'Uso: actualizar.mjs decidir|comprobar --fabrica <dir> --proyecto <dir> · actualizar.mjs cuerpo --fabrica <dir> --proyecto <dir> --salida <archivo>'
// Las opciones válidas; las dos primeras son obligatorias siempre y --salida solo en `cuerpo`.
const OPCIONES = ['--fabrica', '--proyecto', '--salida']

export function principal(argv, { escribir = (t) => process.stdout.write(t), error = (t) => process.stderr.write(t) } = {}) {
  try {
    const [orden, ...resto] = argv
    const o = {}
    for (let i = 0; i < resto.length; i++) {
      const m = /^--([a-z]+)$/.exec(resto[i])
      if (!m || !OPCIONES.includes(resto[i])) throw new ErrorUso(`opción desconocida «${resto[i]}»`)
      o[m[1]] = resto[++i]
      if (!o[m[1]]) throw new ErrorUso(`falta el valor de --${m[1]}`)
    }
    if (!['decidir', 'cuerpo', 'comprobar'].includes(orden)) throw new ErrorUso(`orden desconocida «${orden ?? ''}»`)
    for (const k of OPCIONES.slice(0, orden === 'cuerpo' ? 3 : 2).map((x) => x.slice(2)))
      if (!o[k]) throw new ErrorUso(`falta --${k}`)
    const dirs = { fabrica: path.resolve(o.fabrica), proyecto: path.resolve(o.proyecto) }
    if (orden === 'decidir') {
      escribir(`${JSON.stringify(decidir(dirs), null, 2)}\n`)
      return 0
    }
    if (orden === 'cuerpo') {
      const { actual, nueva } = versiones(dirs)
      const archivosFabrica = (() => { try { return JSON.parse(fs.readFileSync(path.join(dirs.fabrica, '.fabrica', 'manifiesto.json'), 'utf8')).archivos ?? {} } catch { return {} } })()
      const desvios = (() => { try { return JSON.parse(fs.readFileSync(path.join(dirs.proyecto, '.fabrica', 'desvios.json'), 'utf8')) ?? {} } catch { return {} } })()
      const aviso = avisoWorkflows(workflowsQueReaccionan(dirs.proyecto, { archivosFabrica, desvios }))
      fs.writeFileSync(path.resolve(o.salida), cuerpoPR({ actual, nueva, lecciones: lecciones(dirs), avisos: aviso ? [aviso] : [] }))
      return 0
    }
    const motivo = comprobar(dirs)
    if (motivo) { error(`${motivo}\n`); return 1 }
    escribir(`OK · el proyecto quedó en la versión ${leerVersion(dirs.fabrica)}\n`)
    return 0
  } catch (e) {
    if (e instanceof ErrorUso) { error(`${e.message}\n${USO}\n`); return 2 }
    if (e instanceof ErrorDatos || e instanceof ErrorManifiesto || e instanceof ErrorConfig) { error(`${e.message}\n`); return 1 }
    throw e
  }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) process.exitCode = principal(process.argv.slice(2))
