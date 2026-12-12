// Marcas locales del lease de una tarea (DF-109 · latido). Solo `node:`: lo importan el hook `latido.mjs`, el cierre
// del director, `scripts/fabrica/latido.mjs` y `estado.mjs`, y tiene que ser barato (corre en cada herramienta).
//
// La marca vive en el directorio de git del clon (`.git/fabrica-lease-<N>.json`), nunca en el árbol de trabajo: no se
// commitea, no viaja a otra sesión y muere con el contenedor. La escribe `latido.mjs tomar`; la actualiza cada latido;
// `liberar` la borra. Si un latido es rechazado (otra sesión tomó el lease), queda con `perdido` y desde ahí los hooks
// bloquean el push y los agentes, y `estado.mjs` no escribe: la sesión zombi termina sin tocar nada.
//   { id, sesion, nonce, rama, ultimo (sha del último latido propio), latido (ISO), perdido (ISO|null), motivo }
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'

const RE_ID = /^[a-z0-9][a-z0-9-]{0,59}$/
const RE_MARCA = /^fabrica-lease-([a-z0-9][a-z0-9-]{0,59})\.json$/
const leer = (ruta) => { try { return readFileSync(ruta, 'utf8') } catch { return null } }

/** Directorio de git del clon en `raiz` (sigue el archivo `.git` de un worktree). null si no hay. */
export function dirGit(raiz) {
  const punto = join(raiz, '.git')
  try {
    if (statSync(punto).isDirectory()) return punto
    const m = (leer(punto) ?? '').match(/^gitdir:\s*(.+)$/m)
    if (!m) return null
    return isAbsolute(m[1].trim()) ? m[1].trim() : resolve(raiz, m[1].trim())
  } catch { return null }
}

export const rutaMarca = (gitDir, id) => join(gitDir, `fabrica-lease-${id}.json`)

/** La marca de la tarea `id`, o null. */
export function leerMarca(raiz, id) {
  const g = dirGit(raiz)
  if (!g || !RE_ID.test(String(id))) return null
  try { return JSON.parse(leer(rutaMarca(g, String(id))) ?? 'null') } catch { return null }
}

/** Todas las marcas del clon (vacío si no hay ninguna: el camino rápido de los hooks). */
export function marcas(raiz) {
  const g = dirGit(raiz)
  if (!g) return []
  let nombres = []
  try { nombres = readdirSync(g) } catch { return [] }
  const out = []
  for (const n of nombres) {
    const m = RE_MARCA.exec(n)
    if (!m) continue
    try { const x = JSON.parse(leer(join(g, n)) ?? 'null'); if (x && typeof x === 'object') out.push({ ...x, id: x.id ?? m[1] }) } catch { /* ilegible */ }
  }
  return out
}

/** Escritura atómica (temporal + rename). */
export function escribirMarca(raiz, marca) {
  const g = dirGit(raiz)
  if (!g) throw new Error('no encuentro el directorio de git del clon')
  if (!RE_ID.test(String(marca?.id))) throw new Error(`id inválido «${marca?.id}»`)
  mkdirSync(g, { recursive: true })
  const r = rutaMarca(g, String(marca.id))
  const tmp = `${r}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmp, JSON.stringify(marca, null, 2) + '\n', 'utf8')
  try { renameSync(tmp, r) } catch (e) { rmSync(tmp, { force: true }); throw e }
}

export function borrarMarca(raiz, id) {
  const g = dirGit(raiz)
  if (g && RE_ID.test(String(id))) rmSync(rutaMarca(g, String(id)), { force: true })
}

/** Texto con que se frena a una sesión que perdió el lease de #id. */
export const textoPerdido = (id, motivo) =>
  `perdiste #${id}: otra sesión tiene su lease${motivo ? ` (${motivo})` : ''}. Termina sin tocar nada: no subas, no lances agentes ni escribas el estado (DF-109)`

/** Rama actual leyendo `.git/HEAD` (sin lanzar git: corre en cada herramienta). null si HEAD está suelto. */
export function ramaDeHead(raiz) {
  const g = dirGit(raiz)
  if (!g) return null
  const m = (leer(join(g, 'HEAD')) ?? '').match(/^ref:\s*refs\/heads\/(.+)$/m)
  return m ? m[1].trim() : null
}

/**
 * ¿La marca es la de la tarea de la rama `rama`? Sí si la marca nombra esa rama, si la rama es `<prefijo>/<id>-…` con
 * el id de la marca, o si `.fabrica/tareas/<id>/estado.json` del árbol dice esa rama (una rama `claude/…` sin número).
 * Así una sesión que tomó el lease antes de crear o cambiar a su rama (SKILL §1) late igual en cuanto llega a ella.
 */
export function esMarcaDeRama(raiz, marca, rama) {
  if (!rama || !marca) return false
  if (marca.rama === rama) return true
  const n = /^[^/]+\/(\d+)-/.exec(rama)?.[1]
  if (n && String(marca.id) === n) return true
  try { return JSON.parse(leer(join(raiz, '.fabrica', 'tareas', String(marca.id), 'estado.json')) ?? 'null')?.rama === rama } catch { return false }
}

// Agentes en segundo plano (FA-159 · DF-109). El director que lanza agentes que
// vuelven en segundo plano termina su turno y espera su aviso de fin; la sesión sigue viva. Para que el cierre no la
// tome por muerta, `latido.mjs` sella `.git/fabrica-agentes-activos` al lanzar un agente y en cada herramienta de un
// subagente; con el sello fresco el cierre del director no frena ni deja la tarea en relevo. Si la sesión muere de
// verdad, el sello envejece y el lease vence solo (20 min): el relanzador la retoma igual.
export const AGENTES_VIVOS_MS = 10 * 60e3
const SELLO_AGENTES = 'fabrica-agentes-activos'

/** ¿La herramienta es de un subagente (trae `agent_id` o `agent_type`) o lanza uno (Agent/Task)? */
export const esDeAgente = (entrada) =>
  Boolean(entrada?.agent_id || entrada?.agent_type) || ['Agent', 'Task'].includes(entrada?.tool_name)

/** Sella la actividad de agentes con la hora `ahora` (fecha de modificación del sello). */
export function sellarAgentes(raiz, ahora = Date.now()) {
  const g = dirGit(raiz)
  if (!g) return
  const ruta = join(g, SELLO_AGENTES)
  writeFileSync(ruta, new Date(ahora).toISOString())
  try { utimesSync(ruta, new Date(ahora), new Date(ahora)) } catch { /* queda la hora del disco */ }
}

/** ¿Hubo actividad de agentes hace menos de `ventana` ms? */
export function agentesActivos(raiz, ahora = Date.now(), ventana = AGENTES_VIVOS_MS) {
  const g = dirGit(raiz)
  if (!g) return false
  try { const t = statSync(join(g, SELLO_AGENTES)).mtimeMs; return t <= ahora + 60e3 && ahora - t < ventana } catch { return false }
}
