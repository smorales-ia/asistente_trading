#!/usr/bin/env node
// Cierres pendientes (DF-110). Corre en `fabrica-vigia.yml` (job `vigia`, sin secretos), en cada pasada programada.
//
// Por qué existe: auto-merge.yml activa el auto-merge con el token del workflow (GITHUB_TOKEN), así que el merge lo
// hace github-actions[bot], y GitHub no crea corridas por eventos de ese token (salvo workflow_dispatch y
// repository_dispatch). Entonces `fabrica-cierre.yml` (`pull_request_target: closed`) no corre tras un auto-merge: el
// issue quedaba sin la etiqueta de integración ni el comentario, y la rama de la tarea seguía viva. Cuando mergea una
// persona, el cierre sí corre.
//
//   node scripts/fabrica/cierre-pendiente.mjs lanzar [--tope <n>] [--simular]
//
// Mira los PR de tareas mergeados a la rama de integración en los últimos VENTANA_DIAS (y hace más de GRACIA_MIN: el
// cierre del evento puede estar corriendo) y, para los que no tienen su cierre hecho, lanza `fabrica-cierre.yml` por
// workflow_dispatch (input `pr`; con GITHUB_TOKEN sí lanza el otro workflow), hasta `tope` por pasada. «Sin cierre»:
//   - la rama del PR sigue viva con la misma punta que se mergeó (el cierre la habría borrado), o
//   - el issue de la tarea (el número sale del nombre de la rama: <prefijo>/<N>-<slug>) no tiene la etiqueta de
//     integración, o
//   - el PR entró por auto-merge, su rama ya no está (el repo borra las ramas al mergear) y el número del issue no sale
//     del nombre (ramas `claude/*`, DF-075): se lanza una vez y el cierre lo resuelve con su estado.json.
// Nunca más de MAX_INTENTOS veces el mismo PR (cuenta los runs de fabrica-cierre.yml lanzados a mano: su título nombra
// el PR), así un cierre que no puede terminar no se lanza en cada pasada. El cierre es idempotente: no repite el
// comentario, no borra una rama que cambió ni un lease que latió después.
// Solo lee y lanza: no comenta, no etiqueta ni borra nada. Ante un error de lectura no lanza nada (sale 0); un error
// inesperado sale 1, y el paso del vigía lleva `continue-on-error` (nunca frena la medición ni al relanzador).
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { configFactory } from './config.mjs'
import { crearPedir } from './motor.mjs'

const CFG = configFactory()
export const WORKFLOW_CIERRE = 'fabrica-cierre.yml'
export const VENTANA_DIAS = 7
export const GRACIA_MIN = 15
export const MAX_INTENTOS = 2
export const TOPE_POR_PASADA = 3
// Título de los runs lanzados a mano (run-name de fabrica-cierre.yml): «cierre del PR #<N> (…)».
export const RE_TITULO_RUN = /^cierre del PR #(\d+)\b/
const MIN = 60e3
const ok = (s) => s >= 200 && s < 300

const INTEGRACION = CFG.repo.rama_integracion
const PREFIJOS = CFG.repo.prefijos_tarea
const BIBLIOTECARIO = Object.values(CFG.repo.ramas_bibliotecario ?? {})
const EN_INTEGRACION = CFG.etiquetas.en_integracion

const escapar = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** ¿Es una rama de tarea? (un prefijo de tarea y no del bibliotecario) */
export function esRamaDeTarea(rama, { prefijos = PREFIJOS, bibliotecario = BIBLIOTECARIO } = {}) {
  const r = String(rama ?? '')
  if (!/^[A-Za-z0-9._/-]+$/.test(r)) return false
  if (bibliotecario.some((b) => r === b || r.startsWith(`${b}/`))) return false
  return prefijos.some((p) => r.startsWith(`${p}/`))
}

/** Número del issue según el nombre de la rama (`<primer prefijo>/<N>-<slug>`, igual que fabrica-cierre.yml); si no, null. */
export function issueDeRama(rama, { prefijos = PREFIJOS } = {}) {
  const m = new RegExp(`^${escapar(prefijos[0])}/([0-9]+)-[A-Za-z0-9._-]+$`).exec(String(rama ?? ''))
  return m ? m[1] : null
}

/** Ramas vivas del remoto: Map rama → sha, de la salida de `git ls-remote --heads`. */
export function ramasDeLsRemote(texto) {
  const m = new Map()
  for (const l of String(texto ?? '').split(/\r?\n/)) {
    const x = /^([0-9a-f]{40})\s+refs\/heads\/(.+)$/.exec(l.trim())
    if (x) m.set(x[2], x[1])
  }
  return m
}

/** Cuántas veces se lanzó a mano el cierre de cada PR: Map número → veces (de los títulos de los runs). */
export function intentosDeRuns(runs) {
  const m = new Map()
  for (const r of Array.isArray(runs) ? runs : []) {
    const x = RE_TITULO_RUN.exec(String(r?.display_title ?? r?.name ?? ''))
    if (x) m.set(x[1], (m.get(x[1]) ?? 0) + 1)
  }
  return m
}

/**
 * Decisión pura. `prs` = PR cerrados (lista de la API), `ramas` = Map rama → sha, `conEtiqueta` = Set de números de
 * issues con la etiqueta de integración, `intentos` = Map PR → veces lanzado. Devuelve { lanzar: [{ pr, rama, issue,
 * motivo }], omitidos: [{ pr, motivo }] }, el PR más antiguo primero, hasta `tope`.
 */
export function pendientes({ prs = [], ramas = new Map(), conEtiqueta = new Set(), intentos = new Map(), ahora = Date.now(), repo,
  integracion = INTEGRACION, prefijos = PREFIJOS, bibliotecario = BIBLIOTECARIO, tope = TOPE_POR_PASADA,
  ventanaDias = VENTANA_DIAS, graciaMin = GRACIA_MIN, maxIntentos = MAX_INTENTOS } = {}) {
  const cands = []
  const omitidos = []
  for (const pr of Array.isArray(prs) ? prs : []) {
    const rama = pr?.head?.ref ?? ''
    const mergeado = Date.parse(pr?.merged_at ?? '')
    if (!pr?.number || !Number.isFinite(mergeado)) continue // cerrado sin mergear: ese cierre lo dispara una persona
    if (pr?.base?.ref !== integracion || pr?.head?.repo?.full_name !== repo) continue
    if (!esRamaDeTarea(rama, { prefijos, bibliotecario })) continue
    const edad = (ahora - mergeado) / MIN
    if (edad > ventanaDias * 24 * 60) continue
    const n = String(pr.number)
    if (edad < graciaMin) { omitidos.push({ pr: n, motivo: `mergeado hace ${Math.floor(edad)} min: su cierre puede estar corriendo` }); continue }
    const issue = issueDeRama(rama, { prefijos })
    const veces = intentos.get(n) ?? 0
    let motivo = null
    if (ramas.get(rama) === pr?.head?.sha) motivo = `la rama ${rama} sigue viva con la punta que se mergeó`
    else if (issue && !conEtiqueta.has(issue)) motivo = `el issue #${issue} no tiene la etiqueta ${EN_INTEGRACION}`
    else if (!issue && !ramas.has(rama) && pr?.auto_merge && veces === 0) motivo = 'entró por auto-merge y su cierre nunca se lanzó'
    if (!motivo) continue
    if (veces >= maxIntentos) { omitidos.push({ pr: n, motivo: `su cierre ya se lanzó ${veces} veces: lo revisa una persona` }); continue }
    cands.push({ pr: n, rama, issue, motivo, mergeado })
  }
  cands.sort((a, b) => a.mergeado - b.mergeado || Number(a.pr) - Number(b.pr))
  const lanzar = cands.slice(0, tope).map(({ mergeado, ...c }) => c)
  for (const c of cands.slice(tope)) omitidos.push({ pr: c.pr, motivo: `tope de ${tope} cierres por pasada: va en la próxima` })
  return { lanzar, omitidos }
}

/** Lee todo lo que hace falta. { datos } o { error }. */
export async function leer({ pedir, repo, git, ahora = Date.now(), ventanaDias = VENTANA_DIAS }) {
  const desde = new Date(ahora - ventanaDias * 24 * 60 * MIN).toISOString()
  const rp = await pedir(`repos/${repo}/pulls?state=closed&base=${encodeURIComponent(INTEGRACION)}&sort=updated&direction=desc&per_page=100`)
  if (!ok(rp.status) || !Array.isArray(rp.json)) return { error: `no pude leer los PR cerrados (${rp.status})` }
  const conEtiqueta = new Set()
  for (let pagina = 1; pagina <= 5; pagina++) {
    const ri = await pedir(`repos/${repo}/issues?labels=${encodeURIComponent(EN_INTEGRACION)}&state=all&since=${encodeURIComponent(desde)}&per_page=100&page=${pagina}`)
    if (!ok(ri.status) || !Array.isArray(ri.json)) return { error: `no pude leer los issues con la etiqueta ${EN_INTEGRACION} (${ri.status})` }
    for (const i of ri.json) if (!i.pull_request) conEtiqueta.add(String(i.number))
    if (ri.json.length < 100) break
  }
  const rr = await pedir(`repos/${repo}/actions/workflows/${WORKFLOW_CIERRE}/runs?event=workflow_dispatch&created=${encodeURIComponent(`>=${desde.slice(0, 10)}`)}&per_page=100`)
  // 404: el workflow aún no está en la rama por defecto (sin cierres lanzados todavía).
  if (rr.status !== 404 && (!ok(rr.status) || !Array.isArray(rr.json?.workflow_runs))) return { error: `no pude leer los runs de ${WORKFLOW_CIERRE} (${rr.status})` }
  let ramas
  try { ramas = ramasDeLsRemote(git(['ls-remote', '--heads', 'origin'])) } catch (e) { return { error: `no pude listar las ramas del remoto (${String(e?.message ?? e).split('\n')[0]})` } }
  return { datos: { prs: rp.json, conEtiqueta, intentos: intentosDeRuns(rr.json?.workflow_runs), ramas } }
}

/** `lanzar`: decide y lanza fabrica-cierre.yml por workflow_dispatch para cada PR pendiente. Sale siempre 0. */
export async function lanzar({ env = process.env, fetch: f = globalThis.fetch, git, ahora = Date.now(), tope = TOPE_POR_PASADA, simular = false, log = console.log }) {
  const repo = env.GITHUB_REPOSITORY || CFG.repo.github
  const pedir = crearPedir(env, f)
  const l = await leer({ pedir, repo, git, ahora })
  if (l.error) { log(`CIERRES · no lanzo nada: ${l.error}`); return { codigo: 0, lanzados: [] } }
  const plan = pendientes({ ...l.datos, ahora, repo, tope })
  const lanzados = []
  let ref = env.RAMA_POR_DEFECTO || null
  for (const c of plan.lanzar) {
    if (simular) { log(`#${c.pr} → (simulado) lanzaría el cierre (${c.motivo})`); continue }
    if (!ref) { const r = await pedir(`repos/${repo}`); ref = (ok(r.status) && r.json?.default_branch) || CFG.repo.rama_produccion }
    const r = await pedir(`repos/${repo}/actions/workflows/${WORKFLOW_CIERRE}/dispatches`, { method: 'POST', body: { ref, inputs: { pr: c.pr } } })
    if (ok(r.status)) { lanzados.push(c.pr); log(`#${c.pr} → lancé su cierre (${c.motivo})`) }
    else log(`#${c.pr} → no pude lanzar su cierre (${r.status}): la próxima pasada lo intenta otra vez`)
  }
  for (const o of plan.omitidos) log(`#${o.pr} no (${o.motivo})`)
  if (!plan.lanzar.length && !plan.omitidos.length) log('CIERRES · ningún PR de tarea mergeado sin su cierre.')
  return { codigo: 0, lanzados, plan }
}

// ── línea de comandos ──────────────────────────────────────────────────────────────────────────
export async function principal(argv, { env = process.env } = {}) {
  const args = [...argv]
  let tope = TOPE_POR_PASADA, simular = false
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--tope') { const n = Number(args[i + 1]); if (Number.isInteger(n) && n >= 0) tope = n; args.splice(i, 2); i-- }
    else if (args[i] === '--simular') { simular = true; args.splice(i, 1); i-- }
  }
  if (args[0] !== 'lanzar') { console.error('Uso: cierre-pendiente.mjs lanzar [--tope <n>] [--simular]'); return { codigo: 2 } }
  const git = (a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  return lanzar({ env, git, tope, simular })
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) {
  principal(process.argv.slice(2)).then((r) => process.exit(r.codigo ?? 0)).catch((err) => { console.error(`ERROR: ${err.message}`); process.exit(1) })
}
