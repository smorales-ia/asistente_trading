// Marca al morir (DF-109): cuando una sesión sin humano se corta con la tarea a medias, deja la tarea «en relevo»
// para que el relanzador la vuelva a disparar al tiro, en vez de esperar a que el lease venza.
// Lo usan dos hooks: `.claude/hooks/corte-sesion.mjs` (StopFailure: la API cortó el turno, p. ej. límite de uso) y
// `.claude/hooks/cierre-director.mjs` (Stop con `stop_hook_active`: la sesión termina sin cerrar la tarea).
// Pasos: `estado.mjs esperar <N> "relevo de sesión · corte: …"`, commit SOLO de estado.json, soltar el lease
// (latido «libre») y push de la rama. Nunca commitea otros cambios ni fuerza nada; si la sesión perdió el lease, no
// toca nada. Si el push es rechazado (otra sesión avanzó la rama), lo deja así.
import fs from 'node:fs'
import path from 'node:path'

import { esMarcaDeRama, leerMarca, marcas } from '../../.claude/hooks/lease-marca.mjs'
import { configFactory } from './config.mjs'
import { esperar, leer } from './estado.mjs'
import { MOTIVO_RELEVO } from './frenos.mjs'
import { crearGitLatido, liberar } from './latido.mjs'

const TERMINADAS = new Set(['cerrada', 'bloqueada'])

/** Motivo de relevo de un corte. `reset` (ISO) solo en el límite de uso. */
export function motivoDeCorte(tipo, { reset = null, error = null } = {}) {
  if (tipo === 'limite') return `${MOTIVO_RELEVO} · corte: límite de uso${reset ? ` · reset ${reset}` : ''}`
  if (tipo === 'api') return `${MOTIVO_RELEVO} · corte: error de la API (${String(error ?? 'desconocido').replace(/[^\w -]/g, '').slice(0, 40)})`
  if (tipo === 'sin-cerrar') return `${MOTIVO_RELEVO} · corte: la sesión terminó sin cerrar`
  return `${MOTIVO_RELEVO} · corte: sin señal`
}

/** Hora de reset ISO dicha en un motivo de relevo («· reset <ISO>»), o null. */
export const resetDeMotivo = (motivo) => {
  const m = / · reset (\d{4}-\d\d-\d\dT[\d:.]+Z)\b/.exec(String(motivo ?? ''))
  return m && Number.isFinite(Date.parse(m[1])) ? m[1] : null
}

const ZONA_HORA = /\b(?:resets?|reset at|reinicia|try again)\b[^0-9]{0,20}(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s*\(([A-Za-z_]+\/[A-Za-z_]+)\))?/i
/**
 * Hora de reset del cupo a partir del texto del error (StopFailure trae `error_details`): un ISO, un epoch en
 * segundos, o «resets 3pm (America/Santiago)». Devuelve ISO (UTC) o null si no se entiende.
 */
export function resetDe(texto, ahora = Date.now()) {
  const t = String(texto ?? '')
  const iso = /\b(\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d))\b/.exec(t)
  if (iso && Number.isFinite(Date.parse(iso[1]))) return new Date(Date.parse(iso[1])).toISOString()
  const ep = /\b(1[7-9]\d{8})\b/.exec(t)
  if (ep) return new Date(Number(ep[1]) * 1000).toISOString()
  const m = ZONA_HORA.exec(t)
  if (!m) return null
  let h = Number(m[1]) % 12
  if (!m[3]) h = Number(m[1])
  else if (m[3].toLowerCase() === 'pm') h += 12
  const minutos = Number(m[2] ?? 0)
  if (h > 23 || minutos > 59) return null
  const zona = m[4] ?? 'UTC'
  // Próxima vez que el reloj de `zona` marque h:mm, buscando minuto a minuto en las próximas 24 h (simple y exacto).
  let fmt
  try { fmt = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) } catch { return null }
  const inicio = Math.ceil(ahora / 60e3) * 60e3
  for (let k = 0; k <= 24 * 60; k++) {
    const x = inicio + k * 60e3
    const [hh, mm] = fmt.format(x).split(':').map(Number)
    if (hh === h && mm === minutos) return new Date(x).toISOString()
  }
  return null
}

/** Id de la tarea de la rama actual: por la marca del lease, por el nombre `<prefijo>/<N>-…` o por su estado.json. */
export function tareaDeRama(raiz, rama, prefijos = configFactory().repo.prefijos_tarea) {
  if (!rama) return null
  const m = marcas(raiz).find((x) => esMarcaDeRama(raiz, x, rama))
  if (m) return String(m.id)
  for (const p of prefijos) {
    const x = new RegExp(`^${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/(\\d+)-`).exec(rama)
    if (x) return x[1]
  }
  const dir = path.join(raiz, '.fabrica', 'tareas')
  let ids = []
  try { ids = fs.readdirSync(dir) } catch { return null }
  for (const id of ids) {
    try { if (JSON.parse(fs.readFileSync(path.join(dir, id, 'estado.json'), 'utf8')).rama === rama) return id } catch { /* no es */ }
  }
  return null
}

/**
 * Deja en relevo la tarea de la rama actual. → { hecho: bool, salida }.
 * `git` = crearGitLatido(…) (devuelve stdout o lanza). `motivo` = motivoDeCorte(…).
 */
export function marcarCorte({ raiz, motivo, git = crearGitLatido('git', raiz), scope = configFactory().commits.scope_por_defecto }) {
  let rama = null
  try { rama = git(['branch', '--show-current']).trim() } catch { /* sin rama */ }
  const id = tareaDeRama(raiz, rama)
  if (!id) return { hecho: false, salida: `SIN CORTE · la rama ${rama || '(ninguna)'} no es de una tarea` }
  const lease = leerMarca(raiz, id)
  if (lease?.perdido) return { hecho: false, salida: `SIN CORTE · #${id}: esta sesión perdió el lease (otra la trabaja)` }
  let e
  try { e = leer(raiz, id) } catch (err) { return { hecho: false, salida: `SIN CORTE · #${id} sin estado legible (${err.message})` } }
  const soltar = () => (lease ? liberar({ git, raiz, id, motivo: motivo.replace(`${MOTIVO_RELEVO} · `, '') }).salida : 'sin lease')
  if (e.rama !== rama) return { hecho: false, salida: `SIN CORTE · el estado de #${id} es de otra rama (${e.rama})` }
  if (TERMINADAS.has(e.etapa) || e.espera) return { hecho: false, salida: `SIN CORTE · #${id} ya está ${e.espera ? 'en espera' : e.etapa} · ${soltar()}` }
  try { esperar(raiz, id, motivo) } catch (err) { return { hecho: false, salida: `SIN CORTE · ${err.message}` } }
  const ruta = `.fabrica/tareas/${id}/estado.json`
  try {
    git(['add', '--', ruta])
    git(['commit', '-q', '-m', `chore(${scope}): #${id} relevo · ${motivo.replace(`${MOTIVO_RELEVO} · `, '')}`, '--', ruta])
  } catch (err) { return { hecho: false, salida: `SIN CORTE · no pude commitear el relevo de #${id} (${err.message})` } }
  // Primero se suelta el lease y después se sube la rama: el push dispara el relevo al tiro (fabrica-relevo.yml) y la
  // sesión nueva tiene que encontrar el lease libre.
  const suelto = lease ? liberar({ git, raiz, id, motivo: motivo.replace(`${MOTIVO_RELEVO} · `, '') }) : { codigo: 0, salida: 'sin lease' }
  // Si al soltarlo resulta que ya no era nuestro (otra sesión lo tomó), no se sube nada: la rama es de la otra.
  if (suelto.codigo === 3) return { hecho: false, salida: `SIN CORTE · #${id}: ${suelto.salida} (el relevo queda solo en este clon)` }
  try { git(['push', '-q', 'origin', `HEAD:refs/heads/${rama}`]) } catch (err) {
    return { hecho: false, salida: `SIN CORTE · no pude subir ${rama} (${err.message}) · ${suelto.salida}` }
  }
  return { hecho: true, salida: `RELEVO · #${id} · ${motivo} · ${suelto.salida}` }
}
