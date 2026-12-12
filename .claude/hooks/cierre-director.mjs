// Stop (AM9 · ADR-027): en la NUBE, el director de la factory no termina la sesión con la tarea a medio
// camino. Solo actúa sin humano (`CLAUDE_CODE_REMOTE=true`, o `FABRICA_SIN_HUMANO=1` en el motor de respaldo,
// ADR-060) y si la rama actual es `<prefijo>/<N>-…` (el primer
// repo.prefijos_tarea de factory.config.json, AA11 · ADR-031; OK del responsable 2-nov-2026) con
// `.fabrica/tareas/<N>/estado.json`. Frena UNA vez el cierre ({"decision":"block"}) si:
//   - la etapa no es `cerrada` ni `bloqueada` y la tarea no está en espera;
//   - hay cambios sin commit en `.fabrica/tareas/<N>/`;
//   - la rama no está subida (HEAD distinto de origin/<rama>).
// Con `stop_hook_active` deja terminar (la sesión ya tuvo su aviso: p. ej. otra sesión trabaja la tarea); desde DF-109,
// si aun así la tarea quedó a medias y esta sesión tiene su lease, la deja en relevo («corte: la sesión terminó sin
// cerrar», scripts/fabrica/corte.mjs) para que el relanzador la retome al tiro. Con el lease PERDIDO deja terminar
// siempre y no toca nada (otra sesión es la dueña). Con agentes en segundo plano activos (sello de `latido.mjs`, menos
// de 10 min) no frena ni corta: el director espera su aviso de fin (FA-159) y la sesión sigue viva.
// Nunca bloquea por un error propio. En el PC no hace nada.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { configFactory } from '../../scripts/fabrica/config.mjs'
import { agentesActivos, esMarcaDeRama, marcas } from './lease-marca.mjs'
import { sinHumano } from './sin-humano.mjs'

const leer = (ruta) => { try { return readFileSync(ruta, 'utf8') } catch { return null } }

/** Rama actual leyendo `.git/HEAD` (sirve también en un worktree, donde `.git` es un archivo). */
export function ramaActual(raiz) {
  let gitDir = join(raiz, '.git')
  try {
    if (statSync(gitDir).isFile()) {
      const m = (leer(gitDir) ?? '').match(/^gitdir:\s*(.+)$/m)
      if (!m) return null
      gitDir = isAbsolute(m[1].trim()) ? m[1].trim() : resolve(raiz, m[1].trim())
    }
  } catch { return null }
  const m = (leer(join(gitDir, 'HEAD')) ?? '').match(/^ref:\s*refs\/heads\/(.+)$/m)
  return m ? m[1].trim() : null
}

/** Prefijo de las ramas de tarea; null si la config no se puede leer (entonces el hook no actúa). */
function prefijoTarea() {
  try { return configFactory().repo.prefijos_tarea[0] } catch { return null }
}

/** Número de la tarea de una rama `<prefijo>/<N>-<slug>`, o null. */
export function idDeRama(rama) {
  const p = prefijoTarea()
  const r = String(rama ?? '')
  if (!p || !r.startsWith(`${p}/`)) return null
  return (r.slice(p.length + 1).match(/^(\d+)-/) ?? [])[1] ?? null
}

/** Motivo por el que la etapa no está cerrada, o null. */
export function motivoEtapa(estado) {
  if (!estado || typeof estado !== 'object') return null
  if (['cerrada', 'bloqueada'].includes(estado.etapa) || estado.espera) return null
  return `la tarea #${estado.id ?? '?'} quedó en la etapa «${estado.etapa}» (sin cerrar, bloquear ni esperar)`
}

function gitReal(raiz, args) {
  const r = spawnSync('git', ['-C', raiz, ...args], { encoding: 'utf8', timeout: 20000 })
  return { ok: !r.error && r.status === 0, salida: (r.stdout ?? '').trim() }
}

/** Lista de pendientes (vacía = puede terminar). */
export function pendientes({ raiz, rama, id, git = gitReal }) {
  const p = []
  let estado = null
  try { estado = JSON.parse(leer(join(raiz, '.fabrica', 'tareas', id, 'estado.json')) ?? 'null') } catch { /* ilegible */ }
  const m = motivoEtapa(estado)
  if (m) p.push(m)
  const st = git(raiz, ['status', '--porcelain', '--', `.fabrica/tareas/${id}`])
  if (st.ok && st.salida) p.push(`hay cambios sin commit en .fabrica/tareas/${id}/`)
  const head = git(raiz, ['rev-parse', 'HEAD'])
  const remota = git(raiz, ['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${rama}`])
  if (head.ok && (!remota.ok || remota.salida !== head.salida)) p.push(`la rama ${rama} no está subida (falta git push origin ${rama})`)
  return p
}

export function razon(id, lista) {
  return `Cierre del director (AM9 · .claude/hooks/cierre-director.mjs): ${lista.join('; ')}. ` +
    `Sigue la skill fabrica hasta el PR, o usa «node scripts/fabrica/estado.mjs bloquear ${id} "<etapa>: <motivo>"» ` +
    `(§Bloqueo) o «esperar» (§Espera); luego commit y push de la rama. Si terminas a propósito (otra sesión ` +
    'trabaja la tarea, pausa), di por qué en tu cierre y vuelve a terminar: este aviso sale una sola vez.'
}

/** Todo el cierre. Devuelve el JSON de salida del hook o null. */
export function cerrar(entrada, { env = process.env, raiz = env.CLAUDE_PROJECT_DIR || entrada?.cwd || process.cwd(), git = gitReal, ahora = Date.now() } = {}) {
  if (!sinHumano(env) || entrada?.stop_hook_active) return null
  if (marcas(raiz).some((m) => m.perdido)) return null // DF-109: perdió el lease, termina sin tocar nada
  if (agentesActivos(raiz, ahora)) return null // FA-159: espera a sus agentes en segundo plano; la sesión sigue viva
  const rama = ramaActual(raiz)
  const id = idDeRama(rama)
  if (!id || !existsSync(join(raiz, '.fabrica', 'tareas', id, 'estado.json'))) return null
  const lista = pendientes({ raiz, rama, id, git })
  return lista.length ? { decision: 'block', reason: razon(id, lista) } : null
}

/**
 * DF-109 · segundo Stop (`stop_hook_active`): la sesión termina igual. Si la tarea de la rama sigue sin cerrar,
 * bloquear ni esperar y esta sesión tiene su lease (vivo, no perdido), la deja en relevo. → texto o null.
 */
export async function cortarSiQuedaAbierta(entrada, { env = process.env, raiz = env.CLAUDE_PROJECT_DIR || entrada?.cwd || process.cwd(), corte = null, ahora = Date.now() } = {}) {
  if (!sinHumano(env) || !entrada?.stop_hook_active) return null
  const propias = marcas(raiz)
  if (!propias.length || propias.some((m) => m.perdido)) return null
  if (agentesActivos(raiz, ahora)) return null // FA-159: sus agentes siguen; no es un corte
  const rama = ramaActual(raiz)
  const m = propias.find((x) => esMarcaDeRama(raiz, x, rama)) ?? null
  const id = m?.id ?? idDeRama(rama)
  if (!id) return null
  let estado = null
  try { estado = JSON.parse(leer(join(raiz, '.fabrica', 'tareas', String(id), 'estado.json')) ?? 'null') } catch { /* ilegible */ }
  if (!motivoEtapa(estado)) return null
  const c = corte ?? await import('../../scripts/fabrica/corte.mjs')
  return c.marcarCorte({ raiz, motivo: c.motivoDeCorte('sin-cerrar') }).salida
}

async function main() {
  let crudo = ''
  for await (const trozo of process.stdin) crudo += trozo
  try {
    const entrada = JSON.parse(crudo || '{}')
    const salida = cerrar(entrada)
    if (salida) process.stdout.write(JSON.stringify(salida))
    else {
      const corte = await cortarSiQuedaAbierta(entrada).catch(() => null)
      if (corte) console.error(`cierre-director: ${corte}`)
    }
  } catch { /* nunca bloquea por un error propio */ }
  process.exit(0)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
