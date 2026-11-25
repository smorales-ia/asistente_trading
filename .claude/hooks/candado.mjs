// PreToolUse (Edit | Write | MultiEdit | NotebookEdit | Bash | PowerShell) · «candado» del constructor (F6, etapa 3).
//
// El constructor hace pasar los tests que escribió el probador-rojo (etapa 2): no puede cambiarlos ni
// tocar lo que define las reglas del juego. Bloquea escrituras sobre:
//   - los tests listados en `.fabrica/tareas/<id>/02-pruebas.md` de cada tarea activa (estado.json
//     con etapa distinta de cerrada/bloqueada). Si una tarea activa no tiene esa lista legible, por
//     seguridad bloquea TODOS los tests (`*.test.ts(x)`, `*.spec.*`, `*.check.mjs`);
//   - las rutas fijas de la tabla FIJAS (CI, agentes y hooks, Spec, scripts de la factory, reglas…);
//   - en Bash/PowerShell: comandos que escriben (redirección, rm, mv, sed -i, Set-Content, git
//     checkout/restore…) sobre esas rutas, y los git que reescriben el árbol (reset --hard, stash…).
//
// Cuándo actúa (no afecta sesiones normales):
//   - con `--siempre`: así lo declara el frontmatter `hooks:` de `.claude/agents/constructor.md`;
//   - sin `--siempre` (registrado en settings.json): solo si `agent_type` es `constructor`.
// Es una barrera contra el atajo de «arreglar el test en vez del código», no contra un agente que
// escriba un script propio para saltarla: el revisor de riesgo y el auditor ciego miran el diff final.
// Exit 2 = bloquear; stderr le llega a Claude como motivo. Entrada ilegible con --siempre: bloquea.
//
// Llave de tanda (ADR-107, OK del responsable 19 y 20-nov-2026): con una llave vigente en la rama de integración del
// remoto, y solo en la rama de una tanda que esa llave nombra, el constructor escribe en las rutas de la factory que
// la llave abre (y el probador en rojo, sus pruebas ahí). El núcleo —esta carpeta, settings.json, la propia llave, el
// gate y el auto-merge— no se abre nunca. Sin llave, o con una que solo está en el árbol de trabajo, nada cambia.
// Todo eso lo decide `llave.mjs` de esta carpeta: aquí solo se le pregunta, y solo si la ruta es de las que abre.
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { permisoDeRama, rutaAbierta } from './llave.mjs'

export const AGENTES = ['constructor']

// ── Llave de tanda (ADR-107) ────────────────────────────────────────────────────────────────
const RAIZ_PROPIA = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
// Por la ruta real (un enlace simbólico o una letra de unidad en otra caja no la hacen «otra carpeta»).
const rutaReal = (p) => { let r = resolve(p); try { r = realpathSync(r) } catch { /* no existe: vale la escrita */ } return process.platform === 'win32' ? r.toLowerCase() : r }
const mismaCarpeta = (a, b) => rutaReal(a) === rutaReal(b)

/**
 * Pregunta perezosa «¿la llave da este permiso en esta rama?»: lee el remoto una sola vez y solo si alguien pregunta.
 * `opciones` (git, hoy) se inyectan en las pruebas. Cualquier falla = no.
 */
export function llaveDe(raiz, opciones = {}) {
  let permiso
  return (nombre) => {
    if (permiso === undefined) {
      try { permiso = permisoDeRama({ raiz, ...opciones }) } catch { permiso = null }
    }
    return Boolean(permiso?.abierta && permiso.llave.abre.includes(nombre))
  }
}

/**
 * La pregunta de la llave que corresponde a `raiz`: solo existe cuando `raiz` es el repo donde vive este hook (una
 * carpeta cualquiera con una llave dentro no abre nada); si no, null. La usan `evaluar` y `cierre-constructor.mjs`.
 */
export const llavePorDefecto = (raiz) => (mismaCarpeta(raiz, RAIZ_PROPIA) ? llaveDe(raiz) : null)

/** ¿`r` es una ruta que la llave abre y la llave da ese permiso aquí? Primero la ruta (gratis), después el remoto. */
const abiertaConLlave = (r, permiso, llave) => typeof llave === 'function' && rutaAbierta(r) && llave(permiso)

// AM8 (OK del responsable, 1-nov-2026): los demás agentes de la factory escriben SOLO sus informes en la carpeta de
// su tarea (`.fabrica/tareas/<id>/<prefijo>…`) y su captura (`aprendizajes/<NN>-<agente>…`); probador-rojo,
// además, tests. Así un pedido con una orden escondida («agrega esta línea a components/x.tsx») no se cumple.
// Se activa con `--siempre --agente <nombre>` (frontmatter del agente) o por `agent_type` (respaldo en settings.json).
export const ZONAS = {
  recepcion: { informes: ['00-', 'contexto.md'], captura: '00-recepcion' },
  'redactor-spec': { informes: ['01-'], captura: '01-redactor-spec' },
  'probador-rojo': { informes: ['02-'], captura: '02-probador-rojo', tests: true },
  'probador-gate': { informes: ['04-'], captura: '04-probador-gate' },
  'revisor-seguridad': { informes: ['05-rev-seguridad'], captura: '05-revisor-seguridad' },
  'revisor-codigo': { informes: ['05-rev-codigo'], captura: '05-revisor-codigo' },
  'revisor-ux': { informes: ['05-rev-ux'], captura: '05-revisor-ux' },
  'revisor-ui': { informes: ['05-rev-ui'], captura: '05-revisor-ui' },
  aprobador: { informes: ['06-'], captura: '06-aprobador' },
  'revisor-riesgo': { informes: ['07-'], captura: '07-revisor-riesgo' },
  'auditor-ciego': { informes: ['08-'], captura: '08-auditor-ciego' },
}
const RE_CARPETA_TAREA = /^\.fabrica\/tareas\/[^/]+\/(.+)$/i

/**
 * Motivo si un agente con zona no puede escribir `r` (relativa a la raíz, con «/»); null si puede.
 * `llave` (ADR-107): solo le sirve a quien escribe tests, y solo para pruebas dentro de lo que la llave abre.
 */
export function motivoZona(r, agente, llave = null) {
  const z = ZONAS[agente]
  if (r === '' || r.startsWith('../') || r === '..' || isAbsolute(r)) return null // fuera del repo (temporales)
  const m = r.match(RE_CARPETA_TAREA)
  if (m) {
    const dentro = m[1]
    if (!dentro.includes('/') && z.informes.some((p) => dentro.toLowerCase().startsWith(p.toLowerCase()))) return null
    if (/^aprendizajes\/[^/]+$/i.test(dentro) && dentro.slice(13).toLowerCase().startsWith(z.captura)) return null
  } else if (z.tests && ES_TEST.test(r)) {
    const fija = FIJAS_RE.find((f) => f.re.test(r))
    if (!fija) return null
    if (abiertaConLlave(r, 'pruebas-fabrica', llave)) return null
    return `«${r}» está bajo candado (${fija.motivo})`
  }
  const permitido = [...z.informes.map((p) => `.fabrica/tareas/<id>/${p}…`), `aprendizajes/${z.captura}…`, ...(z.tests ? ['tests (*.test.ts, *.test.tsx)'] : [])]
  return `«${r}» está fuera de lo que ${agente} puede escribir (solo ${permitido.join(', ')})`
}

// ── Tabla de rutas fijas (relativas a la raíz del repo; «**» cruza carpetas) ──────────────────
export const FIJAS = [
  ['.github/**', 'CI, workflows y auto-merge'],
  ['.claude/**', 'agentes, skills, hooks y permisos'],
  ['.mcp.json', 'servidores MCP'],
  ['docs/_md/**', 'la Spec y las fuentes canónicas'],
  ['scripts/fabrica/**', 'scripts de la factory (riesgo y estado)'],
  ['**/CLAUDE.md', 'reglas de carpeta: solo el bibliotecario, por su carril de PR'],
  ['docs/brain/reglas/**', 'reglas RO: solo el bibliotecario'],
  ['docs/aprendizajes.md', 'bitácora: solo el bibliotecario'],
  ['vitest.config.*', 'podría sacar tests del gate'],
  // AA10 (OK del responsable, 1-nov-2026): repo, ramas y frenos de la factory; los otros 11 agentes ya no lo alcanzan por su zona.
  ['factory.config.json', 'configuración de la factory: solo con el OK del responsable del proyecto (ADR-028)'],
  // El constructor solo escribe su informe (03-*) y su captura de aprendizajes. Aquí caen también la llave de tanda
  // (.fabrica/llave.json) y el cerebro de la factory (.fabrica/brain/**).
  ['.fabrica/**', 'informes y estado de otras etapas', /^\.fabrica\/tareas\/[^/]+\/(03-[^/]+|aprendizajes\/[^/]+)$/i],
  // ADR-107: las fichas de plataforma son de la factory; fuera de una tanda con llave nadie las escribe.
  ['plataformas/**', 'fichas de plataforma de la factory (ADR-107)'],
]

export const ES_TEST = /(\.(test|spec)\.[cm]?[jt]sx?|\.check\.mjs)$/i
const ETAPAS_INACTIVAS = new Set(['cerrada', 'bloqueada'])

const norm = (p) => String(p).replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '')

function globARegex(patron) {
  let re = ''
  for (let i = 0; i < patron.length; i++) {
    const c = patron[i]
    if (c === '*' && patron[i + 1] === '*') {
      if ((i === 0 || patron[i - 1] === '/') && patron[i + 2] === '/') { re += '(?:.*/)?'; i += 2 } else { re += '.*'; i++ }
    } else if (c === '*') re += '[^/]*'
    else if (c === '?') re += '[^/]'
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${re}$`, 'i')
}

const FIJAS_RE = FIJAS.map(([patron, motivo, excepto]) => ({
  patron, motivo, excepto, re: globARegex(patron),
  carpeta: patron.endsWith('/**') ? patron.slice(0, -3).toLowerCase() : null,
}))

export function debeActuar(entrada, argv = []) {
  if (argv.includes('--siempre')) return true
  const tipo = String(entrada?.agent_type || '').split(':').pop()
  return AGENTES.includes(tipo) || Object.hasOwn(ZONAS, tipo)
}

/** Agente con zona (AM8) según `--agente <nombre>` o `agent_type`; null = modo constructor. */
export function agenteDe(entrada, argv = []) {
  const i = argv.indexOf('--agente')
  const nombre = i >= 0 ? argv[i + 1] : String(entrada?.agent_type || '').split(':').pop()
  return Object.hasOwn(ZONAS, nombre ?? '') ? nombre : null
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

// ── Tests de la etapa 2 ─────────────────────────────────────────────────────────────────────
const RE_RUTA_TEST = /(?:[\w@.\-[\]]+\/|\([\w.-]+\)\/)*[\w@.\-[\]]+\.(?:(?:test|spec)\.[cm]?[jt]sx?|check\.mjs)\b/gi

export function rutasDeTests(texto) {
  return [...new Set([...String(texto).replace(/\\/g, '/').matchAll(RE_RUTA_TEST)].map((m) => norm(m[0]).toLowerCase()))]
}

/** { todos, rutas: [...], motivo } con la unión de las tareas activas. */
export function testsDeEtapa2(raiz) {
  const dir = join(raiz, '.fabrica', 'tareas')
  const info = { todos: false, rutas: [], motivo: null }
  let ids = []
  try { ids = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) } catch { return info }
  for (const id of ids) {
    let etapa = null
    try { etapa = JSON.parse(readFileSync(join(dir, id, 'estado.json'), 'utf8'))?.etapa ?? null } catch { /* sin estado: activa */ }
    if (ETAPAS_INACTIVAS.has(String(etapa))) continue
    let texto = null
    try { texto = readFileSync(join(dir, id, '02-pruebas.md'), 'utf8') } catch { /* falta */ }
    const rutas = texto ? rutasDeTests(texto) : []
    if (rutas.length === 0) {
      info.todos = true
      info.motivo = `la tarea ${id} no tiene una lista de tests legible en 02-pruebas.md`
    }
    info.rutas.push(...rutas)
  }
  return info
}

function esTestBloqueado(rel, info) {
  if (!ES_TEST.test(rel)) return false
  if (info.todos) return true
  const r = rel.toLowerCase()
  return info.rutas.some((c) => c === r || c.endsWith(`/${r}`) || r.endsWith(`/${c}`))
}

/**
 * Motivo si la ruta (relativa a la raíz, con «/») está bajo candado; null si no. Con `agente`, su zona (AM8).
 * `info.llave` (ADR-107) = la pregunta de `llaveDe`: una ruta fija que la llave abre deja de estarlo; un test de la
 * etapa 2 sigue cerrado igual.
 */
export function motivoRuta(rel, info, agente = null) {
  const r = norm(rel)
  if (agente) return motivoZona(r, agente, info?.llave)
  if (r === '' || r.startsWith('../') || r === '..' || isAbsolute(r)) return null // fuera del repo
  for (const f of FIJAS_RE) {
    const dentro = f.re.test(r) || (f.carpeta && r.toLowerCase() === f.carpeta)
    if (dentro && !(f.excepto && f.excepto.test(r))) {
      if (abiertaConLlave(r, 'rutas-fabrica', info?.llave)) continue
      return `«${r}» está bajo candado (${f.motivo})`
    }
  }
  if (esTestBloqueado(r, info))
    return `«${r}» es un test de la etapa 2 (bajo candado${info.todos ? `: ${info.motivo}` : ''}). ` +
      'Haz pasar el test cambiando el código; si el test está mal, anótalo en 03-construccion.md para el aprobador'
  return null
}

// ¿Una carpeta contiene algo bajo candado? (recorrido acotado; ignora node_modules, .git, .next)
function carpetaConCandado(abs, raiz, info, presupuesto = { n: 5000 }, agente = null) {
  const rel = norm(relative(raiz, abs))
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return true // la raíz o un ancestro
  if (agente) return !RE_CARPETA_TAREA.test(`${rel}/x`) // con zona: solo la carpeta de una tarea es suya
  if (motivoRuta(rel, info)) return true
  let entradas = []
  try { entradas = readdirSync(abs, { withFileTypes: true }) } catch { return false }
  for (const e of entradas) {
    if (--presupuesto.n < 0) return true // demasiado grande para revisar: por seguridad, sí
    if (['node_modules', '.git', '.next'].includes(e.name)) continue
    const hijo = join(abs, e.name)
    if (e.isDirectory() ? carpetaConCandado(hijo, raiz, info, presupuesto) : motivoRuta(norm(relative(raiz, hijo)), info)) return true
  }
  return false
}

// ── Bash / PowerShell ───────────────────────────────────────────────────────────────────────
const ESCRIBE = [
  /(^|[^\w&>=\-2])>{1,2}(?!&)/, // redirección a archivo (no 2>, >&, =>, ->)
  /\b(sed|perl)\b[^;&|\n]*\s-[a-zA-Z]*i/,
  /\b(tee|rm|rmdir|mv|cp|del|erase|copy|move|ren|rename|truncate|dd|install|ln|touch|chmod|unlink|patch|xcopy|robocopy)\b/i,
  /\b(set-content|add-content|out-file|new-item|remove-item|move-item|copy-item|rename-item|clear-content|sc|ac|ni|ri|mi|cpi|rni)\b/i,
  /\bgit(?:\.exe)?\b[^;&|\n]*\s(checkout|restore|rm|mv|apply|am)\b/i,
  // #354: find que borra o escribe, sort con salida a archivo y rg que ejecuta otro programa.
  /\bfind\b[^;&|\n]*\s-(delete|fprint0?|fprintf|fls)\b/i,
  /\bsort\b[^;&|\n]*\s(-[a-zA-Z]*o\b|--output)/,
  /\brg\b[^;&|\n]*\s--pre\b/,
  /writeFile|appendFile|rmSync|unlinkSync|renameSync|copyFile|cpSync|createWriteStream|WriteAllText|WriteAllLines|\.write\(/,
]
// git que reescribe el árbol sin nombrar archivos (podría devolver los tests a antes de la etapa 2).
const GIT_ARBOL = /\bgit(?:\.exe)?\b(?:\s+-[cC]\s+\S+)*\s+(reset\s+[^;&|\n]*--(?:hard|merge|keep)|revert|rebase|cherry-pick|merge|pull|clean|stash(?!\s+(?:list|show)\b)|switch|checkout(?![^;&|\n]*\s-[bB]\s))(?![\w-])/i
// formateadores que reescriben en lote
const LOTE = /\b(pnpm|npm|yarn)\s+(run\s+)?format\b|\bprettier\b[^;&|\n]*\s(--write|-w)\b|\beslint\b[^;&|\n]*\s--fix\b|\b(pnpm|npm)\s+(run\s+)?lint\b[^;&|\n]*--fix\b/i

const tokens = (cmd) => cmd.split(/[\s'"`;|&<>()=,]+/).filter(Boolean)

/**
 * Quita el cuerpo de los heredoc (`cat > x <<'E' … E`): es el texto que se escribe, no rutas (#122, 1-nov-2026:
 * un JSON con «docs/brain/…» adentro se leía como destino). La línea del `<<` queda, con su destino.
 */
export function quitarHeredocs(cmd) {
  const fuera = []
  let fin = null
  for (const linea of String(cmd).split('\n')) {
    if (fin) { if (linea.trim() === fin) fin = null; continue }
    fuera.push(linea)
    const m = linea.match(/<<-?\s*(['"]?)([\w.-]+)\1/)
    if (m) fin = m[2]
  }
  return fuera.join('\n')
}

/**
 * Parte el comando en tramos (`&&`, `||`, `;`, salto de línea) y sigue los `cd`: los archivos que un tramo
 * nombra se resuelven desde la carpeta en que quedó el `cd` anterior (#122: «cd .fabrica/tareas/122 && cat >
 * 05-rev-ux.json» se resolvía contra la raíz). Sin esto, «cd lib && echo x > formato.test.ts» se saltaba el candado.
 */
export function tramosConCarpeta(cmd, cwd) {
  const tramos = []
  let actual = cwd
  for (const tramo of quitarHeredocs(cmd).split(/&&|\|\||;|\n/)) {
    const cd = tramo.match(/^\s*(?:cd|Set-Location|sl|chdir)\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s*$/i)
    if (cd) { actual = resolve(actual, cd[1] ?? cd[2] ?? cd[3]); continue }
    if (tramo.trim()) tramos.push({ texto: tramo, cwd: actual })
  }
  return tramos
}

// Con zona (AM8): una carpeta nombrada no es destino de escritura (cd, ls, mkdir), salvo que se la borre o se
// la mueva (nunca permitido), o que se copie algo adentro (vale solo si es la carpeta de una tarea).
const RE_BORRA_CARPETA = /\b(rm|rmdir|rd|del|erase|remove-item|ri|mv|move|move-item|mi|ren|rename|rename-item|rni)\b/i
// Sin «>»: una redirección escribe en un archivo, nunca en una carpeta («ls node_modules > /dev/null» solo lee).
const RE_COPIA_A_CARPETA = /\b(cp|copy|copy-item|cpi|xcopy|robocopy|install|ln|tee)\b/i
// Palabras que nunca son destino dentro del repo (#123, 1-nov-2026): variables del shell («$?», «$HOME»,
// «%TEMP%»), el sumidero (/dev/null, NUL) y, si el archivo no existe y no lleva «/», lo que no termina en una
// extensión de archivo real («JSON.parse», «fs.readFileSync» dentro de un node -e).
const RE_NO_ES_DESTINO = /^(\$|%)|^\/dev\/null$|^nul$/i
const RE_EXTENSION_ARCHIVO = /\.(json|jsonc|md|mdx|ts|tsx|js|jsx|mjs|cjs|css|scss|txt|log|ya?ml|html?|csv|sh|ps1|py|env|xml|svg|png|jpe?g|pdf|lock|toml)$/i

/** Parte un tramo por los «|» que están fuera de comillas; null si las comillas no cierran. */
export function partirTuberia(tramo) {
  const partes = []
  let actual = ''
  let comilla = null
  for (let i = 0; i < tramo.length; i++) {
    const c = tramo[i]
    if (comilla) {
      if (c === '\\' && comilla === '"' && i + 1 < tramo.length) { actual += c + tramo[++i]; continue }
      if (c === comilla) comilla = null
      actual += c
      continue
    }
    if (c === '\\' && i + 1 < tramo.length) { actual += c + tramo[++i]; continue }
    if (c === "'" || c === '"') { comilla = c; actual += c; continue }
    if (c === '|') { partes.push(actual); actual = ''; continue }
    actual += c
  }
  if (comilla) return null
  partes.push(actual)
  return partes
}

const sinComillas = (s) => s.replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, ' Q ')
// Programas que solo leen (#354 · #355). Con sus excepciones: las opciones que escriben o ejecutan otro programa.
const LECTORES = new Set(['grep', 'egrep', 'fgrep', 'ls', 'cat', 'head', 'tail', 'wc', 'cut', 'echo', 'uniq', 'tr'])
const GIT_LECTURA = new Set(['log', 'diff', 'show', 'status', 'grep', 'ls-files', 'rev-parse'])

/**
 * ¿El tramo solo lee? Programas de LECTORES (más rg, find, sort y git de solo lectura, sin sus opciones que escriben),
 * unidos por «|» y sin redirigir a un archivo (solo /dev/null o 2>&1). Sin sustitución de comandos. Así el texto
 * buscado («grep -rn "rm" carpeta/») ya no hace que el tramo cuente como uno que escribe (#354, #355).
 */
export function esSoloLectura(tramo) {
  if (/`|\$\(|[<>]\(/.test(tramo)) return false
  const partes = partirTuberia(tramo)
  if (!partes) return false
  for (const parte of partes) {
    let s = sinComillas(parte)
      .replace(/\d*>{1,2}\s*&\s*\d/g, ' ')
      .replace(/\d*>{1,2}\s*(?:\/dev\/null|nul)(?=\s|$)/gi, ' ')
      .trim()
    if (!s || />/.test(s)) return false
    const palabras = s.split(/\s+/)
    while (palabras.length && /^[A-Za-z_]\w*=/.test(palabras[0])) palabras.shift()
    const prog = String(palabras[0] ?? '').toLowerCase().replace(/\.exe$/, '')
    const resto = ` ${palabras.slice(1).join(' ')} `
    if (LECTORES.has(prog)) continue
    if (prog === 'rg' && !/\s--pre\b/.test(resto)) continue
    if (prog === 'find' && !/\s-(delete|exec|execdir|ok|okdir|fprint0?|fprintf|fls)\b/.test(resto)) continue
    if (prog === 'sort' && !/\s(-[a-zA-Z]*o|--output)/.test(resto)) continue
    if (prog === 'git' && GIT_LECTURA.has(String(palabras[1] ?? '').toLowerCase()) &&
      !/\s(--output|--ext-diff|-O|--open-files-in-pager)/.test(resto)) continue
    return false
  }
  return true
}

/**
 * En un sed, el «|» de separador dentro de las comillas pasa a «#» (#355: en `sed -i 's|scripts/fabrica/|x|' lib/a.ts`
 * el «|» partía el programa y la carpeta se leía como destino). No se quita el programa: un `w archivo` dentro de él
 * sigue siendo una palabra suelta y se revisa como destino.
 */
export function separadorSedNeutro(tramo) {
  if (!/\bsed\b/.test(tramo)) return tramo
  return tramo.replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, (q) => q.replace(/\|/g, '#'))
}

function revisarComando(cmd, raiz, cwd, info, agente = null) {
  const git = cmd.match(GIT_ARBOL)
  if (git) return `«git ${git[1].split(/\s/)[0]}» reescribe archivos en bloque (podría deshacer los tests de la etapa 2): no está permitido al ${agente ?? 'constructor'}`
  for (const tramo of tramosConCarpeta(cmd, cwd)) {
    const motivo = revisarTramo(tramo.texto, raiz, tramo.cwd, info, agente)
    if (motivo) return motivo
  }
  return null
}

// Destino de una redirección: «> archivo» o «>> archivo» (no 2>, >&, =>, ->).
const RE_DESTINO_REDIRECCION = /(?:^|[^\w&>=\-2])>{1,2}\s*(?:"([^"]+)"|'([^']+)'|([^\s;&|<>()]+))/g

function revisarTramo(tramo, raiz, cwd, info, agente) {
  if (esSoloLectura(tramo)) return null
  const cmd = separadorSedNeutro(tramo)
  const enLote = LOTE.test(cmd)
  const escribe = enLote || ESCRIBE.some((re) => re.test(cmd))
  if (!escribe) return null
  // Con zona, si lo único que escribe es una redirección, el destino es solo el archivo después del «>»: lo que el
  // comando lee («node -e '…readFileSync("x.json")…' > /tmp/y») no se escribe (#123, 1-nov-2026).
  if (agente && !enLote && !ESCRIBE.slice(1).some((re) => re.test(cmd))) {
    for (const m of cmd.matchAll(RE_DESTINO_REDIRECCION)) {
      const t = m[1] ?? m[2] ?? m[3]
      if (!t || RE_NO_ES_DESTINO.test(t)) continue
      const relAbs = norm(relative(raiz, resolve(cwd, t)))
      if (relAbs.startsWith('..') || isAbsolute(relAbs)) continue // fuera del repo (temporales)
      const motivo = motivoRuta(relAbs, info, agente)
      if (motivo) return `${motivo}; ese comando escribe archivos y lo nombra (si solo querías leerlo, usa Read)`
    }
    return null
  }
  const rutas = []
  const lista = tokens(cmd)
  for (let k = 0; k < lista.length; k++) {
    const t = lista[k]
    if (/^-/.test(t) || /^[a-z]+:$/i.test(t)) continue
    if (agente) {
      // El script que se corre («node scripts/x.mjs > /tmp/y») no es el archivo que se escribe.
      if (/^(node|python3?|py|tsx|bash|sh|pwsh|powershell|deno|bun)(\.exe)?$/i.test(lista[k - 1] ?? '')) continue
      if (RE_NO_ES_DESTINO.test(t)) continue
      // Con zona, todo lo del repo que no es suyo está cerrado: se revisa cada palabra que parece una ruta
      // (existe, o su carpeta existe y termina en .extensión); «pnpm», «test» o «origin/dev...HEAD» no lo son.
      if (/[*?]/.test(t)) {
        const rel = norm(relative(raiz, resolve(cwd, t)))
        if (!(rel.startsWith('..') || isAbsolute(rel)) && !RE_CARPETA_TAREA.test(rel))
          return `el comodín «${t}» alcanza archivos fuera de lo que ${agente} puede escribir: nombra los archivos exactos`
        continue
      }
      const abs = resolve(cwd, t)
      const pareceRuta = existsSync(abs) ||
        ((t.includes('/') || RE_EXTENSION_ARCHIVO.test(t)) && /\.[\w-]+$/.test(t) && existsSync(dirname(abs)))
      if (!pareceRuta) continue
      const relAbs = norm(relative(raiz, abs))
      if (relAbs.startsWith('..') || isAbsolute(relAbs)) continue // fuera del repo (temporales)
      if (existsSync(abs) && statSync(abs).isDirectory()) {
        if (RE_BORRA_CARPETA.test(cmd)) return `«${t}» es una carpeta: ${agente} no borra ni mueve carpetas`
        if (RE_COPIA_A_CARPETA.test(cmd) && carpetaConCandado(abs, raiz, info, undefined, agente))
          return `«${t}» es una carpeta con archivos que ${agente} no puede escribir: nombra los archivos exactos`
        continue
      }
      const motivo = motivoRuta(relAbs, info, agente)
      if (motivo) return `${motivo}; ese comando escribe archivos y lo nombra (si solo querías leerlo, usa Read)`
      continue
    }
    if (/[*?]/.test(t)) {
      // comodín: se compara como patrón contra las rutas bajo candado conocidas
      const re = globARegex(norm(t))
      const candidatos = [...info.rutas, ...FIJAS.map(([p]) => p.replace(/\/\*\*$/, '/x').replace(/^\*\*\//, '').replace(/\*/g, 'x'))]
      const pega = candidatos.find((c) => re.test(c)) || (info.todos && ES_TEST.test(t) && t)
      if (pega || /^\*+$/.test(t) || /^\.\/?\*/.test(t)) return `el comodín «${t}» alcanza archivos bajo candado: nombra los archivos exactos`
      continue
    }
    const abs = resolve(cwd, t)
    const rel = norm(relative(raiz, abs))
    const motivo = motivoRuta(rel, info) || (/^[\w.]/.test(t) && motivoRuta(norm(t), info))
    if (motivo) return `${motivo}; ese comando escribe archivos y lo nombra (si solo querías leerlo, usa Read)`
    if (existsSync(abs)) {
      rutas.push(abs)
      if (statSync(abs).isDirectory() && carpetaConCandado(abs, raiz, info))
        return `«${t}» es una carpeta que contiene archivos bajo candado: nombra los archivos exactos`
    }
  }
  if (enLote && rutas.length === 0)
    return 'formatear o corregir en lote toca también archivos bajo candado: pasa las rutas exactas de los archivos que cambiaste'
  return null
}

/**
 * Motivo de bloqueo o null. `llave` (ADR-107) = la pregunta de `llaveDe`; por defecto solo existe cuando `raiz` es el
 * repo donde vive este hook (una carpeta cualquiera con una llave dentro no abre nada); `null` = sin llave.
 */
export function evaluar(entrada, { raiz = raizDe(entrada), cwd = entrada?.cwd || raiz, agente = null, info, llave } = {}) {
  const herramienta = entrada?.tool_name
  const ti = entrada?.tool_input || {}
  const pregunta = llave !== undefined ? llave : llavePorDefecto(raiz)
  const datos = { ...(info ?? (agente ? { todos: false, rutas: [], motivo: null } : testsDeEtapa2(raiz))), llave: pregunta }
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(herramienta)) {
    const ruta = ti.file_path || ti.notebook_path
    if (typeof ruta !== 'string') return null
    return motivoRuta(norm(relative(raiz, resolve(cwd, ruta))), datos, agente)
  }
  if (herramienta === 'Bash' || herramienta === 'PowerShell') {
    if (typeof ti.command !== 'string') return null
    return revisarComando(ti.command, raiz, cwd, datos, agente)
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
    console.error(`El candado del constructor no pudo leer la entrada (${e?.message ?? e}); por seguridad no se ejecuta.`)
    process.exit(2)
  }
  if (!debeActuar(entrada, argv)) process.exit(0)
  try {
    const agente = agenteDe(entrada, argv)
    const motivo = evaluar(entrada, { agente })
    if (motivo) {
      console.error(`Bloqueado por el candado ${agente ? `de ${agente}` : 'del constructor'} (.claude/hooks/candado.mjs): ${motivo}.`)
      process.exit(2)
    }
    process.exit(0)
  } catch (e) {
    console.error(`El candado del constructor falló (${e?.message ?? e}); por seguridad no se ejecuta.`)
    process.exit(2)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
