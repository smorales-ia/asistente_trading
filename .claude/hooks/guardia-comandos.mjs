// PreToolUse (Bash | PowerShell): revisa el comando COMPLETO antes de ejecutarlo.
//
// Las reglas `deny` de settings.json comparan sólo el comienzo del comando, así que
// dejaban pasar variantes como el push a `HEAD:refs/heads/<rama protegida>`, un
// `node -e` que lanza git por dentro, o la API de GitHub (F3 · hallazgo R8).
// Este guardia mira el texto entero, incluido lo que va dentro de `node -e`, y
// también el contenido de un script local que se mande a ejecutar.
// Desde F7 (ADR-019) también cierra lo que corre con secretos en GitHub Actions: lanzar o repetir
// workflows, escribir directo en la base de datos o el orquestador, y aplicar o apuntar a producción
// con un adaptador.
//
// Desde AA13 (ADR-039) lo propio del proyecto (repo, ramas protegidas, etiqueta de revisión, plataformas)
// sale de factory.config.json, pero leído de la rama de integración DEL REMOTO (refs/remotes/origin/…),
// nunca del árbol de trabajo: una sesión no puede ampliar sus permisos editando la config, porque el
// cambio rige solo cuando llega a esa rama por un PR. Si no puede leerla, bloquea todo salvo traerla
// («git fetch origin»). Y bloquea los atajos para falsificar esa copia local (fetch a refs/remotes con
// otro nombre, update-ref, cambiar el remoto o su HEAD, tocar .git a mano).
//
// No es la última barrera: el ruleset de ramas protegidas de GitHub rechaza en el servidor
// el push directo y el force push a las ramas protegidas.
// Exit 2 = bloquear; el texto de stderr le llega a Claude como motivo.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { esMarcaDeRama, marcas } from './lease-marca.mjs'
import { sinHumano } from './sin-humano.mjs'

export const ARCHIVO_CONFIG = 'factory.config.json'
export const REMOTO = 'origin'
const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

const escapar = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const limpiar = (t) => t.replace(/^[\s'"`(]+|[\s'"`),;]+$/g, '')

// ── la config, desde la rama de integración del remoto (AA13 · ADR-039) ─────
export class ErrorConfigGuardia extends Error {}

const RE_RAMA = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/
const RE_REPO = /^[\w.-]+\/[\w.-]+$/
const RE_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i
const RE_ETIQUETA = /^[\w:.-]+$/
const RE_NOMBRE = /^[\w][\w .-]*$/
const RE_ID = /^\w+$/
// Identificador de producción de una herramienta (ADR-107): 6 o más caracteres, para que uno corto («prd») no
// bloquee comandos que nada tienen que ver.
const RE_ID_HERRAMIENTA = /^[\w-]{6,}$/

/**
 * Lista abierta de herramientas de la config (`herramientas[]`, ADR-107): de cada una, los hosts de su API y sus
 * identificadores de producción. Es protección que se SUMA a la de `plataformas`: por eso es tolerante —lo que no se
 * entiende se salta y nunca hace fallar la config— y, si la lista no viene, no cambia nada.
 */
export function herramientasDeGuardia(cruda) {
  const lista = Array.isArray(cruda?.herramientas) ? cruda.herramientas : []
  const textos = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [])
    .filter((x) => typeof x === 'string')
  return lista.map((h) => {
    if (!h || typeof h !== 'object' || Array.isArray(h)) return null
    const hosts = textos(h.hosts_api).filter((x) => RE_HOST.test(x))
    const produccion = textos(h.produccion).filter((x) => RE_ID_HERRAMIENTA.test(x))
    const nombre = [h.nombre, h.clave].find((x) => typeof x === 'string' && RE_NOMBRE.test(x)) ?? null
    return hosts.length || produccion.length ? { nombre, hosts, produccion } : null
  }).filter(Boolean)
}

/**
 * Lo que la guardia usa de la config, validado. SIN valores por defecto: si falta algo o es inválido, lanza
 * ErrorConfigGuardia (y la guardia bloquea). Acepta claves de más: la config puede crecer en la rama de
 * integración antes de que esta copia de la guardia las conozca.
 */
export function configDeGuardia(cruda) {
  const c = cruda && typeof cruda === 'object' && !Array.isArray(cruda) ? cruda : {}
  const mal = (donde) => { throw new ErrorConfigGuardia(`${ARCHIVO_CONFIG}: «${donde}» falta o es inválido`) }
  const texto = (v, re, donde) => (typeof v === 'string' && re.test(v) ? v : mal(donde))
  const lista = (v, re, donde) => (Array.isArray(v) && v.length && v.every((x) => typeof x === 'string' && re.test(x)) ? [...v] : mal(donde))
  const r = c.repo ?? {}
  const p = c.plataformas ?? {}
  const g = {
    responsable: texto(c.proyecto?.responsable, RE_NOMBRE, 'proyecto.responsable'),
    repo: texto(r.github, RE_REPO, 'repo.github'),
    integracion: texto(r.rama_integracion, RE_RAMA, 'repo.rama_integracion'),
    protegidas: lista(r.ramas_protegidas, RE_RAMA, 'repo.ramas_protegidas'),
    // Opcional (ADR-070): sin prefijos de tarea, solo las ramas feat|fix|docs del plan n8n.
    prefijos: Array.isArray(r.prefijos_tarea) ? r.prefijos_tarea.filter((x) => typeof x === 'string' && RE_RAMA.test(x)) : [],
    revision: texto(c.etiquetas?.revision, RE_ETIQUETA, 'etiquetas.revision'),
    datos: {
      nombre: texto(p.datos?.nombre, RE_NOMBRE, 'plataformas.datos.nombre'),
      hosts: lista(p.datos?.hosts_api, RE_HOST, 'plataformas.datos.hosts_api'),
      baseProduccion: texto(p.datos?.base_produccion, RE_ID, 'plataformas.datos.base_produccion'),
    },
    automatizacion: {
      nombre: texto(p.automatizacion?.nombre, RE_NOMBRE, 'plataformas.automatizacion.nombre'),
      hosts: lista(p.automatizacion?.hosts_api, RE_HOST, 'plataformas.automatizacion.hosts_api'),
    },
    secretos: texto(p.secretos?.nombre, /^[\w.-]+$/, 'plataformas.secretos.nombre'),
    herramientas: herramientasDeGuardia(c),
  }
  if (!g.protegidas.includes(g.integracion)) mal('repo.rama_integracion (debe estar en repo.ramas_protegidas)')
  return Object.freeze(g)
}

/**
 * Lee la config de la rama de integración del remoto, en dos saltos y siempre por ref completa (una rama o
 * etiqueta local con el mismo nombre no la tapa): 1) la de la rama principal del remoto (refs/remotes/origin/HEAD,
 * que git resuelve solo) dice cuál es la rama de integración; 2) de refs/remotes/origin/<integración> sale la
 * config. Nunca del árbol de trabajo. `git(args)` devuelve la salida o lanza. Devuelve la config cruda; si algo
 * falla lanza ErrorConfigGuardia. Son dos llamadas a git por comando: corre antes de cada uno.
 */
export function leerConfigRemota(git) {
  const leer = (ref) => {
    let t
    try { t = git(['cat-file', 'blob', `${ref}:${ARCHIVO_CONFIG}`]) } catch {
      throw new ErrorConfigGuardia(`no encuentro ${ARCHIVO_CONFIG} en ${ref}`)
    }
    try { return JSON.parse(String(t).replace(/^﻿/, '')) } catch (e) {
      throw new ErrorConfigGuardia(`${ARCHIVO_CONFIG} de ${ref} ilegible: ${e.message}`)
    }
  }
  const cabeza = `refs/remotes/${REMOTO}/HEAD`
  const integracion = leer(cabeza)?.repo?.rama_integracion
  if (typeof integracion !== 'string' || !RE_RAMA.test(integracion))
    throw new ErrorConfigGuardia(`${ARCHIVO_CONFIG} de ${cabeza} no dice una rama de integración válida`)
  return leer(`refs/remotes/${REMOTO}/${integracion}`)
}

/** Dónde buscar git: el del PATH y, si falta (Windows sin git en el PATH), el que trae GitHub Desktop, más nuevo primero. */
export function rutasGit(env = process.env) {
  const out = ['git']
  if (!env.LOCALAPPDATA) return out
  const base = join(env.LOCALAPPDATA, 'GitHubDesktop')
  const num = (n) => n.slice(4).split('.').map(Number)
  const comparar = (a, b) => {
    const x = num(a)
    const y = num(b)
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (y[i] ?? 0) - (x[i] ?? 0)
    return 0
  }
  try {
    for (const app of readdirSync(base).filter((n) => /^app-\d+(\.\d+)*$/.test(n)).sort(comparar))
      out.push(join(base, app, 'resources', 'app', 'git', 'cmd', 'git.exe'))
  } catch { /* sin GitHub Desktop */ }
  return out
}

/**
 * Cuánto espera cada llamada a git (ms). 3 s no alcanzaba: en un PC Windows un `git cat-file` sano a veces tarda más
 * (antivirus, disco, primer arranque) y la guardia bloqueaba todo por «no encuentro factory.config.json» (DF-039).
 * Esperar más no afloja nada: si git falla o no responde a tiempo, la lectura lanza y la guardia bloquea igual.
 */
export const TOPE_GIT_MS = 15_000

/** Ejecutor de git en `raiz`: prueba las rutas de rutasGit() hasta dar con una que exista. */
export function ejecutorGit(raiz, rutas = rutasGit(), tope = TOPE_GIT_MS) {
  let elegido = null
  const correr = (exe, args) => execFileSync(exe, ['-C', raiz, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: tope, windowsHide: true })
  return (args) => {
    if (elegido) return correr(elegido, args)
    let ultimo = new Error('no encuentro git')
    for (const exe of rutas) {
      try {
        const salida = correr(exe, args)
        elegido = exe
        return salida
      } catch (e) {
        ultimo = e
        if (e?.code === 'ENOENT') continue
        elegido = exe // git existe; lo que falló fue el comando
        throw e
      }
    }
    throw ultimo
  }
}

// Mientras la config no se puede leer, solo pasa lo que sirve para traerla: un «git fetch» sin refspec
// (mueve refs/remotes/origin/* desde el remoto de verdad) o «git remote set-head origin --auto».
const RE_GIT_SOLO = String.raw`^\s*(?:&\s*)?["']?(?:[^\s;&|"'$%\x60]*[\\/])?git(?:\.exe)?["']?(?:\s+-C\s+(?:"[^"$%\x60]*"|'[^']*'|[^\s;&|$%\x60]+))?\s+`
const RE_RECUPERAR = new RegExp(`${RE_GIT_SOLO}(?:fetch(?:\\s+(?:--prune|-p|--all|--quiet|-q|[A-Za-z0-9._][A-Za-z0-9._-]*(?:/[A-Za-z0-9._-]+)*))*|remote\\s+set-head\\s+${REMOTO}\\s+(?:--auto|-a))\\s*$`)
export const esRecuperacion = (comando) => RE_RECUPERAR.test(comando)

// ── las reglas, armadas con la config ───────────────────────────────────────
const cache = new WeakMap()
/** Reglas de la guardia para una config (cruda). Lanza ErrorConfigGuardia si la config no sirve. */
export function reglasDe(config) {
  if (config && typeof config === 'object' && cache.has(config)) return cache.get(config)
  const g = configDeGuardia(config)
  // ADR-107: las herramientas de la lista abierta suman sus hosts y sus identificadores de producción.
  const deHerramientas = [...new Set(g.herramientas.flatMap((h) => h.hosts))]
  const hosts = [...g.datos.hosts, ...g.automatizacion.hosts, ...deHerramientas].map((h) => `(?<![\\w-])(?:[\\w-]+\\.)*${escapar(h)}\\b`)
  const produccion = [...new Set([g.datos.baseProduccion, ...g.herramientas.flatMap((h) => h.produccion)])]
  const otras = [...new Set(g.herramientas.map((h) => h.nombre).filter((n) => n && n !== g.datos.nombre && n !== g.automatizacion.nombre))]
  const r = {
    g,
    protegida: (rama) => g.protegidas.some((p) => p.toLowerCase() === rama.toLowerCase()),
    reDestino: new RegExp(hosts.join('|'), 'i'),
    reBaseProduccion: new RegExp(produccion.map(escapar).join('|'), 'i'),
    motivoServicios: `escribir directo en ${g.datos.nombre} o ${g.automatizacion.nombre}${otras.length ? ` (ni en ${otras.join(', ')})` : ''} no está permitido: los cambios van por los adaptadores, que aplica GitHub Actions (ADR-019)`,
    reglasTexto: [
      [/\bgh(?:\.exe)?\s+pr\s+merge\b/i, `mergear un PR lo decide ${g.responsable} o el auto-merge de GitHub, no un comando`],
      [/\bgh(?:\.exe)?\s+auth\s+(token|status\s+[^;&|\n]*(-t|--show-token))/i, 'mostrar el token de GitHub no está permitido'],
      [/\bgh(?:\.exe)?\s+(secret|variable)\s+(set|delete|remove)\b/i, 'cambiar secretos o variables de GitHub no está permitido'],
      [/\bgh(?:\.exe)?\s+repo\s+(edit|delete|rename|archive)\b/i, 'cambiar la configuración del repo no está permitido'],
      // F7 · ADR-019: los workflows con secretos (adaptadores) los disparan GitHub y el responsable, nunca una sesión.
      [/\bgh(?:\.exe)?\s+workflow\s+(run|enable|disable)\b/i, `lanzar, encender o apagar un workflow lo hace GitHub o ${g.responsable}, no un comando (ADR-019)`],
      [/\bgh(?:\.exe)?\s+run\s+rerun\b/i, `volver a correr un workflow lo hace ${g.responsable} desde GitHub, no un comando (ADR-019)`],
      [/\bgit\b[^;&|\n]*\s--no-verify\b/i, '--no-verify salta los hooks: corrige el problema en vez de saltarlo'],
      [/VITEST_EVIDENCIA\s*=\s*['"]?1|\$env:VITEST_EVIDENCIA\b/i, `los scripts de evidencia tocan servicios reales: solo los corre ${g.responsable} a propósito`],
      // Solo en posición de comando (inicio, tras ; & | ( o salto de línea, o detrás de sudo/exec/xargs/env):
      // la palabra dentro de un texto no cuenta.
      [new RegExp(`(^|[;&|(\\n]\\s*|\\b(sudo|exec|xargs|env)\\s+)${escapar(g.secretos)}(\\.exe)?\\s+\\S`, 'i'),
        `${g.secretos} no se usa desde comandos: las variables ya vienen cargadas en la sesión`],
      [/\bprintenv\b|\/proc\/[^\s]*\/environ|\bexport\s+-p\b|\bdeclare\s+-[a-z]*x/i, 'volcar las variables de entorno expone secretos'],
      [/(^|[;&|]\s*)env\s*($|[|;&>])/i, 'volcar las variables de entorno expone secretos'],
      [/\b(Get-ChildItem|gci|dir|ls)\s+env:/i, 'volcar las variables de entorno expone secretos'],
      [/JSON\.stringify\(\s*process\.env\s*\)|Object\.(entries|keys|values)\(\s*process\.env\s*\)/, 'volcar las variables de entorno expone secretos'],
      [/\b(cat|type|less|more|head|tail|bat|strings|xxd|od|Get-Content|gc)\b[^|;&\n]*\.env(?!\.example)(\.[\w-]+)?(?=$|[\s'"|;&])/i, 'leer archivos .env expone secretos'],
      [/base64\s+(-d|--decode)[^\n]*\|\s*(ba|z)?sh\b|-EncodedCommand\b/i, 'ejecutar código codificado no está permitido'],
    ],
  }
  if (config && typeof config === 'object') cache.set(config, r)
  return r
}

// ── git push ────────────────────────────────────────────────────────────────
const RE_PUSH = /\bgit(?:\.exe)?["']?((?:\s+-[cC]\s+\S+)*)\s+push\b([^;&|\n]*)/g
const FLAGS_CON_VALOR = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec'])

function revisarPush(args, ramaActual, r) {
  const tokens = args.split(/\s+/).map(limpiar).filter(Boolean)
  const posicionales = []
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    if (t.startsWith('--')) {
      const nombre = t.split('=')[0]
      if (['--force', '--force-with-lease', '--force-if-includes', '--mirror', '--all', '--delete', '--prune'].includes(nombre))
        return `push con ${nombre} no está permitido`
      if (FLAGS_CON_VALOR.has(nombre) && !t.includes('=')) i++
      continue
    }
    if (t.startsWith('-') && t.length > 1) {
      if (FLAGS_CON_VALOR.has(t)) { i++; continue }
      if (/^-[a-zA-Z]+$/.test(t) && /[fd]/.test(t)) return `push con ${t} (force o delete) no está permitido`
      continue
    }
    posicionales.push(t)
  }
  const refspecs = posicionales.slice(1) // el primero es el remoto
  if (refspecs.length === 0) refspecs.push('HEAD')
  for (const ref of refspecs) {
    if (ref.startsWith('+')) return `push forzado («${ref}») no está permitido`
    const destinoCrudo = ref.includes(':') ? ref.slice(ref.lastIndexOf(':') + 1) : ref
    if (/[$`%]/.test(destinoCrudo))
      return `push a una rama calculada («${ref}»): escribe el nombre de la rama literal`
    let destino = destinoCrudo.replace(/^refs\/heads\//, '')
    if (destino === 'HEAD' || destino === '@' || destino === '') {
      if (ref.startsWith(':') && destino === '') return 'push que borra una rama remota no está permitido'
      if (!ramaActual)
        return 'push sin rama explícita y no pude saber la rama actual: usa «git push origin <tu-rama>»'
      destino = ramaActual
    }
    if (r.protegida(destino))
      return `push directo a «${destino}» no está permitido: abre un PR desde una rama de trabajo`
  }
  return null
}

// ── la rama de la tarea en curso no se mezcla con lo del remoto (DF-109, OK del responsable 7-dic-2026) ──
// Si el push de la rama de la tarea es rechazado, otra sesión la tomó: no se trae lo suyo (pull, rebase, reset o merge
// de esa rama, que mezclarían estado.json como texto o pisarían su trabajo). La skill: terminar sin tocar nada.
// Solo en el comando escrito, solo sin humano (la nube o el motor de respaldo) y solo si esta sesión tiene el lease de
// la rama actual (marca en .git): una sesión de una persona, en el PC o en la nube sin lease, hace lo que quiera.
// Mezclar la rama de integración (`git merge origin/<integración>`) sigue permitido, y `merge-base` nunca cuenta.
const RE_GIT_HISTORIA = /\bgit(?:\.exe)?["']?(?:\s+-[cC]\s+\S+)*\s+(pull|rebase|reset|merge)(?=\s|$|[;&|])([^;&|\n]*)/gi
export const esRamaDeTarea = (rama, prefijos) => Boolean(rama) && prefijos.some((p) => rama.startsWith(`${p}/`))
export function revisarHistoriaDeTarea(texto, ramaActual, r, { conLease = false } = {}) {
  if (!conLease || !esRamaDeTarea(ramaActual, r.g.prefijos)) return null
  const nombres = new Set([ramaActual, `origin/${ramaActual}`, `refs/remotes/origin/${ramaActual}`, `refs/heads/${ramaActual}`, '@{u}', '@{upstream}', 'FETCH_HEAD'])
  for (const m of texto.matchAll(RE_GIT_HISTORIA)) {
    const sub = m[1].toLowerCase()
    const tokens = m[2].split(/\s+/).map(limpiar).filter(Boolean)
    const nombra = tokens.some((t) => nombres.has(t))
      || (tokens.includes('origin') && tokens.includes(ramaActual))
    if (sub === 'pull' || sub === 'rebase' || nombra)
      return `«git ${sub}» con la rama de la tarea (${ramaActual}) no está permitido: si su push fue rechazado, otra sesión tomó la tarea; termina sin tocar nada (DF-109)`
  }
  return null
}

// ── la copia local de la rama de integración no se falsifica (AA13 · ADR-039) ──
// La guardia confía en refs/remotes/origin/*: solo el remoto de verdad las mueve. Solo en el comando escrito.
const RE_FETCH = /\bgit(?:\.exe)?["']?(?:\s+-[cC]\s+\S+)*\s+(?:fetch|pull)\b([^;&|\n]*)/gi
const MOTIVO_REFS = 'no se mueven a mano las referencias del remoto (refs/remotes): la guardia lee de ahí la config; usa «git fetch origin» (ADR-039)'
const CLAVES_GIT = /\b(remote\.[^\s.=]+\.(url|pushurl|fetch|mirror)|url\.\S+\.(insteadof|pushinsteadof))\b/i

function revisarRefsRemotas(texto) {
  for (const m of texto.matchAll(RE_FETCH)) {
    if (/--refmap\b|--upload-pack\b/i.test(m[1])) return MOTIVO_REFS
    const posicionales = m[1].split(/\s+/).map(limpiar).filter((t) => t && !t.startsWith('-'))
    for (const t of posicionales.slice(1)) {
      if (!t.includes(':')) continue
      const origen = t.slice(0, t.lastIndexOf(':')).replace(/^\+/, '')
      const destino = t.slice(t.lastIndexOf(':') + 1)
      if (!/^refs\/remotes\//.test(destino)) continue
      // El mapeo de siempre (+refs/heads/X:refs/remotes/origin/X) es lo mismo que un fetch normal.
      const nombre = origen.replace(/^refs\/heads\//, '')
      if (posicionales[0] !== REMOTO || destino !== `refs/remotes/${REMOTO}/${nombre}` || /[$`%]/.test(t)) return MOTIVO_REFS
    }
  }
  if (/\bupdate-ref\b[^;&|\n]*(refs\/remotes\/|--stdin)/i.test(texto)) return MOTIVO_REFS
  if (/\bsymbolic-ref\s+(?:-\S+\s+)*["']?refs\/remotes\/\S+\s+["']?\S/i.test(texto)) return MOTIVO_REFS
  if (/\bgit\b[^;&|\n]*\sremote\s+(set-url|rename|remove|rm|set-branches)\b/i.test(texto) ||
      new RegExp(`\\bgit\\b[^;&|\\n]*\\sremote\\s+add\\s+(?:-\\S+\\s+)*["']?${REMOTO}["']?(\\s|$)`, 'i').test(texto))
    return `cambiar el remoto ${REMOTO} no está permitido: la guardia lee de él la config (ADR-039)`
  for (const m of texto.matchAll(/\bgit\b[^;&|\n]*\sremote\s+set-head\b([^;&|\n]*)/gi))
    if (!new RegExp(`^\\s+${REMOTO}\\s+(--auto|-a)\\s*$`).test(m[1]))
      return `el HEAD del remoto solo se ajusta con «git remote set-head ${REMOTO} --auto» (ADR-039)`
  for (const m of texto.matchAll(/\bgit\b([^;&|\n]*)/gi)) {
    const a = m[1]
    if ([...a.matchAll(/(?:^|\s)-c\s+["']?([^\s"']+)/g)].some((x) => CLAVES_GIT.test(x[1])))
      return 'cambiar el remoto o sus refspecs con «git -c» no está permitido (ADR-039)'
    if (/\sconfig\b/.test(a) && CLAVES_GIT.test(a) && !/\s--(get|get-all|get-regexp|list)\b|\s-l\b/.test(a))
      return 'cambiar la configuración del remoto en git no está permitido (ADR-039)'
  }
  if (/\bGIT_CONFIG_(COUNT|KEY_\d+|VALUE_\d+|PARAMETERS|GLOBAL|SYSTEM)\b/.test(texto))
    return 'cambiar la configuración de git por variables de entorno no está permitido (ADR-039)'
  if (/\.git[\\/]+(refs[\\/]+remotes|packed-refs|config)\b/i.test(texto))
    return 'no se tocan a mano las referencias ni la configuración de .git (ADR-039)'
  return null
}

// ── gh api / curl contra GitHub: solo lectura ───────────────────────────────
// Disparar, repetir, encender o apagar workflows por la API (F7 · ADR-019), con cualquier método.
const RE_API_WORKFLOWS = /\/(dispatches|rerun|rerun-failed-jobs)\b|\/actions\/workflows\/[^\s/'"]+\/(enable|disable)\b/i

// Las ÚNICAS tres escrituras permitidas (F8 · ADR-021, con el OK del responsable del 31-oct-2026; la 3 con su OK
// del 2-nov-2026, T7 · ADR-043): en la nube `gh pr` no funciona (usa GraphQL y el proxy de GitHub lo rechaza), así que
// la factory abre su PR por REST.
//   1. Abrir un PR hacia la rama de integración:  gh api -X POST repos/<repo>/pulls -f title=… -f head=… -f base=<integración> -F body=@archivo [-F draft=true]
//   2. Poner la etiqueta de revisión:              gh api -X POST repos/<repo>/issues/<n>/labels -f "labels[]=<revisión>"
//   3. Reemplazar el texto de un PR (el borrador de una tanda, al cerrarla):  gh api -X PATCH repos/<repo>/pulls/<n> -F body=@archivo
// Nada más: ni mergear, ni cerrar PR o cambiarle título, base o estado, ni comentar, ni otras etiquetas (la de
// disparo lanzaría la factory).
// <repo>, <integración> y <revisión> salen de la config (repo.github, repo.rama_integracion, etiquetas.revision).
const RE_CAMPO = /(?:^|\s)(?:-f|-F|--field|--raw-field)(?:\s+|=)("[^"]*"|'[^']*'|\S+)/g
const RE_RUTA_API = /(?:^|\s)['"]?\/?(repos\/[^\s'"?]+)/g
const CAMPOS_PR = new Set(['title', 'head', 'base', 'body', 'draft'])

export function escrituraPermitida(a, config) {
  const { g } = reglasDe(config)
  if (/(^|\s)--input\b/.test(a)) return false
  const metodos = [...a.matchAll(/(?:-X|--method)[\s=]*([A-Za-z]+)/g)].map((m) => m[1].toUpperCase())
  if (metodos.length > 1) return false
  const metodo = metodos[0] ?? 'POST' // con campos y sin -X, gh api hace POST
  if (!['POST', 'PATCH'].includes(metodo)) return false
  const rutas = [...a.matchAll(RE_RUTA_API)].map((m) => m[1].replace(/\/+$/, ''))
  if (rutas.length !== 1) return false
  const campos = [...a.matchAll(RE_CAMPO)].map((m) => m[1].replace(/^['"]|['"]$/g, ''))
  if (!campos.length || campos.length !== (a.match(/(?:^|\s)(?:-f|-F|--field|--raw-field)(?:\s|=)/g) ?? []).length) return false
  // 3: solo el texto del PR, desde un archivo, con PATCH explícito.
  if (new RegExp(`^repos/${escapar(g.repo)}/pulls/\\d+$`).test(rutas[0]))
    return metodos[0] === 'PATCH' && campos.length === 1 && /^body=@[^\s=]+$/.test(campos[0])
  if (metodo !== 'POST') return false
  const nombre = (c) => c.split('=')[0]
  if (rutas[0] === `repos/${g.repo}/pulls`)
    return campos.every((c) => CAMPOS_PR.has(nombre(c))) && campos.includes(`base=${g.integracion}`) && campos.some((c) => nombre(c) === 'head')
  if (new RegExp(`^repos/${escapar(g.repo)}/issues/\\d+/labels$`).test(rutas[0]))
    return campos.every((c) => c === `labels[]=${g.revision}`)
  return false
}

function revisarApiGithub(texto, config, r) {
  const motivoWorkflows = `disparar o repetir workflows por la API de GitHub no está permitido: lo hacen GitHub o ${r.g.responsable} (ADR-019)`
  for (const m of texto.matchAll(/\bgh(?:\.exe)?\s+api\b([^;&|\n]*)/gi)) {
    const a = m[1]
    if (RE_API_WORKFLOWS.test(a)) return motivoWorkflows
    if (escrituraPermitida(a, config)) continue
    const metodo = a.match(/(?:-X|--method)[\s=]*([A-Za-z]+)/)
    if (metodo && metodo[1].toUpperCase() !== 'GET') return `la API de GitHub es solo lectura aquí (método ${metodo[1].toUpperCase()})`
    if (/(^|\s)(-f|-F|--field|--raw-field|--input)(\s|=|$)/.test(a)) return 'la API de GitHub es solo lectura aquí (enviar campos la convierte en escritura)'
  }
  for (const seg of texto.split(/[;&|\n]/))
    if (/api\.github\.com/i.test(seg) && RE_API_WORKFLOWS.test(seg)) return motivoWorkflows
  if (/api\.github\.com/i.test(texto) &&
      /(-X|--request)\s*['"]?(POST|PUT|PATCH|DELETE)|\s(-d|--data[\w-]*|--json|-F|--form)(\s|=)|-Method\s+['"]?(Post|Put|Patch|Delete)/i.test(texto))
    return 'escribir en la API de GitHub no está permitido'
  return null
}

// ── base de datos y orquestador: escribir solo por los adaptadores, desde GitHub Actions (F7 · ADR-019) ──
const RE_HTTP = /(?<![\w-])(curl|wget|Invoke-RestMethod|Invoke-WebRequest|irm|iwr)(\.exe)?(?![\w-])/i
const RE_ESCRIBE_CI = new RegExp([
  /(-X|--request)[\s=]*['"]?(POST|PUT|PATCH|DELETE)\b/.source, // curl
  /(^|\s)(--data[\w-]*|--json|--form[\w-]*|--upload-file)(\s|=|$)/.source, // curl con cuerpo = escritura
  /--post-(data|file)\b|--method[\s=]*['"]?(POST|PUT|PATCH|DELETE)\b/.source, // wget
  /-Method\s*:?\s*['"]?(Post|Put|Patch|Delete)\b|\bMethod\s*=\s*['"](Post|Put|Patch|Delete)\b|\s-Body\b/.source, // PowerShell
].join('|'), 'i')
// Banderas cortas de curl, con mayúsculas exactas: -d/-F/-T envían cuerpo (también juntas: -sd); -D, -f o -t no.
const RE_ESCRIBE_CURL = /(^|\s)['"]?-[a-zA-Z]{0,3}[dFT]['"]?(\s|$)/
const escribe = (t) => RE_ESCRIBE_CI.test(t) || (/(?<![\w-])curl/i.test(t) && RE_ESCRIBE_CURL.test(t))
const RE_FETCH_ESCRIBE = /method\s*:\s*['"`](POST|PUT|PATCH|DELETE)\b/i

function revisarServicios(texto, esScript, r) {
  // En un comando se mira el texto entero (puede armar la petición en varias partes); en un script, línea por línea.
  const trozos = esScript ? texto.split('\n') : [texto]
  for (const t of trozos)
    if (RE_HTTP.test(t) && r.reDestino.test(t) && escribe(t)) return r.motivoServicios
  if (!esScript && RE_EVAL.test(texto) && r.reDestino.test(texto) && RE_FETCH_ESCRIBE.test(texto)) return r.motivoServicios
  return null
}

// Un adaptador desde una sesión solo lee PRUEBAS (planificar, verificar, exportar). Aplicar, revertir y
// cualquier orden contra producción las corre GitHub Actions. Solo para el comando escrito: el texto de
// un adaptador (su ayuda, sus pruebas) menciona esas órdenes sin ejecutarlas.
const RE_ADAPTADOR = /adaptadores[\\/]+([\w.-]+?)\.m?js\b([^;&|\n]*)/gi

function revisarAdaptadores(texto, r) {
  if (/ADAPTADOR_AMBIENTE['"]?\s*=\s*['"]?produccion\b/i.test(texto))
    return 'apuntar un adaptador a producción desde una sesión no está permitido: lo hace GitHub Actions con el merge a producción (ADR-019)'
  for (const m of texto.matchAll(RE_ADAPTADOR)) {
    if (/\.check$/i.test(m[1])) continue // sus pruebas, sin red
    const args = m[2]
    if (/--ambiente[\s=]+['"]?produccion\b/i.test(args) || r.reBaseProduccion.test(texto))
      return 'correr un adaptador contra producción desde una sesión no está permitido: lo hace GitHub Actions con el merge a producción (ADR-019)'
    if (/(^|\s)['"]?(aplicar|revertir)\b/i.test(args))
      return 'aplicar o revertir con un adaptador desde una sesión no está permitido: aquí solo planificar, verificar o exportar en PRUEBAS; aplica GitHub Actions (ADR-019)'
  }
  return null
}

// ── AM8 (OK del responsable, 1-nov-2026): secretos y GitHub desde código ────
// 1. Leer un archivo .env con código (el .env.local de la nube trae todos los secretos de desarrollo).
const RE_LEE_ENV = /\b(readFileSync|readFile|createReadStream|openSync|loadEnvFile|ReadAllText|ReadAllLines|open)\b[^\n;]{0,80}?\.env(?!\.example)(\.[\w-]+)?(?=['"`\s)]|$)|require\(\s*['"]dotenv['"]|from\s+['"]dotenv|dotenv\/config/i
// 2. Una variable con nombre de secreto. En un comando, nombrarla ya la expone (queda en el registro);
//    en un script, solo si la misma línea la imprime o la escribe a un archivo.
// ADR-060: también la credencial y la llave de la App del motor de respaldo (FABRICA_CLAUDE_CREDENCIAL, RESPALDO_APP_KEY).
const SECRETO = '[A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|PASSWD|DSN|WEBHOOK|API_KEY|PRIVATE_KEY|APP_KEY|CREDENCIAL)[A-Z0-9_]*'
const RE_VAR_SECRETA = new RegExp([
  `\\$\\{?${SECRETO}\\b`, `\\$env:${SECRETO}\\b`, `%${SECRETO}%`,
  `process\\.env(?:\\.${SECRETO}\\b|\\[\\s*['"\`]${SECRETO}['"\`]\\s*\\])`,
  `(?:os\\.environ(?:\\.get)?|getenv)\\s*[[(]\\s*['"]${SECRETO}['"]`,
].join('|'))
const RE_IMPRIME = /console\.(log|error|info|warn|debug)|process\.std(out|err)\.write|\bprint\s*\(|\becho\b|Write-(Host|Output)|writeFile|appendFile/
// 3. Escribir en GitHub con fetch o https.request (comentar, etiquetar, mergear): solo por las 2 escrituras de gh api.
const RE_HTTPS_ESCRIBE = /\brequest\s*\([^)]*method\s*:\s*['"`](POST|PUT|PATCH|DELETE)\b/i

function revisarSecretosYGithub(texto, esScript, r) {
  if (RE_LEE_ENV.test(texto)) return 'leer un archivo .env desde código expone secretos'
  if (!esScript && RE_VAR_SECRETA.test(texto)) return 'nombrar una variable secreta en un comando la expone: el código que la necesita ya la lee del entorno'
  if (esScript && texto.split('\n').some((l) => RE_VAR_SECRETA.test(l) && RE_IMPRIME.test(l)))
    return 'imprimir o guardar una variable secreta la expone'
  if ((esScript || RE_EVAL.test(texto)) && /api\.github\.com/i.test(texto) && (RE_FETCH_ESCRIBE.test(texto) || RE_HTTPS_ESCRIBE.test(texto)))
    return `escribir en la API de GitHub desde código no está permitido: las únicas escrituras son las dos de gh api (abrir el PR y poner ${r.g.revision})`
  return null
}

// ── AD4 · ADR-035 (OK del responsable, 2-nov-2026, DA7): adjuntos de un pedido ───
// 1. Se bajan solo con scripts/fabrica/adjuntos.mjs: ningún comando nombra un enlace github.com/user-attachments.
// 2. Lo que queda en .fabrica/tareas/<N>/adjuntos/ es dato: no se ejecuta, no se abre con otro programa ni se
//    descomprime (leerlo con Read sí). adjuntos.mjs y filtro.mjs pueden recibir esa carpeta.
// 3. Nada ignorado entra al repo a la fuerza (`git add -f`): de adjuntos/ solo entra INDICE.md (DD1).
// Solo para el comando escrito: adjuntos.mjs y sus pruebas nombran esos enlaces sin ser una descarga a mano.
const CARPETA_ADJUNTOS = String.raw`tareas[\\/]+[^\\/\s'"]+[\\/]+adjuntos(?:[\\/]|["'\s]|$)`
const RE_ABRE_ADJUNTO = new RegExp(String.raw`(?<![\w.-])(?:node|deno|bun|python3?|py|ruby|perl|php|bash|sh|zsh|pwsh|powershell|cmd|cscript|wscript|mshta|rundll32|regsvr32|msiexec|start|Start-Process|saps|Invoke-Item|ii|explorer|open|xdg-open|source|unzip|tar|7z|Expand-Archive|chmod|Import-Module|soffice|libreoffice|winword|excel|powerpnt)(?:\.exe)?\s[^;&|\n]*${CARPETA_ADJUNTOS}`, 'i')
const RE_EJECUTA_ADJUNTO = new RegExp(String.raw`^\s*(?:&\s*|\.\s+)?["']?[^\s;&|"']*${CARPETA_ADJUNTOS}`, 'i')
const RE_SCRIPT_ADJUNTOS = /scripts[\\/]+fabrica[\\/]+(?:adjuntos|filtro)\.mjs\b/i

function revisarAdjuntos(texto) {
  if (/github\.com\/user-attachments\//i.test(texto))
    return 'los archivos de un pedido se bajan solo con scripts/fabrica/adjuntos.mjs, no a mano (AD4 · ADR-035)'
  for (const seg of texto.split(/[;&|\n]|&&|\|\|/)) {
    if (/\bgit(?:\.exe)?["']?\b[^;&|\n]*\s(?:add|stage)\b[^;&|\n]*\s(?:-(?!-)[a-zA-Z]*f[a-zA-Z]*|--force)(?=\s|$)/.test(seg))
      return 'agregar a la fuerza archivos ignorados no está permitido: lo ignorado (como lo convertido de un adjunto, DD1) no entra al repo'
    if (RE_SCRIPT_ADJUNTOS.test(seg)) continue
    if (RE_ABRE_ADJUNTO.test(seg) || RE_EJECUTA_ADJUNTO.test(seg))
      return 'lo que está en adjuntos/ es dato del pedido: no se ejecuta, no se abre con otro programa ni se descomprime (AD4 · ADR-035); léelo con Read'
  }
  return null
}

// ── ADR-060 (OK del responsable, 5-nov-2026): otro Claude dentro de la sesión ───
// Una sesión no lanza otra sesión de Claude: saldría de los hooks del proyecto (--setting-sources) o de los
// permisos (--dangerously-skip-permissions) con la credencial heredada del entorno. Solo el workflow del motor de
// respaldo corre `claude`, desde su propio paso y nunca a través de una sesión.
const PREVIO_COMANDO = String.raw`(?:^\s*|[;&|(\n]\s*|\$\(\s*|\x60\s*|\b(?:sudo|exec|xargs|nohup|command|time|timeout\s+\S+|env(?:\s+-\S+)*(?:\s+[A-Za-z_]\w*=\S*)*)\s+)`
const RE_CLAUDE_COMANDO = new RegExp(String.raw`${PREVIO_COMANDO}(?:[A-Za-z_]\w*=\S*\s+)*["']?(?:[^\s;&|"'$]*[\\/])?claude(?:\.exe|\.cmd)?["']?(?=\s|$|[;&|)\x60])`, 'i')
const RE_CLAUDE_PAQUETE = /@anthropic-ai\/claude-code\b|\b(?:npx|bunx|pnpm\s+dlx|npm\s+exec|yarn\s+dlx)\s+(?:-\S+\s+)*claude\b/i
const RE_CLAUDE_BANDERAS = /(?:^|\s)--(?:dangerously-skip-permissions|setting-sources)(?=[=\s]|$)/i
const RE_CLAUDE_EN_SCRIPT = /\b(?:spawn|spawnSync|exec|execSync|execFile|execFileSync|fork)\s*\(\s*['"`](?:[^'"`]*[\\/])?claude(?:\.exe|\.cmd)?['"`\s]/
const RE_SET_SOLO = /(?:^|[;&|]\s*)set\s*(?:$|[|;&>])/i
export const MOTIVO_CLAUDE = 'una sesión no lanza otra sesión de Claude: saldría de los hooks y permisos del proyecto con la credencial del entorno (ADR-060)'

function revisarClaudeAnidado(texto, esScript) {
  if (esScript) return RE_CLAUDE_EN_SCRIPT.test(texto) ? MOTIVO_CLAUDE : null
  if (RE_CLAUDE_COMANDO.test(texto) || RE_CLAUDE_PAQUETE.test(texto) || RE_CLAUDE_BANDERAS.test(texto)) return MOTIVO_CLAUDE
  if (RE_SET_SOLO.test(texto)) return 'volcar las variables de entorno expone secretos'
  return null
}

// ── ADR-070 (OK del responsable, 7-nov-2026): merge de los PR del plan n8n desde su PC ───
// Única excepción a «mergear lo decide el responsable»: la sesión, en el PC del responsable (nunca sin humano), puede
// mergear un PR del plan n8n (ADR-069) hacia la rama de integración, solo con la forma exacta
// `gh pr merge <rama> --repo <repo> --merge` y solo si GitHub dice que está en verde, sin la etiqueta de revisión y
// sin tocar las reglas que juzgan los PR. Pasar a qa y a producción sigue siendo del responsable.
export const PERMITIDO = Symbol('permitido')
const RE_MERGE_N8N = /^\s*(?:&\s*)?["']?(?:[^\s;&|"'$%\x60]*[\\/])?gh(?:\.exe)?["']?\s+pr\s+merge\s+([A-Za-z0-9._/-]+)\s+--repo\s+([\w.-]+\/[\w.-]+)\s+--merge\s*$/i
/** Ramas del plan: `feat|fix|docs/n8n-…` y, con los prefijos de tarea de la config, `<prefijo>/n8n-…` o `<prefijo>/…n8n…`. */
export function reRamaN8n(prefijos = []) {
  const p = prefijos.filter((x) => RE_RAMA.test(x)).map(escapar)
  const tareas = p.length ? `|(?:${p.join('|')})\\/[A-Za-z0-9._-]*n8n[A-Za-z0-9._-]*` : ''
  return new RegExp(`^(?:(?:feat|fix|docs)\\/n8n-[A-Za-z0-9._-]+${tareas})$`, 'i')
}
export const PROTEGIDOS_MERGE_N8N = Object.freeze([
  /^\.claude\//i, /^\.github\//i, /^scripts\/fabrica\//i, /^scripts\/brain\//i, /^\.fabrica\/manifiesto\.json$/i,
  /^factory\.config\.json$/i, /(^|\/)CLAUDE\.md$/i, /^\.mcp\.json$/i, /^docs\/brain\/reglas\//i,
])
const MAX_ARCHIVOS_PR = 100 // gh pr view entrega hasta 100: con más no se puede revisar la lista entera

/**
 * Revisa un merge del plan n8n. Devuelve PERMITIDO, un motivo de bloqueo, o null si el comando no es un merge de
 * una rama del plan (entonces rige la regla general). `consultarPr(rama, repo)` devuelve el JSON de
 * `gh pr view --json headRefName,baseRefName,mergeStateStatus,state,labels,files`.
 */
export function revisarMergeN8n(texto, r, { consultarPr, env = process.env } = {}) {
  const m = RE_MERGE_N8N.exec(texto)
  if (!m || !reRamaN8n(r.g.prefijos).test(m[1])) return null
  const [, rama, repo] = m
  const no = (porque) => `merge de un PR del plan n8n no permitido: ${porque} (ADR-070)`
  if (sinHumano(env)) return no('solo desde el PC del responsable, nunca en la nube ni en el motor de respaldo')
  if (repo.toLowerCase() !== r.g.repo.toLowerCase()) return no(`el repo debe ser ${r.g.repo}`)
  if (typeof consultarPr !== 'function') return no('no puedo consultar el PR en GitHub')
  let pr
  try { pr = consultarPr(rama, repo) } catch (e) { return no(`no pude consultar el PR en GitHub (${e?.message ?? e})`) }
  if (!pr || typeof pr !== 'object' || pr.headRefName !== rama) return no('GitHub no devolvió el PR de esa rama')
  if (pr.state !== 'OPEN') return no('el PR no está abierto')
  if (pr.baseRefName !== r.g.integracion) return no(`solo hacia ${r.g.integracion}; qa y producción los pasa ${r.g.responsable}`)
  if (pr.mergeStateStatus !== 'CLEAN') return no(`GitHub no lo da por listo (${pr.mergeStateStatus ?? 'sin estado'}): revisiones en verde y sin conflictos`)
  const etiquetas = (Array.isArray(pr.labels) ? pr.labels : []).map((l) => (typeof l === 'string' ? l : l?.name))
  if (etiquetas.includes(r.g.revision)) return no(`lleva la etiqueta ${r.g.revision}: lo revisa ${r.g.responsable}`)
  const archivos = (Array.isArray(pr.files) ? pr.files : []).map((f) => (typeof f === 'string' ? f : f?.path))
  if (!archivos.length || archivos.length >= MAX_ARCHIVOS_PR || archivos.some((f) => typeof f !== 'string'))
    return no('no puedo ver la lista completa de archivos del PR')
  const regla = archivos.find((f) => PROTEGIDOS_MERGE_N8N.some((re) => re.test(f)))
  if (regla) return no(`toca ${regla}: las reglas de la fábrica las revisa ${r.g.responsable}`)
  return PERMITIDO
}

/** Consulta real con gh (el del PATH o el de su carpeta de instalación en Windows). */
export function consultarPrConGh(rama, repo, env = process.env) {
  const exes = ['gh']
  if (env.ProgramFiles) exes.push(join(env.ProgramFiles, 'GitHub CLI', 'gh.exe'))
  let ultimo = new Error('no encuentro gh')
  for (const exe of exes) {
    try {
      const salida = execFileSync(exe, ['pr', 'view', rama, '--repo', repo, '--json', 'headRefName,baseRefName,mergeStateStatus,state,labels,files'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000, windowsHide: true })
      return JSON.parse(salida)
    } catch (e) {
      ultimo = e
      if (e?.code === 'ENOENT') continue
      throw e
    }
  }
  throw ultimo
}

// ── código en línea que lanza procesos ──────────────────────────────────────
const RE_EVAL = /\b(node|deno|bun|python3?|py|ruby|perl)(\.exe)?\s+(-e|--eval|-p|--print|-c)\b/i
const RE_LANZA = /child_process|execSync|execFile|spawnSync|\bspawn\s*\(|\bexec\s*\(|subprocess|os\.system|os\.popen|\bpty\b|Bun\.spawn|Deno\.(run|Command)/

/** Revisa un texto (un comando o el contenido de un script) con la config dada. Devuelve el motivo o null. */
export function revisarTexto(texto, { config, ramaActual, esScript = false, consultarPr, env, conLease = false } = {}) {
  const r = reglasDe(config)
  if (!esScript) {
    const n8n = revisarMergeN8n(texto, r, { consultarPr, env })
    if (n8n === PERMITIDO) return null
    if (n8n) return n8n
  }
  for (const m of texto.matchAll(RE_PUSH)) {
    const motivo = revisarPush(m[2], ramaActual, r)
    if (motivo) return motivo
  }
  for (const [re, motivo] of r.reglasTexto) if (re.test(texto)) return motivo
  if (!esScript) {
    const historia = revisarHistoriaDeTarea(texto, ramaActual, r, { conLease })
    if (historia) return historia
    const refs = revisarRefsRemotas(texto)
    if (refs) return refs
  }
  const api = revisarApiGithub(texto, config, r)
  if (api) return api
  const servicios = revisarServicios(texto, esScript, r)
  if (servicios) return servicios
  const secretos = revisarSecretosYGithub(texto, esScript, r)
  if (secretos) return secretos
  const anidado = revisarClaudeAnidado(texto, esScript)
  if (anidado) return anidado
  if (!esScript) {
    const adaptador = revisarAdaptadores(texto, r)
    if (adaptador) return adaptador
    const adjunto = revisarAdjuntos(texto)
    if (adjunto) return adjunto
  }
  // Solo para el comando escrito: dentro de un script, lanzar procesos es normal y lo
  // peligroso (push, merge, secretos) ya lo cubren las reglas de arriba.
  if (!esScript && RE_EVAL.test(texto) && RE_LANZA.test(texto))
    return 'código en línea que lanza otros procesos no está permitido: escríbelo en un archivo del repo y córrelo'
  return null
}

// ── scripts locales mandados a ejecutar ─────────────────────────────────────
const RE_SCRIPT = /\b(?:node|tsx|ts-node|bun|deno\s+run|python3?|py|bash|sh|zsh|pwsh|powershell)(?:\.exe)?((?:\s+-\S+)*)\s+["']?([^\s"';&|]+\.(?:m?js|cjs|ts|mts|py|sh|ps1))\b/gi

export function scriptsReferidos(comando, cwd) {
  const out = []
  for (const m of comando.matchAll(RE_SCRIPT)) {
    // Una ruta con variables ($s, %TEMP%, `…`) no se puede abrir para revisarla: se marca y se bloquea.
    if (/[$%`]/.test(m[2])) { out.push({ ruta: m[2], sinResolver: true }); continue }
    const ruta = isAbsolute(m[2]) ? m[2] : resolve(cwd || process.cwd(), m[2])
    try {
      if (existsSync(ruta) && statSync(ruta).size <= 512 * 1024) out.push({ ruta: m[2], contenido: readFileSync(ruta, 'utf8') })
    } catch { /* ilegible: se ignora */ }
  }
  return out
}

/**
 * Punto de entrada lógico: comando completo → motivo de bloqueo o null. `config` es obligatoria: la cruda de
 * factory.config.json (el hook la trae de la rama de integración del remoto). Sin config válida, lanza.
 */
export function evaluar(comando, { config, ramaActual, cwd, leerScripts = true, consultarPr, env, conLease = false } = {}) {
  const directo = revisarTexto(comando, { config, ramaActual, consultarPr, env, conLease })
  if (directo) return directo
  if (!leerScripts) return null
  for (const s of scriptsReferidos(comando, cwd)) {
    if (s.sinResolver)
      return `no puedo revisar un script cuya ruta usa variables («${s.ruta}»): escribe la ruta completa, literal`
    const motivo = revisarTexto(s.contenido, { config, ramaActual, esScript: true })
    if (motivo) return `${motivo} (dentro de ${s.ruta})`
  }
  return null
}

/**
 * Lo que hace el hook con un comando: el motivo para bloquearlo, o null. `cargarConfig()` devuelve la config
 * cruda o lanza; si lanza (o la config no sirve), solo pasa la recuperación (esRecuperacion).
 */
export function decidir(comando, { cargarConfig, ramaActual = null, cwd, consultarPr, env, conLease = false }) {
  let config
  try {
    config = cargarConfig()
    reglasDe(config)
  } catch (e) {
    if (esRecuperacion(comando)) return null
    const motivo = e instanceof ErrorConfigGuardia ? e.message : `no pude leer la config (${e?.message ?? e})`
    return `${motivo}. Sin la config de la rama de integración del remoto no corre nada: tráela con «git fetch ${REMOTO}» y después, si falta el HEAD del remoto, «git remote set-head ${REMOTO} --auto»: cada uno solo en su comando, sin encadenar nada (ADR-039 · ADR-052)`
  }
  const rama = typeof ramaActual === 'function' ? ramaActual() : ramaActual
  return evaluar(comando, { config, cwd, consultarPr, env, ramaActual: rama, conLease: typeof conLease === 'function' ? conLease(rama) : conLease })
}

async function main() {
  let crudo = ''
  for await (const trozo of process.stdin) crudo += trozo
  try {
    const entrada = JSON.parse(crudo)
    const comando = entrada?.tool_input?.command
    if (typeof comando !== 'string' || !comando.trim()) process.exit(0)
    const cwd = entrada.cwd || process.cwd()
    const ramaActual = () => {
      if (!/\b(push|pull|rebase|reset|merge)\b/.test(comando)) return null
      try { return String(ejecutorGit(cwd)(['branch', '--show-current'])).trim() || null } catch { return null }
    }
    // DF-109: la regla de la rama de la tarea solo vale sin humano y con el lease de esa rama tomado por esta sesión.
    const conLease = (rama) => Boolean(rama) && sinHumano(process.env) && marcas(cwd).some((m) => esMarcaDeRama(cwd, m, rama))
    const motivo = decidir(comando, { cargarConfig: () => leerConfigRemota(ejecutorGit(RAIZ)), ramaActual, cwd, consultarPr: consultarPrConGh, conLease })
    if (motivo) {
      console.error(`Bloqueado por el guardia de comandos (.claude/hooks/guardia-comandos.mjs): ${motivo}.`)
      process.exit(2)
    }
    process.exit(0)
  } catch (e) {
    console.error(`El guardia de comandos no pudo revisar el comando (${e?.message ?? e}); por seguridad no se ejecuta.`)
    process.exit(2)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
