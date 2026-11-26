// SubagentStop del constructor (AM9 · ADR-027): el constructor no termina con el candado roto ni con su
// informe a medias, sin depender de que el director se acuerde de revisarlo.
//
// Al terminar el constructor (settings.json, matcher «constructor»), con cada tarea en etapa `construccion`:
//   1. Mira `git status`. Un archivo YA versionado que el candado protege (tests de la etapa 2, `.claude`,
//      `.github`, la Spec… — la misma tabla de `candado.mjs`) y que quedó cambiado o borrado se RESTAURA
//      desde el último commit (`git checkout HEAD -- …`). Fuera de eso nunca toca nada: los archivos nuevos
//      bajo candado y lo que esté en `.fabrica/` solo se informan (el director no los sube).
//      Llave de tanda (ADR-107): la misma pregunta que hace el candado. En la rama de una tanda de una llave
//      vigente, lo que la llave abre al constructor (RUTAS_ABIERTAS) no está bajo candado y no se restaura; el
//      núcleo y los tests de la etapa 2 se restauran igual (#894: el cierre deshacía el trabajo de los bloques).
//   2. Lee `.fabrica/tareas/<id>/03-construccion.md`: si falta o sigue «Estado: EN CURSO», pide terminarlo.
// Si hubo algo, bloquea UNA vez el cierre ({"decision":"block"}) para que el constructor lo anote; con
// `stop_hook_active` ya no bloquea (sin bucles). Nunca bloquea por un error propio: sin git o con una
// entrada ilegible deja terminar (el director repite el control del candado, skill `fabrica` §3).
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { llavePorDefecto, motivoRuta, raizDe, testsDeEtapa2 } from './candado.mjs'

const leer = (ruta) => { try { return readFileSync(ruta, 'utf8') } catch { return null } }

/** ¿La entrada es del constructor? (el matcher ya filtra; esto es el respaldo) */
export const esConstructor = (entrada) => String(entrada?.agent_type ?? '').split(':').pop() === 'constructor'

/** Ids de las tareas en etapa `construccion` (y no en espera). */
export function tareasEnConstruccion(raiz) {
  const dir = join(raiz, '.fabrica', 'tareas')
  let ids = []
  try { ids = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) } catch { return [] }
  return ids.filter((id) => {
    try {
      const e = JSON.parse(leer(join(dir, id, 'estado.json')) ?? 'null')
      return e?.etapa === 'construccion' && !e.espera
    } catch { return false }
  }).sort()
}

/** Estado del informe del constructor: falta · en-curso · lista · bloqueado. */
export function estadoInforme(texto) {
  if (texto === null || texto === undefined) return 'falta'
  if (/^\s*BLOQUEADO\b/m.test(texto)) return 'bloqueado'
  if (/^Estado:\s*LISTA\b/im.test(texto)) return 'lista'
  return 'en-curso'
}

/** Entradas de `git status --porcelain=v1 -z -uall`: [{ xy, ruta }]. En un renombre, la ruta nueva y la vieja. */
export function cambiosDeGit(salida) {
  const partes = String(salida ?? '').split('\0').filter(Boolean)
  const cambios = []
  for (let i = 0; i < partes.length; i++) {
    const xy = partes[i].slice(0, 2)
    cambios.push({ xy, ruta: partes[i].slice(3).replace(/\\/g, '/') })
    if (xy[0] === 'R' || xy[0] === 'C') cambios.push({ xy: ' D', ruta: (partes[++i] ?? '').replace(/\\/g, '/') })
  }
  return cambios.filter((c) => c.ruta)
}

/**
 * Qué hacer con los cambios: `restaurar` (versionados bajo candado, fuera de `.fabrica/`) y `sueltos`
 * (bajo candado pero nuevos o en `.fabrica/`: solo se informan).
 */
export function clasificar(cambios, info) {
  const restaurar = []
  const sueltos = []
  for (const { xy, ruta } of cambios) {
    if (!motivoRuta(ruta, info)) continue
    const nuevo = xy === '??' || xy[0] === 'A'
    if (nuevo || /^\.fabrica\//i.test(ruta)) sueltos.push(ruta)
    else restaurar.push(ruta)
  }
  return { restaurar: [...new Set(restaurar)], sueltos: [...new Set(sueltos)] }
}

/** Texto para el constructor, o null si no hay nada que decir. */
export function razon({ restaurados = [], noRestaurados = [], sueltos = [], informes = [] }) {
  const l = []
  if (restaurados.length) l.push(`Restauré desde el último commit estos archivos bajo candado que habías cambiado: ${restaurados.join(', ')}. ` +
    'Vuelve a correr los tests de la tarea y anota en 03-construccion.md («Desvíos») qué intentabas; si un test está mal, va en «Tests que creo mal».')
  if (noRestaurados.length) l.push(`Estos archivos bajo candado quedaron cambiados y no pude restaurarlos: ${noRestaurados.join(', ')}. Anótalos en «Desvíos»: el director los restaura.`)
  if (sueltos.length) l.push(`Estos archivos están bajo candado y no van en tu entrega: ${sueltos.join(', ')}. Anótalos en «Desvíos»; el director no los sube.`)
  for (const { id, estado } of informes) {
    if (estado === 'falta') l.push(`Falta .fabrica/tareas/${id}/03-construccion.md: escríbelo (plantilla .fabrica/plantillas/03-construccion.md) con «Estado: LISTA», o «BLOQUEADO: <causa>».`)
    if (estado === 'en-curso') l.push(`.fabrica/tareas/${id}/03-construccion.md sigue «EN CURSO»: complétalo y pon «Estado: LISTA», o «BLOQUEADO: <causa>».`)
  }
  return l.length ? `Cierre del constructor (AM9 · .claude/hooks/cierre-constructor.mjs), antes de terminar:\n- ${l.join('\n- ')}` : null
}

/** Corre git en la raíz. Devuelve { ok, salida }. */
function gitReal(raiz, args) {
  const r = spawnSync('git', ['-C', raiz, ...args], { encoding: 'utf8', timeout: 20000 })
  return { ok: !r.error && r.status === 0, salida: r.stdout ?? '' }
}

/**
 * Todo el cierre. Devuelve el JSON de salida del hook o null (dejar terminar en silencio).
 * `llave` (ADR-107) = la pregunta de `llaveDe`, como en `candado.mjs` `evaluar`; por defecto solo existe en el repo
 * donde vive este hook; `null` = sin llave.
 */
export function cerrar(entrada, { raiz = raizDe(entrada), git = gitReal, llave } = {}) {
  if (!esConstructor(entrada)) return null
  const ids = tareasEnConstruccion(raiz)
  if (!ids.length) return null
  const datos = { restaurados: [], noRestaurados: [], sueltos: [], informes: [] }
  const st = git(raiz, ['status', '--porcelain=v1', '-z', '-uall'])
  if (st.ok) {
    const pregunta = llave !== undefined ? llave : llavePorDefecto(raiz)
    const { restaurar, sueltos } = clasificar(cambiosDeGit(st.salida), { ...testsDeEtapa2(raiz), llave: pregunta })
    datos.sueltos = sueltos
    if (restaurar.length) {
      const r = git(raiz, ['checkout', 'HEAD', '--', ...restaurar])
      if (r.ok) datos.restaurados = restaurar
      else datos.noRestaurados = restaurar
    }
  }
  for (const id of ids) {
    const estado = estadoInforme(leer(join(raiz, '.fabrica', 'tareas', id, '03-construccion.md')))
    if (estado === 'falta' || estado === 'en-curso') datos.informes.push({ id, estado })
  }
  const texto = razon(datos)
  if (!texto) return null
  // La restauración ya se hizo; con stop_hook_active solo se deja terminar (el director ve el resto).
  if (entrada?.stop_hook_active) return null
  return { decision: 'block', reason: texto }
}

async function main() {
  let crudo = ''
  for await (const trozo of process.stdin) crudo += trozo
  try {
    const salida = cerrar(JSON.parse(crudo))
    if (salida) process.stdout.write(JSON.stringify(salida))
  } catch { /* nunca bloquea por un error propio */ }
  process.exit(0)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
