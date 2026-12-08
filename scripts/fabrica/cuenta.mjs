#!/usr/bin/env node
// Cambio de cuenta de Claude de la factory (DF-092). Lo corre `.github/workflows/fabrica-cuenta.yml` cuando el
// responsable aprieta «Run workflow» en GitHub → Actions → fabrica-cuenta y elige la cuenta (max o pro). En una corrida:
//   1. Deja la cuenta elegida en el repo: si existe la etiqueta etiquetas.cuenta_pro, manda la Pro; si no, la Max. La
//      lee el disparo (disparo.mjs) para saber a qué rutina «Fábrica» llamar. Es una etiqueta y no una variable porque
//      el token del workflow no puede escribir variables de Actions y sí etiquetas.
//   2. Da por cortado lo que la cuenta anterior dejó a medias: cada tarea viva de un issue `fabrica` abierto que no esté
//      ya en espera ni esperando las respuestas del responsable queda «en relevo de sesión» en su rama (estado.mjs
//      esperar, commit y push). Así nadie espera el candado de 3 h del reanudador.
//   3. Llama a la rutina «Fábrica» de la cuenta nueva por cada issue `fabrica` abierto con trabajo: la tarea que quedó en
//      relevo o en espera (la retoma) o el issue que nunca arrancó (lo empieza). Usa disparar() de disparo.mjs, con sus
//      mismos filtros (permiso de quien apretó el botón, pausa, motor, ramas) y sus avisos en el issue.
// Con la factory en pausa, con el motor de respaldo mandando o si eso no se puede saber, solo cambia la cuenta (paso 1).
//
// Entra por env: CUENTA (max|pro), REMITENTE (quien apretó el botón), GITHUB_TOKEN, GITHUB_REPOSITORY,
//   FABRICA_FIRE_URL / FABRICA_FIRE_TOKEN (Max), FABRICA_FIRE_URL_PRO / FABRICA_FIRE_TOKEN_PRO (Pro),
//   DISPARO_SIMULAR=1 → dice lo que haría, sin escribir nada (ni etiqueta, ni ramas, ni rutinas, ni comentarios).
// Sale 0 si la cuenta quedó cambiada (aunque alguna tarea no se haya podido mover: lo dice); 1 si no se pudo cambiar.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { configFactory } from './config.mjs'
import { CUENTAS, disparar, ETIQUETA, ETIQUETA_CUENTA_PRO, ETIQUETA_PAUSA, ETIQUETA_RESPALDO } from './disparo.mjs'
import { esperar } from './estado.mjs'
import { crearGit, esperaRespuestas, leaseVivo, listarTareas, MOTIVO_RELEVO, traerRamas } from './frenos.mjs'

const CFG = configFactory()
const API = 'https://api.github.com'
const TERMINADAS = new Set(['cerrada', 'bloqueada'])
// Tope de llamadas a la rutina por corrida: la API de rutinas admite 30 por hora; el resto lo toma el reanudador.
export const TOPE_DISPAROS = 10
const BOT = { nombre: 'github-actions[bot]', correo: '41898282+github-actions[bot]@users.noreply.github.com' }

export const nombreCuenta = (cuenta) => (cuenta === 'pro' ? 'Pro' : 'Max')
export const motivoRelevo = (cuenta) =>
  `${MOTIVO_RELEVO}: la factory pasó a la cuenta ${nombreCuenta(cuenta)} y la sesión de la cuenta anterior quedó cortada`

/**
 * Qué hacer con cada issue `fabrica` abierto (números) según sus tareas en ramas remotas (listarTareas de frenos.mjs).
 * Devuelve { relevo: [tarea], disparos: [número], omitidos: [{ numero, motivo }] }, en orden de número:
 * - sin tarea viva → se dispara (el issue nunca arrancó, o su sesión murió antes de crear la rama);
 * - tanda que espera las respuestas del responsable → nada (la mueve su señal, no una sesión nueva);
 * - tarea en espera (reserva, cupo o relevo) → se dispara: la sesión nueva revisa si ya puede seguir;
 * - cualquier otra tarea viva → relevo y se dispara (su sesión era de la cuenta anterior).
 * Una rama duplicada (DF-060) no cuenta: la tarea es la original.
 */
export function planificar({ issues = [], tareas = [] } = {}) {
  const relevo = [], disparos = [], omitidos = []
  const numeros = [...new Set(issues.map(Number).filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b)
  for (const numero of numeros) {
    const t = tareas.find((x) => x.id === String(numero) && !x.mergeada && !TERMINADAS.has(x.etapa) && !x.duplicada)
    if (!t) { disparos.push(numero); continue }
    if (esperaRespuestas(t)) { omitidos.push({ numero, motivo: 'la tanda espera tus respuestas' }); continue }
    if (!t.espera) relevo.push(t)
    disparos.push(numero)
  }
  return { relevo, disparos, omitidos }
}

/** Scope del commit de la rama: el de su último commit «tipo(scope): …»; si no se ve, el por defecto del proyecto. */
export function scopeDeAsunto(asunto) {
  return /^[a-z]+\(([\w-]+)\)!?:/.exec(String(asunto ?? '').trim())?.[1] ?? CFG.commits.scope_por_defecto
}

/**
 * Deja una tarea en relevo en su rama: worktree aparte desde origin/<rama>, `estado.mjs esperar`, commit y push.
 * Si alguien subió a la rama después de traerla, el push se rechaza y la tarea no se toca (su sesión está viva).
 */
export function moverARelevo(t, { git, cuenta, esperarFn = esperar, tmp = os.tmpdir(), simular = false, log = console.log, motivo = null, mensaje = null }) {
  if (simular) { log(`(simulado) dejaría #${t.id} en relevo en ${t.rama}.`); return true }
  const dir = fs.mkdtempSync(path.join(tmp, `relevo-${t.id}-`))
  try {
    git(['worktree', 'add', '--detach', dir, t.ref ?? `origin/${t.rama}`])
    const asunto = git(['-C', dir, 'log', '-1', '--format=%s'])
    const e = esperarFn(dir, t.id, motivo ?? motivoRelevo(cuenta))
    if (e?.sinCambios) { log(`#${t.id} ya estaba en relevo.`); return true }
    git(['-C', dir, 'add', '--', `.fabrica/tareas/${t.id}`])
    git(['-C', dir, '-c', `user.name=${BOT.nombre}`, '-c', `user.email=${BOT.correo}`, 'commit', '--quiet', '-m', mensaje ? mensaje(scopeDeAsunto(asunto)) :
      `chore(${scopeDeAsunto(asunto)}): #${t.id} relevo por cambio de cuenta\n\n` +
      `La factory pasó a la cuenta ${nombreCuenta(cuenta)} (botón fabrica-cuenta, DF-092): la sesión de la cuenta anterior\n` +
      `quedó cortada y la tarea sigue sin esperar el candado de 3 h.\n\nRefs: #${t.id}`])
    git(['-C', dir, 'push', '--quiet', 'origin', `HEAD:refs/heads/${t.rama}`])
    log(`#${t.id} quedó en relevo en ${t.rama}.`)
    return true
  } catch (err) {
    log(`No pude dejar #${t.id} en relevo (${String(err?.message ?? err).split('\n')[0]}): no la retomo.`)
    return false
  } finally {
    try { git(['worktree', 'remove', '--force', dir]) } catch { /* ya no está */ }
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

export async function cambiarCuenta(env, deps = {}) {
  const { fetch: f = globalThis.fetch, log = console.log, git = crearGit(), traer = traerRamas, listar = listarTareas,
    esperarFn = esperar, tmp = os.tmpdir(), disparo = disparar } = deps
  const cuenta = String(env.CUENTA ?? '').trim().toLowerCase()
  if (!CUENTAS.includes(cuenta)) throw new Error(`CUENTA debe ser ${CUENTAS.join(' o ')} (vino «${env.CUENTA ?? ''}»)`)
  const repo = env.GITHUB_REPOSITORY
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('falta GITHUB_REPOSITORY')
  const simular = env.DISPARO_SIMULAR === '1'
  const cabeceras = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.GITHUB_TOKEN}`, 'X-GitHub-Api-Version': '2022-11-28' }
  const estado = (ruta, op = {}) => f(`${API}/${ruta}`, { ...op, headers: { ...cabeceras, ...(op.body ? { 'Content-Type': 'application/json' } : {}) } })
    .then((r) => r, () => ({ ok: false, status: 0, json: async () => null }))

  // 1. La cuenta: la etiqueta existe = Pro. Crearla dos veces responde 422 y borrarla sin que exista, 404: las dos valen.
  if (simular) log(`(simulado) dejaría la cuenta ${nombreCuenta(cuenta)} (${cuenta === 'pro' ? 'crear' : 'borrar'} la etiqueta ${ETIQUETA_CUENTA_PRO}).`)
  else {
    const r = cuenta === 'pro'
      ? await estado(`repos/${repo}/labels`, { method: 'POST', body: JSON.stringify({ name: ETIQUETA_CUENTA_PRO, color: '075899',
        description: 'La factory trabaja con la cuenta Pro de Claude (DF-092). Se cambia con el workflow fabrica-cuenta.' }) })
      : await estado(`repos/${repo}/labels/${ETIQUETA_CUENTA_PRO}`, { method: 'DELETE' })
    const bien = r.ok || (cuenta === 'pro' ? r.status === 422 : r.status === 404)
    if (!bien) throw new Error(`no pude dejar la cuenta ${nombreCuenta(cuenta)}: GitHub respondió ${r.status || 'sin conexión'}`)
    log(`Cuenta de la factory: ${nombreCuenta(cuenta)}.`)
  }

  // 2. Pausa y motor: con la factory en pausa o el respaldo mandando, no se mueve nada más (falla cerrado si no se sabe).
  const pausa = (await estado(`repos/${repo}/labels/${ETIQUETA_PAUSA}`)).status
  const respaldo = (await estado(`repos/${repo}/labels/${ETIQUETA_RESPALDO}`)).status
  if (pausa !== 404 || respaldo !== 404) {
    const por = pausa !== 404 ? (pausa >= 200 && pausa < 300 ? 'la factory está en pausa' : `no pude revisar la pausa (${pausa})`)
      : (respaldo >= 200 && respaldo < 300 ? 'manda el motor de respaldo' : `no pude revisar qué motor manda (${respaldo})`)
    log(`No retomo nada: ${por}. La cuenta sí quedó cambiada.`)
    return { cuenta, relevo: [], disparos: [], omitidos: [], detenido: por }
  }

  // 3. Issues `fabrica` abiertos (sin PR) y sus tareas en las ramas.
  const ri = await estado(`repos/${repo}/issues?labels=${encodeURIComponent(ETIQUETA)}&state=open&per_page=100`)
  if (!ri.ok) throw new Error(`no pude leer los issues «${ETIQUETA}» (GitHub respondió ${ri.status || 'sin conexión'})`)
  const issues = ((await ri.json()) ?? []).filter((i) => !i?.pull_request).map((i) => i.number)
  traer(git)
  const plan = planificar({ issues, tareas: listar(git) })
  for (const o of plan.omitidos) log(`#${o.numero}: no la toco (${o.motivo}).`)

  // 4. Relevo de lo cortado. Si una no se pudo mover, no se dispara (su sesión puede estar viva).
  const fallidas = new Set()
  // DF-109: una tarea con el lease vivo tiene una sesión que late: no se le escribe nada (ni el relevo) ni se dispara.
  for (const t of plan.relevo) {
    if (leaseVivo(t)) { log(`#${t.id}: su lease está vivo (sesión ${t.ultimoLatido?.sesion ?? '?'}): no la toco.`); fallidas.add(Number(t.id)); continue }
    if (!moverARelevo(t, { git, cuenta, esperarFn, tmp, simular, log })) fallidas.add(Number(t.id))
  }

  // 5. La rutina «Fábrica» de la cuenta nueva, issue por issue (sus filtros y avisos son los del disparo).
  const disparos = []
  for (const numero of plan.disparos.filter((n) => !fallidas.has(n))) {
    if (disparos.length >= TOPE_DISPAROS) { log(`Tope de ${TOPE_DISPAROS} sesiones por corrida: #${numero} y los siguientes los toma el reanudador.`); break }
    const r = await disparo({ ...env, CUENTA: cuenta, ETIQUETA, ISSUE_NUMERO: String(numero), ISSUE_ESTADO: 'open', ES_PR: 'false' }, { fetch: f, log })
    disparos.push({ numero, accion: r?.accion ?? 'nada' })
  }
  if (!plan.disparos.length) log('No había issues «fabrica» con trabajo pendiente.')
  return { cuenta, relevo: plan.relevo.map((t) => t.id).filter((id) => !fallidas.has(Number(id))), disparos, omitidos: plan.omitidos }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) {
  cambiarCuenta(process.env)
    .then((r) => console.log(`Listo · cuenta ${nombreCuenta(r.cuenta)} · relevo: ${r.relevo.map((n) => `#${n}`).join(', ') || 'ninguna'} · ` +
      `sesiones: ${r.disparos.map((d) => `#${d.numero} ${d.accion}`).join(', ') || 'ninguna'}`))
    .catch((err) => { console.error(`ERROR: ${err.message}`); process.exit(1) })
}
