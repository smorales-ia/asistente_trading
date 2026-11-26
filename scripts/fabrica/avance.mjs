#!/usr/bin/env node
// Aviso «Lo que entendí de tu documento» (AD6 · DF-037). Lo corre `.github/workflows/fabrica-avance.yml` en
// cada push que trae un `.fabrica/tareas/<N>/00-recepcion.md`: copia al issue #N, en un comentario, lo que la
// recepción entendió (≤ 10 líneas, con sus citas) o su línea BLOQUEADO, para que el responsable vea a tiempo si
// la factory entendió mal y la frene quitando la etiqueta de disparo. Node puro, sin dependencias.
// Con el argumento `espera` (lo corre `.github/workflows/fabrica-espera.yml`, DF-047) avisa en cambio que la tarea
// quedó EN ESPERA: por qué, en simple, y qué la destraba.
//
// Todo entra por variables de entorno:
//   RAMA, SHA                       → la rama y el commit del push (solo actúa en una rama de tarea: <prefijo>/<N>-<slug>
//                                     o, con otro prefijo de repo.prefijos_tarea, una rama de la sesión en la nube
//                                     `claude/<nombre>` que trae su carpeta de tarea; DF-075)
//   GITHUB_TOKEN, GITHUB_REPOSITORY → leer el informe por la API (como dato, nunca se ejecuta) y comentar el issue
//   AVANCE_SIMULAR=1                → decide y lo dice, sin comentar
// La sesión de la factory no puede comentar (el guardia deja la API en solo lectura, DF-021): por eso lo hace
// este workflow, con solo permiso de leer el repo y comentar issues y sin secretos.
// Sin duplicados: el comentario lleva la huella del contenido del informe (su blob de git); si ya está, no repite.
// Sale 0 salvo error inesperado (una lectura que falla deja el job en rojo: mejor eso que un aviso doble).
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { lineaBloqueo } from './bloqueo.mjs'
import { configFactory } from './config.mjs'
import { separarEnHijos } from './crear-issues.mjs'
import { esRelevo } from './frenos.mjs'
import { MAX_HIJOS, pedidosEncontrados } from './issues-pedidos.mjs'
import { textoSeguro } from './recolector-sentry.mjs'

const CFG = configFactory()
export const PREFIJO = CFG.repo.prefijos_tarea[0]
export const PREFIJOS = CFG.repo.prefijos_tarea
export const ETIQUETA = CFG.etiquetas.disparo
const API = 'https://api.github.com'
export const MAX_LINEAS = 10
const LARGO_LINEA = 300
const MAX_BYTES = 512 * 1024 // un 00-recepcion.md normal pesa unos KB; más que esto no se lee
const escaparRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const RE_PREFIJOS = `(?:${PREFIJOS.map(escaparRe).join('|')})`

/** Número del issue de una rama de tarea `<prefijo>/<N>-<slug>`, con cualquier prefijo de repo.prefijos_tarea (o null). */
export function numeroDeRama(rama) {
  return new RegExp(`^${RE_PREFIJOS}/(\\d+)-[A-Za-z0-9._-]+$`).exec(String(rama ?? ''))?.[1] ?? null
}

/**
 * ¿Es una rama con prefijo de tarea cuyo nombre no trae el número? (`claude/<nombre-al-azar>` de la sesión en la nube,
 * DF-075). Su número sale de la carpeta de tarea que trae (estado.json con `rama` igual a la propia rama).
 */
const RAMAS_BIBLIOTECARIO = new Set(Object.values(CFG.repo.ramas_bibliotecario ?? {}))
export function ramaSinNumero(rama) {
  const r = String(rama ?? '')
  return new RegExp(`^${RE_PREFIJOS}/[A-Za-z0-9._-]+$`).test(r) && !numeroDeRama(r) && !RAMAS_BIBLIOTECARIO.has(r)
}

/**
 * Huella del aviso en el comentario: el blob de git del informe y el inicio de la tarea (historial[0] de estado.json).
 * Otro contenido → otro aviso; y una tarea que volvió a empezar (rama borrada y etiqueta puesta otra vez) avisa
 * aunque su recepción salga idéntica.
 */
const inicioSeguro = (s) => String(s ?? '').replace(/[^0-9TZ:.-]/g, '').slice(0, 30) || 'sin-inicio'
export const marca = (blob, inicio) => `<!-- fabrica-avance: recepcion ${blob} ${inicioSeguro(inicio)} -->`
const RE_MARCA = /<!-- fabrica-avance: recepcion ([0-9a-f]{40,64}) (\S+) -->/g
const tieneMarca = (cuerpo, blob, inicio) => [...String(cuerpo ?? '').matchAll(RE_MARCA)].some((m) => m[1] === blob && m[2] === inicioSeguro(inicio))

// El bloqueo se lee con el mismo criterio que estado.mjs (lineaBloqueo, en bloqueo.mjs · #651): en cualquier parte
// del texto, también dentro de un comentario HTML (estado.mjs igual bloquearía la tarea).
// La sección «Lo que entendí…» como título de cualquier nivel (con o sin número: «## 2. Lo que entendí…») o, si la
// recepción no le puso título, como una línea sola a modo de rótulo («Lo que entendí de tu documento (…):»,
// «**Lo que entendí:** …»). El 3-nov (#198, #200 y #190) salió así y el aviso quedó vacío.
const RE_SECCION = /^#{1,6}\s+(?:\d+[.)]?\s+)?(?:\*\*)?Lo que entend[ií]/i
const RE_ROTULO = /^\s*(?:\*\*)?Lo que entend[ií][^:*\n]{0,80}(?:\*\*)?\s*(?::\s*(?:\*\*)?\s*(.*))?$/i
const RE_TITULO = /^#{1,6}\s/
// Viñeta o punto numerado («- x», «* x», «1. x», «2) x»).
const RE_PUNTO = /^\s*(?:[-*]|\d+[.)])\s+(.+)$/
const RE_IDS = /\b(?:RF|RN|RNF|RT|CU)-\d+[A-Za-z0-9.]*|§\d+(?:\.\d+)*/g

/**
 * Lo que se copia al issue desde 00-recepcion.md: { tipo: 'bloqueado'|'documento'|'pedido', lineas }.
 * - una línea BLOQUEADO gana siempre (el mismo criterio con que estado.mjs bloquea la tarea);
 * - si no, la sección «## Lo que entendí de tu documento» (la escribe la recepción con citas, AD5);
 * - si no hay sección, un resumen de los campos fijos (interfaz, tipo, requisitos, dudas).
 * Cada línea pasa por textoSeguro (sin RUT, correos, teléfonos, HTML ni menciones) y se corta a 300 caracteres.
 */
export function loQueEntendi(md) {
  const crudo = String(md ?? '').replace(/^﻿/, '')
  const lineas = crudo.replace(/<!--[\s\S]*?(-->|$)/g, '').split(/\r?\n/)
  // Las comillas invertidas se quitan sin dejar espacio («`feat`» → «feat»); textoSeguro igual las sacaría.
  const limpia = (l) => textoSeguro(String(l).replace(/`+/g, ''), LARGO_LINEA)
  const bloqueo = lineaBloqueo(crudo)
  if (bloqueo) {
    // con varios pedidos y sin decir cuál (AD7 · DD2), la lista «## Pedidos que encontré» va debajo, con sus citas
    const { puntos, sobran } = pedidosEncontrados(crudo)
    const lista = puntos.map((p) => limpia(`${p.k}. ${p.texto}`))
    if (sobran) lista.push(`… y ${sobran} pedido(s) más en el informe de recepción.`)
    return { tipo: 'bloqueado', lineas: recortar([limpia(bloqueo.replace(/^\s*(?:[-*>]\s*)?/, '')), ...lista]) }
  }

  const cuerpo = seccionEntendi(lineas).map(limpia).filter(Boolean)
  if (cuerpo.length) return { tipo: 'documento', lineas: recortar(cuerpo) }

  // Sin sección: los campos fijos, con o sin viñeta (la recepción escribe «**Interfaz:** …» de las dos formas).
  const campo = (re) => lineas.find((l) => re.test(l))
  const conVineta = (l) => (/^\s*[-*]\s/.test(l) ? l : `- ${l.trim()}`)
  const fuera = []
  const interfaz = campo(/^\s*(?:[-*]\s*)?\*\*Interfaz:\*\*/)
  const tipo = campo(/^\s*(?:[-*]\s*)?\*\*Tipo:\*\*/)
  if (interfaz) fuera.push(limpia(conVineta(interfaz)))
  if (tipo) fuera.push(limpia(conVineta(tipo)))
  const RE_REQ = /^#{2,3}\s+Requisitos/i
  let ids = tablaDe(lineas, RE_REQ).map((c) => c[0]).filter((x) => x && !/^(ID|RF-xx)\b/i.test(x))
  // Requisitos en lista (no en tabla): los IDs y § que nombra, sin repetir.
  if (!ids.length) ids = [...new Set(listaDe(lineas, RE_REQ).flatMap((l) => l.match(RE_IDS) ?? []))].slice(0, 8)
  if (ids.length) fuera.push(limpia(`- **Requisitos:** ${ids.join(', ')}`))
  else {
    // «**Requisitos:** RF-05 …» como campo de una línea (sin título «## Requisitos»).
    const req = campo(/^\s*(?:[-*]\s*)?\*\*Requisitos:\*\*\s*\S/)
    if (req) fuera.push(limpia(conVineta(req)))
  }
  const dudas = listaDe(lineas, /^#{2,3}\s+Dudas/i)
  if (dudas.length) fuera.push('- **Dudas:**', ...dudas.map(limpia))
  // #572: si la recepción dejó informe, el aviso nunca sale vacío. Último recurso: su encabezado y las primeras
  // líneas de texto (sin tablas ni títulos), para que el responsable vea al menos de qué trata.
  if (!fuera.length) fuera.push(...resumenMinimo(lineas).map(limpia).filter(Boolean))
  return { tipo: 'pedido', lineas: recortar(fuera) }
}

const LINEAS_MINIMAS = 4
function resumenMinimo(lineas) {
  const titulo = lineas.find((l) => RE_TITULO.test(l))
  const texto = lineas.filter((l) => l.trim() && !RE_TITULO.test(l) && !/^\s*\|/.test(l) && !/^\s*(?:---+|```)/.test(l))
    .slice(0, titulo ? LINEAS_MINIMAS - 1 : LINEAS_MINIMAS)
  return [...(titulo ? [`- ${titulo.replace(/^#{1,6}\s+/, '').trim()}`] : []), ...texto]
}

/**
 * Líneas de la sección «Lo que entendí…»: bajo su título hasta el título siguiente; o, si es un rótulo sin título,
 * lo que trae en la misma línea y las líneas de abajo hasta un título o la primera línea en blanco tras el texto.
 */
function seccionEntendi(lineas) {
  const out = []
  let i = lineas.findIndex((l) => RE_SECCION.test(l))
  if (i >= 0) {
    for (const l of lineas.slice(i + 1)) {
      if (RE_TITULO.test(l)) break
      if (l.trim()) out.push(l)
    }
    if (out.length) return out
  }
  i = lineas.findIndex((l) => RE_ROTULO.test(l) && !RE_TITULO.test(l))
  if (i < 0) return out
  const enLinea = RE_ROTULO.exec(lineas[i])?.[1]?.trim()
  if (enLinea) out.push(enLinea)
  for (const l of lineas.slice(i + 1)) {
    if (RE_TITULO.test(l)) break
    if (!l.trim()) { if (out.length) break; continue }
    out.push(l)
  }
  return out
}

function recortar(lineas) {
  return lineas.length > MAX_LINEAS
    ? [...lineas.slice(0, MAX_LINEAS - 1), `… y ${lineas.length - (MAX_LINEAS - 1)} línea(s) más en el informe de recepción.`]
    : lineas
}

/** Filas (celdas) de la primera tabla bajo un título. */
function tablaDe(lineas, reTitulo) {
  const i = lineas.findIndex((l) => reTitulo.test(l))
  if (i < 0) return []
  const filas = []
  for (const l of lineas.slice(i + 1)) {
    if (RE_TITULO.test(l)) break
    if (!/^\s*\|/.test(l) || /^\s*\|[\s|:-]+\|\s*$/.test(l)) continue
    filas.push(l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
  }
  return filas.slice(1) // sin la cabecera
}

/** Viñetas o puntos numerados bajo un título (sin los vacíos ni «ninguna»), como «- texto». */
function listaDe(lineas, reTitulo) {
  const i = lineas.findIndex((l) => reTitulo.test(l))
  if (i < 0) return []
  const out = []
  for (const l of lineas.slice(i + 1)) {
    if (RE_TITULO.test(l)) break
    const m = RE_PUNTO.exec(l)
    if (m && !/^ninguna\.?$/i.test(m[1].trim())) out.push(`- ${m[1].trim()}`)
  }
  return out
}

/** Líneas del aviso cuando la factory separó el documento: un issue hijo por línea (≤ 10, sin datos personales). */
export function lineasSeparado({ hijos = [], simulados = [], sobran = 0 }) {
  const total = hijos.length + simulados.length
  const l = [`Encontré ${total} pedidos en tu documento y abrí un issue por cada uno (sin la etiqueta \`${ETIQUETA}\`):`]
  for (const h of hijos) l.push(`- #${Number(h.numero)} · punto ${Number(h.k)}: ${textoSeguro(h.texto, LARGO_LINEA - 40)}`)
  for (const s of simulados) l.push(`- (simulado, se crearía) punto ${Number(s.k)}: ${textoSeguro(s.title, LARGO_LINEA - 40)}`)
  if (sobran) l.push(`… y ${Number(sobran)} pedido(s) más que no separé (tope de ${MAX_HIJOS}): pídelos en otro issue.`)
  return l
}

/** Texto del comentario. `rama` va entre comillas invertidas; lo demás ya viene limpio de loQueEntendi. */
export function textoComentario({ tipo, lineas }, { rama, blob, inicio }) {
  const cierre = tipo === 'separado'
    ? [`**Qué haces:** ponle la etiqueta \`${ETIQUETA}\` a cada issue de la lista que quieras construir (cada uno es una ` +
      'tarea aparte; los que no, ciérralos como «Close as not planned»). Este issue ya cumplió: la factory abrirá un PR ' +
      'borrador marcado BLOQUEADO; ciérralo sin mergear y cierra también este issue.']
    : tipo === 'bloqueado'
      ? [`**Qué haces:** responde editando el texto del issue (la factory no lee comentarios). La factory abrirá un PR ` +
        `borrador marcado BLOQUEADO: no lo cierres. Cuando respondas, una sesión lo desbloquea y la factory sigue desde donde ` +
        `quedó, sin perder lo hecho. Solo si quieres que empiece de cero, ciérralo sin mergear y vuelve a poner la etiqueta \`${ETIQUETA}\`.`]
      : [`**Si está mal:** edita el texto del issue (la factory no lee comentarios) y quita la etiqueta \`${ETIQUETA}\`. ` +
        `La factory se frena antes de su etapa siguiente y abre un PR borrador: ciérralo sin mergear y vuelve a poner la etiqueta.`,
      'Si está bien, no hagas nada: el PR llega en unos 25–40 minutos.']
  const titulo = {
    separado: '**Separé tu documento: un issue por pedido**',
    bloqueado: '**La factory se frenó al leer tu pedido**',
    documento: '**Lo que entendí de tu documento**',
    pedido: '**Lo que entendí de tu pedido**',
  }[tipo]
  return [
    `${titulo} (recepción, rama \`${rama}\`)`,
    '',
    ...(lineas.length ? lineas : ['(la recepción no dejó un resumen: lee el informe en la rama)']),
    '',
    ...cierre,
    '',
    marca(blob, inicio),
  ].join('\n')
}

/**
 * Lo común a los dos avisos: valida rama, repo y SHA del push, arma las llamadas a GitHub y lee estado.json de la
 * tarea en ese commit. Devuelve { nada } (con el motivo) o { numero, repo, rama, simular, gh, archivo, T, e }.
 */
async function prepararAviso(env, f) {
  const rama = env.RAMA ?? ''
  let numero = numeroDeRama(rama)
  const sinNumero = ramaSinNumero(rama)
  if (!numero && !sinNumero) return { nada: `«${rama}» no es una rama de tarea ${PREFIJO}/<N>-<slug>` }
  const repo = env.GITHUB_REPOSITORY ?? ''
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return { nada: 'falta GITHUB_REPOSITORY' }
  const sha = env.SHA ?? ''
  if (!/^[0-9a-f]{40,64}$/.test(sha)) return { nada: 'falta el SHA del push' }
  const simular = env.AVANCE_SIMULAR === '1'
  const cab = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.GITHUB_TOKEN}`, 'X-GitHub-Api-Version': '2022-11-28' }
  const gh = async (ruta, opciones = {}) => {
    const r = await f(`${API}/${ruta}`, { ...opciones, headers: { ...cab, ...(opciones.body ? { 'Content-Type': 'application/json' } : {}) } })
    if (r.status === 404 && !opciones.method) return null
    if (!r.ok) throw new Error(`GitHub ${opciones.method ?? 'GET'} ${ruta.split('?')[0]} respondió ${r.status}`)
    return r.status === 204 ? null : r.json()
  }
  const archivo = async (ruta) => {
    const d = await gh(`repos/${repo}/contents/${ruta}?ref=${sha}`)
    if (!d || d.type !== 'file') return null
    if (d.size > MAX_BYTES || d.encoding !== 'base64') throw new Error(`${ruta} pesa ${d.size} bytes: más de lo que se lee`)
    return { blob: d.sha, texto: Buffer.from(d.content ?? '', 'base64').toString('utf8') }
  }
  // Rama sin número en el nombre (DF-075): la carpeta de tarea que el push trae respecto de la integración (como
  // auto-merge.yml). Solo cuenta si es UNA sola; que su estado.json diga que esta es su rama se revisa abajo.
  if (!numero) {
    const cmp = await gh(`repos/${repo}/compare/${encodeURIComponent(CFG.repo.rama_integracion)}...${sha}`)
    const ids = [...new Set((cmp?.files ?? [])
      .map((x) => /^\.fabrica\/tareas\/(\d+)\/estado\.json$/.exec(x?.filename ?? '')?.[1])
      .filter(Boolean))]
    if (ids.length !== 1) return { nada: `«${rama}» no trae una sola carpeta de tarea (.fabrica/tareas/<N>/estado.json)` }
    numero = ids[0]
  }
  const T = `.fabrica/tareas/${numero}`
  // Es una tarea de verdad: su estado.json dice que esta es su rama.
  const estado = await archivo(`${T}/estado.json`)
  let e = null
  try { e = estado ? JSON.parse(estado.texto.replace(/^﻿/, '')) : null } catch { /* ilegible: no es tarea */ }
  if (e?.rama !== rama) return { nada: `la rama no tiene ${T}/estado.json de esta rama` }
  return { numero, repo, rama, simular, gh, archivo, T, e }
}

/** ¿Algún comentario del workflow (un bot) ya trae esta huella? Lee hasta 1.000 comentarios. */
async function yaAvisado(gh, repo, numero, tiene) {
  for (let pagina = 1; pagina <= 10; pagina++) {
    const lista = (await gh(`repos/${repo}/issues/${numero}/comments?per_page=100&page=${pagina}`)) ?? []
    if (lista.some((c) => c?.user?.type === 'Bot' && tiene(c?.body))) return true
    if (lista.length < 100) return false
  }
  return false
}

export async function avisar(env, { fetch: f = globalThis.fetch, log = console.log } = {}) {
  const nada = (motivo) => { log(`No hay aviso que dar: ${motivo}.`); return { accion: 'nada', motivo } }
  const c = await prepararAviso(env, f)
  if (c.nada) return nada(c.nada)
  const { numero, repo, rama, simular, gh, archivo, T, e } = c
  // 2. La recepción ya dejó su informe en este commit.
  const recepcion = await archivo(`${T}/00-recepcion.md`)
  if (!recepcion) return nada(`aún no hay ${T}/00-recepcion.md`)
  if (!/^[0-9a-f]{40,64}$/.test(recepcion.blob ?? '')) throw new Error('la API no devolvió la huella del informe')
  // 3. El issue sigue abierto (y es un issue).
  const issue = await gh(`repos/${repo}/issues/${numero}`)
  if (!issue || issue.pull_request) return nada(`#${numero} no es un issue`)
  if (issue.state !== 'open') return nada(`el issue #${numero} está «${issue.state}»`)
  // 3b. Varios pedidos y el responsable eligió «sepáralas» (AD7 · DF-040): un issue hijo por punto, sin duplicar.
  //     Va antes del paso 4: si un job falló a medias, al repetirlo completa los hijos que faltan y recién entonces avisa.
  let informe = loQueEntendi(recepcion.texto)
  const separado = await separarEnHijos({ fetchFn: f, token: env.GITHUB_TOKEN, repo, padre: issue, recepcion: recepcion.texto, simular })
  if (separado?.errores.length) throw new Error(`no pude crear todos los issues hijos: ${separado.errores.join(' · ')}`)
  if (separado) informe = { tipo: 'separado', lineas: lineasSeparado(separado) }
  // 4. Sin repetir: si un comentario del workflow ya trae la huella de este contenido y de este inicio, no se comenta otra vez.
  const inicio = e.historial?.[0]?.fecha
  if (await yaAvisado(gh, repo, numero, (cuerpo) => tieneMarca(cuerpo, recepcion.blob, inicio)))
    return nada(`#${numero} ya tiene el aviso de esta recepción`)
  const cuerpo = textoComentario(informe, { rama, blob: recepcion.blob, inicio })
  if (simular) { log(`(simulado) comentaría en #${numero}:\n${cuerpo}`); return { accion: 'simulado', cuerpo } }
  await gh(`repos/${repo}/issues/${numero}/comments`, { method: 'POST', body: JSON.stringify({ body: cuerpo }) })
  log(`Avisé en #${numero} lo que entendió la recepción.`)
  return { accion: 'comentado', numero, cuerpo }
}

// ── Aviso de espera (DF-047) ───────────────────────────────────────────────────────────────────
// Cuando el director deja una tarea EN ESPERA (sin cupo de PR o con archivos reservados por otra tarea, DF-020 ·
// DF-042), la sesión no puede comentar: `.github/workflows/fabrica-espera.yml` corre en ese push y este aviso le
// dice al responsable, en simple, por qué espera y qué la destraba. El relevo de sesión de una tanda no se avisa:
// es interno y la factory sigue sola.
const MAX_ARCHIVOS_AVISO = 5
const huellaEspera = (espera) => createHash('sha256').update(`${espera?.desde ?? ''}|${espera?.motivo ?? ''}`).digest('hex').slice(0, 16)
export const marcaEspera = (espera) => `<!-- fabrica-avance: espera ${huellaEspera(espera)} -->`

/** El motivo de `frenos.mjs` («Motivo para «esperar»») en palabras simples: { porque, destraba }. */
export function explicarEspera(motivo) {
  const m = String(motivo ?? '').trim()
  let r = /^sin cupo: (\d+) PR abiertos de la factory \(tope (\d+)\)/.exec(m)
  if (r) {
    return {
      porque: `hay ${Number(r[1])} PR activos de la factory (en curso o por entrar solos a dev) y el tope es ${Number(r[2])}.`,
      destraba: 'que entre (merge) o se cierre alguno de esos PR.',
    }
  }
  r = /^sin cupo: (\d+) PR esperan la revisión de .+? \(tope (\d+)\)/.exec(m)
  if (r) {
    return {
      porque: `la factory está parada hasta que revises ${Number(r[1])} PR (con ${CFG.etiquetas.revision} o bloqueados); el tope es ${Number(r[2])}.`,
      destraba: 'que mergees, o cierres sin mergear, alguno de esos PR.',
    }
  }
  r = /^archivos reservados por (.+?): (.+)$/.exec(m)
  if (r) {
    const quienes = [...r[1].matchAll(/#(\d+)( \(tanda\))?/g)].map((x) => ({ n: Number(x[1]), tanda: Boolean(x[2]) }))
    const archivos = r[2].split(/,\s*/).filter(Boolean)
    const lista = archivos.slice(0, MAX_ARCHIVOS_AVISO).join(', ') + (archivos.length > MAX_ARCHIVOS_AVISO ? ` y ${archivos.length - MAX_ARCHIVOS_AVISO} más` : '')
    const nombres = quienes.map((q) => `#${q.n}${q.tanda ? ' (una tanda)' : ''}`).join(', ') || r[1]
    const hayTanda = quienes.some((q) => q.tanda)
    return {
      porque: `otra tarea de la factory está cambiando los mismos archivos: ${nombres} (${lista}). Para no pisarse, esta espera su turno.`,
      destraba: `que el PR de ${nombres} entre a \`${CFG.repo.rama_integracion}\` (merge) o se cierre` +
        (hayTanda ? '; una tanda gana a una tarea suelta hasta que entra.' : '.'),
    }
  }
  return { porque: `${m || 'la factory no dejó el motivo'}.`, destraba: 'lo que dice el motivo; la factory lo vuelve a revisar en cada vuelta.' }
}

/**
 * Texto del aviso de espera. Lo que viene de estado.json (etapa, motivo, archivos) pasa por textoSeguro (sin datos
 * personales, HTML ni menciones); «Qué la destraba» es texto fijo con números de issue, y conserva sus backticks.
 */
export function textoEspera(e, { rama }) {
  const { porque, destraba } = explicarEspera(e?.espera?.motivo)
  return [
    `**La factory dejó esta tarea en espera** (rama \`${rama}\`, etapa «${textoSeguro(e?.etapa ?? '?', 40)}»)`,
    '',
    `**Por qué:** ${textoSeguro(porque, LARGO_LINEA * 2)}`,
    `**Qué la destraba:** ${destraba}`,
    '',
    'No es un error ni tienes que responder nada: cuando se libere, la factory la retoma sola en su próxima vuelta ' +
      '(cada 2 horas) desde donde quedó. Si quieres que no espere, quita la etiqueta ' +
      `\`${ETIQUETA}\` de este issue (la tarea se frena y abre un PR borrador).`,
    '',
    marcaEspera(e?.espera),
  ].join('\n')
}

export async function avisarEspera(env, { fetch: f = globalThis.fetch, log = console.log } = {}) {
  const nada = (motivo) => { log(`No hay aviso de espera que dar: ${motivo}.`); return { accion: 'nada', motivo } }
  const c = await prepararAviso(env, f)
  if (c.nada) return nada(c.nada)
  const { numero, repo, rama, simular, gh, e } = c
  if (!e.espera?.motivo) return nada(`la tarea #${numero} no está en espera en este commit`)
  if (esRelevo(e.espera)) return nada('es un relevo de sesión de una tanda: la factory sigue sola')
  const issue = await gh(`repos/${repo}/issues/${numero}`)
  if (!issue || issue.pull_request) return nada(`#${numero} no es un issue`)
  if (issue.state !== 'open') return nada(`el issue #${numero} está «${issue.state}»`)
  const marcaE = marcaEspera(e.espera)
  if (await yaAvisado(gh, repo, numero, (cuerpo) => String(cuerpo ?? '').includes(marcaE)))
    return nada(`#${numero} ya tiene el aviso de esta espera`)
  const cuerpo = textoEspera(e, { rama })
  if (simular) { log(`(simulado) comentaría en #${numero}:\n${cuerpo}`); return { accion: 'simulado', cuerpo } }
  await gh(`repos/${repo}/issues/${numero}/comments`, { method: 'POST', body: JSON.stringify({ body: cuerpo }) })
  log(`Avisé en #${numero} que la tarea quedó en espera.`)
  return { accion: 'comentado', numero, cuerpo }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) {
  // Sin argumento: el aviso «Lo que entendí» (fabrica-avance.yml). Con «espera»: el de fabrica-espera.yml.
  const orden = process.argv[2] ?? 'recepcion'
  if (!['recepcion', 'espera'].includes(orden)) { console.error('uso: avance.mjs [recepcion|espera]'); process.exit(2) }
  ;(orden === 'espera' ? avisarEspera : avisar)(process.env).catch((err) => { console.error(`ERROR: ${err.message}`); process.exit(1) })
}
