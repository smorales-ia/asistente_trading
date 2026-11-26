#!/usr/bin/env node
// Recolección de lo que cada proyecto le manda a la fábrica (FB-10). Node puro, sin dependencias.
//
// Solo corre en el repo de la fábrica (`proyecto.es_fabrica` = true en factory.config.json). Lee el buzón de salida
// (buzon.mjs, FB-08) de cada proyecto de la lista con la API de contenidos de GitHub y el pase que ya existe (solo
// lectura), lo parsea como JSON y valida cada pedido como dato: nada del proyecto se ejecuta. Lo recogido se suma a
// las entradas de ese proyecto (`.fabrica/aprendizajes/entradas/<nombre>.json`), que solo agregan: un pedido ya
// recogido no cambia ni se duplica. Las sube el workflow fabrica-recoger.yml por el carril registro.
//
//   node scripts/fabrica/recoger.mjs bajar [--proyectos <archivo>] --carpeta <dir>
//   node scripts/fabrica/recoger.mjs fundir --carpeta <dir> [--entradas <dir> | --raiz <dir>]
//
// La lista y las entradas son estado de la fábrica: sin --proyectos ni --entradas van bajo raizDeLaFabrica (config.mjs),
// `<raíz>/<rutas.fuente>/.fabrica/…` en el repo de la fábrica y `<raíz>/.fabrica/…` sin esa clave. La raíz es la carpeta
// actual (en fundir, --raiz si viene).
// bajar: sin pase (FABRICA_ADJUNTOS_PAT) o fuera de la fábrica avisa y sale 0 sin escribir; un proyecto que falla
// (404 = sin buzón, otro código, red o un buzón que no es JSON) se avisa y no detiene a los demás. Sale 1 solo si la
// lista de proyectos está mal (es de la fábrica: un error de configuración). Nunca imprime el pase ni el valor de un
// campo descartado: cada descarte sale como «descartado · <repo> · <firma> · <motivo>» y el motivo nombra el campo.
// fundir: sale 0; sin nada nuevo no reescribe la entrada. 1 = sin --entradas y con una config inválida. 2 = uso incorrecto.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { BUZON, RE_FIRMA, RE_NOMBRE_CLAVE, validarBuzon } from './buzon.mjs'
import { filtrarPedidos } from './buzon-seguro.mjs'
import { raizDeLaFabrica } from './config.mjs'

const API = 'https://api.github.com'
const RE_REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/
const RE_RAMA = /^[\w./-]+$/
const CLAVES_PROYECTO = ['repo', 'rama']
// Un buzón es una lista de lecciones cortas: uno más grande que esto no se lee (no es un buzón).
export const MAX_BUZON = 1_000_000
const SIN_CLAVE = 'sin-clave'
// Estado de la fábrica, relativo a raizDeLaFabrica: la lista de proyectos y las entradas recogidas.
export const PROYECTOS = '.fabrica/proyectos.json'
export const ENTRADAS = '.fabrica/aprendizajes/entradas'

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const leerJson = (texto) => JSON.parse(String(texto).replace(/^﻿/, ''))
/** La parte del repo tras «/»: el nombre del archivo de su entrada. */
export const nombreDe = (repo) => String(repo).split('/')[1]
/** La firma solo se cita si tiene su forma (podría traer una clave): si no, «sin-clave». */
const claveDe = (p) => (esObjeto(p) && typeof p.firma === 'string' && RE_FIRMA.test(p.firma) ? p.firma : SIN_CLAVE)

/** Errores de la lista de proyectos `[{ repo: "dueño/repo", rama }]` (vacía = bien). */
export function validarProyectos(lista) {
  if (!Array.isArray(lista)) return ['la lista de proyectos no es una lista [{ repo, rama }]']
  const errores = []
  const vistos = new Map()
  lista.forEach((p, i) => {
    const no = (texto) => errores.push(`proyecto ${i + 1}: ${texto}`)
    if (!esObjeto(p)) { no('no es un objeto { repo, rama }'); return }
    Object.keys(p).forEach((k, j) => {
      if (!CLAVES_PROYECTO.includes(k)) no(RE_NOMBRE_CLAVE.test(k) ? `clave de más «${k}»` : `clave de más n.º ${j + 1}`)
    })
    const repoBien = typeof p.repo === 'string' && RE_REPO.test(p.repo) && !nombreDe(p.repo).includes('..')
    if (!repoBien) no('repo: debe tener la forma «dueño/repo»')
    if (!(typeof p.rama === 'string' && p.rama.trim() !== '' && RE_RAMA.test(p.rama))) no('rama: debe ser el nombre de una rama (no vacío)')
    if (repoBien) {
      const nombre = nombreDe(p.repo).toLowerCase()
      if (vistos.has(nombre)) no(`repo: «${p.repo}» tiene el mismo nombre que el proyecto ${vistos.get(nombre)} (su entrada sería el mismo archivo)`)
      else vistos.set(nombre, i + 1)
    }
  })
  return errores
}

/**
 * ¿El pedido puede entrar? null = sí; si no, el motivo (nombra el campo, nunca su valor). Forma de FB-08 (buzon.mjs:
 * todas las claves con su tipo; alcance «factory» o «plataforma:<nombre>») y, después, nada con forma de clave ni otro
 * dato que no viaja (buzon-seguro.mjs, FB-09). `config` = la de la fábrica (sin ella, la de la raíz).
 */
export function validarPedido(p, { config } = {}) {
  const forma = validarBuzon({ version: 1, pedidos: [p] }).map((x) => x.replace(/^pedido 1 (?:«[^»]*»|\(sin firma\)): /, ''))
  if (forma.length) return forma.join('; ')
  const { incidentes } = filtrarPedidos([p], { config })
  if (incidentes.length) return incidentes.map((x) => `${x.campo}: trae ${x.tipo} (forma de clave o dato que no viaja; no se repite el valor)`).join('; ')
  return null
}

/** Lee el buzón de un proyecto. → { pedidos, descartados, aviso } (aviso = null si se leyó). */
async function bajarUno({ repo, rama }, { pase, fetch, config }) {
  const vacio = (aviso) => ({ pedidos: [], descartados: [], aviso })
  const url = `${API}/repos/${repo}/contents/${BUZON}?ref=${encodeURIComponent(rama)}`
  let r
  try {
    r = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github.raw+json',
        Authorization: `Bearer ${pase}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'fabrica-recoger',
      },
    })
  } catch {
    return vacio(`${repo}: no pude leer el buzón (error de red); no recojo nada de este proyecto`)
  }
  if (r.status === 404) return vacio(`${repo}: sin buzón (404)`)
  if (!r.ok) return vacio(`${repo}: la API respondió ${r.status}; no recojo nada de este proyecto`)
  let texto
  try { texto = await r.text() } catch { return vacio(`${repo}: no pude leer el cuerpo de la respuesta; no recojo nada de este proyecto`) }
  if (String(texto).length > MAX_BUZON) return vacio(`${repo}: el buzón pasa de ${MAX_BUZON} caracteres; no recojo nada de este proyecto`)
  let buzon
  try { buzon = leerJson(texto) } catch { return vacio(`${repo}: el buzón no es JSON válido; no recojo nada de este proyecto`) }
  if (!esObjeto(buzon) || !Array.isArray(buzon.pedidos)) return vacio(`${repo}: el buzón no trae la lista de pedidos; no recojo nada de este proyecto`)
  const pedidos = [], descartados = []
  const firmas = new Set()
  for (const p of buzon.pedidos) {
    let motivo = validarPedido(p, { config })
    if (!motivo && firmas.has(p.firma)) motivo = 'firma: repetida en el buzón (un pedido por firma; queda el primero)'
    if (motivo) { descartados.push({ firma: claveDe(p), motivo }); continue }
    firmas.add(p.firma)
    pedidos.push(p)
  }
  return { pedidos, descartados, aviso: null }
}

/**
 * Baja y valida el buzón de cada proyecto. → { avisos: [texto], porProyecto: { <nombre>: { repo, pedidos,
 * descartados: [{ firma, motivo }] } } }. Sin pase o fuera de la fábrica no llama a `fetch`.
 */
export async function bajar({ proyectos, pase, esFabrica, fetch, config } = {}) {
  const avisos = []
  const porProyecto = {}
  if (esFabrica !== true) return { avisos: ['este repo no es el repo de la fábrica (proyecto.es_fabrica no es true): no recojo nada'], porProyecto }
  if (typeof pase !== 'string' || pase.trim() === '') return { avisos: ['no hay pase (FABRICA_ADJUNTOS_PAT): no recojo nada en esta corrida'], porProyecto }
  const errores = validarProyectos(proyectos)
  if (errores.length) throw new Error(`la lista de proyectos está mal: ${errores.join('; ')}`)
  for (const proyecto of proyectos) {
    const { pedidos, descartados, aviso } = await bajarUno(proyecto, { pase, fetch, config })
    if (aviso) avisos.push(aviso)
    porProyecto[nombreDe(proyecto.repo)] = { repo: proyecto.repo, pedidos, descartados }
  }
  return { avisos, porProyecto }
}

/**
 * La entrada nueva de un proyecto: la de antes con los pedidos cuya firma no estaba, cada uno con `recogido: hoy`.
 * Los ya recogidos no cambian (aunque el buzón los traiga distintos). `entradaAntes` null = primera vez.
 */
export function fundir(entradaAntes, repo, pedidos, { hoy } = {}) {
  if (entradaAntes != null && entradaAntes.repo !== repo) throw new Error(`la entrada es de otro repo (${entradaAntes.repo}), no de ${repo}`)
  const antes = Array.isArray(entradaAntes?.pedidos) ? entradaAntes.pedidos : []
  const vistas = new Set(antes.map((p) => p?.firma))
  const nuevos = []
  for (const p of Array.isArray(pedidos) ? pedidos : []) {
    if (!esObjeto(p) || vistas.has(p.firma)) continue
    vistas.add(p.firma)
    nuevos.push({ ...p, recogido: hoy })
  }
  return { repo, pedidos: [...antes, ...nuevos] }
}

// ── línea de comandos ────────────────────────────────────────────────────────
const USO = 'uso: recoger.mjs bajar [--proyectos <archivo>] --carpeta <dir> | recoger.mjs fundir --carpeta <dir> [--entradas <dir> | --raiz <dir>]'
const RE_ARCHIVO = /^(?!.*\.\.)[A-Za-z0-9_.-]+\.json$/

function opciones(resto, obligatorias, opcionales = []) {
  const permitidas = [...obligatorias, ...opcionales]
  const o = {}
  for (let i = 0; i < resto.length; i += 2) {
    const k = resto[i]?.replace(/^--/, '')
    if (!permitidas.includes(k) || !resto[i].startsWith('--') || o[k] !== undefined || !resto[i + 1]) return null
    o[k] = resto[i + 1]
  }
  return obligatorias.every((k) => o[k] !== undefined) ? o : null
}

/** Ruta por defecto de un archivo de estado de la fábrica bajo `raiz` (config.mjs: rutas.fuente). Config inválida → lanza. */
export const rutaPorDefecto = (raiz, rel) => path.join(raizDeLaFabrica(raiz), rel)

function leerConfig(cwd) {
  try { return leerJson(fs.readFileSync(path.join(cwd, 'factory.config.json'), 'utf8')) } catch { return null }
}

async function ordenBajar(o, { env, fetch, cwd }) {
  const config = leerConfig(cwd)
  if (!config) { console.error('no pude leer factory.config.json: no recojo nada'); return 1 }
  if (config?.proyecto?.es_fabrica !== true) {
    console.log('Este repo no es el repo de la fábrica (proyecto.es_fabrica no es true): no recojo nada.')
    return 0
  }
  let rutaLista
  try { rutaLista = o.proyectos ? path.resolve(cwd, o.proyectos) : rutaPorDefecto(cwd, PROYECTOS) } catch (e) {
    console.error(`no pude leer la config para hallar la lista de proyectos: ${e?.message ?? e}`)
    return 1
  }
  let proyectos
  try { proyectos = leerJson(fs.readFileSync(rutaLista, 'utf8')) } catch {
    console.error(`no pude leer la lista de proyectos (${o.proyectos ?? path.relative(cwd, rutaLista)}) como JSON`)
    return 1
  }
  const errores = validarProyectos(proyectos)
  if (errores.length) {
    for (const e of errores) console.error(`lista de proyectos: ${e}`)
    return 1
  }
  const pase = env?.FABRICA_ADJUNTOS_PAT
  if (typeof pase !== 'string' || pase.trim() === '') {
    console.log('::warning::No hay pase (FABRICA_ADJUNTOS_PAT): no recojo nada en esta corrida. Corre desde la rama por defecto con el environment de la fábrica.')
    return 0
  }
  const r = await bajar({ proyectos, pase, esFabrica: true, fetch, config })
  for (const a of r.avisos) console.log(`::warning::${a}`)
  const carpeta = path.resolve(cwd, o.carpeta)
  for (const [nombre, { repo, pedidos, descartados }] of Object.entries(r.porProyecto)) {
    for (const d of descartados) console.log(`descartado · ${repo} · ${d.firma} · ${d.motivo}`)
    if (!pedidos.length) continue
    fs.mkdirSync(carpeta, { recursive: true })
    fs.writeFileSync(path.join(carpeta, `${nombre}.json`), `${JSON.stringify({ repo, pedidos }, null, 2)}\n`)
    console.log(`recogido · ${repo} · ${pedidos.length} ${pedidos.length === 1 ? 'pedido válido' : 'pedidos válidos'}`)
  }
  return 0
}

function ordenFundir(o, { cwd }) {
  const carpeta = path.resolve(cwd, o.carpeta)
  let entradas
  try { entradas = o.entradas ? path.resolve(cwd, o.entradas) : rutaPorDefecto(path.resolve(cwd, o.raiz ?? '.'), ENTRADAS) } catch (e) {
    console.error(`no pude leer la config para hallar las entradas: ${e?.message ?? e}`)
    return 1
  }
  const config = leerConfig(cwd)
  const hoy = new Date().toISOString().slice(0, 10)
  let lista = []
  try { lista = fs.readdirSync(carpeta).filter((f) => f.endsWith('.json')).sort() } catch { lista = [] }
  if (!lista.length) { console.log('Nada que fundir: no se bajó ningún pedido.'); return 0 }
  for (const archivo of lista) {
    if (!RE_ARCHIVO.test(archivo)) { console.log(`::warning::${archivo}: nombre de archivo no válido; lo salto`); continue }
    let bajado
    try { bajado = leerJson(fs.readFileSync(path.join(carpeta, archivo), 'utf8')) } catch {
      console.log(`::warning::${archivo}: no es JSON válido; lo salto`)
      continue
    }
    const repo = bajado?.repo
    if (typeof repo !== 'string' || !RE_REPO.test(repo) || `${nombreDe(repo)}.json` !== archivo || !Array.isArray(bajado.pedidos)) {
      console.log(`::warning::${archivo}: no trae { repo, pedidos } de su proyecto; lo salto`)
      continue
    }
    // Lo bajado se vuelve a validar: a la entrada no llega nada sin pasar por validarPedido.
    const pedidos = bajado.pedidos.filter((p) => validarPedido(p, { config }) === null)
    const destino = path.join(entradas, archivo)
    let antes = null
    if (fs.existsSync(destino)) {
      try { antes = leerJson(fs.readFileSync(destino, 'utf8')) } catch {
        console.log(`::warning::${repo}: su entrada no es JSON válido; no la toco`)
        continue
      }
      if (!esObjeto(antes) || !Array.isArray(antes.pedidos)) { console.log(`::warning::${repo}: su entrada no trae la lista de pedidos; no la toco`); continue }
    }
    let nueva
    try { nueva = fundir(antes, repo, pedidos, { hoy }) } catch {
      console.log(`::warning::${repo}: su entrada es de otro repo; no la toco`)
      continue
    }
    const agregados = nueva.pedidos.length - (antes?.pedidos.length ?? 0)
    if (agregados === 0) { console.log(`${repo}: nada nuevo`); continue }
    fs.mkdirSync(entradas, { recursive: true })
    fs.writeFileSync(destino, `${JSON.stringify(nueva, null, 2)}\n`)
    console.log(`${repo}: ${agregados} ${agregados === 1 ? 'pedido nuevo' : 'pedidos nuevos'} en su entrada`)
  }
  return 0
}

/** CLI: devuelve el código de salida. `fetch` inyectable (las pruebas no salen a la red). */
export async function principal(argv, { env = {}, fetch = globalThis.fetch, cwd = process.cwd() } = {}) {
  const [orden, ...resto] = argv
  if (orden === 'bajar') {
    const o = opciones(resto, ['carpeta'], ['proyectos'])
    if (!o) { console.error(USO); return 2 }
    return ordenBajar(o, { env, fetch, cwd })
  }
  if (orden === 'fundir') {
    const o = opciones(resto, ['carpeta'], ['entradas', 'raiz'])
    if (!o || (o.entradas && o.raiz)) { console.error(USO); return 2 }
    return ordenFundir(o, { cwd })
  }
  console.error(USO)
  return 2
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await principal(process.argv.slice(2), { env: process.env, fetch: globalThis.fetch, cwd: process.cwd() })
}
