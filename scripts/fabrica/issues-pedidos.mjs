#!/usr/bin/env node
// Issues pedidos por el bibliotecario (AA7 · DF-026). Node puro, sin dependencias y SIN escribir en GitHub:
// solo lee y decide. Lo usan el bibliotecario (barrido) y `crear-issues.mjs` (el que crea, en GitHub Actions).
//
//   node scripts/fabrica/issues-pedidos.mjs revisar [--registro <archivo>]                ¿los pedidos están bien escritos?
//   node scripts/fabrica/issues-pedidos.mjs estado --issues <archivo> [--registro <archivo>] [--json] [--git <ruta>] [--sin-fetch]
//        qué pasó con cada pedido. --issues = la salida de
//        `gh api "repos/<repo.github>/issues?labels=<etiquetas.origen_bibliotecario>&state=all&per_page=100"` guardada FUERA del repo.
// Por defecto --registro es `.fabrica/aprendizajes/registro.json` de la carpeta actual (bajo `rutas.fuente` si la config de
// la carpeta actual la trae: el libro mayor es estado de la fábrica, raizDeLaFabrica de config.mjs).
// Salida: 0 = bien · 1 = error (o pedidos mal escritos en «revisar») · 2 = uso incorrecto.
//
// El bibliotecario no puede crear issues (el guardia solo le deja abrir un PR y poner la etiqueta de revisión, DF-021).
// Por eso anota el pedido en el libro mayor, `issues_pedidos: [{ clave, tipo, firma, titulo, cuerpo, pedido }]`,
// y el workflow `fabrica-issues.yml` lo crea con el token del workflow, que no enciende la factory.
// El issue nunca lleva la etiqueta de disparo: la pone el responsable (siempre una persona en medio).
// Etiquetas, ramas y responsable salen de factory.config.json (AA11 · DF-031).
// Desde AD7 (DF-040) también decide los issues hijos de un documento con varios pedidos (más abajo).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { lineaBloqueo } from './bloqueo.mjs'
import { configFactory, raizDeLaFabrica } from './config.mjs'
import { limpiarDatosPersonales } from './recolector-sentry.mjs'
import { elegirGit } from './riesgo.mjs'

const CFG = configFactory()
const RESPONSABLE = CFG.proyecto.responsable
const PRODUCCION = CFG.repo.rama_produccion
export const REGISTRO = '.fabrica/aprendizajes/registro.json'
export const ETIQUETA_ORIGEN = CFG.etiquetas.origen_bibliotecario
export const ETIQUETA_FABRICA = CFG.etiquetas.disparo
// Tipos de pedido y su etiqueta (la única que elige el pedido; la lista es fija, nunca viene del registro).
export const TIPOS = {
  'aprendizaje-a-codigo': { name: 'aprendizaje-a-codigo', color: '5319E7', description: 'Una lección que se repite y conviene volver un check del gate' },
  'decision-de-producto': { name: 'decision-de-producto', color: 'F5A213', description: `Una pregunta de producto para ${RESPONSABLE}` },
}
export const ETIQUETAS = [
  ...Object.values(TIPOS),
  { name: ETIQUETA_ORIGEN, color: '075899', description: 'Issue pedido por el bibliotecario y creado por GitHub Actions' },
]
// Topes anti-inundación (cambiarlos es riesgo alto: scripts/fabrica/**). El responsable es el cuello de botella: un clic por issue.
export const TOPE_POR_DIA = 3 //      issues nuevos por día UTC
export const TOPE_ESPERANDO = 5 //    si ya hay 5 abiertos esperando su clic, no se crean más
const LARGO_TITULO = 110
const LARGO_CUERPO = 4000
const RE_CLAVE = /^[a-z0-9][a-z0-9._/-]{2,99}$/
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/

class ErrorUso extends Error {}

// ── Huella (anti-duplicados, igual que el recolector de errores) ─────────────────────────────────────
export const huella = (clave) => `pedido:${clave}`
export const marcaHuella = (clave) => `<!-- huella: ${huella(clave)} -->`
const RE_HUELLA = /<!-- huella: (pedido:[a-z0-9][a-z0-9._/-]{2,99}) -->/g
export const huellasDe = (cuerpo) => [...String(cuerpo || '').matchAll(RE_HUELLA)].map((m) => m[1])

// ── Texto seguro: el pedido nace de capturas que nacen de issues (datos de afuera) ──────────────────
const sinControles = (t) => [...String(t ?? '')].map((c) => {
  const n = c.codePointAt(0)
  return (n < 32 && c !== '\n') || n === 127 || n === 0x2028 || n === 0x2029 ? ' ' : c
}).join('')
/** Sin HTML (una huella falsa o una etiqueta), sin menciones `@usuario` y con largo máximo. */
export function textoSeguro(texto, largo, { unaLinea = false } = {}) {
  let t = sinControles(String(texto ?? '').replace(/\r\n?/g, '\n'))
    .replace(/[<>]/g, (c) => (c === '<' ? '‹' : '›'))
    .replace(/(^|[^\w`])@(?=[\w-])/g, '$1@​') // «@usuario» avisaría a alguien (espacio de ancho cero)
  t = unaLinea ? t.replace(/\s+/g, ' ').trim() : t.replace(/\n{3,}/g, '\n\n').trim()
  return t.length > largo ? `${t.slice(0, largo - 1)}…` : t
}

// ── Pedidos del libro mayor ─────────────────────────────────────────────────────────────────────────
/** Pedidos válidos (en orden: el más antiguo primero) y los mal escritos con su motivo. Nunca lanza. */
export function leerPedidos(registro) {
  const lista = registro?.issues_pedidos ?? []
  const validos = []
  const invalidos = []
  if (!Array.isArray(lista)) return { validos, invalidos: [{ clave: '*', motivo: 'issues_pedidos no es una lista' }] }
  const vistas = new Set()
  for (const p of lista) {
    const clave = String(p?.clave ?? '')
    const no = (motivo) => invalidos.push({ clave: clave || '(sin clave)', motivo })
    if (!RE_CLAVE.test(clave)) { no('clave vacía o con caracteres no válidos (minúsculas, números, . _ / -)'); continue }
    if (vistas.has(clave)) { no('clave repetida: un pedido por clave'); continue }
    vistas.add(clave)
    if (!TIPOS[p.tipo]) { no(`tipo «${p.tipo ?? ''}» desconocido (${Object.keys(TIPOS).join(' o ')})`); continue }
    if (!textoSeguro(p.titulo, LARGO_TITULO, { unaLinea: true })) { no('falta el título'); continue }
    if (!textoSeguro(p.cuerpo, LARGO_CUERPO)) { no('falta el cuerpo'); continue }
    if (!RE_FECHA.test(String(p.pedido ?? ''))) { no('falta la fecha «pedido» (AAAA-MM-DD)'); continue }
    validos.push({ clave, tipo: p.tipo, firma: String(p.firma ?? clave), titulo: p.titulo, cuerpo: p.cuerpo,
      pedido: p.pedido, bajada: p.bajada ?? null })
  }
  validos.sort((a, b) => a.pedido.localeCompare(b.pedido) || a.clave.localeCompare(b.clave))
  return { validos, invalidos }
}

export function tituloIssue(p) {
  const prefijo = p.tipo === 'decision-de-producto' ? '[decisión]' : '[lección a código]'
  return `${prefijo} ${textoSeguro(p.titulo, LARGO_TITULO, { unaLinea: true })}`
}

export function cuerpoIssue(p) {
  const pie = p.tipo === 'decision-de-producto'
    ? ['**Es una pregunta de producto para ti.** Responde en un comentario; la decisión entra primero a la Spec.',
      'No le pongas `fabrica` hasta que la decisión esté en la Spec.']
    : ['**Qué hacer:** si quieres que la factory lo construya, ponle la etiqueta `fabrica` (un clic).',
      'Si no, ciérralo como «Close as not planned»: el bibliotecario lo anota y no lo vuelve a pedir.']
  return [
    marcaHuella(p.clave),
    `Lo pidió el **bibliotecario** en su barrido del ${p.pedido}; lo creó GitHub Actions (AA7 · DF-026).`,
    `Lección del libro mayor: \`${textoSeguro(p.firma, 120, { unaLinea: true }).replace(/`/g, '')}\``,
    '',
    textoSeguro(p.cuerpo, LARGO_CUERPO),
    '',
    '---',
    ...pie,
  ].join('\n')
}

/** Etiquetas del issue: el tipo y el origen. Nunca `fabrica` (la pone una persona). */
export function etiquetasIssue(p) {
  const e = [TIPOS[p.tipo].name, ETIQUETA_ORIGEN]
  if (e.includes(ETIQUETA_FABRICA)) throw new Error('un issue pedido nunca lleva la etiqueta fabrica')
  return e
}

// ── Lo que ya existe en GitHub ──────────────────────────────────────────────────────────────────────
const nombresEtiquetas = (i) => (i?.labels ?? []).map((l) => l?.name ?? l)
const soloIssues = (lista) => (Array.isArray(lista) ? lista : []).filter((i) => i && !i.pull_request)

/** Abiertos que esperan el clic del responsable (sin la etiqueta de disparo): van a «Dudas para …» y al parte diario (AA9). */
export function esperandoClic(issues) {
  return soloIssues(issues)
    .filter((i) => i.state === 'open' && !nombresEtiquetas(i).includes(ETIQUETA_FABRICA))
    .map((i) => ({ numero: i.number, titulo: textoSeguro(i.title, 140, { unaLinea: true }), url: i.html_url ?? null }))
    .sort((a, b) => a.numero - b.numero)
}

/**
 * Qué crear en esta corrida. `existentes` = issues con `origen:bibliotecario` (abiertos y cerrados).
 * Un pedido con su huella ya en GitHub no se crea de nuevo, aunque el issue esté cerrado.
 * Devuelve { aCrear, duplicados, omitidos_por_tope, cupo }.
 */
export function planificar({ pedidos, existentes, ahora = new Date() }) {
  const lista = soloIssues(existentes)
  const huellas = new Set(lista.flatMap((i) => huellasDe(i.body)))
  const inicioDia = Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate())
  const hoy = lista.filter((i) => Date.parse(i.created_at) >= inicioDia).length
  const esperando = esperandoClic(lista).length
  const cupo = Math.max(0, Math.min(TOPE_POR_DIA - hoy, TOPE_ESPERANDO - esperando))
  const nuevos = pedidos.filter((p) => !huellas.has(huella(p.clave)))
  const aCrear = nuevos.slice(0, cupo)
  return { aCrear, duplicados: pedidos.length - nuevos.length, omitidos_por_tope: nuevos.length - aCrear.length, cupo }
}

// ── Qué pasó con cada pedido (lo mira el barrido) ───────────────────────────────────────────────────
export const ESTADOS = {
  'sin-crear': 'todavía sin issue: lo crea fabrica-issues.yml en su próxima corrida (tope diario)',
  'espera-tu-clic': `abierto sin \`${ETIQUETA_FABRICA}\`: va a «Dudas para ${RESPONSABLE}»`,
  'en-factory': `${RESPONSABLE} puso \`${ETIQUETA_FABRICA}\`: la factory lo construye`,
  'en-main': `cerrado y su «Closes #N» está en ${PRODUCCION}: bajar el texto de la lección a una línea («lo verifica <archivo>»)`,
  bajada: 'listo: el texto de la lección ya bajó a una línea',
  descartado: `${RESPONSABLE} lo cerró como «not planned»: la lección queda como está y no se vuelve a pedir`,
  'cerrado-sin-main': `cerrado pero sin «Closes #N» en ${PRODUCCION}: «Duda para ${RESPONSABLE}» (¿se cerró a mano?)`,
  'decision-cerrada': 'decisión de producto cerrada: confirmar que la respuesta está en la Spec',
}

/**
 * Estado de cada pedido. `issues` = lista de GitHub con `origen:bibliotecario`; `enMain(numero)` → ¿hay en main
 * un commit con «Closes #N»? (los issues de la factory se cierran solos al llegar a producción).
 */
export function clasificar({ pedidos, issues, enMain = () => false }) {
  const porHuella = new Map()
  for (const i of soloIssues(issues)) for (const h of huellasDe(i.body)) if (!porHuella.has(h)) porHuella.set(h, i)
  return pedidos.map((p) => {
    const i = porHuella.get(huella(p.clave))
    const base = { clave: p.clave, tipo: p.tipo, firma: p.firma, numero: i?.number ?? null }
    let estado
    if (!i) estado = 'sin-crear'
    else if (i.state === 'open') estado = nombresEtiquetas(i).includes(ETIQUETA_FABRICA) ? 'en-factory' : 'espera-tu-clic'
    else if (i.state_reason === 'not_planned') estado = 'descartado'
    else if (p.tipo === 'decision-de-producto') estado = 'decision-cerrada'
    else if (p.bajada) estado = 'bajada'
    else estado = enMain(i.number) ? 'en-main' : 'cerrado-sin-main'
    return { ...base, estado, accion: ESTADOS[estado] }
  })
}

/** ¿Algún commit de `ref` cierra el issue N? (mismas palabras que usa GitHub: close/fix/resolve). */
export function crearEnMain(git, ref = `origin/${PRODUCCION}`) {
  return (numero) => {
    if (!Number.isInteger(Number(numero))) return false
    try {
      const salida = git(['log', ref, '-1', '-i', '-E', '--format=%H',
        `--grep=(close[sd]?|fix(e[sd])?|resolve[sd]?):? +#${Number(numero)}([^0-9]|$)`])
      return /^[0-9a-f]{7,}/.test(salida.trim())
    } catch { return false }
  }
}

// ── Un documento con varios pedidos → un issue hijo por punto (AD7 · DF-040 · DD2) ─────────────────────
// La recepción cuenta los pedidos del documento y los anota en `00-recepcion.md` bajo «## Pedidos que encontré»
// (uno por línea, numerados, con su cita). Si el responsable eligió «Son varias cosas: sepáralas», la recepción se
// frena con `BLOQUEADO: separar …` y el workflow `fabrica-avance.yml` crea un issue por punto con esta lógica
// (`crear-issues.mjs` · separarEnHijos). Igual que los pedidos del bibliotecario: huella anti-duplicados buscada en
// abiertos y cerrados, nunca la etiqueta de disparo (la pone el responsable, uno por uno).
export const ETIQUETA_HIJO = CFG.etiquetas.origen_pedido
export const ETIQUETAS_HIJO = [{ name: ETIQUETA_HIJO, color: 'F5A213', description: 'Un punto de un documento con varios pedidos, separado por la factory' }]
export const MAX_HIJOS = 10 // como «Lo que entendí»: ≤ 10 líneas; lo que sobra se pide en otro issue
const LARGO_PUNTO = 300

/** Las 4 opciones del desplegable «¿Qué parte del documento?» del formulario (AD1). */
export const PARTES = {
  'no-adjunta': 'No adjunto archivos',
  'una-sola': 'Todo es una sola cosa',
  'solo-punto': 'Solo el punto que escribo arriba',
  separar: 'Son varias cosas: sepáralas',
}
const plano = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const RE_TITULO_MD = /^#{1,6}\s/

/**
 * Qué parte del documento pidió el responsable, leída del cuerpo del issue de forma tolerante (sin tildes ni
 * mayúsculas, con o sin el formulario de AD1): 'no-adjunta' | 'una-sola' | 'solo-punto' | 'separar', o null =
 * «no dijo» (sin la pregunta, «_No response_» u otra respuesta).
 */
export function parteDocumento(cuerpo) {
  const lineas = String(cuerpo ?? '').replace(/\r\n?/g, '\n').split('\n')
  const i = lineas.findIndex((l) => RE_TITULO_MD.test(l) && plano(l).includes('que parte del documento'))
  if (i < 0) return null
  for (const l of lineas.slice(i + 1)) {
    if (RE_TITULO_MD.test(l)) break
    const p = plano(l)
    if (!p) continue
    for (const [clave, texto] of Object.entries(PARTES)) if (p.startsWith(plano(texto).split(' ').slice(0, 3).join(' '))) return clave
    return null
  }
  return null
}

const RE_PEDIDOS = /^#{2,3}\s+Pedidos que encontr[eé]/i
/** La línea BLOQUEADO con que la recepción pide separar (cualquier otro bloqueo, p. ej. datos de clientes, gana). */
export const RE_BLOQUEO_SEPARAR = /^\s*(?:[-*>]\s*)?(?:\*\*)?(?:[Ee]stado:\s*)?(?:\*\*)?\s*BLOQUEADO\b[^\n]*\bsepar/
/**
 * true si la recepción se frenó para separar: su línea BLOQUEADO (la que lee estado.mjs, con el criterio de
 * bloqueo.mjs · #651: no cuenta la continuación de una viñeta) es la de separar. Otro bloqueo antes, gana.
 */
export const pideSeparar = (md) => RE_BLOQUEO_SEPARAR.test(lineaBloqueo(md) ?? '')
/**
 * Los pedidos que anotó la recepción en «## Pedidos que encontré»: líneas «1. …» hasta el título siguiente (sin
 * comentarios HTML). Se numeran por orden (k = 1, 2, …). Devuelve { puntos: [{ k, texto }], sobran }.
 */
export function pedidosEncontrados(md) {
  const lineas = String(md ?? '').replace(/^﻿/, '').replace(/<!--[\s\S]*?(-->|$)/g, '').split(/\r?\n/)
  const i = lineas.findIndex((l) => RE_PEDIDOS.test(l))
  if (i < 0) return { puntos: [], sobran: 0 }
  const todos = []
  for (const l of lineas.slice(i + 1)) {
    if (RE_TITULO_MD.test(l)) break
    const m = /^\s*\d{1,3}[.)]\s+(\S.*)$/.exec(l)
    if (m) todos.push({ k: todos.length + 1, texto: m[1].trim() })
  }
  return { puntos: todos.slice(0, MAX_HIJOS), sobran: Math.max(0, todos.length - MAX_HIJOS) }
}

/** Texto de un punto listo para GitHub: sin RUT, correos ni teléfonos, sin HTML ni @menciones, en una línea. */
export const textoPunto = (t, largo = LARGO_PUNTO) => textoSeguro(limpiarDatosPersonales(t), largo, { unaLinea: true })

/** El archivo que cita un punto («(pedido.docx §2)» → «pedido.docx»); si no cita ninguno, «tu documento». */
export function archivoDe(texto) {
  const t = String(texto ?? '')
  const EXT = '\\.(?:docx|xlsx|pptx|pdf|txt|csv)(?![\\w])'
  // dentro de la cita «(…)» el nombre puede tener espacios («Guía final.xlsx hoja 2»); fuera, una sola palabra
  for (const [c] of [...t.matchAll(/\(([^()]*)\)/g)].reverse().map((m) => [m[1]])) {
    const m = new RegExp(`([^()§,;:«»"\`]*?${EXT})`, 'i').exec(c)
    if (m) return textoPunto(m[1].replace(/^\s*(?:cita\s*)?/i, ''), 60) || 'tu documento'
  }
  const m = new RegExp(`([^\\s()§,;:«»"\`]+${EXT})`, 'i').exec(t)
  return m ? textoPunto(m[1], 60) : 'tu documento'
}

export const huellaHijo = (padre, k) => `hijo:${Number(padre)}/${Number(k)}`
const marcaHijo = (padre, k) => `<!-- huella: ${huellaHijo(padre, k)} -->`
const RE_HUELLA_HIJO = /<!-- huella: (hijo:\d+\/\d+) -->/g
export const huellasHijoDe = (cuerpo) => [...String(cuerpo || '').matchAll(RE_HUELLA_HIJO)].map((m) => m[1])

/** «#12 · punto 3 de pedido.docx · <qué pide>» (≤ 110 caracteres). */
export function tituloHijo({ padre, k, texto }) {
  const sinCita = String(texto ?? '').replace(/\s*\([^()]*\)\s*$/, '')
  return textoPunto(`#${Number(padre)} · punto ${Number(k)} de ${archivoDe(texto)} · ${sinCita}`, LARGO_TITULO)
}

/** ¿El responsable marcó la casilla «Cuidado con los datos» en el issue padre? */
export function marcoCuidado(cuerpo) {
  const lineas = String(cuerpo ?? '').replace(/\r\n?/g, '\n').split('\n')
  const i = lineas.findIndex((l) => RE_TITULO_MD.test(l) && plano(l).includes('cuidado con los datos'))
  if (i < 0) return false
  for (const l of lineas.slice(i + 1)) {
    if (RE_TITULO_MD.test(l)) break
    if (/^\s*[-*]\s*\[[xX]\]/.test(l)) return true
  }
  return false
}

/**
 * Cuerpo del issue hijo: la huella, el punto, los adjuntos del padre (solo `enlaces` ya validados por adjuntos.mjs,
 * para que la factory baje el mismo documento) y el formulario respondido con «Solo el punto que escribo arriba».
 */
export function cuerpoHijo({ padre, k, total, texto, enlaces = [], cuidado = false }) {
  const n = Number(padre)
  const nombre = (e) => textoPunto(e.nombre, 80).replace(/[[\]()]/g, '') || 'adjunto'
  return [
    marcaHijo(n, k),
    `**Punto ${Number(k)} de ${Number(total)}** del pedido #${n} (${archivoDe(texto)}). Lo separó la factory porque en #${n} ` +
      `elegiste «${PARTES.separar}» (AD7 · DF-040).`,
    '',
    `Haz solo el punto ${Number(k)}: ${textoPunto(texto)}`,
    '',
    '### Archivos adjuntos',
    '',
    ...(enlaces.length ? enlaces.map((e) => `- [${nombre(e)}](${e.url})`) : [`(el pedido #${n} no traía adjuntos que se puedan bajar)`]),
    '',
    '### ¿Qué parte del documento?',
    '',
    PARTES['solo-punto'],
    ...(cuidado ? ['', '### Cuidado con los datos', '', `- [X] Mis archivos no tienen claves ni datos reales de clientes (lo marcaste en #${n})`] : []),
    '',
    '---',
    `**Qué hacer:** si quieres que la factory construya este punto, ponle la etiqueta \`${ETIQUETA_FABRICA}\` (un clic). ` +
      'Si no, ciérralo como «Close as not planned».',
  ].join('\n')
}

/** Etiquetas del hijo: solo su origen. Nunca la de disparo (la pone el responsable, uno por uno). */
export function etiquetasHijo() {
  const e = [ETIQUETA_HIJO]
  if (e.includes(ETIQUETA_FABRICA)) throw new Error('un issue hijo nunca lleva la etiqueta fabrica')
  return e
}

/**
 * Qué hijos crear. `existentes` = issues con la etiqueta de hijos (abiertos y cerrados). Un punto cuya huella ya
 * está no se crea de nuevo, aunque su issue esté cerrado. Devuelve { aCrear: [{ k, texto }], ya: [{ k, numero }] }.
 */
export function planificarHijos({ padre, puntos, existentes }) {
  const porHuella = new Map()
  for (const i of soloIssues(existentes)) for (const h of huellasHijoDe(i.body)) if (!porHuella.has(h)) porHuella.set(h, i.number)
  const aCrear = []
  const ya = []
  for (const p of puntos.slice(0, MAX_HIJOS)) {
    const numero = porHuella.get(huellaHijo(padre, p.k))
    if (numero) ya.push({ k: p.k, numero })
    else aCrear.push(p)
  }
  return { aCrear, ya }
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────────
function leerJson(archivo, que) {
  try { return JSON.parse(fs.readFileSync(archivo, 'utf8').replace(/^﻿/, '')) } catch (e) {
    throw new Error(`no pude leer ${que} «${archivo}»: ${e.message}`)
  }
}

export function principal(argv, { git: gitInyectado, cwd = process.cwd() } = {}) {
  const [orden, ...resto] = argv
  const o = { registro: null, issues: null, json: false, git: null, fetch: true }
  for (let k = 0; k < resto.length; k++) {
    const a = resto[k]
    if (a === '--json') o.json = true
    else if (a === '--sin-fetch') o.fetch = false
    else if (['--registro', '--issues', '--git'].includes(a)) {
      const v = resto[++k]
      if (!v) throw new ErrorUso(`falta el valor de ${a}`)
      o[a.slice(2)] = v
    } else throw new ErrorUso(`opción desconocida «${a}»`)
  }
  if (!['revisar', 'estado'].includes(orden)) throw new ErrorUso('uso: issues-pedidos.mjs revisar|estado [--registro <archivo>] [--issues <archivo>] [--json]')
  o.registro ??= path.join(raizDeLaFabrica(cwd), REGISTRO)
  const { validos, invalidos } = leerPedidos(leerJson(o.registro, 'el libro mayor'))

  if (orden === 'revisar') {
    if (o.json) return { codigo: invalidos.length ? 1 : 0, salida: JSON.stringify({ validos: validos.length, invalidos }, null, 2) }
    const l = [`${validos.length} pedido(s) bien escritos.`, ...invalidos.map((x) => `MAL · ${x.clave}: ${x.motivo}`)]
    return { codigo: invalidos.length ? 1 : 0, salida: l.join('\n') }
  }

  if (!o.issues) throw new ErrorUso('«estado» necesita --issues <archivo>')
  const issues = leerJson(o.issues, 'la lista de issues')
  if (!Array.isArray(issues)) throw new Error('--issues no es una lista (¿salida de gh api …/issues?)')
  const git = gitInyectado ?? ((args) => execFileSync(elegirGit({ explicito: o.git }), args,
    { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }))
  if (o.fetch) git(['fetch', '--quiet', 'origin', `+refs/heads/${PRODUCCION}:refs/remotes/origin/${PRODUCCION}`])
  const filas = clasificar({ pedidos: validos, issues, enMain: crearEnMain(git) })
  const espera = esperandoClic(issues)
  if (o.json) return { codigo: 0, salida: JSON.stringify({ pedidos: filas, esperando_clic: espera, invalidos }, null, 2) }
  const l = filas.length ? filas.map((f) => `${f.numero ? `#${f.numero}` : '(sin issue)'} · ${f.clave} · ${f.estado}: ${f.accion}`) : ['Sin issues pedidos.']
  if (espera.length) l.push('', `Esperan el clic de ${RESPONSABLE} (etiqueta ${ETIQUETA_FABRICA}):`, ...espera.map((e) => `  #${e.numero} · ${e.titulo}`))
  for (const x of invalidos) l.push(`MAL · ${x.clave}: ${x.motivo}`)
  return { codigo: 0, salida: l.join('\n') }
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
