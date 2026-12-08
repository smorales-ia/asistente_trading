#!/usr/bin/env node
// Disparo de la factory (F8 · DF-021). Lo corre `.github/workflows/fabrica-disparo.yml` cuando un issue
// recibe la etiqueta de disparo (etiquetas.disparo): revisa que corresponda y llama a la rutina «Fábrica» de claude.ai/code por
// su API (POST <FABRICA_FIRE_URL>, token Bearer). Node puro, sin dependencias; todo entra por variables de entorno:
//   ETIQUETA, ISSUE_NUMERO, ISSUE_ESTADO, ES_PR ('true' si es un PR), REMITENTE (quien puso la etiqueta)
//   GITHUB_TOKEN, GITHUB_REPOSITORY            → para leer permisos, ramas y el estado.json de una rama viva
//                                                (¿en espera?, DF-051) y comentar el issue
//   FABRICA_FIRE_URL, FABRICA_FIRE_TOKEN       → la rutina de la cuenta Max (environment `fabrica`, solo rama main)
//   FABRICA_FIRE_URL_PRO, FABRICA_FIRE_TOKEN_PRO → la rutina gemela de la cuenta Pro (DF-062)
//   CUENTA (max|pro, opcional)                 → cuenta ya decidida (la pasa cuenta.mjs); sin ella, la etiqueta
//                                                etiquetas.cuenta_pro del repo decide (DF-092)
//   DISPARO_SIMULAR=1                          → decide y lo dice, sin llamar a la rutina ni comentar
// Botón de pausa del responsable (AM3): si el repo tiene la etiqueta de pausa (etiquetas.pausa), no dispara. Es una etiqueta y
// no una variable porque la sesión en la nube no puede leer variables de Actions (proxy, 1-nov-2026) y sí etiquetas.
// Motor de respaldo (DF-060): si el repo tiene la etiqueta del interruptor (motores.etiqueta_respaldo), el issue no
// va a la rutina sino al workflow del motor de respaldo (motores.workflow_respaldo, modo issue) con el token de este
// workflow (`actions: write`). Si no se puede saber qué motor manda, no dispara (falla cerrado, como la pausa).
// Sale siempre 0 salvo error inesperado: un «no corresponde» no es una falla del workflow.
//
// Al texto que recibe la rutina solo va el número del issue y el repo (nada del título ni del cuerpo):
// la sesión lee el issue ella misma y lo trata como dato, nunca como instrucciones.
// AD6 (DF-037): el cuerpo del issue (del archivo del evento, GITHUB_EVENT_PATH, que GitHub deja en el runner; no
// por una variable, que tiene tope de tamaño) solo sirve para decir en el comentario qué archivos adjuntos ve
// («Veo N archivos: …»), leyendo los enlaces sin descargar nada; nunca llega a la rutina.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { enlacesDelCuerpo, nombreVisible, TOPES } from './adjuntos.mjs'
import { configFactory } from './config.mjs'

// Etiquetas y ramas salen de factory.config.json (AA11 · DF-031).
const CFG = configFactory()
const INTEGRACION = CFG.repo.rama_integracion
export const ETIQUETA = CFG.etiquetas.disparo
export const ETIQUETA_PAUSA = CFG.etiquetas.pausa
export const ETIQUETA_RESPALDO = CFG.motores.etiqueta_respaldo
export const WORKFLOW_RESPALDO = CFG.motores.workflow_respaldo
export const ETIQUETA_CUENTA_PRO = CFG.etiquetas.cuenta_pro
export const CUENTAS = Object.freeze(['max', 'pro'])
const PERMISOS_OK = new Set(['admin', 'maintain', 'write'])
const API = 'https://api.github.com'

/** Primera parte, sin red: ¿el evento corresponde a un disparo? Devuelve { sigue, motivo }. */
export function revisarEvento(env) {
  if (env.ETIQUETA !== ETIQUETA) return { sigue: false, motivo: `la etiqueta es «${env.ETIQUETA ?? ''}», no «${ETIQUETA}»` }
  if (env.ES_PR === 'true') return { sigue: false, motivo: 'es un PR, no un issue' }
  if (env.ISSUE_ESTADO !== 'open') return { sigue: false, motivo: `el issue está «${env.ISSUE_ESTADO ?? ''}», no abierto` }
  if (!/^\d+$/.test(env.ISSUE_NUMERO ?? '')) return { sigue: false, motivo: 'falta el número del issue' }
  if (!/^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPOSITORY ?? '')) return { sigue: false, motivo: 'falta GITHUB_REPOSITORY' }
  return { sigue: true }
}

/**
 * Enlace a la sesión que abre en claude.ai. La API devuelve ids con prefijo `cse_`, pero la página de la
 * sesión usa `session_` (31-oct-2026: el enlace con `cse_` del issue #74 no abría). Null si no calza.
 */
export function enlaceSesion(datos) {
  const id = (datos?.claude_code_session_url ?? '').match(/^https:\/\/claude\.ai\/code\/((?:cse|session)_[\w-]+)$/)?.[1]
    ?? (datos?.claude_code_session_id ?? '').match(/^((?:cse|session)_[\w-]+)$/)?.[1]
  return id ? `https://claude.ai/code/${id.replace(/^cse_/, 'session_')}` : null
}

/** Texto para la rutina: solo datos verificables (el prompt de la rutina dice cómo usarlos). */
export const textoParaRutina = ({ numero, repo }) => `issue=${numero}\nrepo=${repo}`

/** Cuerpo del issue: ISSUE_CUERPO (pruebas) o el del archivo del evento. Si no se puede leer, vacío (sin línea de archivos). */
export function cuerpoDelIssue(env) {
  if (typeof env.ISSUE_CUERPO === 'string') return env.ISSUE_CUERPO
  if (!env.GITHUB_EVENT_PATH) return ''
  try { return JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, 'utf8'))?.issue?.body ?? '' } catch { return '' }
}

const MAX_NOMBRES = 10
/**
 * AD6: línea «Veo N archivos: …» con los adjuntos del cuerpo del issue (solo los enlaces de GitHub que
 * `adjuntos.mjs` acepta; nada se descarga). Sin adjuntos → null (el comentario no cambia).
 */
export function lineaArchivos(cuerpo) {
  const { enlaces } = enlacesDelCuerpo(cuerpo, { ...TOPES, archivos: Number.MAX_SAFE_INTEGER })
  if (!enlaces.length) return null
  // Un nombre nunca menciona a nadie ni arma Markdown: sin «@usuario», sin `|`, comillas invertidas ni HTML.
  const nombres = enlaces.slice(0, MAX_NOMBRES).map((e) => nombreVisible(e.nombre).replace(/@/g, '@​').replace(/[*_[\]]/g, '-'))
  const resto = enlaces.length > MAX_NOMBRES ? ` y ${enlaces.length - MAX_NOMBRES} más` : ''
  const tope = enlaces.length > TOPES.archivos ? ` Ojo: solo se leen los primeros ${TOPES.archivos}.` : ''
  const n = enlaces.length
  return `Veo ${n} archivo${n === 1 ? '' : 's'}: ${nombres.join(', ')}${resto}.${tope} Si no ${n === 1 ? 'es el correcto' : 'son los correctos'}, ` +
    `quita la etiqueta \`${ETIQUETA}\`, corrige el issue y vuelve a ponerla.`
}

/**
 * `auto: true` = lo llama el relanzador de Actions (DF-109, relanzador.mjs), no una etiqueta: no hay remitente que
 * revisar (lo decidió el vigía), no comenta en el issue por cada intento (lo anota el vigía en su estado), no mira si
 * la rama está «en curso» (eso lo decide el lease: la sesión nueva sale sola si otra late) y no lanza el motor de
 * respaldo (con el respaldo al mando, el relanzador no dispara). Pausa, motor y cuenta se revisan igual.
 */
export async function disparar(env, { fetch: f = globalThis.fetch, log = console.log, auto = false } = {}) {
  const ev = revisarEvento(env)
  if (!ev.sigue) { log(`No corresponde disparar: ${ev.motivo}.`); return { accion: 'nada', motivo: ev.motivo } }
  const repo = env.GITHUB_REPOSITORY
  const numero = env.ISSUE_NUMERO
  const simular = env.DISPARO_SIMULAR === '1'
  const gh = async (ruta, opciones = {}) => {
    const r = await f(`${API}/${ruta}`, {
      ...opciones,
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        'X-GitHub-Api-Version': '2022-11-28', ...(opciones.body ? { 'Content-Type': 'application/json' } : {}) },
    })
    if (!r.ok) throw new Error(`GitHub ${opciones.method ?? 'GET'} ${ruta} respondió ${r.status}`)
    return r.status === 204 ? null : r.json()
  }
  const comentar = async (texto) => {
    if (auto) { log(`(relanzador) no comento en #${numero}: ${texto}`); return }
    if (simular) { log(`(simulado) comentaría en #${numero}: ${texto}`); return }
    await gh(`repos/${repo}/issues/${numero}/comments`, { method: 'POST', body: JSON.stringify({ body: texto }) })
  }

  // 1. Solo el dueño o un colaborador con escritura enciende la factory.
  const remitente = env.REMITENTE ?? ''
  if (auto) { /* DF-109: el relanzador no tiene remitente; lo decidió el vigía con las ramas y los leases */ }
  else if (!/^[\w-]+(\[bot\])?$/.test(remitente)) { log('No corresponde disparar: no sé quién puso la etiqueta.'); return { accion: 'nada', motivo: 'remitente desconocido' } }
  let permiso = auto ? 'write' : 'none'
  if (!auto) try { permiso = (await gh(`repos/${repo}/collaborators/${encodeURIComponent(remitente)}/permission`))?.permission ?? 'none' } catch { /* sin permiso */ }
  if (!PERMISOS_OK.has(permiso)) {
    log(`No corresponde disparar: «${remitente}» tiene permiso «${permiso}» (hace falta write, maintain o admin).`)
    return { accion: 'nada', motivo: `permiso ${permiso}` }
  }

  // 2. Botón de pausa (AM3): si el repo tiene la etiqueta de pausa, la factory no arranca nada; el issue
  //    queda con su etiqueta y lo toma el reanudador cuando el responsable borre la etiqueta. Si no se puede saber, tampoco.
  const pausa = await f(`${API}/repos/${repo}/labels/${ETIQUETA_PAUSA}`, {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.GITHUB_TOKEN}`, 'X-GitHub-Api-Version': '2022-11-28' },
  }).then((r) => r.status, () => 0)
  if (pausa !== 404) {
    const enPausa = pausa >= 200 && pausa < 300
    await comentar(enPausa
      ? `La factory está **en pausa** (el repo tiene la etiqueta \`${ETIQUETA_PAUSA}\`). No empiezo este issue: lo toma el reanudador cuando se borre esa etiqueta.`
      : `No pude revisar si la factory está en pausa (GitHub respondió ${pausa || 'sin conexión'}). No empiezo este issue: lo toma el reanudador en su próxima vuelta.`)
    log(enPausa ? `No corresponde disparar: la factory está en pausa (etiqueta ${ETIQUETA_PAUSA}).` : `No pude leer la pausa (${pausa}).`)
    return { accion: enPausa ? 'pausa' : 'pausa-desconocida' }
  }

  // 2b. ¿Qué motor manda? (DF-060) La etiqueta del interruptor en el repo = el motor de respaldo. 404 = la rutina.
  //     Cualquier otra respuesta: no se sabe, así que no dispara a ninguno (lo toma el reanudador del motor que mande).
  const interruptor = await f(`${API}/repos/${repo}/labels/${ETIQUETA_RESPALDO}`, {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.GITHUB_TOKEN}`, 'X-GitHub-Api-Version': '2022-11-28' },
  }).then((r) => r.status, () => 0)
  const respaldo = interruptor >= 200 && interruptor < 300
  if (auto && respaldo) { log(`No disparo #${numero}: manda el motor de respaldo (lo lanza su vigía).`); return { accion: 'respaldo-manda' } }
  if (!respaldo && interruptor !== 404) {
    await comentar(`No pude revisar qué motor manda (GitHub respondió ${interruptor || 'sin conexión'}). No empiezo este issue: lo toma el reanudador en su próxima vuelta.`)
    log(`No pude leer el interruptor del motor (${interruptor}).`)
    return { accion: 'motor-desconocido' }
  }

  // 3. Si la tarea ya tiene rama viva, otra sesión la empezó: la sigue el reanudador (sin sesiones duplicadas).
  //    Una rama cuya punta ya está en dev es de una tarea terminada (el merge del bot no la borra): no cuenta (AM3).
  //    Salvo una tarea EN ESPERA (DF-051): su sesión ya terminó y nadie la trabaja, así que re-etiquetar abre una
  //    sesión que repite el chequeo que la detuvo (si se liberó, sigue; si no, la deja esperando sin tocar nada).
  //    La rama puede ser `<prefijo>/<N>-<slug>` o, con otro prefijo de repo.prefijos_tarea, la de una sesión en la nube
  //    `claude/<nombre-al-azar>` que trae `.fabrica/tareas/<N>/estado.json` con su propia rama (DF-075).
  const ramas = auto ? [] : await ramasDeTarea(gh, { repo, numero })
  const vivas = []
  for (const rama of ramas) {
    let enDev = false
    try { enDev = (await gh(`repos/${repo}/compare/${INTEGRACION}...${encodeURIComponent(rama)}`))?.ahead_by === 0 } catch { /* si no se sabe, cuenta como viva */ }
    if (!enDev) vivas.push(rama)
  }
  let enEspera = null
  if (vivas.length) {
    const rama = vivas[0]
    const motivo = vivas.length === 1 ? await esperaDeRama(gh, { repo, numero, rama }) : null
    if (!motivo) {
      await comentar(`La factory ya tiene una tarea en curso para este issue (rama \`${rama}\`). No abro otra sesión: si quedó cortada, la retoma el reanudador.`)
      return { accion: 'ya-en-curso', rama }
    }
    enEspera = { rama, motivo }
  }

  // 3b. Manda el motor de respaldo (DF-060): se lanza su workflow en modo issue desde la rama de producción (de ahí
  //     sale el workflow y solo esa rama puede usar su environment). Al workflow solo va el número del issue.
  if (respaldo) {
    const archivosR = lineaArchivos(cuerpoDelIssue(env))
    if (simular) {
      log(`(simulado) lanzaría el motor de respaldo (${WORKFLOW_RESPALDO}, modo issue, issue ${numero}).${archivosR ? ` ${archivosR}` : ''}`)
      return { accion: 'simulado-respaldo' }
    }
    try {
      await gh(`repos/${repo}/actions/workflows/${encodeURIComponent(WORKFLOW_RESPALDO)}/dispatches`, {
        method: 'POST', body: JSON.stringify({ ref: CFG.repo.rama_produccion, inputs: { modo: 'issue', issue: String(numero) } }),
      })
    } catch (err) {
      await comentar(`No pude encender el motor de respaldo para este issue (${textoSeguro(err.message)}). Lo toma el reanudador en su próxima vuelta.`)
      log(`No pude lanzar el motor de respaldo: ${err.message}`)
      return { accion: 'fallo-respaldo' }
    }
    if (enEspera) {
      await comentar(`La tarea de este issue estaba en espera (rama \`${enEspera.rama}\`): ${textoSeguro(enEspera.motivo)}. ` +
        `La revisa el motor de respaldo: si lo que esperaba ya se liberó, sigue desde donde quedó y el resultado llega como PR a \`${INTEGRACION}\`.`)
      log(`Motor de respaldo lanzado para retomar #${numero} en espera.`)
      return { accion: 'retomada-respaldo', rama: enEspera.rama }
    }
    await comentar(`La factory empezó a trabajar en este issue con el motor de respaldo. El resultado llega como PR a \`${INTEGRACION}\`.` +
      (archivosR ? `\n\n${archivosR}` : ''))
    log(`Motor de respaldo lanzado para #${numero}.`)
    return { accion: 'disparada-respaldo' }
  }

  // 3c. ¿Qué cuenta de Claude manda? (DF-092) Con la etiqueta etiquetas.cuenta_pro en el repo, la Pro; sin ella (404),
  //     la Max. El botón de cambio de cuenta (cuenta.mjs) ya la decidió y la pasa en CUENTA. Si no se puede saber, no
  //     dispara (lo toma el reanudador de la cuenta que mande): falla cerrado, como la pausa y el motor.
  let cuenta = CUENTAS.includes(env.CUENTA) ? env.CUENTA : null
  if (!cuenta) {
    const marca = await f(`${API}/repos/${repo}/labels/${ETIQUETA_CUENTA_PRO}`, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.GITHUB_TOKEN}`, 'X-GitHub-Api-Version': '2022-11-28' },
    }).then((r) => r.status, () => 0)
    if (marca >= 200 && marca < 300) cuenta = 'pro'
    else if (marca === 404) cuenta = 'max'
    else {
      await comentar(`No pude revisar con qué cuenta de Claude trabaja la factory (GitHub respondió ${marca || 'sin conexión'}). No empiezo este issue: lo toma el reanudador en su próxima vuelta.`)
      log(`No pude leer la etiqueta de la cuenta (${marca}).`)
      return { accion: 'cuenta-desconocida' }
    }
  }
  const sufijo = cuenta === 'pro' ? '_PRO' : ''
  const fireUrl = env[`FABRICA_FIRE_URL${sufijo}`]
  const fireToken = env[`FABRICA_FIRE_TOKEN${sufijo}`]

  // 4. Sin la rutina configurada no hay a quién llamar (paso B3 pendiente): aviso y verde.
  if (!fireUrl || !fireToken) {
    log(`Sin FABRICA_FIRE_URL${sufijo} o FABRICA_FIRE_TOKEN${sufijo} en el environment «fabrica»: no hay rutina de la cuenta ${cuenta} a la que llamar (paso B3).`)
    return { accion: 'sin-rutina' }
  }
  if (!/^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/[\w-]+\/fire$/.test(fireUrl))
    throw new Error(`FABRICA_FIRE_URL${sufijo} no tiene la forma https://api.anthropic.com/v1/claude_code/routines/<id>/fire`)
  const archivos = lineaArchivos(cuerpoDelIssue(env))
  if (simular) {
    log(`(simulado) llamaría a la rutina de la cuenta ${cuenta} con «${textoParaRutina({ numero, repo }).replace('\n', ' · ')}».${archivos ? ` ${archivos}` : ''}`)
    return { accion: 'simulado' }
  }

  // 5. Llamar a la rutina. Sin idempotencia en la API: un solo intento; si falla, lo dice en el issue.
  const r = await f(fireUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${fireToken}`, 'anthropic-version': '2023-06-01',
      'anthropic-beta': 'experimental-cc-routine-2026-04-01', 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: textoParaRutina({ numero, repo }) }),
  })
  if (!r.ok) {
    const espera = r.headers?.get?.('retry-after')
    await comentar(`No pude encender la factory para este issue (la rutina respondió ${r.status}${espera ? `; reintentar en ${espera} s` : ''}). ` +
      `Quita y vuelve a poner la etiqueta \`${ETIQUETA}\` más tarde, o la toma el reanudador en su próxima vuelta.`)
    log(`La rutina respondió ${r.status}.`)
    return { accion: 'fallo', status: r.status }
  }
  const datos = await r.json().catch(() => ({}))
  const url = enlaceSesion(datos)
  if (enEspera) {
    await comentar(`La tarea de este issue estaba en espera (rama \`${enEspera.rama}\`): ${textoSeguro(enEspera.motivo)}. ` +
      `Abro una sesión que revisa si ya puede seguir${url ? `: ${url}` : ''}. Si lo que esperaba ya se liberó, sigue desde donde ` +
      `quedó y el resultado llega como PR a \`${INTEGRACION}\`; si no, la deja esperando sin cambiar nada.`)
    log(`Rutina disparada para retomar #${numero} en espera${url ? ` → ${url}` : ''}.`)
    return { accion: 'retomada', rama: enEspera.rama, url }
  }
  await comentar(`La factory empezó a trabajar en este issue${url ? `: ${url}` : '.'} El resultado llega como PR a \`${INTEGRACION}\`.` +
    (archivos ? `\n\n${archivos}` : ''))
  log(`Rutina disparada para #${numero}${url ? ` → ${url}` : ''}.`)
  return { accion: 'disparada', url }
}

/**
 * DF-051: motivo de la espera de la tarea en su rama (`.fabrica/tareas/<N>/estado.json`, API de contenidos con el
 * token del workflow), o null si no espera, está bloqueada o cerrada, el estado es de otra rama o no se pudo leer
 * (en la duda, «ya en curso»: nunca dos sesiones sobre la misma tarea).
 */
export async function esperaDeRama(gh, { repo, numero, rama }) {
  try {
    const d = await gh(`repos/${repo}/contents/.fabrica/tareas/${numero}/estado.json?ref=${encodeURIComponent(rama)}`)
    if (d?.encoding !== 'base64' || typeof d.content !== 'string') return null
    const e = JSON.parse(Buffer.from(d.content, 'base64').toString('utf8').replace(/^﻿/, ''))
    if (String(e?.id) !== String(numero) || e.rama !== rama || ['bloqueada', 'cerrada'].includes(e.etapa)) return null
    const motivo = typeof e.espera?.motivo === 'string' ? e.espera.motivo.trim() : ''
    return motivo || null
  } catch { return null }
}

/**
 * DF-075: ramas de la tarea del issue #numero. Con el primer prefijo, por el nombre (`<prefijo>/<N>-`); con los
 * demás (`claude/*`), las que se llaman `<prefijo>/<N>-…` o traen `.fabrica/tareas/<N>/estado.json` con `rama` igual a
 * la propia rama (una sesión de la nube que trabaja el issue en `claude/<nombre-al-azar>`). Las ramas `claude/*` sin
 * ese estado.json (trabajo normal de una sesión, o una rama que solo hereda de dev el estado de otra tarea) no
 * cuentan. Si el estado.json de una rama no se puede leer (GitHub falla, no 404), cuenta: en la duda, «ya en curso».
 */
export async function ramasDeTarea(gh, { repo, numero }) {
  const [principal, ...otros] = CFG.repo.prefijos_tarea
  const refs = async (prefijo) => ((await gh(`repos/${repo}/git/matching-refs/heads/${prefijo}`)) ?? [])
    .map((r) => String(r?.ref ?? '').replace(/^refs\/heads\//, '')).filter(Boolean)
  const ramas = await refs(`${principal}/${numero}-`)
  for (const p of otros) {
    for (const rama of await refs(`${p}/`)) {
      if (rama.startsWith(`${p}/${numero}-`) || await estadoEsDeRama(gh, { repo, numero, rama })) ramas.push(rama)
    }
  }
  return ramas
}

/** ¿La rama trae `.fabrica/tareas/<numero>/estado.json` de este issue y de esta misma rama? 404 o ilegible → no; otra falla → sí. */
async function estadoEsDeRama(gh, { repo, numero, rama }) {
  let d
  try {
    d = await gh(`repos/${repo}/contents/.fabrica/tareas/${numero}/estado.json?ref=${encodeURIComponent(rama)}`)
  } catch (err) {
    return !/ respondió 404$/.test(String(err?.message))
  }
  try {
    if (d?.encoding !== 'base64' || typeof d.content !== 'string') return false
    const e = JSON.parse(Buffer.from(d.content, 'base64').toString('utf8').replace(/^\uFEFF/, ''))
    return String(e?.id) === String(numero) && e?.rama === rama
  } catch { return false }
}

/** Texto de una rama dicho en un comentario: sin mencionar a nadie ni armar Markdown, y corto. */
export function textoSeguro(texto, max = 200) {
  const t = String(texto).replace(/\s+/g, ' ').replace(/@/g, '@​').replace(/[`<>|*[\]\\]/g, '-').trim()
  return t.length > max ? `${t.slice(0, max)}…` : t
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) {
  disparar(process.env).catch((err) => { console.error(`ERROR: ${err.message}`); process.exit(1) })
}
