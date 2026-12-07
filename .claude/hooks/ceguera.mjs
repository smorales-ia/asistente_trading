// PreToolUse (Read | Grep | Bash | PowerShell | NotebookRead) · «ceguera» del auditor ciego (F6, etapa 8).
//
// El auditor juzga solo desde el estado final: no puede leer lo que los otros agentes contaron de
// su trabajo. Dentro de `.fabrica/tareas/<id>/` solo ve `01-*` (la spec y sus criterios), `08-*`
// (su propio veredicto) y `aprendizajes/08-*` (su propia captura); queda ciego a `00-recepcion.md`,
// `contexto.md`, `02-*` … `07-*`, `estado.json`, las capturas de los demás en `aprendizajes/` y
// cualquier otro archivo, y al libro mayor `.fabrica/aprendizajes/`. Lo que está fuera de `.fabrica`
// (p. ej. el resultado del CI que el director deja en el scratchpad) no le concierne.
// Igual que `.claude/agents/auditor-ciego.md` y la skill `fabrica` (30-oct-2026).
//
// Cuándo actúa (no afecta sesiones normales):
//   - con `--siempre`: así lo declara el frontmatter `hooks:` de `.claude/agents/auditor-ciego.md`
//     (Claude Code lo corre solo mientras ese subagente está activo);
//   - sin `--siempre` (registrado en settings.json): solo si `agent_type` del JSON de entrada es
//     `auditor-ciego` (Claude Code lo manda cuando el hook corre dentro de un subagente).
//
// Es una segunda barrera contra el descuido, no contra un agente decidido a saltarla (un script
// propio puede leer cualquier cosa): la primera son las instrucciones del agente.
// Exit 2 = bloquear; stderr le llega a Claude como motivo. Entrada ilegible con --siempre: bloquea.
import { existsSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const AGENTES = ['auditor-ciego']

// Archivos visibles dentro de .fabrica/tareas/<id>/ (sin comodines): la spec, su veredicto y su
// propia captura `aprendizajes/08-*` (las de los demás agentes empiezan con 00…07).
const VISIBLES = /^(01-[^/]*|08-[^/]*|aprendizajes\/08-[^/]*)$/i
// Subcarpetas de la tarea que mezclan archivos ciegos y visibles: se tratan como `carpeta`
// (listar o crear sí; leerlas enteras no).
const CARPETAS_MIXTAS = /^aprendizajes$/i
const COMODIN = /[*?[\]{}]/

const norm = (p) => String(p).replace(/\\/g, '/')

export function debeActuar(entrada, argv = []) {
  if (argv.includes('--siempre')) return true
  const tipo = String(entrada?.agent_type || '').split(':').pop()
  return AGENTES.includes(tipo)
}

export function raizDe(entrada) {
  if (process.env.CLAUDE_PROJECT_DIR) return process.env.CLAUDE_PROJECT_DIR
  let d = resolve(entrada?.cwd || process.cwd())
  for (;;) {
    if (existsSync(join(d, '.git')) || existsSync(join(d, '.fabrica'))) return d
    const arriba = dirname(d)
    if (arriba === d) return resolve(entrada?.cwd || process.cwd())
    d = arriba
  }
}

/**
 * Clasifica una ruta (absoluta, relativa o con comodines) respecto de .fabrica:
 *   'ciega'   → archivo que el auditor no puede leer
 *   'carpeta' → carpeta que contiene archivos ciegos (.fabrica, .fabrica/tareas, .fabrica/tareas/<id>,
 *               .fabrica/tareas/<id>/aprendizajes)
 *   null      → nada que ver con la ceguera
 */
export function clasificar(ruta) {
  const p = norm(ruta).replace(/\/+$/, '')
  const m = p.match(/(?:^|[/:=])\.fabrica(?:\/(.*))?$/i)
  if (!m) return null
  const segs = (m[1] || '').split('/').filter((s) => s && s !== '.')
  if (segs.length === 0) return 'carpeta'
  const [primero, id, ...resto] = segs
  if (/^aprendizajes$/i.test(primero)) return 'ciega'
  if (COMODIN.test(primero)) return 'ciega' // .fabrica/*/… puede alcanzar cualquier cosa
  if (!/^tareas$/i.test(primero)) return null // README.md, aprendizajes.schema.json, metricas/
  if (!id) return 'carpeta'
  if (resto.length === 0) return 'carpeta'
  const r = resto.join('/')
  if (CARPETAS_MIXTAS.test(r)) return 'carpeta'
  return VISIBLES.test(r) && !COMODIN.test(r) ? null : 'ciega'
}

/** ¿La ruta (ya resuelta) es la raíz del repo o una carpeta que contiene lo ciego? */
function contieneCiego(abs, raiz) {
  const rel = norm(relative(raiz, abs))
  if (rel === '' || rel.startsWith('../') || rel === '..' || isAbsolute(rel)) {
    // abs es la raíz, un ancestro de ella, o algo fuera del repo
    const inverso = norm(relative(abs, raiz))
    return inverso === '' || !(inverso.startsWith('..') || isAbsolute(inverso))
  }
  return clasificar(rel) !== null
}

const MSJ_CIEGA = (r) =>
  `«${r}» es parte de lo que el auditor ciego no lee (contexto.md, informes 02–07 y aprendizajes de la tarea). ` +
  'Juzga solo desde el código, el diff y 01-spec.md'

// ── Grep ──────────────────────────────────────────────────────────────────────────────────────
const MUESTRAS = ['contexto.md', '02-pruebas.md', '03-construccion.md', '04-gate.json', '05-rev-codigo.json',
  '06-aprobacion.json', '07-riesgo.json', '01-redactor-spec.json', 'registro.json', 'bibliotecario.pendiente']
const TIPOS_CIEGOS = new Set(['md', 'markdown', 'json', 'jsonl', 'txt', 'all'])

function globARegex(g) {
  let re = ''
  for (let i = 0; i < g.length; i++) {
    const c = g[i]
    if (c === '*') { if (g[i + 1] === '*') { re += '.*'; i++ } else re += '[^/]*' }
    else if (c === '?') re += '[^/]'
    else if (c === '{') re += '(?:'
    else if (c === '}') re += ')'
    else if (c === ',') re += '|'
    else re += c.replace(/[.+^$()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`(^|/)${re}$`, 'i')
}

function revisarGrep(ti, raiz, cwd) {
  const ruta = ti.path ? resolve(cwd, ti.path) : cwd
  if (clasificar(norm(ruta)) === 'ciega') return MSJ_CIEGA(ti.path)
  const modo = ti.output_mode || 'files_with_matches'
  if (modo === 'files_with_matches') return null // solo nombres de archivo
  if (!contieneCiego(ruta, raiz)) return null
  if (ti.type && !TIPOS_CIEGOS.has(String(ti.type).toLowerCase())) return null
  if (ti.glob && /^!\.fabrica(\/tareas)?\/?(\*\*?(\/\*\*?)?)?$/i.test(norm(ti.glob))) return null // excluye .fabrica entera
  if (ti.glob && !ti.glob.startsWith('!')) {
    const re = globARegex(norm(ti.glob))
    const alcanza = MUESTRAS.some((n) => re.test(n) || re.test(`.fabrica/tareas/1/${n}`) || re.test(`.fabrica/tareas/1/aprendizajes/${n}`))
    if (!alcanza) return null
  }
  return 'esa búsqueda con contenido abarca .fabrica/ (informes que el auditor ciego no lee). ' +
    'Acota `path` a app/, lib/, components/, docs/… o usa un `glob`/`type` de código (p. ej. *.ts, *.tsx)'
}

// ── Bash / PowerShell ─────────────────────────────────────────────────────────────────────────
const LECTORES = /\b(cat|type|gc|get-content|less|more|head|tail|bat|nl|strings|xxd|od|sed|awk|grep|egrep|rg|ag|ack|findstr|select-string|sls|node|deno|bun|python3?|py|perl|ruby|sh|bash|zsh|pwsh|powershell|cp|copy|copy-item|mv|move|tar|zip|compress-archive|7z|xargs|base64|iconv|sort|uniq|diff|cmp|fc|code|vim?|nano|invoke-item)\b/i
// Una exclusión cuenta solo si excluye .fabrica entera (o .fabrica/tareas), no un archivo suelto. Puede terminar en la
// comilla invertida que cierra el comando en el Markdown de una spec (#12 de la fábrica: `… --exclude-dir=.fabrica`).
const EXCLUYE_FABRICA = /(exclude|notmatch|notlike|!|\^)[^|;&\n]{0,20}\.fabrica(?:[\\/]tareas)?[\\/]?(?:\*{1,2}(?:[\\/]\*{1,2})?)?(?=['"`\s)|;&]|$)/i

const tokens = (cmd) => cmd.split(/[\s'"`;|&<>()]+/).filter(Boolean)

function revisarRutasEnComando(cmd, cwd) {
  if (clasificar(norm(cwd)) && LECTORES.test(cmd))
    return 'la carpeta actual está dentro de .fabrica/ (informes que el auditor ciego no lee): vuelve a la raíz del repo'
  for (const t of tokens(cmd)) {
    let c = clasificar(t)
    if (!c && !COMODIN.test(t) && /[./\\]/.test(t) && existsSync(resolve(cwd, t))) c = clasificar(norm(resolve(cwd, t)))
    if (c === 'ciega') return MSJ_CIEGA(t)
    if (c === 'carpeta' && LECTORES.test(cmd) && !EXCLUYE_FABRICA.test(cmd))
      return `«${t}» es una carpeta con informes que el auditor ciego no lee: nombra el archivo exacto (01-spec.md, 08-auditoria.md o aprendizajes/08-auditor-ciego.json)`
  }
  return null
}

// git con parches o contenido: diff, show, log -p, grep…
const RE_GIT = /\bgit(?:\.exe)?["']?((?:\s+-[cC]\s+\S+)*)\s+(diff|show|log|whatchanged|format-patch|range-diff|grep|stash\s+show|archive)\b([^;&|\n]*)/gi
const tiene = (texto, flags) => new RegExp(`(^|\\s)(${flags})(?=\\s|=|$)`).test(texto)
const PARCHE = '-p|--patch|-u|--full-diff|--cc|-m'
const SOLO_NOMBRES = '--stat|--name-only|--name-status|--numstat|--shortstat|--dirstat|-s|--no-patch'

// Un «|» entre comillas es parte del patrón, no una tubería: sin esto `rg -c "a|b" docs/x.md` (#408) o
// `git grep -E "a|b" -- app ':(exclude).fabrica'` (#835) se cortaban en el «|» y no veían ni la carpeta ni la exclusión.
const sinTuberiasEnComillas = (cmd) => cmd.replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, (q) => q.replace(/\|/g, ' '))

function revisarGit(original, raiz, cwd) {
  const cmd = sinTuberiasEnComillas(original)
  for (const m of cmd.matchAll(RE_GIT)) {
    const sub = m[2].toLowerCase().replace(/\s+/g, ' ')
    const args = m[3]
    if (sub === 'archive') return 'git archive empaqueta el repo junto con los informes ciegos: no está permitido al auditor'
    if (EXCLUYE_FABRICA.test(args)) continue
    const partes = args.split(/\s--(?:\s|$)/)
    const opciones = partes[0]
    const pathspecs = partes.length > 1 ? tokens(partes.slice(1).join(' ')) : []
    if (sub === 'log' && !tiene(opciones, PARCHE)) continue // log sin parche: solo mensajes
    if (sub === 'grep' && tiene(opciones, '-l|--files-with-matches|-L|--files-without-match|--name-only|-c|--count')) continue
    if (sub !== 'grep' && tiene(opciones, SOLO_NOMBRES) && !tiene(opciones, PARCHE)) continue
    if (sub === 'show') {
      const posicionales = tokens(opciones).filter((t) => !t.startsWith('-'))
      if (posicionales.length > 0 && posicionales.every((t) => t.includes(':'))) continue // git show rev:ruta → solo ese archivo
    }
    if (pathspecs.length > 0 && !pathspecs.some((p) => COMODIN.test(p) || p.startsWith(':') || contieneCiego(resolve(cwd, p), raiz))) continue
    return `«git ${sub}» mostraría también los informes de .fabrica/tareas/ que el auditor ciego no lee. ` +
      "Agrega la exclusión al final: -- . ':(exclude).fabrica' (o usa --stat / --name-only)"
  }
  return null
}

// Búsquedas recursivas fuera de git. [regex, ¿el primer argumento es el patrón?]
const RE_RECURSIVO = [
  [/\b(e?grep)\b([^;&|\n]*)/i, true, /(^|\s)-([a-zA-Z]*[rR][a-zA-Z]*|-recursive|-dereference-recursive)(?=\s|$)/],
  [/\b(rg|ag|ack)\b([^;&|\n]*)/i, true],
  [/\b(findstr)\b([^;&|\n]*)/i, true, /(^|\s)\/s(?=\s|$)/i],
  [/\b(find)\b([^;&|\n]*)(\s-(exec|execdir|ok)\b|\|\s*xargs\b)/i, false],
  [/\b(get-childitem|gci|dir|ls)\b([^|;&\n]*-r(?:ecurse)?\b[^|;&\n]*)\|\s*(select-string|sls|get-content|gc|cat|type)\b/i, false],
]

function revisarRecursivo(original, raiz, cwd) {
  if (EXCLUYE_FABRICA.test(original)) return null
  const cmd = sinTuberiasEnComillas(original)
  for (const [re, conPatron, exige] of RE_RECURSIVO) {
    const m = cmd.match(re)
    if (!m) continue
    if (exige && !exige.test(m[2])) continue
    // Lo que va entre comillas (el patrón) cuenta como una sola palabra: sus «/» o «\» no son rutas (#408).
    let args = tokens(m[2].replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, ' Q ')).filter((t) => !t.startsWith('-') && !/^\/[a-z]$/i.test(t))
    if (conPatron && !tiene(m[2], '-e|--regexp|-f|--file')) args = args.slice(1)
    const rutas = args.filter((t) => existsSync(resolve(cwd, t)))
    if (rutas.length > 0 && !rutas.some((t) => contieneCiego(resolve(cwd, t), raiz))) continue
    return 'esa búsqueda recursiva abarca .fabrica/ (informes que el auditor ciego no lee). ' +
      "Acótala a una carpeta (app/, lib/, components/, docs/…) o excluye .fabrica (--exclude-dir=.fabrica, -g '!.fabrica')"
  }
  return null
}

/**
 * Criterios de una spec de tarea que el auditor ciego no podría correr (#408 · RO-137). Mira solo los criterios
 * (`- **Cn**` y sus líneas con sangría), no el párrafo «Estándar» ni el resto de la spec: un comando entre backticks
 * que esta ceguera bloquearía (git diff/show/log -p sin `':(exclude).fabrica'`, búsqueda recursiva sobre .fabrica) o
 * una ruta de `.fabrica/tareas/<id>/` que no sea 01-*, 08-* ni aprendizajes/08-* (o esa carpeta). Usa las mismas
 * reglas que `evaluar`, así que no hay dos versiones de la ceguera. Devuelve una línea por hallazgo.
 */
export function criteriosCiegos(texto, raiz = process.cwd()) {
  const bloques = []
  let actual = null
  for (const linea of String(texto).replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const m = linea.match(/^\s*[-*]\s+\*\*(C\d+)\b/)
    if (m) { actual = { id: m[1], texto: linea }; bloques.push(actual); continue }
    if (actual && /^\s+\S/.test(linea)) { actual.texto += `\n${linea}`; continue }
    actual = null
  }
  const exclusion = new RegExp(EXCLUYE_FABRICA.source, 'gi')
  const hallazgos = []
  for (const b of bloques) {
    for (const [, cmd] of b.texto.matchAll(/`([^`\n]+)`/g)) {
      const motivo = revisarGit(cmd, raiz, raiz) || revisarRecursivo(cmd, raiz, raiz)
      if (motivo) hallazgos.push(`${b.id}: «${cmd}» — ${motivo}`)
    }
    const rutas = new Set(tokens(b.texto.replace(exclusion, ' ')).filter((t) => /\.fabrica/i.test(t)))
    for (const r of rutas) {
      const clase = clasificar(r.replace(/[.,;:»]+$/, ''))
      if (clase === 'ciega') hallazgos.push(`${b.id}: nombra «${r}», que el auditor ciego no puede leer (de la carpeta de la tarea solo ve 01-*, 08-* y aprendizajes/08-*)`)
      else if (clase === 'carpeta') hallazgos.push(`${b.id}: nombra la carpeta «${r}», que el auditor ciego no puede listar ni leer entera (si querías excluirla, déjalo solo en el comando: --exclude-dir=.fabrica, -g '!.fabrica' o ':(exclude).fabrica'; no la nombres en la prosa)`)
    }
  }
  return hallazgos
}

/** Motivo de bloqueo o null. */
export function evaluar(entrada, { raiz = raizDe(entrada), cwd = entrada?.cwd || raiz } = {}) {
  const herramienta = entrada?.tool_name
  const ti = entrada?.tool_input || {}
  if (herramienta === 'Read' || herramienta === 'NotebookRead') {
    const ruta = ti.file_path || ti.notebook_path
    if (typeof ruta === 'string' && clasificar(norm(resolve(cwd, ruta))) === 'ciega') return MSJ_CIEGA(ruta)
    return null
  }
  if (herramienta === 'Grep') return revisarGrep(ti, raiz, cwd)
  if (herramienta === 'Bash' || herramienta === 'PowerShell') {
    const cmd = ti.command
    if (typeof cmd !== 'string') return null
    return revisarRutasEnComando(cmd, cwd) || revisarGit(cmd, raiz, cwd) || revisarRecursivo(cmd, raiz, cwd)
  }
  return null
}

async function main() {
  const argv = process.argv.slice(2)
  let crudo = ''
  for await (const trozo of process.stdin) crudo += trozo
  let entrada
  try {
    entrada = JSON.parse(crudo)
  } catch (e) {
    if (!argv.includes('--siempre')) process.exit(0)
    console.error(`La ceguera del auditor no pudo leer la entrada (${e?.message ?? e}); por seguridad no se ejecuta.`)
    process.exit(2)
  }
  if (!debeActuar(entrada, argv)) process.exit(0)
  try {
    const motivo = evaluar(entrada)
    if (motivo) {
      console.error(`Bloqueado por la ceguera del auditor (.claude/hooks/ceguera.mjs): ${motivo}.`)
      process.exit(2)
    }
    process.exit(0)
  } catch (e) {
    console.error(`La ceguera del auditor falló (${e?.message ?? e}); por seguridad no se ejecuta.`)
    process.exit(2)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
