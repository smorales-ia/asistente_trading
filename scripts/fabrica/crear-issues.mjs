// Crea los issues que pidió el bibliotecario (AA7 · DF-026). Node puro, `fetch` global, sin dependencias.
//
//   node scripts/fabrica/crear-issues.mjs
//
// Lo corre SOLO `.github/workflows/fabrica-issues.yml` (por horario y con «Run workflow»): escribe en GitHub,
// así que una sesión no puede correrlo por su nombre (guardia, DF-024). La lógica (qué crear, topes, textos)
// está en `issues-pedidos.mjs`, que solo lee; aquí van las llamadas a la API. `separarEnHijos` (AD7 · DF-040) la
// usa además `avance.mjs` en `.github/workflows/fabrica-avance.yml`: un issue hijo por punto de un documento.
//
// Variables de entorno (ningún valor se imprime):
//   REGISTRO            ruta al libro mayor de `dev` (el workflow lo saca de dev; el script, de main).
//   GITHUB_TOKEN        el token del workflow (`issues: write`): lo que crea no dispara otros workflows, y el
//                       disparo de la factory y `issue.mjs` rechazan una etiqueta puesta por un bot.
//   GITHUB_REPOSITORY   «dueño/repo».
//   CREAR_SIMULAR       «1» → lee todo y dice qué crearía, sin escribir nada.
//
// Pasos: (1) lista TODOS los issues `origen:bibliotecario` (abiertos y cerrados); si no puede, no crea nada;
// (2) crea los pedidos cuya huella no está, con tope diario; (3) en el PR abierto «Aprendizajes · reglas»
// (rama repo.ramas_bibliotecario.reglas) deja o actualiza un comentario «Dudas para <responsable>» con los
// issues que esperan su clic. Nunca pone la etiqueta de disparo. Rama, etiqueta y responsable salen de
// factory.config.json (AA11 · DF-031).
// Salida JSON: { pedidos, creados, duplicados, omitidos_por_tope, invalidos, esperando_clic, dudas, errores, llave }.
//
// Llave de tanda (DF-107) · `issuesDeLlave`: si la rama de integración tiene una llave vigente que abre el «arranque
// sin etiqueta», crea el issue de la tanda que toca (texto del documento de requisitos que nombra la llave, con la
// huella `<!-- llave:<id>:<tanda> -->` y la etiqueta de disparo). Uno por corrida y la tanda siguiente solo cuando la
// anterior ya entró a la rama de integración **sin reparaciones pendientes** (FA-187: ningún bloque PARCIAL o bloqueado
// sin rehacer ni anotar en su estado.json). Es la única vez que este script pone la etiqueta de disparo: la persona
// en medio fue el merge de la llave. La llave, el documento y el estado de cada tanda se leen por la API en esa rama.
import fs from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { ARCHIVO_LLAVE, huellasDe as huellasDeLlave, juzgarTexto } from '../../.claude/hooks/llave.mjs'
import { enlacesDelCuerpo } from './adjuntos.mjs'
import { configFactory } from './config.mjs'
import { reparacionesPendientes } from './estado.mjs'
import { BOT_DE_ACTIONS, issueDeTanda } from './llave.mjs'
import {
  ETIQUETA_FABRICA, ETIQUETA_HIJO, ETIQUETA_ORIGEN, ETIQUETAS, ETIQUETAS_HIJO, cuerpoHijo, cuerpoIssue,
  esperandoClic, etiquetasHijo, etiquetasIssue, leerPedidos, marcoCuidado, parteDocumento, pedidosEncontrados, pideSeparar, planificar,
  planificarHijos, textoPunto, tituloHijo, tituloIssue,
} from './issues-pedidos.mjs'

const API = 'https://api.github.com'
const REPO = /^[\w.-]+\/[\w.-]+$/
const MAX_PAGINAS = 20
const CFG = configFactory()
const RESPONSABLE = CFG.proyecto.responsable
export const RAMA_REGLAS = CFG.repo.ramas_bibliotecario.reglas
export const MARCA_DUDAS = '<!-- fabrica-issues-dudas -->'

const cabeceras = (token, conCuerpo = false) => ({
  Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'vproperty-fabrica-issues', ...(conCuerpo ? { 'Content-Type': 'application/json' } : {}),
})

function siguiente(link) {
  for (const parte of String(link || '').split(',')) {
    const m = parte.match(/<([^>]+)>\s*;\s*rel="next"/)
    if (m) return m[1]
  }
  return null
}

/** Cliente mínimo de la API de GitHub: `pedir` (una llamada) y `todas` (todas las páginas). Lo reusa parte-diario.mjs. */
export function crearGh(fetchFn, token) {
  const pedir = async (ruta, { metodo = 'GET', cuerpo } = {}) => {
    const url = ruta.startsWith('http') ? ruta : `${API}/${ruta}`
    const r = await fetchFn(url, { method: metodo, headers: cabeceras(token, !!cuerpo), ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}) })
    if (!r.ok) { const e = new Error(`GitHub ${metodo} ${ruta.replace(API, '').split('?')[0]} respondió ${r.status}`); e.status = r.status; throw e }
    return { datos: r.status === 204 ? null : await r.json(), link: r.headers?.get?.('link') || '' }
  }
  const todas = async (ruta) => {
    const out = []
    let url = ruta
    for (let p = 0; url; p++) {
      if (p >= MAX_PAGINAS) throw new Error(`demasiadas páginas en ${ruta.split('?')[0]}`)
      const { datos, link } = await pedir(url)
      if (!Array.isArray(datos)) throw new Error('GitHub devolvió algo que no es una lista')
      out.push(...datos)
      url = siguiente(link)
    }
    return out
  }
  return { pedir, todas }
}

async function asegurarEtiquetas(gh, repo, etiquetas = ETIQUETAS) {
  for (const e of etiquetas) {
    try { await gh.pedir(`repos/${repo}/labels/${encodeURIComponent(e.name)}`); continue } catch (err) { if (err.status !== 404) throw err }
    try { await gh.pedir(`repos/${repo}/labels`, { metodo: 'POST', cuerpo: e }) } catch (err) { if (err.status !== 422) throw err } // 422 = ya existe
  }
}

/** Texto del comentario «Dudas para <responsable>» en el PR de reglas. */
export function textoDudas(espera) {
  const l = [MARCA_DUDAS, `**Dudas para ${RESPONSABLE} · issues que esperan tu clic** (los pidió el bibliotecario; AA7)`, '']
  if (!espera.length) l.push(`Nada esperando: no hay issues del bibliotecario abiertos sin la etiqueta \`${ETIQUETA_FABRICA}\`.`)
  else {
    l.push(`Si quieres que la factory construya uno, ponle la etiqueta \`${ETIQUETA_FABRICA}\`. Si no, ciérralo como «not planned».`, '')
    for (const e of espera) l.push(`- #${e.numero} · ${e.titulo}`)
  }
  l.push('', '<sub>Lo actualiza `fabrica-issues.yml` en cada corrida.</sub>')
  return l.join('\n')
}

/** Deja o actualiza el comentario de dudas en el PR abierto de la rama de reglas. { pr, accion } o null si no hay PR. */
async function actualizarDudas(gh, repo, espera) {
  const dueno = repo.split('/')[0]
  const { datos: prs } = await gh.pedir(`repos/${repo}/pulls?state=open&head=${encodeURIComponent(`${dueno}:${RAMA_REGLAS}`)}&per_page=10`)
  const pr = (Array.isArray(prs) ? prs : []).find((p) => p?.head?.ref === RAMA_REGLAS)
  if (!pr) return null
  const comentarios = await gh.todas(`repos/${repo}/issues/${pr.number}/comments?per_page=100`)
  const previo = comentarios.find((c) => c?.user?.login === 'github-actions[bot]' && String(c.body ?? '').startsWith(MARCA_DUDAS))
  const body = textoDudas(espera)
  if (previo?.body === body) return { pr: pr.number, accion: 'sin cambios' }
  if (previo) await gh.pedir(`repos/${repo}/issues/comments/${previo.id}`, { metodo: 'PATCH', cuerpo: { body } })
  else await gh.pedir(`repos/${repo}/issues/${pr.number}/comments`, { metodo: 'POST', cuerpo: { body } })
  return { pr: pr.number, accion: previo ? 'actualizado' : 'creado' }
}

const mensaje = (e) => String(e?.message || e).split('\n')[0].slice(0, 200)

/** Corre una vez. Nunca lanza: los problemas van en `errores`. `fetchFn`, `env`, `ahora` y `leer` se inyectan en las pruebas. */
export async function principal({ fetchFn = globalThis.fetch, env = process.env, ahora = new Date(), leer = (r) => fs.readFileSync(r, 'utf8') } = {}) {
  const res = { pedidos: 0, creados: [], duplicados: 0, omitidos_por_tope: 0, invalidos: [], esperando_clic: [], dudas: null, errores: [] }
  const repo = String(env.GITHUB_REPOSITORY || '').trim()
  const simular = env.CREAR_SIMULAR === '1' || env.CREAR_SIMULAR === 'true'
  if (!REPO.test(repo)) res.errores.push('GITHUB_REPOSITORY vacío o no tiene la forma dueño/repo')
  if (!env.GITHUB_TOKEN) res.errores.push('falta GITHUB_TOKEN')
  if (!env.REGISTRO) res.errores.push('falta REGISTRO (la ruta al libro mayor)')
  if (res.errores.length) return res
  let registro = null
  try { registro = JSON.parse(String(leer(env.REGISTRO)).replace(/^﻿/, '')) } catch (e) {
    // Un proyecto nuevo todavía no tiene libro mayor (issue #10 de la fábrica): sin libro no hay pedidos. Es
    // «nada que crear», no un error. Un libro que está pero no se lee (JSON roto, permisos) sí lo es.
    if (e?.code === 'ENOENT') { res.sin_libro = true; return res }
    res.errores.push(`no pude leer el libro mayor (${mensaje(e)})`)
    return res
  }

  const { validos, invalidos } = leerPedidos(registro)
  res.pedidos = validos.length
  res.invalidos = invalidos
  const gh = crearGh(fetchFn, env.GITHUB_TOKEN)

  // 1. Lo que ya existe. Sin esta lista no se crea nada (mejor perder una corrida que duplicar).
  let existentes
  try {
    existentes = await gh.todas(`repos/${repo}/issues?${new URLSearchParams({ labels: ETIQUETA_ORIGEN, state: 'all', per_page: '100' })}`)
  } catch (e) { res.errores.push(`GitHub (leer issues existentes): ${mensaje(e)}`); return res }

  // 2. Crear lo nuevo, con tope.
  const plan = planificar({ pedidos: validos, existentes, ahora })
  res.duplicados = plan.duplicados
  res.omitidos_por_tope = plan.omitidos_por_tope
  if (simular) res.simulados = plan.aCrear.map((p) => ({ clave: p.clave, titulo: tituloIssue(p), etiquetas: etiquetasIssue(p) }))
  else if (plan.aCrear.length) {
    try { await asegurarEtiquetas(gh, repo) } catch (e) {
      res.errores.push(`GitHub (etiquetas): ${mensaje(e)}`)
      res.omitidos_por_tope += plan.aCrear.length
      plan.aCrear = []
    }
    for (const p of plan.aCrear) {
      try {
        const { datos } = await gh.pedir(`repos/${repo}/issues`, { metodo: 'POST', cuerpo: { title: tituloIssue(p), body: cuerpoIssue(p), labels: etiquetasIssue(p) } })
        res.creados.push(datos.number)
        existentes.push(datos)
      } catch (e) { res.errores.push(`GitHub (crear el issue de ${p.clave}): ${mensaje(e)}`) }
    }
  }

  // 3. «Dudas para <responsable>» en el PR de reglas (si hay uno abierto).
  res.esperando_clic = esperandoClic(existentes)
  if (!simular) {
    try { res.dudas = await actualizarDudas(gh, repo, res.esperando_clic) } catch (e) { res.errores.push(`GitHub (dudas en el PR de reglas): ${mensaje(e)}`) }
  }
  return res
}

// ── Llave de tanda: el issue de la tanda que toca (DF-107) ─────────────────────────────────────────
const INTEGRACION = CFG.repo.rama_integracion
const ETIQUETA_DISPARO = { name: ETIQUETA_FABRICA, color: '075899', description: 'Pedido que construye la Software Factory' }

/** Texto de un archivo de la rama de integración, por la API (null si no existe ahí). */
async function archivoEnIntegracion(gh, repo, ruta) {
  try {
    const { datos } = await gh.pedir(`repos/${repo}/contents/${ruta.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(INTEGRACION)}`)
    if (typeof datos?.content !== 'string') throw new Error(`GitHub no devolvió el contenido de ${ruta}`)
    return Buffer.from(datos.content, 'base64').toString('utf8')
  } catch (e) { if (e.status === 404) return null; throw e }
}

/**
 * Crea, si corresponde, el issue de la tanda que toca de la llave que está en la rama de integración. Nunca lanza.
 * → { estado: 'sin-llave'|'invalida'|'vencida'|'vigente', id, creado, simulado, espera, agotada, tandas, errores }.
 * `espera` = la tanda que todavía no entra (su issue ya existe); `agotada` = todas entraron (falta borrar la llave).
 */
export async function issuesDeLlave({ fetchFn = globalThis.fetch, env = process.env, ahora = new Date() } = {}) {
  const res = { estado: 'sin-llave', id: null, creado: null, simulado: null, espera: null, agotada: false, tandas: [], errores: [] }
  const repo = String(env.GITHUB_REPOSITORY || '').trim()
  const simular = env.CREAR_SIMULAR === '1' || env.CREAR_SIMULAR === 'true'
  if (!REPO.test(repo) || !env.GITHUB_TOKEN) return res // principal() ya lo dice
  const gh = crearGh(fetchFn, env.GITHUB_TOKEN)
  try {
    const texto = await archivoEnIntegracion(gh, repo, ARCHIVO_LLAVE)
    if (texto === null) return res
    const r = juzgarTexto(texto, { hoy: ahora.toISOString().slice(0, 10) })
    res.estado = r.estado
    res.id = r.llave?.id ?? null
    if (r.estado !== 'vigente') { res.errores.push(`llave de tanda: ${r.motivo}`); return res }
    const llave = r.llave
    if (!llave.abre.includes('arranque-sin-etiqueta')) return res

    // Lo que ya existe. Sin esta lista no se crea nada (mejor perder una corrida que duplicar una tanda).
    const todos = await gh.todas(`repos/${repo}/issues?${new URLSearchParams({ labels: ETIQUETA_FABRICA, state: 'all', per_page: '100' })}`)
    const suyos = todos.filter((i) => i && !i.pull_request && i.user?.login === BOT_DE_ACTIONS)
      .map((i) => ({ numero: i.number, marcas: huellasDeLlave(i.body).filter((m) => m.id === llave.id) }))
      .filter((i) => i.marcas.length === 1)

    for (const t of llave.tandas) {
      const issues = suyos.filter((i) => i.marcas[0].letra === t.letra).sort((a, b) => a.numero - b.numero)
      if (!issues.length) {
        const documento = await archivoEnIntegracion(gh, repo, llave.requisitos)
        const nuevo = documento === null ? null : issueDeTanda(llave, t.letra, documento)
        if (!nuevo) { res.errores.push(`llave de tanda: ${llave.requisitos} no trae el texto del issue de la tanda ${t.letra}`); return res }
        if (simular) { res.simulado = { tanda: t.letra, titulo: nuevo.title }; res.tandas.push({ letra: t.letra, issue: null, entro: false }); return res }
        await asegurarEtiquetas(gh, repo, [ETIQUETA_DISPARO])
        const { datos } = await gh.pedir(`repos/${repo}/issues`, { metodo: 'POST', cuerpo: { ...nuevo, labels: [ETIQUETA_FABRICA] } })
        res.creado = { tanda: t.letra, numero: datos.number }
        res.tandas.push({ letra: t.letra, issue: datos.number, entro: false })
        return res
      }
      // Ya tiene issue: ¿su tarea entró a la rama de integración? (estado.json ahí, en etapa cerrada)
      let entro = false
      let pendientes = []
      for (const i of issues) {
        const estado = await archivoEnIntegracion(gh, repo, `.fabrica/tareas/${i.numero}/estado.json`)
        let e = null
        try { e = estado === null ? null : JSON.parse(estado.replace(/^﻿/, '')) } catch { /* ilegible: no entró */ }
        if (e?.etapa === 'cerrada') { entro = true; pendientes = reparacionesPendientes(e); break }
      }
      res.tandas.push({ letra: t.letra, issue: issues[0].numero, entro })
      if (!entro) { res.espera = { tanda: t.letra, numero: issues[0].numero }; return res }
      // FA-187: la tanda siguiente no parte mientras esta tenga algo sin reparar (se rehace o se anota en su estado.json).
      if (pendientes.length) { res.espera = { tanda: t.letra, numero: issues[0].numero, reparacion: pendientes.map((x) => x.k) }; return res }
    }
    res.agotada = true
  } catch (e) { res.errores.push(`llave de tanda: ${mensaje(e)}`) }
  return res
}

/** Línea del resumen del run sobre la llave (vacía si no hay llave). */
export function resumenLlave(ll) {
  if (!ll || ll.estado === 'sin-llave') return []
  const l = ['', '## Llave de tanda', '']
  if (ll.estado !== 'vigente') l.push(`- ⚠️ La llave «${ll.id ?? '?'}» está ${ll.estado}: no se crea nada. Hay que borrarla (${ARCHIVO_LLAVE}).`)
  else if (ll.creado) l.push(`- Llave «${ll.id}»: creé el issue #${ll.creado.numero} de la tanda ${ll.creado.tanda}. El Reanudador la empieza en su próxima vuelta.`)
  else if (ll.simulado) l.push(`- (simulado) Llave «${ll.id}»: crearía el issue de la tanda ${ll.simulado.tanda} · ${ll.simulado.titulo}`)
  else if (ll.espera?.reparacion) l.push(`- Llave «${ll.id}»: la tanda ${ll.espera.tanda} (issue #${ll.espera.numero}) entró, pero le falta reparar los bloques ${ll.espera.reparacion.join(', ')} (FA-187); la siguiente espera.`)
  else if (ll.espera) l.push(`- Llave «${ll.id}»: la tanda ${ll.espera.tanda} (issue #${ll.espera.numero}) todavía no entra a ${INTEGRACION}; la siguiente espera.`)
  else if (ll.agotada) l.push(`- ⚠️ Llave «${ll.id}»: todas sus tandas entraron y la llave sigue ahí. Hay que borrarla (${ARCHIVO_LLAVE}).`)
  for (const e of ll.errores ?? []) l.push(`- ❌ ${e}`)
  return l
}

/**
 * Un documento con varios pedidos → un issue hijo por punto (AD7 · DF-040). Lo llama `avance.mjs` (workflow
 * `fabrica-avance.yml`) cuando la recepción de la tarea #padre se frenó para separar. Solo actúa si las TRES cosas
 * calzan: el cuerpo del issue padre dice «Son varias cosas: sepáralas» (lo eligió el responsable, no el documento),
 * la línea BLOQUEADO de la recepción es la de separar y hay 2 o más pedidos en «## Pedidos que encontré».
 * Sin duplicar: la huella `hijo:<padre>/<k>` se busca en TODOS los issues con la etiqueta de hijos (abiertos y
 * cerrados); si esa lista no se puede leer, no crea nada. Nunca pone la etiqueta de disparo.
 * Devuelve null si no corresponde separar, o { hijos: [{ k, numero, titulo, nuevo }], sobran, simulados?, errores }.
 */
export async function separarEnHijos({ fetchFn = globalThis.fetch, token, repo, padre, recepcion, simular = false }) {
  if (!padre || padre.pull_request || parteDocumento(padre.body) !== 'separar') return null
  if (!pideSeparar(recepcion)) return null
  const { puntos, sobran } = pedidosEncontrados(recepcion)
  if (puntos.length < 2) return null
  if (!REPO.test(String(repo ?? ''))) throw new Error('repo vacío o sin la forma dueño/repo')
  const gh = crearGh(fetchFn, token)
  const n = Number(padre.number)
  // 1. Lo que ya existe. Sin esta lista no se crea nada (mejor un job en rojo que un issue repetido).
  const existentes = await gh.todas(`repos/${repo}/issues?${new URLSearchParams({ labels: ETIQUETA_HIJO, state: 'all', per_page: '100' })}`)
  const plan = planificarHijos({ padre: n, puntos, existentes })
  const texto = (k) => textoPunto(puntos.find((p) => p.k === k)?.texto)
  const res = { hijos: plan.ya.map((x) => ({ ...x, texto: texto(x.k), nuevo: false })), sobran, errores: [] }
  const datos = (p) => ({
    title: tituloHijo({ padre: n, ...p }),
    body: cuerpoHijo({ padre: n, k: p.k, total: puntos.length, texto: p.texto, enlaces: enlacesDelCuerpo(padre.body).enlaces, cuidado: marcoCuidado(padre.body) }),
    labels: etiquetasHijo(),
  })
  if (simular) { res.simulados = plan.aCrear.map((p) => ({ k: p.k, ...datos(p) })); return res }
  // 2. Crear lo que falta, en orden.
  if (plan.aCrear.length) await asegurarEtiquetas(gh, repo, ETIQUETAS_HIJO)
  for (const p of plan.aCrear) {
    try {
      const d = datos(p)
      const { datos: nuevo } = await gh.pedir(`repos/${repo}/issues`, { metodo: 'POST', cuerpo: d })
      res.hijos.push({ k: p.k, numero: nuevo.number, texto: texto(p.k), nuevo: true })
    } catch (e) { res.errores.push(`GitHub (crear el punto ${p.k} de #${n}): ${mensaje(e)}`) }
  }
  res.hijos.sort((a, b) => a.k - b.k)
  return res
}

/** Resumen en español para la página del run (GITHUB_STEP_SUMMARY); lo leerá también el parte diario (AA9). */
export function resumen(res) {
  const l = ['## Issues del bibliotecario', '']
  if (res.sin_libro) l.push('- Este proyecto todavía no tiene libro mayor (`.fabrica/aprendizajes/registro.json`): no hay pedidos que crear.')
  l.push(`- Pedidos en el libro mayor: ${res.pedidos} · creados ahora: ${res.creados.length ? res.creados.map((n) => `#${n}`).join(', ') : 'ninguno'}`,
    `- Ya existían: ${res.duplicados} · esperan al tope diario: ${res.omitidos_por_tope}`)
  if (res.simulados) l.push(`- (simulado) crearía: ${res.simulados.map((s) => s.titulo).join(' · ') || 'nada'}`)
  if (res.dudas) l.push(`- Comentario «Dudas para ${RESPONSABLE}» en el PR #${res.dudas.pr}: ${res.dudas.accion}`)
  l.push('', res.esperando_clic.length ? '**Esperan tu clic (etiqueta `fabrica`):**' : 'Nada espera tu clic.')
  for (const e of res.esperando_clic) l.push(`- #${e.numero} · ${e.titulo}`)
  for (const x of res.invalidos) l.push(`- ⚠️ pedido mal escrito «${x.clave}»: ${x.motivo}`)
  for (const x of res.errores) l.push(`- ❌ ${x}`)
  l.push(...resumenLlave(res.llave))
  return l.join('\n')
}

/** Código de salida: 1 si hubo algún error (la corrida queda en rojo y se ve), 0 si no. */
export const codigoSalida = (res) => (res.errores.length || res.llave?.errores?.length ? 1 : 0)

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const res = await principal().catch((e) => ({
    pedidos: 0, creados: [], duplicados: 0, omitidos_por_tope: 0, invalidos: [], esperando_clic: [], dudas: null, errores: [`inesperado: ${mensaje(e)}`],
  }))
  // La llave de tanda va aparte: un problema con los pedidos del bibliotecario no la detiene, ni al revés.
  res.llave = await issuesDeLlave().catch((e) => ({ estado: 'sin-llave', id: null, creado: null, errores: [`llave de tanda: inesperado: ${mensaje(e)}`] }))
  for (const e of res.llave.errores ?? []) console.error(`::warning::${e}`)
  for (const x of res.invalidos) console.error(`::warning::pedido mal escrito «${x.clave}»: ${x.motivo}`)
  for (const e of res.errores) console.error(`::warning::${e}`)
  if (process.env.GITHUB_STEP_SUMMARY) { try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${resumen(res)}\n`) } catch { /* sin resumen */ } }
  console.log(JSON.stringify(res, null, 2))
  process.exitCode = codigoSalida(res)
}
