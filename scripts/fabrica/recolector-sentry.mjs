// Recolector de errores: Sentry → issues de GitHub (F5 · DF-018). Node 22 puro, `fetch` global, sin dependencias.
//
//   node scripts/fabrica/recolector-sentry.mjs
//
// Lo corre `.github/workflows/recolector.yml` cada 30 minutos. Pide a Sentry los errores SIN RESOLVER vistos
// en las últimas 24 h en los ambientes elegidos y abre un issue de GitHub por cada uno que todavía no tenga.
//
// Variables de entorno (ningún valor se imprime):
//   SENTRY_AUTH_TOKEN   token de Sentry con permiso `event:read`. Si falta → no hace nada y sale 0.
//   SENTRY_ORG          slug de la organización (p. ej. mi-organizacion), de la variable del repo vars.SENTRY_ORG.
//   SENTRY_PROJECT      slug del proyecto (p. ej. mi-proyecto) o su ID numérico (ver urlIssuesSentry), de vars.SENTRY_PROJECT.
//                       Sin alguna de las dos → error, salida 1 y ninguna llamada a una API.
//   GITHUB_TOKEN        token con `issues: write` (en Actions, github.token).
//   GITHUB_REPOSITORY   «dueño/repo».
//   RECOLECTOR_AMBIENTES  ambientes de Sentry separados por coma; por defecto plataformas.errores.ambientes de
//                       factory.config.json (nombres del hosting, docs/brain/ambientes.md). dev queda fuera: ahí se rompe a propósito.
//   RECOLECTOR_SIMULAR  «1» → lee todo y dice qué crearía, sin escribir nada en GitHub.
//
// Anti-duplicados: cada issue lleva en el cuerpo `<!-- huella: sentry:<id> -->`. Antes de crear se listan
// TODOS los issues con la etiqueta etiquetas.origen_sentry (abiertos y cerrados) y se descartan las huellas que ya
// están. Si no se puede leer esa lista, no se crea nada (mejor perder una corrida que duplicar).
//
// Salida JSON en stdout: { revisados, creados: [números], duplicados, omitidos_por_tope, errores: [textos] }.
// No pone la etiqueta `fabrica`: el disparo a la factory llega en F8.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { configFactory } from './config.mjs'

// Ambientes y etiqueta de origen salen de factory.config.json (AA11 · DF-031).
const CFG = configFactory()

// ── Topes anti-inundación (cambiarlos es riesgo alto: scripts/fabrica/**) ───────────────────────────
export const TOPE_POR_HORA = 5 //        issues nuevos en los últimos 60 min (cuenta los de esta corrida)
export const TOPE_POR_DIA = 15 //        issues nuevos en el día UTC
export const TOPE_CON_ABIERTOS = 3 //    si ya hay issues de este origen abiertos (en curso), esta corrida crea a lo más 3
export const AMBIENTES_POR_DEFECTO = CFG.plataformas.errores.ambientes
export const PERIODO = '24h' //          ventana de Sentry: errores vistos en las últimas 24 h
const MAX_PAGINAS_SENTRY = 5 //          × 100 issues por ambiente
const MAX_PAGINAS_GITHUB = 20 //         × 100 issues ya creados
const LARGO_TITULO = 180

export const ETIQUETA_ORIGEN = CFG.etiquetas.origen_sentry
// Etiquetas que el recolector se asegura de que existan (las de las plantillas también, así el formulario las aplica).
export const ETIQUETAS = [
  { name: 'error', color: 'B91C1C', description: 'Algo de la app no funciona' },
  { name: ETIQUETA_ORIGEN, color: '075899', description: 'Issue creado solo desde Sentry por el recolector' },
  { name: 'pedido', color: 'F5A213', description: 'Algo nuevo que se necesita' },
  { name: 'mejora', color: '15803D', description: 'Algo que ya existe y conviene cambiar' },
]

const SENTRY_API = 'https://sentry.io/api/0'
const GITHUB_API = 'https://api.github.com'
const SLUG = /^[\w.-]+$/
const REPO = /^[\w.-]+\/[\w.-]+$/

// ── Huella ──────────────────────────────────────────────────────────────────────────────────────────
export const huella = (idSentry) => `sentry:${idSentry}`
export const marcaHuella = (idSentry) => `<!-- huella: ${huella(idSentry)} -->`
const RE_HUELLA = /<!-- huella: (sentry:\d+) -->/g

/** Huellas presentes en el cuerpo de un issue de GitHub. */
export function huellasDe(cuerpo) {
  return [...String(cuerpo || '').matchAll(RE_HUELLA)].map((m) => m[1])
}

// ── Limpieza de datos personales y de texto que viene de afuera ──────────────────────────────────────
// Orden: email → RUT → teléfono (el RUT es una cifra larga y el teléfono no debe comérselo).
const RE_EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
const RE_RUT = /\b\d{1,2}(?:\.\d{3}){2}-[\dkK]\b|\b\d{7,8}-[\dkK]\b/g
// Celular chileno (9 dígitos, con o sin 56 delante) o cualquier número internacional con «+».
const RE_TELEFONO = /\+\d{1,3}[\s-]?\d(?:[\s-]?\d){6,12}|\b(?:56[\s-]?)?9[\s-]?\d{4}[\s-]?\d{4}\b/g

/** Reemplaza RUT, emails y teléfonos por [rut], [email] y [telefono]. */
export function limpiarDatosPersonales(texto) {
  return String(texto ?? '')
    .replace(RE_EMAIL, '[email]')
    .replace(RE_RUT, '[rut]')
    .replace(RE_TELEFONO, '[telefono]')
}

/**
 * Texto de Sentry listo para GitHub: sin datos personales, sin parámetros de URL (`?a=b` puede traer datos),
 * sin HTML (un `<!-- huella -->` falso o una etiqueta), sin menciones `@usuario` y en una sola línea.
 */
export function textoSeguro(texto, largo = 300) {
  let t = String(texto ?? '').replace(/\?[^\s?]*=[^\s]*/g, '?…') // solo «?clave=valor», no un «?» de una frase
  t = limpiarDatosPersonales(t)
    .replace(/[<>]/g, (c) => (c === '<' ? '‹' : '›'))
    .replace(/(^|[^\w])@(?=\w)/g, '$1@​') // «@usuario» avisaría a alguien; «app@1.2» no es mención
    .replace(/[`\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
  return t.length > largo ? `${t.slice(0, largo - 1)}…` : t
}

export function tituloIssue(issueSentry) {
  return `[error] ${textoSeguro(issueSentry.title || issueSentry.metadata?.title || 'Error sin título', LARGO_TITULO)}`
}

// ── Sentry ──────────────────────────────────────────────────────────────────────────────────────────
/**
 * URL de la lista de issues de un ambiente. Con slug usa el endpoint del proyecto (acepta slugs; Sentry lo marca
 * «deprecated» a favor del de organización). Con ID numérico usa el de organización (`project=<id>`).
 */
export function urlIssuesSentry({ org, proyecto, ambiente }) {
  const p = new URLSearchParams({ statsPeriod: PERIODO, limit: '100', sort: 'freq' })
  if (/^\d+$/.test(proyecto)) {
    p.set('project', proyecto)
    p.set('environment', ambiente)
    p.set('query', 'is:unresolved')
    return `${SENTRY_API}/organizations/${org}/issues/?${p}`
  }
  p.set('query', `is:unresolved environment:${ambiente}`)
  return `${SENTRY_API}/projects/${org}/${proyecto}/issues/?${p}`
}

/** Siguiente página según la cabecera Link de Sentry (`rel="next"; results="true"`), o null. */
export function siguienteSentry(link) {
  for (const parte of String(link || '').split(',')) {
    const m = parte.match(/<([^>]+)>\s*;\s*rel="next"\s*;\s*results="(true|false)"/)
    if (m) return m[2] === 'true' ? m[1] : null
  }
  return null
}

/** Siguiente página según la cabecera Link de GitHub (`rel="next"`), o null. */
export function siguienteGithub(link) {
  for (const parte of String(link || '').split(',')) {
    const m = parte.match(/<([^>]+)>\s*;\s*rel="next"/)
    if (m) return m[1]
  }
  return null
}

const errorHttp = async (servicio, r) => {
  const e = new Error(`${servicio} respondió ${r.status}`)
  e.status = r.status
  return e
}

async function pedirJson(fetchFn, url, opciones, servicio) {
  const r = await fetchFn(url, opciones)
  if (!r.ok) throw await errorHttp(servicio, r)
  return { datos: await r.json(), link: r.headers?.get?.('link') || '' }
}

/** Issues de Sentry de un ambiente (todas las páginas, con tope). */
export async function issuesDeSentry({ fetchFn, token, org, proyecto, ambiente }) {
  const cabeceras = { Authorization: `Bearer ${token}`, Accept: 'application/json' }
  const todos = []
  let url = urlIssuesSentry({ org, proyecto, ambiente })
  for (let pagina = 0; url && pagina < MAX_PAGINAS_SENTRY; pagina++) {
    const { datos, link } = await pedirJson(fetchFn, url, { headers: cabeceras }, 'Sentry')
    if (!Array.isArray(datos)) throw new Error('Sentry devolvió algo que no es una lista')
    todos.push(...datos)
    url = siguienteSentry(link)
  }
  return todos
}

/** Detalle de un issue (para la release: la lista no la trae). Si falla, null: la release es opcional. */
export async function releaseDeSentry({ fetchFn, token, org, id }) {
  try {
    const { datos } = await pedirJson(fetchFn, `${SENTRY_API}/organizations/${org}/issues/${id}/`,
      { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } }, 'Sentry')
    return datos?.lastRelease?.version || datos?.firstRelease?.version || null
  } catch {
    return null
  }
}

/** Junta los issues de varios ambientes: un mismo issue de Sentry puede verse en qa y en production. */
export function juntarPorIssue(porAmbiente) {
  const mapa = new Map()
  for (const { ambiente, issues } of porAmbiente) {
    for (const i of issues) {
      const id = String(i?.id ?? '')
      if (!/^\d+$/.test(id)) continue
      const previo = mapa.get(id) || { issue: i, ambientes: [] }
      previo.ambientes.push({ nombre: ambiente, veces: Number(i.count) || 0, personas: Number(i.userCount) || 0 })
      if (i.firstSeen && (!previo.issue.firstSeen || i.firstSeen < previo.issue.firstSeen)) previo.issue = { ...previo.issue, firstSeen: i.firstSeen }
      if (i.lastSeen && (!previo.issue.lastSeen || i.lastSeen > previo.issue.lastSeen)) previo.issue = { ...previo.issue, lastSeen: i.lastSeen }
      mapa.set(id, previo)
    }
  }
  const total = (c) => c.ambientes.reduce((s, a) => s + a.veces, 0)
  // Primero los que más se repiten; a igual cantidad, el más reciente.
  return [...mapa.entries()]
    .map(([id, c]) => ({ id, ...c }))
    .sort((a, b) => total(b) - total(a) || String(b.issue.lastSeen || '').localeCompare(String(a.issue.lastSeen || '')))
}

// ── Cuerpo del issue (español simple, sin payload ni datos de usuario) ───────────────────────────────
const fecha = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? 'sin dato' : `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

export function enlaceSentry(issue, org, id) {
  const p = String(issue.permalink || '')
  try {
    const u = new URL(p)
    if (u.protocol === 'https:' && (u.hostname === 'sentry.io' || u.hostname.endsWith('.sentry.io'))) return `${u.origin}${u.pathname}`
  } catch { /* se arma abajo */ }
  return `https://${org}.sentry.io/issues/${id}/`
}

export function cuerpoIssue({ id, issue, ambientes }, { org, release }) {
  const lineasAmbiente = ambientes
    .map((a) => `- **${textoSeguro(a.nombre, 40)}**: ${a.veces} ${a.veces === 1 ? 'vez' : 'veces'} en las últimas 24 h` +
      (a.personas ? ` · ${a.personas} ${a.personas === 1 ? 'persona afectada' : 'personas afectadas'}` : ''))
    .join('\n')
  return [
    marcaHuella(id),
    '**La app tuvo un error y lo detectó Sentry.** Este issue lo creó solo el recolector (DF-018).',
    '',
    '**Dónde y cuántas veces**',
    lineasAmbiente,
    '',
    `- **Primera vez:** ${fecha(issue.firstSeen)}`,
    `- **Última vez:** ${fecha(issue.lastSeen)}`,
    `- **Parte de la app (culpable):** ${textoSeguro(issue.culprit || 'sin dato', 200)}`,
    `- **Versión publicada (release):** ${release ? textoSeguro(release, 80) : 'sin dato'}`,
    `- **Código en Sentry:** ${textoSeguro(issue.shortId || id, 60)} · nivel ${textoSeguro(issue.level || 'error', 20)}`,
    `- **Detalle técnico:** ${enlaceSentry(issue, org, id)}`,
    '',
    '<sub>Sin datos de las personas ni del evento: el detalle técnico queda en Sentry. Si se cierra este issue y el',
    'error vuelve, no se abre otro (misma huella): se reabre a mano o se resuelve en Sentry.</sub>',
  ].join('\n')
}

// ── GitHub ──────────────────────────────────────────────────────────────────────────────────────────
const cabecerasGithub = (token) => ({
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'fabrica-recolector-sentry',
})

/** Todos los issues con `origen:sentry` (abiertos y cerrados): huellas, abiertos, creados hoy y en la última hora. */
export async function existentesEnGithub({ fetchFn, token, repo, ahora }) {
  const p = new URLSearchParams({ labels: ETIQUETA_ORIGEN, state: 'all', per_page: '100' })
  let url = `${GITHUB_API}/repos/${repo}/issues?${p}`
  const huellas = new Set()
  let abiertos = 0
  let hoy = 0
  let ultimaHora = 0
  const inicioDia = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate())).getTime()
  const haceUnaHora = ahora.getTime() - 60 * 60 * 1000
  for (let pagina = 0; url; pagina++) {
    if (pagina >= MAX_PAGINAS_GITHUB) throw new Error(`demasiados issues ${ETIQUETA_ORIGEN} para revisar las huellas`)
    const { datos, link } = await pedirJson(fetchFn, url, { headers: cabecerasGithub(token) }, 'GitHub')
    if (!Array.isArray(datos)) throw new Error('GitHub devolvió algo que no es una lista')
    for (const i of datos) {
      if (i.pull_request) continue
      for (const h of huellasDe(i.body)) huellas.add(h)
      if (i.state === 'open') abiertos++
      const creado = new Date(i.created_at).getTime()
      if (creado >= inicioDia) hoy++
      if (creado >= haceUnaHora) ultimaHora++
    }
    url = siguienteGithub(link)
  }
  return { huellas, abiertos, hoy, ultimaHora }
}

/** Cuántos issues puede crear esta corrida. */
export function cupo({ abiertos, hoy, ultimaHora }) {
  const porCorrida = abiertos > 0 ? TOPE_CON_ABIERTOS : TOPE_POR_HORA
  return Math.max(0, Math.min(porCorrida, TOPE_POR_HORA - ultimaHora, TOPE_POR_DIA - hoy))
}

export async function asegurarEtiquetas({ fetchFn, token, repo }) {
  for (const e of ETIQUETAS) {
    const r = await fetchFn(`${GITHUB_API}/repos/${repo}/labels/${encodeURIComponent(e.name)}`, { headers: cabecerasGithub(token) })
    if (r.ok) continue
    if (r.status !== 404) throw await errorHttp('GitHub (etiquetas)', r)
    const c = await fetchFn(`${GITHUB_API}/repos/${repo}/labels`, {
      method: 'POST', headers: { ...cabecerasGithub(token), 'Content-Type': 'application/json' }, body: JSON.stringify(e),
    })
    if (!c.ok && c.status !== 422) throw await errorHttp('GitHub (crear etiqueta)', c) // 422 = ya existe (carrera)
  }
}

export async function crearIssue({ fetchFn, token, repo, titulo, cuerpo }) {
  const { datos } = await pedirJson(fetchFn, `${GITHUB_API}/repos/${repo}/issues`, {
    method: 'POST',
    headers: { ...cabecerasGithub(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: titulo, body: cuerpo, labels: ['error', ETIQUETA_ORIGEN] }),
  }, 'GitHub (crear issue)')
  return datos.number
}

// ── Principal ───────────────────────────────────────────────────────────────────────────────────────
export function leerAmbientes(valor) {
  const lista = String(valor || '').split(',').map((s) => s.trim()).filter(Boolean)
  return lista.length ? lista : [...AMBIENTES_POR_DEFECTO]
}

const mensaje = (e) => String(e?.message || e).split('\n')[0].slice(0, 200)

/**
 * Corre una vez. `fetchFn`, `env` y `ahora` se inyectan en las pruebas. Nunca lanza: los problemas van en `errores`.
 * Devuelve { revisados, creados, duplicados, omitidos_por_tope, errores, aviso?, simulados? }.
 */
export async function principal({ fetchFn = globalThis.fetch, env = process.env, ahora = new Date() } = {}) {
  const res = { revisados: 0, creados: [], duplicados: 0, omitidos_por_tope: 0, errores: [] }
  if (!env.SENTRY_AUTH_TOKEN) return { ...res, aviso: 'sin token: no se hace nada' }

  const org = String(env.SENTRY_ORG || '').trim()
  const proyecto = String(env.SENTRY_PROJECT || '').trim()
  const repo = String(env.GITHUB_REPOSITORY || '').trim()
  const ambientes = leerAmbientes(env.RECOLECTOR_AMBIENTES)
  const simular = env.RECOLECTOR_SIMULAR === '1' || env.RECOLECTOR_SIMULAR === 'true'
  if (!SLUG.test(org) || !SLUG.test(proyecto)) res.errores.push('SENTRY_ORG o SENTRY_PROJECT vacío o con caracteres no válidos')
  if (!REPO.test(repo)) res.errores.push('GITHUB_REPOSITORY vacío o no tiene la forma dueño/repo')
  if (!env.GITHUB_TOKEN) res.errores.push('falta GITHUB_TOKEN')
  const malos = ambientes.filter((a) => !SLUG.test(a))
  if (malos.length) res.errores.push(`ambientes no válidos: ${malos.map((a) => textoSeguro(a, 30)).join(', ')}`)
  if (res.errores.length) return res

  // 1. Sentry, ambiente por ambiente: si uno falla, los otros siguen.
  const porAmbiente = []
  for (const ambiente of ambientes) {
    try {
      porAmbiente.push({ ambiente, issues: await issuesDeSentry({ fetchFn, token: env.SENTRY_AUTH_TOKEN, org, proyecto, ambiente }) })
    } catch (e) {
      res.errores.push(`Sentry (${ambiente}): ${mensaje(e)}`)
    }
  }
  const candidatos = juntarPorIssue(porAmbiente)
  res.revisados = candidatos.length
  if (!candidatos.length) return res

  // 2. Lo que ya existe en GitHub. Sin esta lista no se crea nada (evita duplicar).
  let existentes
  try {
    existentes = await existentesEnGithub({ fetchFn, token: env.GITHUB_TOKEN, repo, ahora })
  } catch (e) {
    res.errores.push(`GitHub (leer issues existentes): ${mensaje(e)}`)
    return res
  }
  const nuevos = candidatos.filter((c) => !existentes.huellas.has(huella(c.id)))
  res.duplicados = candidatos.length - nuevos.length
  const n = cupo(existentes)
  const aCrear = nuevos.slice(0, n)
  res.omitidos_por_tope = nuevos.length - aCrear.length
  if (!aCrear.length) return res

  if (simular) {
    res.simulados = aCrear.map((c) => ({ huella: huella(c.id), titulo: tituloIssue(c.issue) }))
    return res
  }

  // 3. Etiquetas y creación, uno por uno.
  try {
    await asegurarEtiquetas({ fetchFn, token: env.GITHUB_TOKEN, repo })
  } catch (e) {
    res.errores.push(`GitHub (etiquetas): ${mensaje(e)}`)
    res.omitidos_por_tope = nuevos.length
    return res
  }
  for (const c of aCrear) {
    try {
      const release = await releaseDeSentry({ fetchFn, token: env.SENTRY_AUTH_TOKEN, org, id: c.id })
      const numero = await crearIssue({
        fetchFn, token: env.GITHUB_TOKEN, repo, titulo: tituloIssue(c.issue), cuerpo: cuerpoIssue(c, { org, release }),
      })
      res.creados.push(numero)
    } catch (e) {
      res.errores.push(`GitHub (crear issue de ${huella(c.id)}): ${mensaje(e)}`)
    }
  }
  return res
}

/** Código de salida: 1 si hubo algún error (la corrida queda en rojo en Actions y se ve), 0 si no. */
export const codigoSalida = (res) => (res.errores.length ? 1 : 0)

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const res = await principal().catch((e) => ({
    revisados: 0, creados: [], duplicados: 0, omitidos_por_tope: 0, errores: [`inesperado: ${mensaje(e)}`],
  }))
  if (res.aviso) console.error(`::notice::${res.aviso}`)
  for (const e of res.errores) console.error(`::warning::${e}`)
  console.log(JSON.stringify(res, null, 2))
  process.exitCode = codigoSalida(res)
}
