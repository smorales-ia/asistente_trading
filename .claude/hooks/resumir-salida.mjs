// PostToolUse (Bash) · AM9 · ADR-027: la salida larga de pnpm test/build/typecheck/lint entra entera al
// contexto, y ahí está el gasto grande de tokens. Si un comando de esas herramientas devuelve más de
// UMBRAL caracteres, Claude recibe un resumen (las primeras líneas, las líneas con errores o totales y
// las últimas) y la salida completa queda en un archivo temporal, fuera del repo, que puede abrir con Read.
// Solo comandos de herramientas de JS (pnpm, npm, npx, vitest, tsc, eslint, next, node --test): un
// `git diff` o un `cat` nunca se resumen, porque ahí cada línea importa.
// Nunca bloquea: ante cualquier error sale 0 sin tocar la salida.
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const UMBRAL = 8000
export const CABEZA = 15
export const COLA = 40
export const MAX_RELEVANTES = 60
const MAX_LINEA = 300

// La herramienta tiene que ser el comando (al inicio o tras ; && || | o «(»), con o sin VAR=valor delante:
// `grep pnpm docs` no cuenta.
const RE_COMANDO = /(?:^|[;&|(])\s*(?:\w+=\S*\s+)*(?:(?:pnpm|npm|npx|yarn|vitest|tsc|eslint|next)(?:\s|$)|node\s+--test\b)/
export const RE_RELEVANTE = /(FAIL|ERR!|ERR_|Error|error|✗|×|failed|failing|not ok|AssertionError|Expected|Received|Tests?\s|Test Files|passed|Duration|warning|⚠|exit code|Exit status)/

/** ¿Este comando es de los que se resumen? */
export const seResume = (comando) => RE_COMANDO.test(String(comando ?? ''))

const corta = (l) => (l.length > MAX_LINEA ? `${l.slice(0, MAX_LINEA)} …` : l)

/** Resumen de un texto largo: cabeza, líneas relevantes del medio y cola, con lo omitido contado. */
export function resumir(texto) {
  const lineas = String(texto).split(/\r?\n/)
  if (lineas.length <= CABEZA + COLA) return lineas.map(corta).join('\n')
  const cabeza = lineas.slice(0, CABEZA)
  const medio = lineas.slice(CABEZA, lineas.length - COLA)
  const cola = lineas.slice(lineas.length - COLA)
  const relevantes = medio.filter((l) => RE_RELEVANTE.test(l))
  const tomadas = relevantes.slice(0, MAX_RELEVANTES)
  const fuera = medio.length - tomadas.length
  return [
    ...cabeza.map(corta),
    `… [${fuera} líneas omitidas${relevantes.length > MAX_RELEVANTES ? ` (${relevantes.length - MAX_RELEVANTES} con errores o totales entre ellas)` : ''}; ${tomadas.length} relevantes abajo] …`,
    ...tomadas.map(corta),
    '… [últimas líneas] …',
    ...cola.map(corta),
  ].join('\n')
}

/** Salida del hook (JSON) o null si no hay que resumir. `guardar(texto)` devuelve la ruta del archivo crudo. */
export function procesar(entrada, { guardar } = {}) {
  if (entrada?.tool_name !== 'Bash') return null
  const comando = entrada?.tool_input?.command
  const r = entrada?.tool_response
  if (!seResume(comando) || !r || typeof r !== 'object' || typeof r.stdout !== 'string') return null
  const stderr = typeof r.stderr === 'string' ? r.stderr : ''
  if (r.stdout.length + stderr.length <= UMBRAL) return null
  const ruta = guardar(`$ ${comando}\n\n--- stdout ---\n${r.stdout}\n\n--- stderr ---\n${stderr}\n`)
  const lineas = r.stdout.split(/\r?\n/).length + (stderr ? stderr.split(/\r?\n/).length : 0)
  const aviso = `[Salida resumida por .claude/hooks/resumir-salida.mjs (AM9): ${lineas} líneas, ${r.stdout.length + stderr.length} caracteres. ` +
    `La completa está en ${ruta}: ábrela con Read (offset/limit) si necesitas un detalle que no está aquí.]`
  return {
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      updatedToolOutput: {
        ...r,
        stdout: `${aviso}\n${resumir(r.stdout)}`,
        stderr: stderr.length > UMBRAL / 2 ? resumir(stderr) : stderr,
      },
    },
  }
}

/** Guarda la salida cruda en <temporal>/claude-salidas/<id>.txt y devuelve la ruta. */
export function guardarEnTemporal(texto, id = `${Date.now()}`) {
  const dir = join(tmpdir(), 'claude-salidas')
  mkdirSync(dir, { recursive: true })
  const ruta = join(dir, `${String(id).replace(/[^\w.-]/g, '_')}.txt`)
  writeFileSync(ruta, texto)
  return ruta
}

async function main() {
  let crudo = ''
  for await (const trozo of process.stdin) crudo += trozo
  try {
    const entrada = JSON.parse(crudo)
    const salida = procesar(entrada, { guardar: (t) => guardarEnTemporal(t, entrada.tool_use_id || undefined) })
    if (salida) process.stdout.write(JSON.stringify(salida))
  } catch { /* nunca bloquea ni cambia nada si algo falla */ }
  process.exit(0)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
