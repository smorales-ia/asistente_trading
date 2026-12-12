// PreToolUse y PostToolUse (matcher «*») · latido de la sesión dueña de una tarea y freno del zombi (DF-109).
//
// Corre en cada herramienta de la sesión y de sus subagentes (los hooks de settings.json también corren en las
// herramientas de los agentes: candado.mjs y ceguera.mjs lo usan desde AM8). Camino rápido: si el clon no tiene ninguna
// marca de lease (`.git/fabrica-lease-<N>.json`, la deja `scripts/fabrica/latido.mjs tomar`), sale al tiro. Con marca:
//   - si la marca está «perdida» (otra sesión tomó el lease): bloquea `git push` y lanzar agentes (Agent/Task) con
//     «perdiste #N: termina sin tocar nada». Lo demás (leer, cerrar) pasa: la sesión termina sola;
//   - antes de un `git push` o de lanzar un agente, compara la punta remota del lease con su último latido
//     (`git ls-remote`, ~1 s, con caché de 60 s): si no es suya, la marca queda perdida y bloquea;
//   - si el último latido tiene `motores.vigia.latido_min` (5) o más, lanza en segundo plano
//     `node scripts/fabrica/latido.mjs latir <N> --si-toca` (sin esperar: la herramienta no se demora);
//   - lanzar un agente (Agent/Task) o una herramienta de un subagente sella `.git/fabrica-agentes-activos`: con ese
//     sello fresco el cierre del director no toma por muerta a una sesión que espera a sus agentes (FA-159).
// Con una herramienta larga (hasta 10 min, BASH_DEFAULT_TIMEOUT_MS) el lease no vence: late antes de empezarla y
// vence a los 20 min. Nunca bloquea por un error propio (sin onFailure): un hook caído no frena a nadie.
// Solo `node:` y esta carpeta: corre en cada herramienta y tiene que ser barato.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { borrarMarca, dirGit, escribirMarca, esDeAgente, esMarcaDeRama, leerMarca, marcas, ramaDeHead, sellarAgentes, textoPerdido } from './lease-marca.mjs'

export const CACHE_MS = 60e3
const MIN = 60e3
const RE_PUSH = /\bgit(?:\.exe)?["']?(?:\s+-[cC]\s+\S+)*\s+push\b/
const HERRAMIENTAS_AGENTE = new Set(['Agent', 'Task'])

/** Minutos entre latidos según factory.config.json (5 si no se puede leer). */
export function latidoMin(raiz) {
  try {
    const c = JSON.parse(readFileSync(join(raiz, 'factory.config.json'), 'utf8'))
    const n = Number(c?.motores?.vigia?.latido_min)
    return Number.isInteger(n) && n >= 1 ? n : 5
  } catch { return 5 }
}

/** ¿La herramienta es de las que el zombi no puede usar? */
export function esDelicada(entrada) {
  const nombre = entrada?.tool_name ?? ''
  if (HERRAMIENTAS_AGENTE.has(nombre)) return 'lanzar agentes'
  const cmd = entrada?.tool_input?.command
  if ((nombre === 'Bash' || nombre === 'PowerShell') && typeof cmd === 'string' && RE_PUSH.test(cmd)) return 'git push'
  return null
}

/** Punta remota del lease de #id con `git ls-remote` (null = la rama ya no existe; lanza si no se pudo leer). */
export function puntaRemota(raiz, id) {
  const ref = `refs/heads/fabrica-latido/${id}`
  const out = execFileSync('git', ['-C', raiz, 'ls-remote', 'origin', ref], { encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  const l = out.trim().split('\n').find((x) => x.endsWith(`\t${ref}`))
  return l ? l.split('\t')[0] : null
}

/**
 * Decisión pura: { bloquear: motivo|null, latir: [ids], marcar: [marca nueva], verificados: [{ id, sha }], borrar: [ids] }.
 * Solo cuenta la marca de la tarea de la rama actual (`esDeRama(m)`): una sesión que pasó a otra tarea, o un `robar` en
 * el PC que quedó sin soltar, no sigue latiendo un lease ajeno a lo que hace (ese lease vence solo). Las demás marcas
 * solo se revisan ante una herramienta delicada: si su rama de lease ya no existe (la tarea cerró), se borran.
 * `punta(id)` devuelve la punta remota (o lanza); se llama ante una herramienta delicada y sin caché fresca (`cache(id)`
 * → { sha, hora }). Si la punta no calza, `releer(id)` vuelve a leer la marca (un latido en segundo plano pudo subir y
 * anotarla): solo si sigue sin calzar, el lease se perdió. `esperarLatido(id)` espera unos segundos a que termine un
 * latido en curso antes de verificar (nunca se salta la verificación).
 */
export function decidir(entrada, { lista, ahora = Date.now(), minutos = 5, punta, cache = () => null, releer = () => null,
  esperarLatido = () => {}, esDeRama = () => true }) {
  const r = { bloquear: null, latir: [], marcar: [], verificados: [], borrar: [] }
  if (!lista.length) return r
  const delicada = esDelicada(entrada)
  for (const m of lista) {
    if (!esDeRama(m)) {
      if (delicada) {
        let p
        try { p = punta(m.id) } catch { p = undefined }
        if (p === null) r.borrar.push(m.id) // la tarea cerró (fabrica-cierre borró su lease): la marca ya no sirve
      }
      continue
    }
    if (m.perdido) {
      if (delicada && !r.bloquear) r.bloquear = textoPerdido(m.id, m.motivo)
      continue
    }
    if (delicada) {
      esperarLatido(m.id)
      const c = cache(m.id)
      const fresca = c && c.sha === m.ultimo && ahora - Date.parse(c.hora ?? '') < CACHE_MS
      if (!fresca) {
        let p
        try { p = punta(m.id) } catch { p = undefined } // sin red: no se adivina, pasa
        if (p !== undefined) {
          const actual = p === m.ultimo ? m : (releer(m.id) ?? m)
          if (p !== actual.ultimo && !actual.perdido) {
            const motivo = p ? 'la punta del lease ya no es tu último latido' : 'la rama del lease ya no existe'
            r.marcar.push({ ...actual, perdido: new Date(ahora).toISOString(), motivo })
            if (!r.bloquear) r.bloquear = textoPerdido(m.id, motivo)
            continue
          }
          r.verificados.push({ id: m.id, sha: p })
        }
      }
    }
    if (!(ahora - Date.parse(m.latido ?? '') < minutos * MIN)) r.latir.push(m.id)
  }
  return r
}

/** Lanza el latido en segundo plano, como mucho uno por minuto y por tarea (sello en .git). */
function lanzarLatido(raiz, id, ahora) {
  const g = dirGit(raiz)
  const sello = join(g, `fabrica-latido-${id}.lanzado`)
  try { if (ahora - statSync(sello).mtimeMs < MIN) return } catch { /* no hay sello */ }
  try { writeFileSync(sello, new Date(ahora).toISOString()) } catch { return }
  const script = join(raiz, 'scripts/fabrica/latido.mjs')
  if (!existsSync(script)) return
  const p = spawn(process.execPath, [script, 'latir', String(id), '--si-toca', '--raiz', raiz], { cwd: raiz, detached: true, stdio: 'ignore' })
  p.on('error', () => {})
  p.unref()
}

async function main() {
  let crudo = ''
  for await (const trozo of process.stdin) crudo += trozo
  try {
    const entrada = JSON.parse(crudo || '{}')
    const raiz = process.env.CLAUDE_PROJECT_DIR || entrada.cwd || process.cwd()
    const lista = marcas(raiz)
    if (!lista.length) process.exit(0)
    const ahora = Date.now()
    // Agentes en segundo plano: lanzar uno o usar una herramienta desde uno sella su actividad (lease-marca.mjs).
    if (esDeAgente(entrada)) { try { sellarAgentes(raiz, ahora) } catch { /* sin disco: sigue */ } }
    const g = dirGit(raiz)
    const rutaCache = (id) => join(g, `fabrica-lease-${id}.verificado`)
    const cache = (id) => { try { return JSON.parse(readFileSync(rutaCache(id), 'utf8')) } catch { return null } }
    // Un latido en curso (su candado) puede estar subiendo: se espera hasta 3 s y después se verifica igual.
    const esperarLatido = (id) => { const lock = join(g, `fabrica-latido-${id}.lock`); const fin = Date.now() + 3000; while (existsSync(lock) && Date.now() < fin) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100) }
    const rama = ramaDeHead(raiz)
    const r = decidir(entrada, { lista, ahora, minutos: latidoMin(raiz), punta: (id) => puntaRemota(raiz, id), cache,
      releer: (id) => leerMarca(raiz, id), esperarLatido, esDeRama: (m) => esMarcaDeRama(raiz, m, rama) })
    for (const id of r.borrar) { try { borrarMarca(raiz, id) } catch { /* sigue */ } }
    for (const m of r.marcar) { try { escribirMarca(raiz, m) } catch { /* sin disco: sigue */ } }
    for (const v of r.verificados) { try { writeFileSync(rutaCache(v.id), JSON.stringify({ sha: v.sha, hora: new Date(ahora).toISOString() })) } catch { /* sigue */ } }
    // Solo en PreToolUse se bloquea (PostToolUse ya corrió la herramienta); el latido se lanza en los dos.
    if (r.bloquear && entrada.hook_event_name !== 'PostToolUse') {
      console.error(`Lease de la tarea (.claude/hooks/latido.mjs): ${r.bloquear}.`)
      process.exit(2)
    }
    for (const id of r.latir) lanzarLatido(raiz, id, ahora)
  } catch { /* nunca bloquea por un error propio */ }
  process.exit(0)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
