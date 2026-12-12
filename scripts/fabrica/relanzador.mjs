#!/usr/bin/env node
// Relanzador sin modelo (DF-109). Corre en GitHub Actions, en `fabrica-vigia.yml` cada 30 min (a los :07 y :37, DF-110) y
// cuando `fabrica-relevo.yml` avisa un relevo nuevo. No tiene credencial de Claude: decide con git y la API de GitHub,
// y para trabajar llama a la rutina «Fábrica» (disparo.mjs en modo automático), que abre una sesión por issue.
//
//   node scripts/fabrica/relanzador.mjs decidir [--issue <N>] [--salida <GITHUB_OUTPUT>]   solo mira (job liviano, sin secretos)
//   node scripts/fabrica/relanzador.mjs actuar  [--issue <N>]                              relevo + disparo + estado (environment `fabrica`)
//   node scripts/fabrica/relanzador.mjs relevo-push                                        (fabrica-relevo.yml) ¿el push trajo un relevo?
//
// En cada pasada, con la cuenta principal al mando y sin pausa, junta lo que hay que mover, el número más bajo primero:
//   - relevos sin reclamar hace `relevo_sin_reclamar_min` (10) o más y con el lease libre;
//   - tareas en curso con el lease vencido (o libre) y sin commit en `vence_min` (20): primero suelta el lease por CAS
//     (si alguien latió, no se toca) y la deja en relevo «corte: sin señal» con push fast-forward (si se rechaza, hay
//     vida: no se toca); una rama de antes del latido, tras 3 h;
//   - esperas que ya se liberaron (lo que esperaban entró o se bloqueó) y tandas cuya señal ya llegó (quitaron la
//     etiqueta de revisión del PR borrador);
//   - issues con la etiqueta de disparo sin rama ni lease (el disparo falló), con 15 min de gracia.
// Dispara hasta `disparos_por_pasada` (3) y nunca la misma tarea antes de `redisparo_min` (25: menos que una pasada,
// así la pasada siguiente ya puede volver a dispararla; con 30 lo decidía el atraso del cron, DF-110). Si tras un disparo no
// aparece latido ni commit en `sin_vida_min` (20), cuenta «disparo sin vida»; dos seguidos = «cuenta sin cupo» (un solo
// aviso en el parte diario): desde ahí, una sola sonda por pasada (la de número más bajo) y, si un relevo dijo la hora
// de reset, ninguna antes de reset + 2 min. Al volver la vida, avisa y dispara el resto.
// Su estado vive en la rama `fabrica-relanzador` (un commit de árbol vacío con el JSON; sin force), no en un comentario.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { configFactory } from './config.mjs'
import { resetDeMotivo } from './corte.mjs'
import { moverARelevo } from './cuenta.mjs'
import { disparar, ETIQUETA, ETIQUETA_PAUSA, ETIQUETA_RESPALDO } from './disparo.mjs'
import { compararIds, esperaLiberada, esperaRespuestas, esRelevo, leaseVivo, listarTareas, senalConstruir, sinEmpezar } from './frenos.mjs'
import { crearLatido, latidoLocal, PREFIJO_LATIDO, soltarVencido } from './latido.mjs'
import { crearPedir } from './motor.mjs'

const CFG = configFactory()
const V = CFG.motores.vigia
export const RAMA_ESTADO = 'fabrica-relanzador'
const INTEGRACION = CFG.repo.rama_integracion
const PREFIJOS = CFG.repo.prefijos_tarea
const MIN = 60e3
const TERMINADAS = new Set(['cerrada', 'bloqueada'])
export const ESTADO_INICIAL = Object.freeze({ tipo: 'relanzador', version: 1, issues: {}, sinVidaSeguidos: 0, sinCupo: null, reset: null, sinRutina: null })
// Sin rutina a la que llamar (faltan los secretos del disparo en el environment, o el repo no tiene la rutina «Fábrica»,
// como el de la propia fábrica): se avisa una vez y se reintenta una vez al día; mientras tanto el Reanudador respalda.
export const REINTENTO_SIN_RUTINA_H = 24
// Un issue recién etiquetado lo dispara fabrica-disparo; si eso falló, el relanzador lo toma pasados estos minutos (la
// sesión del disparo ya habría tomado el lease, y el lease impide dos sesiones de todos modos).
// 15: los hooks de inicio de una sesión pueden tardar más de 6 min (dependencias 300 s + remoto 90 s) antes de `tomar`.
export const GRACIA_ISSUE_MIN = 15
// Un relevo que no se puede subir (la rama rechaza el push una y otra vez) se deja tras estos intentos, con un aviso.
export const TOPE_FALLOS_RELEVO = 3
export const ABANDONO_SIN_VIDA = 3 // disparos sin vida de un mismo issue (con cupo) antes de dejarlo al Reanudador
const ok = (s) => s >= 200 && s < 300
const edadMin = (iso, ahora) => { const t = Date.parse(iso ?? ''); return Number.isFinite(t) ? (ahora - t) / MIN : Infinity }

// Cada cuánto corre una pasada programada (fabrica-vigia.yml, DF-110): solo para los textos de los avisos.
export const PASADA_MIN = 30

export function umbrales(v = V) {
  return { venceMin: v.vence_min ?? 20, redisparoMin: v.redisparo_min ?? 25, relevoMin: v.relevo_sin_reclamar_min ?? 10,
    porPasada: v.disparos_por_pasada ?? 3, sinVidaMin: v.sin_vida_min ?? 20, horas: 3 }
}

/**
 * Decisión pura de una pasada. `latidos` = Map id → último latido (también de issues sin rama). `senales` = ids de
 * tandas cuya señal «ya respondí» llegó. Devuelve { acciones: [{ id, tipo: 'disparar'|'relevo', motivo }],
 * omitidos: [{ id, motivo }], estado, avisos: ['sin-cupo'|'volvio'], cambio }.
 */
export function planificar({ tareas = [], issues = [], latidos = new Map(), estado = null, ahora = Date.now(), u = umbrales(), senales = new Set(), soloIssue = null }) {
  const previo = { ...ESTADO_INICIAL, ...(estado ?? {}) }
  const e = JSON.parse(JSON.stringify(previo))
  const iso = new Date(ahora).toISOString()
  const avisos = []
  const vivas = tareas.filter((t) => !t.mergeada && !TERMINADAS.has(t.etapa) && !t.duplicada)
  const tareaDe = (id) => vivas.find((t) => t.id === String(id)) ?? null

  // 1. ¿Los disparos anteriores dieron vida? (un latido o un commit después del disparo)
  let huboVida = false
  for (const [id, x] of Object.entries(e.issues)) {
    if (!x?.disparo || x.evaluado) continue
    const t = tareaDe(id)
    const lat = latidos.get(String(id)) ?? t?.ultimoLatido ?? null
    const despues = (h) => Date.parse(h ?? '') > Date.parse(x.disparo)
    const vida = despues(lat?.hora) || despues(t?.ultimoCommit)
    // La vida se ve apenas aparece (un latido llega a los ~3 min de abrir la sesión); la falta de vida, recién a los sin_vida_min.
    if (!vida && edadMin(x.disparo, ahora) < u.sinVidaMin) continue
    x.evaluado = true
    if (vida) { x.sinVida = 0; huboVida = true } else { x.sinVida = (x.sinVida ?? 0) + 1; e.sinVidaSeguidos = (e.sinVidaSeguidos ?? 0) + 1 }
  }
  if (huboVida) {
    e.sinVidaSeguidos = 0
    if (e.sinCupo) { avisos.push('volvio'); e.sinCupo = null; e.reset = null; for (const x of Object.values(e.issues)) x.sinVida = 0 }
  }
  if (!e.sinCupo && e.sinVidaSeguidos >= 2) { e.sinCupo = iso; avisos.push('sin-cupo') }
  // Hora de reset que dejó un corte por límite de uso (la más tardía que aún no pasa).
  const resets = vivas.map((t) => resetDeMotivo(t.espera?.motivo)).filter((r) => r && Date.parse(r) > ahora).sort()
  if (resets.length) e.reset = resets[resets.length - 1]
  else if (e.reset && Date.parse(e.reset) + 2 * MIN <= ahora && !e.sinCupo) e.reset = null

  // 2. Candidatos, el número más bajo primero.
  const cands = []
  const omitidos = []
  for (const t of [...vivas].sort((a, b) => compararIds(a.id, b.id))) {
    if (soloIssue && t.id !== String(soloIssue)) continue
    if (leaseVivo(t, { ahora, venceMin: u.venceMin })) continue
    if (esRelevo(t.espera)) {
      const desde = t.espera.ultima ?? t.espera.desde ?? t.ultimoCommit
      if (soloIssue || edadMin(desde, ahora) >= u.relevoMin) cands.push({ id: t.id, tipo: 'disparar', motivo: `relevo sin reclamar (${t.espera.motivo})` })
    } else if (t.espera) {
      if (esperaLiberada(t, tareas)) cands.push({ id: t.id, tipo: 'disparar', motivo: 'la espera ya se liberó' })
    } else if (esperaRespuestas(t)) {
      if (senales.has(t.id)) cands.push({ id: t.id, tipo: 'disparar', motivo: 'llegó la señal de la tanda' })
    } else {
      const limite = t.ultimoLatido ? u.venceMin : u.horas * 60
      if (edadMin(t.ultimoCommit, ahora) >= limite)
        cands.push({ id: t.id, tipo: 'relevo', motivo: t.ultimoLatido ? `lease ${t.ultimoLatido.estado === 'libre' ? 'libre' : 'vencido'} y ${limite} min sin commit` : `${u.horas} h sin commit (rama sin lease)` })
    }
  }
  const enIntegracion = CFG.etiquetas.en_integracion
  for (const n of sinEmpezar(issues, tareas)) {
    if (soloIssue && n.numero !== String(soloIssue)) continue
    const i = issues.find((x) => String(x.number) === n.numero)
    if ((i?.labels ?? []).some((l) => (l?.name ?? l) === enIntegracion)) continue
    const lat = latidos.get(n.numero)
    if (lat && leaseVivo({ ultimoLatido: lat }, { ahora, venceMin: u.venceMin })) continue
    if (!soloIssue && edadMin(i?.updated_at ?? i?.created_at, ahora) < GRACIA_ISSUE_MIN) { omitidos.push({ id: n.numero, motivo: 'issue reciente: lo dispara su etiqueta' }); continue }
    cands.push({ id: n.numero, tipo: 'disparar', motivo: 'issue con la etiqueta y sin empezar' })
  }

  // 3. Filtros: no re-disparar antes de tiempo, issues abandonados, cuenta sin cupo y reset.
  const elegibles = []
  for (const c of cands.sort((a, b) => compararIds(a.id, b.id))) {
    const x = e.issues[c.id]
    if (x?.disparo && edadMin(x.disparo, ahora) < u.redisparoMin) { omitidos.push({ id: c.id, motivo: `ya se disparó hace ${Math.floor(edadMin(x.disparo, ahora))} min` }); continue }
    if ((x?.fallosRelevo ?? 0) >= TOPE_FALLOS_RELEVO) { omitidos.push({ id: c.id, motivo: `el relevo falló ${x.fallosRelevo} veces al subir: queda para una persona o el Reanudador` }); continue }
    if (!e.sinCupo && (x?.sinVida ?? 0) >= ABANDONO_SIN_VIDA) { omitidos.push({ id: c.id, motivo: `${x.sinVida} disparos sin vida: queda para el Reanudador` }); continue }
    elegibles.push(c)
  }
  let acciones
  if (e.sinRutina && edadMin(e.sinRutina, ahora) < REINTENTO_SIN_RUTINA_H * 60) {
    acciones = []
    for (const c of elegibles) omitidos.push({ id: c.id, motivo: 'sin rutina «Fábrica» a la que llamar (faltan los secretos del disparo): lo toma el Reanudador' })
  } else if (e.reset && ahora < Date.parse(e.reset) + 2 * MIN) {
    acciones = []
    for (const c of elegibles) omitidos.push({ id: c.id, motivo: `la cuenta se renueva a las ${e.reset}: espero hasta 2 min después` })
  } else if (e.sinCupo) {
    acciones = elegibles.slice(0, 1).map((c) => ({ ...c, sonda: true }))
    for (const c of elegibles.slice(1)) omitidos.push({ id: c.id, motivo: 'cuenta sin cupo: una sola sonda por pasada' })
  } else {
    acciones = elegibles.slice(0, u.porPasada)
    for (const c of elegibles.slice(u.porPasada)) omitidos.push({ id: c.id, motivo: `tope de ${u.porPasada} disparos por pasada` })
  }
  return { acciones, omitidos, estado: e, avisos, cambio: JSON.stringify(e) !== JSON.stringify(previo) }
}

// ── git en Actions (clon superficial: --depth=1) ───────────────────────────────────────────────
export function crearGitActions(cwd = process.cwd()) {
  return (args, { input } = {}) => execFileSync('git', args, { cwd, encoding: 'utf8', input: input ?? '', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_AUTHOR_NAME: 'github-actions[bot]', GIT_AUTHOR_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com',
      GIT_COMMITTER_NAME: 'github-actions[bot]', GIT_COMMITTER_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com' } })
}

/** Trae, superficial, la integración, las ramas de tareas, los leases y el estado del relanzador. */
export function traerSuperficial(git) {
  git(['fetch', '--quiet', '--depth=1', '--no-tags', '--prune', 'origin', `+refs/heads/${INTEGRACION}:refs/remotes/origin/${INTEGRACION}`,
    ...PREFIJOS.map((p) => `+refs/heads/${p}/*:refs/remotes/origin/${p}/*`),
    `+refs/heads/${PREFIJO_LATIDO}/*:refs/remotes/origin/${PREFIJO_LATIDO}/*`])
  try { git(['fetch', '--quiet', '--depth=1', '--no-tags', 'origin', `+refs/heads/${RAMA_ESTADO}:refs/remotes/origin/${RAMA_ESTADO}`]) } catch { /* aún no existe */ }
}

/** Latidos de todos los ids (tareas e issues sin rama). */
export function todosLosLatidos(git) {
  const refs = git(['for-each-ref', '--format=%(refname)', `refs/remotes/origin/${PREFIJO_LATIDO}`]).split('\n').map((l) => l.trim()).filter(Boolean)
  const m = new Map()
  for (const r of refs) { const id = r.split('/').pop(); const l = latidoLocal(git, id); if (l) m.set(id, l) }
  return m
}

export function leerEstado(git) {
  try {
    const sha = git(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${RAMA_ESTADO}`]).trim()
    const d = JSON.parse(git(['log', '-1', '--format=%B', sha]).trim())
    return { sha, estado: d?.tipo === 'relanzador' ? d : null }
  } catch { return { sha: null, estado: null } }
}

export function guardarEstado(git, { sha, estado, ahora = Date.now() }) {
  const nuevo = crearLatido(git, { padre: sha, datos: { ...estado, hora: new Date(ahora).toISOString() } })
  try { git(['push', '--quiet', 'origin', `${nuevo}:refs/heads/${RAMA_ESTADO}`]); return true } catch { return false }
}

/** Tandas cuya señal «ya respondí» llegó (PR borrador sin la etiqueta de revisión, quitada por una persona). */
async function senalesTanda(pedir, repo, tareas, { ahora, venceMin }) {
  const out = new Set()
  const dueno = repo.split('/')[0]
  for (const t of tareas.filter((x) => esperaRespuestas(x) && !x.mergeada && !leaseVivo(x, { ahora, venceMin }))) {
    const prs = await pedir(`repos/${repo}/pulls?state=open&head=${encodeURIComponent(`${dueno}:${t.rama}`)}`)
    const pr = ok(prs.status) && Array.isArray(prs.json) ? prs.json[0] : null
    if (!pr) continue
    const ev = await pedir(`repos/${repo}/issues/${pr.number}/events?per_page=100`)
    if (ok(ev.status) && senalConstruir(ev.json).construir) out.add(t.id)
  }
  return out
}

/** Todo lo que se lee para decidir. { plan, contexto } o { detenido }. */
export async function mirar({ env, git, fetch: f, ahora = Date.now(), soloIssue = null, traer = true }) {
  const repo = env.GITHUB_REPOSITORY || CFG.repo.github
  const pedir = crearPedir(env, f)
  const pausa = (await pedir(`repos/${repo}/labels/${encodeURIComponent(ETIQUETA_PAUSA)}`)).status
  const motor = (await pedir(`repos/${repo}/labels/${encodeURIComponent(ETIQUETA_RESPALDO)}`)).status
  if (pausa !== 404) return { detenido: ok(pausa) ? 'la factory está en pausa' : `no pude revisar la pausa (${pausa})` }
  if (motor !== 404) return { detenido: ok(motor) ? 'manda el motor de respaldo (lo mueve su vigía)' : `no pude revisar qué motor manda (${motor})` }
  if (traer) traerSuperficial(git)
  const tareas = listarTareas(git)
  const ri = await pedir(`repos/${repo}/issues?labels=${encodeURIComponent(ETIQUETA)}&state=open&per_page=100`)
  if (!ok(ri.status)) return { detenido: `no pude leer los issues «${ETIQUETA}» (${ri.status})` }
  const issues = (ri.json ?? []).filter((i) => !i.pull_request)
  const latidos = todosLosLatidos(git)
  const u = umbrales()
  const senales = await senalesTanda(pedir, repo, tareas, { ahora, venceMin: u.venceMin })
  const { sha, estado } = leerEstado(git)
  const plan = planificar({ tareas, issues, latidos, estado, ahora, u, senales, soloIssue })
  return { plan, contexto: { repo, pedir, tareas, sha } }
}

const linea = (p) => [
  ...p.acciones.map((a) => `#${a.id} → ${a.tipo === 'relevo' ? 'relevo y disparo' : a.sonda ? 'sonda' : 'disparo'} (${a.motivo})`),
  ...p.omitidos.map((o) => `#${o.id} no (${o.motivo})`),
].join('\n') || 'nada que mover'

/** `decidir`: solo mira; deja `disparar` (y `medir`) en GITHUB_OUTPUT. */
export async function decidir({ env = process.env, git, fetch: f = globalThis.fetch, ahora = Date.now(), soloIssue = null, salida = null, log = console.log, traer = true }) {
  const m = await mirar({ env, git, fetch: f, ahora, soloIssue, traer })
  const disparar = Boolean(m.plan && (m.plan.acciones.length || m.plan.cambio))
  log(m.detenido ? `RELANZADOR · no muevo nada: ${m.detenido}` : `RELANZADOR · ${linea(m.plan)}`)
  if (salida) fs.appendFileSync(salida, `disparar=${disparar}\n`)
  return { codigo: 0, disparar, plan: m.plan ?? null }
}

const AVISOS = {
  'sin-cupo': () => `@${CFG.proyecto.mencion_github} La cuenta de Claude parece **sin cupo**: los dos últimos disparos del relanzador no ` +
    `dieron señal de vida en ${umbrales().sinVidaMin} min. Mientras tanto pruebo con una sola tarea por pasada (cada ${PASADA_MIN} min) y retomo el resto apenas vuelva. ` +
    'Si quieres seguir antes, cambia de cuenta con el workflow fabrica-cuenta (DF-109).',
  volvio: () => 'La cuenta de Claude volvió a responder: el relanzador retoma las tareas pendientes (DF-109).',
  'sin-rutina': () => 'El relanzador (DF-109) no tiene a qué rutina «Fábrica» llamar: faltan FABRICA_FIRE_URL y FABRICA_FIRE_TOKEN en el ' +
    'environment `fabrica` (o el repo no tiene la rutina). Mientras tanto, las tareas cortadas las retoma el Reanudador cada hora; lo vuelvo a probar en 24 h.',
  'relevo-fallido': (id) => `@${CFG.proyecto.mencion_github} El relanzador (DF-109) no pudo dejar en relevo la tarea #${id}: la rama ` +
    `rechazó el push ${TOPE_FALLOS_RELEVO} veces. Dejo de intentarlo; la retoma el Reanudador o hay que revisarla a mano.`,
  'rutina-volvio': () => `El relanzador ya puede llamar a la rutina «Fábrica»: retoma las tareas cortadas cada ${PASADA_MIN} min (DF-109).`,
}

/** `actuar`: vuelve a mirar (el estado pudo cambiar) y mueve: relevo por CAS, disparo, estado y avisos. */
export async function actuar({ env = process.env, git, fetch: f = globalThis.fetch, ahora = Date.now(), soloIssue = null, log = console.log, traer = true,
  dispararFn = disparar, relevoFn = moverARelevo, soltarFn = soltarVencido, guardarFn = guardarEstado, tmp = os.tmpdir() }) {
  const m = await mirar({ env, git, fetch: f, ahora, soloIssue, traer })
  if (m.detenido) { log(`RELANZADOR · no muevo nada: ${m.detenido}`); return { codigo: 0, hechos: [] } }
  const { plan, contexto } = m
  const estado = plan.estado
  const hechos = []
  const sesion = `gha_${env.GITHUB_RUN_ID ?? 'local'}_${env.GITHUB_RUN_ATTEMPT ?? '1'}`
  for (const a of plan.acciones) {
    if (a.tipo === 'relevo') {
      const t = contexto.tareas.find((x) => x.id === a.id && !x.duplicada && !x.mergeada)
      const lease = soltarFn({ git, id: a.id, sesion, ahora })
      if (!['tomado', 'ninguno'].includes(lease)) { log(`#${a.id}: no la toco (lease ${lease}: la sesión puede estar viva).`); hechos.push({ id: a.id, accion: `lease-${lease}` }); continue }
      const motivo = 'relevo de sesión · corte: sin señal'
      const bien = t && relevoFn(t, { git, cuenta: null, tmp, log, motivo,
        mensaje: (scope) => `chore(${scope}): #${a.id} relevo · corte: sin señal\n\nEl relanzador (DF-109) la encontró con el lease vencido y sin commits: la deja en relevo\npara que la retome una sesión nueva.\n\nRefs: #${a.id}` })
      if (!bien) {
        const previo = estado.issues[a.id] ?? {}
        const fallos = (previo.fallosRelevo ?? 0) + 1
        estado.issues[a.id] = { ...previo, fallosRelevo: fallos }
        if (fallos === TOPE_FALLOS_RELEVO) plan.avisos.push(`relevo-fallido:${a.id}`)
        hechos.push({ id: a.id, accion: 'relevo-rechazado' }); continue
      }
      if (estado.issues[a.id]?.fallosRelevo) estado.issues[a.id] = { ...estado.issues[a.id], fallosRelevo: 0 }
    }
    const r = await dispararFn({ ...env, ETIQUETA, ISSUE_NUMERO: String(a.id), ISSUE_ESTADO: 'open', ES_PR: 'false' }, { fetch: f, log, auto: true })
    const accion = r?.accion ?? 'nada'
    hechos.push({ id: a.id, accion })
    if (accion === 'sin-rutina') {
      if (!estado.sinRutina) plan.avisos.push('sin-rutina')
      estado.sinRutina = new Date(ahora).toISOString()
      break // sin rutina no sirve seguir con las demás: se reintenta en REINTENTO_SIN_RUTINA_H
    }
    if (estado.sinRutina) { estado.sinRutina = null; plan.avisos.push('rutina-volvio') }
    if (['disparada', 'retomada', 'simulado'].includes(accion)) {
      const previo = estado.issues[a.id] ?? {}
      estado.issues[a.id] = { disparo: new Date(ahora).toISOString(), evaluado: false, sinVida: previo.sinVida ?? 0, fallosRelevo: previo.fallosRelevo ?? 0, motivo: a.motivo }
    }
  }
  // Se olvidan los issues que ya no tienen nada que mover (estado chico).
  for (const [id, x] of Object.entries(estado.issues)) if (x.evaluado && edadMin(x.disparo, ahora) > 24 * 60) delete estado.issues[id]
  for (const aviso of plan.avisos) {
    const [tipo, arg] = aviso.split(':')
    const texto = AVISOS[tipo]?.(arg)
    const parte = await contexto.pedir(`repos/${contexto.repo}/issues?labels=${encodeURIComponent(CFG.etiquetas.parte_diario)}&state=open&per_page=10`)
    const issue = ok(parte.status) && Array.isArray(parte.json) ? parte.json.find((i) => !i.pull_request) : null
    if (texto && issue) await contexto.pedir(`repos/${contexto.repo}/issues/${issue.number}/comments`, { method: 'POST', body: { body: texto } })
    log(`Aviso «${aviso}»${issue ? ` en el parte diario #${issue.number}` : ' (sin parte diario abierto: solo en el registro)'}.`)
  }
  const guardado = guardarFn(git, { sha: contexto.sha, estado, ahora })
  log(`RELANZADOR · ${hechos.map((h) => `#${h.id} ${h.accion}`).join(' · ') || 'nada que mover'}${guardado ? '' : ' · no pude guardar el estado (otra corrida lo hizo): la próxima pasada lo corrige'}`)
  return { codigo: 0, hechos, estado }
}

/**
 * `relevo-push` (fabrica-relevo.yml, sin secretos): el push de una rama de tarea trajo un estado.json en relevo →
 * lanza fabrica-vigia.yml con ese issue (workflow_dispatch sobre la rama de producción: solo ahí está el environment).
 * Un workflow_dispatch hecho con GITHUB_TOKEN sí lanza el otro workflow (excepción documentada de GitHub; el vigía ya
 * lanza así el motor de respaldo, DF-060).
 */
export async function relevoPush({ env = process.env, fetch: f = globalThis.fetch, log = console.log }) {
  const repo = env.GITHUB_REPOSITORY
  const rama = env.RAMA ?? ''
  const sha = env.SHA ?? ''
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '') || !/^[0-9a-f]{40}$/.test(sha) || !PREFIJOS.some((p) => rama.startsWith(`${p}/`))) {
    log('No es el push de una rama de tarea: nada que avisar.'); return { codigo: 0, issues: [] }
  }
  const pedir = crearPedir(env, f)
  const c = await pedir(`repos/${repo}/commits/${sha}`)
  const ids = [...new Set((ok(c.status) ? c.json?.files ?? [] : []).map((x) => /^\.fabrica\/tareas\/([a-z0-9][a-z0-9-]{0,59})\/estado\.json$/.exec(x?.filename ?? '')?.[1]).filter(Boolean))]
  const issues = []
  for (const id of ids) {
    const d = await pedir(`repos/${repo}/contents/.fabrica/tareas/${id}/estado.json?ref=${sha}`)
    let e = null
    try { e = JSON.parse(Buffer.from(d.json?.content ?? '', 'base64').toString('utf8').replace(/^﻿/, '')) } catch { /* ilegible */ }
    if (!e || e.rama !== rama || !esRelevo(e.espera) || !/^\d+$/.test(String(e.id))) continue
    // El job del vigía solo corre desde la rama por defecto del repo: se lanza sobre ella (la API la dice; si no, producción).
    const repoInfo = await pedir(`repos/${repo}`)
    const ref = (ok(repoInfo.status) && repoInfo.json?.default_branch) || CFG.repo.rama_produccion
    const r = await pedir(`repos/${repo}/actions/workflows/fabrica-vigia.yml/dispatches`, { method: 'POST', body: { ref, inputs: { issue: String(e.id) } } })
    log(ok(r.status) || r.status === 204 ? `Relevo de #${e.id}: avisé al relanzador.` : `No pude avisar el relevo de #${e.id} (${r.status}): lo toma la próxima pasada.`)
    issues.push(String(e.id))
  }
  if (!issues.length) log('El push no trae un relevo nuevo.')
  return { codigo: 0, issues }
}

// ── línea de comandos ──────────────────────────────────────────────────────────────────────────
export async function principal(argv, { env = process.env } = {}) {
  const args = [...argv]
  let soloIssue = null, salida = null
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--issue') { soloIssue = args[i + 1]; args.splice(i, 2); i-- }
    else if (args[i] === '--salida') { salida = args[i + 1]; args.splice(i, 2); i-- }
  }
  if (soloIssue !== null && !/^\d+$/.test(String(soloIssue))) soloIssue = null // vacío o raro = pasada completa
  const [sub] = args
  const git = crearGitActions()
  if (sub === 'decidir') return decidir({ env, git, soloIssue, salida })
  if (sub === 'actuar') return actuar({ env, git, soloIssue })
  if (sub === 'relevo-push') return relevoPush({ env })
  console.error('Uso: relanzador.mjs decidir [--issue N] [--salida <archivo>] · actuar [--issue N] · relevo-push'); return { codigo: 2 }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) {
  principal(process.argv.slice(2)).then((r) => process.exit(r.codigo ?? 0)).catch((err) => { console.error(`ERROR: ${err.message}`); process.exit(1) })
}

