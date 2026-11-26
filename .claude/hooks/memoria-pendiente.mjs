// SessionStart (solo en el PC del responsable · AA8 · OK del responsable 1-nov-2026, DA7): avisa «hay N memorias
// nuevas sin pasar al brain». Compara cada archivo de la memoria del PC
// (~/.claude/projects/<proyecto>/memory/*.md, salvo MEMORY.md) con el registro `.pasadas-al-brain.json`
// de esa misma carpeta: una memoria es nueva si no está en el registro o si cambió desde que se pasó.
// Nunca bloquea: en la nube no hace nada y ante cualquier falla sale con 0 sin decir nada.
//
// Uso a mano (después de pasar una memoria al brain, o de decidir que se queda solo en el PC):
//   node .claude/hooks/memoria-pendiente.mjs                       lista las pendientes
//   node .claude/hooks/memoria-pendiente.mjs --marcar <archivo.md> [--destino <texto>]
// Desde settings.json se llama con la ruta del proyecto, sin depender de la carpeta actual.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const REGISTRO = '.pasadas-al-brain.json'

/** Nombre de carpeta que Claude Code da a un proyecto: todo lo que no es letra o número pasa a «-». */
export function slugProyecto(ruta) {
  return String(ruta).replace(/[^a-zA-Z0-9]/g, '-')
}

/** Huella corta del contenido (sin importar CRLF/LF ni el BOM). */
export function huella(texto) {
  const limpio = String(texto).replace(/^﻿/, '').replace(/\r\n/g, '\n')
  return createHash('sha256').update(limpio, 'utf8').digest('hex').slice(0, 12)
}

/** Si la carpeta es un worktree, la carpeta principal del repo (la memoria es una sola por repo). */
export function raizPrincipal(carpeta) {
  try {
    const punto = join(carpeta, '.git')
    if (!existsSync(punto) || statSync(punto).isDirectory()) return null
    const m = /^gitdir:\s*(.+)$/m.exec(readFileSync(punto, 'utf8'))
    if (!m) return null
    const gitdir = resolve(carpeta, m[1].trim())
    // <principal>/.git/worktrees/<nombre>
    if (basename(dirname(gitdir)) !== 'worktrees') return null
    return dirname(dirname(dirname(gitdir)))
  } catch {
    return null
  }
}

/** Carpeta de la memoria del proyecto, o null si no existe. */
export function carpetaMemoria({ proyecto, configDir }) {
  const candidatos = [proyecto, raizPrincipal(proyecto)].filter(Boolean)
  for (const c of candidatos) {
    const dir = join(configDir, 'projects', slugProyecto(c), 'memory')
    if (existsSync(dir)) return dir
  }
  return null
}

/** Memorias nuevas o cambiadas desde que se pasaron: [{ nombre, motivo }]. */
export function pendientes(archivos, registro) {
  const memorias = registro?.memorias ?? {}
  const salida = []
  for (const { nombre, texto } of archivos) {
    if (nombre === 'MEMORY.md' || !nombre.endsWith('.md')) continue
    const fila = memorias[nombre]
    if (!fila) salida.push({ nombre, motivo: 'nueva' })
    else if (fila.huella !== huella(texto)) salida.push({ nombre, motivo: 'cambió' })
  }
  return salida.sort((a, b) => a.nombre.localeCompare(b.nombre))
}

/** Texto del aviso para el responsable (null si no hay nada que avisar). */
export function mensaje(lista) {
  if (!lista.length) return null
  const n = lista.length
  const que = n === 1 ? 'hay 1 memoria nueva sin pasar al brain' : `hay ${n} memorias nuevas sin pasar al brain`
  return `Memoria del PC: ${que} (${lista.map((p) => p.nombre).join(', ')}).`
}

/** Contexto para Claude: qué hacer con las pendientes. */
export function contexto(lista, dir) {
  return [
    mensaje(lista),
    `Carpeta: ${dir}. Lo que sea un dato estable y útil para la nube va al brain (docs/brain/, por su fila de INDICE.md;`,
    'nunca secretos, solo IDs y rutas) y en la memoria queda solo un puntero. Después se marca con',
    '`node .claude/hooks/memoria-pendiente.mjs --marcar <archivo.md> --destino <dónde quedó | solo-pc>`.',
    'No es urgente: hazlo cuando la sesión toque ese tema o al cerrarla.',
  ].join('\n')
}

function leerRegistro(dir) {
  const ruta = join(dir, REGISTRO)
  if (!existsSync(ruta)) return { memorias: {} }
  return JSON.parse(readFileSync(ruta, 'utf8').replace(/^﻿/, ''))
}

function leerMemorias(dir) {
  return readdirSync(dir)
    .filter((n) => n.endsWith('.md'))
    .map((nombre) => ({ nombre, texto: readFileSync(join(dir, nombre), 'utf8') }))
}

/** Marca una memoria como pasada (o «solo-pc») con su huella actual. Devuelve el registro nuevo. */
export function marcar(registro, nombre, texto, destino, fecha) {
  const memorias = { ...(registro?.memorias ?? {}) }
  memorias[nombre] = { huella: huella(texto), pasada: fecha, destino: destino || 'docs/brain' }
  return {
    nota: 'Memorias del PC ya pasadas al brain (o que se quedan solo en el PC). Lo usa .claude/hooks/memoria-pendiente.mjs.',
    ...registro,
    memorias,
  }
}

function opciones(argv) {
  const op = { marcar: null, destino: null }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--marcar') op.marcar = argv[++i]
    else if (argv[i] === '--destino') op.destino = argv[++i]
  }
  return op
}

/** Punto de entrada. `modo` = 'hook' (SessionStart, JSON a stdout) o 'cli'. Nunca lanza. */
export function principal(argv = [], { env = process.env, modo = 'hook', escribir = (t) => process.stdout.write(t) } = {}) {
  try {
    if (env.CLAUDE_CODE_REMOTE === 'true') return 0
    const proyecto = env.CLAUDE_PROJECT_DIR || process.cwd()
    const configDir = env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude')
    const dir = carpetaMemoria({ proyecto, configDir })
    if (!dir) {
      if (modo === 'cli') escribir('No encontré la carpeta de memoria de este proyecto.\n')
      return 0
    }
    const op = opciones(argv)
    if (modo === 'cli' && op.marcar) {
      const nombre = basename(op.marcar)
      const texto = readFileSync(join(dir, nombre), 'utf8')
      const fecha = new Date().toISOString().slice(0, 10)
      const nuevo = marcar(leerRegistro(dir), nombre, texto, op.destino, fecha)
      writeFileSync(join(dir, REGISTRO), JSON.stringify(nuevo, null, 2) + '\n', 'utf8')
      escribir(`Marcada ${nombre} (${nuevo.memorias[nombre].huella}) → ${nuevo.memorias[nombre].destino}.\n`)
      return 0
    }
    const lista = pendientes(leerMemorias(dir), leerRegistro(dir))
    if (modo === 'cli') {
      escribir((mensaje(lista) ?? 'Memoria del PC: nada sin pasar al brain.') + '\n')
      return 0
    }
    if (!lista.length) return 0
    escribir(
      JSON.stringify({
        systemMessage: mensaje(lista),
        hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: contexto(lista, dir) },
      }) + '\n',
    )
    return 0
  } catch {
    return 0
  }
}

// Llamado directo (node .claude/hooks/memoria-pendiente.mjs …): modo línea de comandos.
const directo = (() => {
  try {
    return Boolean(process.argv[1]) && pathToFileURL(resolve(process.argv[1])).href === import.meta.url
  } catch {
    return false
  }
})()
if (directo) principal(process.argv.slice(2), { modo: 'cli' })
export const ARCHIVO = fileURLToPath(import.meta.url)
