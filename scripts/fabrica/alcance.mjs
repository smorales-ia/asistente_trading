#!/usr/bin/env node
// Carril de una tarea de la Software Factory (AM7 · DF-023). Node puro, sin dependencias. Lo decide este
// script y no el modelo: mira los archivos de la tarea y dice qué etapas y revisores le tocan.
//
//   node scripts/fabrica/alcance.mjs ver       <id> [--desde recepcion|spec] [--json]   carril de la tarea
//   node scripts/fabrica/alcance.mjs verificar <id> [--json] [--sin-brain]              criterios estándar CE1–CE4
//                                    (en una tanda, CE1 usa la unión de las §4 de todas sus specs · DF-047)
//   node scripts/fabrica/alcance.mjs gate --archivos <lista.txt>                        «liviano» o «completo» para el
//                                    gate de GitHub con la lista de archivos de un PR o push (DF-071): la misma regla
//                                    del carril sin-codigo; lista vacía o ilegible = completo.
// Opciones: --raiz <dir> · --git <ruta> · --base <ref> (por defecto origin/<repo.rama_integracion>).
// Sin --raiz, la raíz es la carpeta más cercana hacia arriba que tiene factory.config.json: se puede correr desde
// .fabrica/tareas/<id>/ o cualquier subcarpeta del repo (o del worktree) sin «no existe la tarea» (#353).
// Salida: `ver` siempre 0 (o 1 si la tarea no existe) · `verificar` 0 = cumple, 1 = falla · 2 = uso incorrecto.
//
// Carriles:
//   sin-codigo  solo archivos .md → sin probador-rojo, gate liviano (test:hooks, brain:check, spec:check),
//               el auditor no repite la suite, spec y constructor con Sonnet; sin revisores de UI ni UX.
//   sin-ui      hay código pero ninguna pantalla → sin revisor de UI (y sin UX si tampoco toca app/api).
//   completo    todo lo demás, o si la lista de archivos no se puede leer con certeza.
// Seguridad, código, aprobador, riesgo y auditor corren SIEMPRE.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { esPlantilla, revisar as revisarPlantillas } from './base-vigente.mjs'
import { configFactory } from './config.mjs'
import { crearGit } from './frenos.mjs'
import { elegirGit, globARegex } from './riesgo.mjs'

// Pasos del gate y rama base salen de factory.config.json (AA11 · DF-031).
const CFG = configFactory()
const BASE = `origin/${CFG.repo.rama_integracion}`
export const REVISORES_SIEMPRE = ['seguridad', 'codigo']
export const PASOS_COMPLETOS = CFG.gate.completo
export const PASOS_LIVIANOS = CFG.gate.liviano

class ErrorUso extends Error {}
const intentar = (fn) => { try { return fn() } catch { return null } }
const lineas = (t) => (t ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
const normalizar = (r) => r.replace(/\\/g, '/').replace(/^\.\//, '')
const esDeLaTarea = (r) => /^\.fabrica\/tareas\//i.test(r)

// ── Lectura de las tablas de archivos ───────────────────────────────────────────────────────────
/**
 * Rutas de la primera columna de la tabla bajo el título que calza con `titulo` (con o sin backticks).
 * `dudosas` = filas que no dejan una ruta exacta (vacías, con «…» o con espacios fuera de backticks): con una sola, el
 * carril es «completo», porque no se sabe qué tocará la tarea.
 */
export function leerTabla(texto, titulo) {
  const rutas = new Set()
  const dudosas = []
  let dentro = false
  for (const l of (texto ?? '').split(/\r?\n/)) {
    if (/^##\s/.test(l)) { dentro = titulo.test(l); continue }
    if (!dentro || !l.trim().startsWith('|')) continue
    const celda = l.trim().split('|')[1]?.trim() ?? ''
    if (/^:?-{2,}/.test(celda) || /^ruta$/i.test(celda)) continue
    const citadas = [...celda.matchAll(/`([^`]+)`/g)].map((m) => m[1])
    const partes = (citadas.length ? citadas : celda.split(/,|<br\s*\/?>/)).map((r) => normalizar(r.trim())).filter(Boolean)
    // Entre backticks la ruta es exacta y puede llevar espacios (p. ej. «SC01 - Crear solicitud.blueprint.json»,
    // tarea #262): sin backticks, un espacio sigue haciendo dudosa la fila.
    const buenas = partes.filter((r) => (citadas.length || !/\s/.test(r)) && /[./]/.test(r) && !r.includes('…'))
    if (!buenas.length || buenas.length < partes.length) dudosas.push(celda || '(fila vacía)')
    for (const r of buenas) rutas.add(r)
  }
  return { rutas: [...rutas], dudosas }
}
const TITULO_SPEC = /^##\s*4\b.*archivos/i
const TITULO_RECEPCION = /^##\s*archivos probables/i

// ── Clasificación ───────────────────────────────────────────────────────────────────────────────
export const esDoc = (r) => /\.md$/i.test(r)
const compiladas = new WeakMap()
/** Patrones de `rutas.pantallas` compilados: [{ excluye, re }]. Se guardan por lista (la de la config es una sola). */
function compilarPantallas(patrones) {
  let c = compiladas.get(patrones)
  if (!c) {
    c = patrones.map((p) => ({ excluye: p.startsWith('!'), re: globARegex(p.startsWith('!') ? p.slice(1) : p) }))
    compiladas.set(patrones, c)
  }
  return c
}
/**
 * Pantalla según `rutas.pantallas` de la config (FB-03; hoy: componentes, páginas de app/ salvo app/api, estilos, JSX,
 * ganchos del navegador y public/). Gana el último patrón que calza; uno con «!» delante dice «no es pantalla».
 * `patrones` = otra lista (las pruebas, o un proyecto con otras carpetas).
 */
export function esPantalla(r, patrones = CFG.rutas.pantallas) {
  let pantalla = false
  for (const { excluye, re } of compilarPantallas(patrones)) if (re.test(r)) pantalla = !excluye
  return pantalla
}
/** Rutas del servidor: sus respuestas son textos que ve el usuario de la app (el revisor UX los mira). */
export const esMensajes = (r) => /^app\/api\//i.test(r)

/**
 * Decide el carril con una lista de rutas (ya sin la carpeta de la tarea).
 * Devuelve { carril, revisores, omitir_pruebas, gate, pasos, modelo, motivos }.
 */
export function clasificar(rutas, { dudosas = [] } = {}) {
  const propias = [...new Set(rutas.map(normalizar))].filter((r) => !esDeLaTarea(r)).sort()
  const motivos = []
  let completo = false
  if (dudosas.length) { completo = true; motivos.push(`la lista de archivos tiene filas sin ruta exacta: ${dudosas.slice(0, 3).join(' · ')}`) }
  if (!propias.length) { completo = true; motivos.push('no hay archivos que clasificar') }
  const pantallas = propias.filter((r) => esPantalla(r)) // sin pasar el índice de filter como lista de patrones
  const mensajes = propias.filter(esMensajes)
  const codigo = propias.filter((r) => !esDoc(r))
  const sinCodigo = !completo && codigo.length === 0
  const revisores = [...REVISORES_SIEMPRE]
  if (completo || pantallas.length || mensajes.length) revisores.push('ux')
  if (completo || pantallas.length) revisores.push('ui')
  if (pantallas.length) motivos.push(`toca pantalla: ${pantallas.slice(0, 3).join(', ')}`)
  if (!pantallas.length && mensajes.length) motivos.push(`sin pantalla, pero app/api responde textos que ve el usuario:${mensajes.slice(0, 3).join(', ')}`)
  if (sinCodigo) motivos.push('solo archivos .md')
  else if (codigo.length && !pantallas.length) motivos.push(`código sin pantalla: ${codigo.slice(0, 3).join(', ')}`)
  const carril = sinCodigo ? 'sin-codigo' : (revisores.includes('ui') ? 'completo' : 'sin-ui')
  return {
    carril,
    revisores,
    omitir_pruebas: sinCodigo,
    gate: sinCodigo ? 'liviano' : 'completo',
    pasos: sinCodigo ? PASOS_LIVIANOS : PASOS_COMPLETOS,
    modelo: sinCodigo ? 'sonnet' : null,
    archivos: propias,
    motivos,
  }
}

// ── Fuentes: spec, recepción y lo que la rama ya cambió ─────────────────────────────────────────
const carpeta = (raiz, id) => path.join(raiz, '.fabrica', 'tareas', String(id))
const leerArchivo = (r) => intentar(() => fs.readFileSync(r, 'utf8').replace(/^﻿/, ''))

/** Archivos que la rama ya cambió frente a la base (commiteados y sin commitear). [] si no hay git. */
export function archivosDeLaRama(git, base = BASE) {
  if (!git) return []
  const diff = lineas(intentar(() => git(['diff', '--name-only', `${base}...HEAD`])))
  const sueltos = (intentar(() => git(['status', '--porcelain'])) ?? '').split(/\r?\n/).filter((l) => l.length > 3)
    .map((l) => l.slice(3).replace(/^.* -> /, '').replace(/^"|"$/g, ''))
  return [...diff, ...sueltos].map(normalizar).filter((r) => !esDeLaTarea(r))
}

/**
 * Carril de la tarea. `desde: 'spec'` (por defecto) = tabla §4 de 01-spec.md + lo que la rama ya cambió
 * (si el constructor se sale de la spec, el carril se ensancha solo). `desde: 'recepcion'` = «Archivos
 * probables» de 00-recepcion.md: un adelanto, solo para elegir el modelo del redactor.
 */
export function alcanceDeTarea(raiz, id, { desde = 'spec', git = null, base = BASE } = {}) {
  const dir = carpeta(raiz, id)
  const nombre = desde === 'recepcion' ? '00-recepcion.md' : '01-spec.md'
  const texto = leerArchivo(path.join(dir, nombre))
  if (texto === null) {
    return { ...clasificar([], { dudosas: [`falta ${nombre}`] }), desde, fuente: nombre }
  }
  const { rutas, dudosas } = leerTabla(texto, desde === 'recepcion' ? TITULO_RECEPCION : TITULO_SPEC)
  const rama = desde === 'spec' ? archivosDeLaRama(git, base) : []
  return { ...clasificar([...rutas, ...rama], { dudosas }), desde, fuente: nombre }
}

// ── Criterios estándar (CE1–CE3): los pone la plantilla de la spec y los verifica este script ───
// Patrones de secretos propios del proyecto (los mismos que .github/gitleaks.toml y algunos comunes).
export const SECRETOS = [
  ['webhook de Make', /hook\.[a-z0-9]+\.make\.com\/[a-z0-9]{20,}/i],
  ['clave secreta de Clerk', /\bsk_(?:live|test)_[A-Za-z0-9]{20,}/],
  ['token de Doppler', /\bdp\.(?:st|pt|sa|ct|scim|audit)\.[A-Za-z0-9_-]{20,}/],
  ['token de Airtable', /\bpat[A-Za-z0-9]{14}\.[a-f0-9]{64}\b/],
  ['clave de Anthropic', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['token de GitHub', /\bgh[pousr]_[A-Za-z0-9]{36}\b/],
  ['llave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
]

/** Líneas agregadas por la rama, como [{ archivo, texto }] (de un diff unificado con -U0). */
export function lineasAgregadas(diff) {
  const out = []
  let archivo = null
  for (const l of (diff ?? '').split(/\r?\n/)) {
    if (l.startsWith('+++ ')) { archivo = l.replace(/^\+\+\+ (?:b\/)?/, '').trim(); continue }
    if (l.startsWith('+') && archivo && archivo !== '/dev/null') out.push({ archivo, texto: l.slice(1) })
  }
  return out
}

export function buscarSecretos(agregadas) {
  const hallados = []
  for (const { archivo, texto } of agregadas) {
    for (const [nombre, re] of SECRETOS) if (re.test(texto)) hallados.push({ archivo, nombre })
  }
  return hallados
}

/** CE1: cada archivo del diff está en la tabla §4 de la spec (o es de la carpeta de la tarea). */
export function fueraDeSpec(diff, rutasSpec, id) {
  const permitidas = rutasSpec.map((r) => (/[*?]/.test(r) ? globARegex(r) : null))
  const carpetaPropia = `.fabrica/tareas/${id}/`
  return diff.map(normalizar).filter((r) => {
    if (r.startsWith(carpetaPropia)) return false
    return !rutasSpec.some((p, i) => (permitidas[i] ? permitidas[i].test(r) : (p.endsWith('/') ? r.startsWith(p) : p.toLowerCase() === r.toLowerCase())))
  })
}

// Specs de una tarea: 01-spec.md y, en una tanda, una por RF (01-spec-<RF>.md · DF-041).
const RE_SPEC = /^01-spec(?:-[^/\\]+)?\.md$/

/**
 * Tabla §4 que vale para CE1. Tarea suelta: la de 01-spec.md. Tanda (estado.json trae `tanda`): la UNIÓN de las §4
 * de todas sus specs, porque el diff es el de toda la rama y 01-spec.md es solo la del último bloque (DF-047; el
 * ensayo T8 falló CE1 en la integración por eso). → { spec (texto de 01-spec.md o null), rutas, dudosas, specs }.
 */
export function tablaParaVerificar(raiz, id) {
  const dir = carpeta(raiz, id)
  const spec = leerArchivo(path.join(dir, '01-spec.md'))
  const estado = intentar(() => JSON.parse(leerArchivo(path.join(dir, 'estado.json')) ?? 'null'))
  if (!estado?.tanda) return { spec, ...leerTabla(spec, TITULO_SPEC), specs: spec === null ? [] : ['01-spec.md'] }
  const specs = (intentar(() => fs.readdirSync(dir)) ?? []).filter((n) => RE_SPEC.test(n)).sort()
  const rutas = new Set()
  const dudosas = []
  for (const n of specs) {
    const t = leerTabla(leerArchivo(path.join(dir, n)), TITULO_SPEC)
    for (const r of t.rutas) rutas.add(r)
    dudosas.push(...t.dudosas.map((d) => `${n}: ${d}`))
  }
  return { spec: specs.length ? (spec ?? '') : null, rutas: [...rutas], dudosas, specs }
}

export function verificar(raiz, id, { git = null, base = BASE, brain = null } = {}) {
  const { spec, rutas, dudosas, specs: leidas } = tablaParaVerificar(raiz, id)
  const specs = leidas.length
  const criterios = []
  const diff = git ? lineas(intentar(() => git(['diff', '--name-only', `${base}...HEAD`]))) : null
  if (spec === null) criterios.push({ id: 'CE1', ok: false, detalle: 'falta 01-spec.md' })
  else if (diff === null) criterios.push({ id: 'CE1', ok: false, detalle: `no pude leer el diff contra ${base} (¿git fetch origin ${CFG.repo.rama_integracion}?)` })
  else {
    const fuera = fueraDeSpec(diff, rutas, id)
    criterios.push(fuera.length
      ? { id: 'CE1', ok: false, detalle: `archivos fuera de la tabla «Archivos a tocar»${specs > 1 ? ` (de las ${specs} specs de la tanda)` : ''}: ${fuera.join(', ')}` }
      : { id: 'CE1', ok: true, detalle: `${diff.length} archivos, todos en la spec o en .fabrica/tareas/${id}/` })
  }
  const texto = git ? intentar(() => git(['diff', '-U0', '--no-color', `${base}...HEAD`])) : null
  if (texto === null) criterios.push({ id: 'CE2', ok: false, detalle: 'no pude leer el diff para buscar secretos' })
  else {
    const hallados = buscarSecretos(lineasAgregadas(texto))
    criterios.push(hallados.length
      ? { id: 'CE2', ok: false, detalle: `posible secreto: ${hallados.map((h) => `${h.nombre} en ${h.archivo}`).join(', ')}` }
      : { id: 'CE2', ok: true, detalle: 'ninguna línea agregada calza con un patrón de secreto' })
  }
  // CE4 (F12 · DF-066): una plantilla copia de producción parte de la vigente y no borra nada fuera de alcance.
  // Solo hace git si la rama toca alguna (`rutas.plantillas_produccion`); los avisos van al PR («Pendientes»).
  let avisos = []
  if (diff && diff.some((r) => esPlantilla(r))) {
    const textoSpec = leidas.map((n) => leerArchivo(path.join(carpeta(raiz, id), n)) ?? '').join('\n')
    const r = intentar(() => revisarPlantillas({ git, base, textoSpec }))
    if (!r) criterios.push({ id: 'CE4', ok: false, detalle: `no pude comparar las plantillas con ${base}` })
    else {
      avisos = r.avisos
      criterios.push(r.ok
        ? { id: 'CE4', ok: true, detalle: `${r.plantillas.length} plantilla(s) parten de la vigente y no borran nada fuera de la spec` }
        : { id: 'CE4', ok: false, detalle: `borrado fuera de alcance o base vieja: ${r.hallazgos.map((h) => `${h.ruta}: ${h.detalle}`).join(' · ')}` })
    }
  }
  if (brain) {
    const b = brain()
    criterios.push({ id: 'CE3', ok: b.ok, detalle: b.detalle })
  }
  const final = clasificar(diff ?? [], { dudosas: diff === null ? ['sin diff'] : [] })
  return { ok: criterios.every((c) => c.ok), criterios, carril: final.carril, revisores: final.revisores, dudosas, avisos }
}

/** CE3: brain:check sin errores (corre el mismo script que `pnpm brain:check`). */
export function correrBrain(raiz) {
  return () => {
    const r = spawnSync(process.execPath, [path.join(raiz, 'scripts', 'brain', 'verificar-brain.mjs')], { cwd: raiz, encoding: 'utf8' })
    const salida = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split(/\r?\n/).slice(-1)[0] ?? ''
    return { ok: r.status === 0, detalle: `brain:check ${r.status === 0 ? 'sin errores' : `con errores (código ${r.status})`}: ${salida.slice(0, 200)}` }
  }
}

// ── Texto ───────────────────────────────────────────────────────────────────────────────────────
const NOMBRES = { seguridad: 'revisor-seguridad', codigo: 'revisor-codigo', ux: 'revisor-ux', ui: 'revisor-ui' }
export function textoAlcance(a) {
  const omitidos = ['seguridad', 'codigo', 'ux', 'ui'].filter((r) => !a.revisores.includes(r))
  return [
    `Carril: ${a.carril} (desde ${a.fuente})`,
    `Revisores: ${a.revisores.map((r) => NOMBRES[r]).join(', ')}${omitidos.length ? ` · omitidos: ${omitidos.map((r) => NOMBRES[r]).join(', ')}` : ''}`,
    `Pruebas en rojo: ${a.omitir_pruebas ? 'se omiten («avanzar <id> pruebas omitida»)' : 'sí'}`,
    `Gate: ${a.gate} (${a.pasos.join(', ')})`,
    `Modelo de spec y constructor: ${a.modelo ?? 'el de su agente'}`,
    ...a.motivos.map((m) => `- ${m}`),
  ].join('\n')
}
export function textoVerificar(v) {
  return [
    ...v.criterios.map((c) => `${c.id} ${c.ok ? 'OK' : 'FALLA'} · ${c.detalle}`),
    `Carril según el diff: ${v.carril} (revisores: ${v.revisores.join(', ')})`,
    v.dudosas.length ? `Aviso: la spec tiene filas sin ruta exacta: ${v.dudosas.join(' · ')}` : null,
    ...(v.avisos ?? []).map((a) => `Aviso (CE4, va a «Pendientes» del PR): ${a}`),
    v.ok ? 'Criterios estándar: CUMPLE' : 'Criterios estándar: FALLA',
  ].filter(Boolean).join('\n')
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────
/** La raíz del repo que contiene `desde`: la carpeta más cercana hacia arriba con factory.config.json (o `desde`). */
export function raizDesde(desde, { tope = os.tmpdir() } = {}) {
  // No sube más allá de la carpeta temporal del sistema: una carpeta temporal no pertenece al proyecto que la contiene
  // (en el proyecto mínimo, la carpeta temporal cuelga de él · FA-187, tanda #894).
  const limite = path.resolve(tope)
  for (let d = path.resolve(desde); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'factory.config.json'))) return d
    if (d === limite || path.dirname(d) === d) return path.resolve(desde)
  }
}

function leerArgs(argv, cwd) {
  const [orden, id, ...resto] = argv
  const o = { orden, id, raiz: raizDesde(cwd), json: false, desde: 'spec', base: BASE, git: undefined, brain: true }
  for (let i = 0; i < resto.length; i++) {
    const a = resto[i]
    if (a === '--json') o.json = true
    else if (a === '--sin-brain') o.brain = false
    else if (['--raiz', '--desde', '--base', '--git'].includes(a)) {
      const v = resto[++i]
      if (!v) throw new ErrorUso(`falta el valor de ${a}`)
      o[a.slice(2)] = v
    } else throw new ErrorUso(`opción desconocida «${a}»`)
  }
  if (!['ver', 'verificar'].includes(orden)) throw new ErrorUso('uso: alcance.mjs ver|verificar <id> [--desde recepcion|spec] [--json]')
  if (!id || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(id)) throw new ErrorUso(`id inválido «${id ?? ''}»`)
  if (!['spec', 'recepcion'].includes(o.desde)) throw new ErrorUso('--desde debe ser recepcion o spec')
  return o
}

/**
 * Alcance del gate de GitHub (DF-071) con la lista de archivos de un PR o push, una ruta por línea: «liviano» solo
 * si todo es .md (la regla del carril sin-codigo, `clasificar`); vacía o ilegible → «completo».
 */
export function modoGate(texto) {
  const rutas = lineas(texto).map(normalizar)
  if (!rutas.length) return 'completo'
  return clasificar(rutas).gate
}

function principalGate(argv) {
  const i = argv.indexOf('--archivos')
  const ruta = i >= 0 ? argv[i + 1] : null
  if (!ruta || argv.length !== 3) { console.error('uso: alcance.mjs gate --archivos <lista.txt>'); return 2 }
  console.log(modoGate(leerArchivo(ruta)))
  return 0
}

export function principal(argv, { git: gitInyectado, cwd = process.cwd() } = {}) {
  if (argv[0] === 'gate') return principalGate(argv)
  let o
  try { o = leerArgs(argv, cwd) } catch (e) { if (e instanceof ErrorUso) { console.error(e.message); return 2 } throw e }
  if (!fs.existsSync(carpeta(o.raiz, o.id))) { console.error(`no existe la tarea «${o.id}» (.fabrica/tareas/${o.id}/)`); return 1 }
  const git = gitInyectado ?? intentar(() => crearGit(elegirGit({ explicito: o.git }), o.raiz))
  if (o.orden === 'ver') {
    const a = alcanceDeTarea(o.raiz, o.id, { desde: o.desde, git, base: o.base })
    console.log(o.json ? JSON.stringify(a, null, 2) : textoAlcance(a))
    return 0
  }
  const v = verificar(o.raiz, o.id, { git, base: o.base, brain: o.brain ? correrBrain(o.raiz) : null })
  console.log(o.json ? JSON.stringify(v, null, 2) : textoVerificar(v))
  return v.ok ? 0 : 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = principal(process.argv.slice(2))
}
