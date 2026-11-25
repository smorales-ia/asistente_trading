// Nivel de riesgo de un cambio (F6 · contrato de la factory · DF-006). Node puro, sin dependencias.
//
//   node scripts/fabrica/riesgo.mjs <base> <head> [--git <ruta-a-git>]
//   node scripts/fabrica/riesgo.mjs --archivos a,b,c [--lineas N] [--borrados x,y]
//
// Con <base> <head> compara como GitHub muestra un PR: `git diff base...head` (desde el ancestro
// común), con renombres detectados. Salida JSON en stdout:
//   { nivel, auto_merge, motivos: [{ archivo, nivel, regla }], lineas, lineas_fabrica, lineas_tests, archivos, confirmacion }
// `lineas` es solo código: los tests (ES_TEST) van en `lineas_tests` y los informes de la tarea en `lineas_fabrica`;
// ninguno de los dos cuenta para el límite de líneas (#410).
// `confirmacion` (#472) es solo informativa, nunca cambia el nivel: CONFIRMACION_LIB_PURA cuando el nivel es bajo y todo el
// código del cambio es un módulo de lib/ cuyo texto en head no nombra un cliente de la base o del orquestador ni
// process.env; null en cualquier otro caso (también con --archivos, que no lee contenidos).
// Si no puede calcular el diff responde «alto» (nunca auto-merge) y sale con código 1.
// Qué git usa: `--git`, si no FABRICA_GIT, si no `git` del PATH; en Windows sin git en el PATH (un PC
// con GitHub Desktop) busca el de GitHub Desktop (elegirGit). En Linux/CI siempre es `git`.
//
// Lo usa el workflow `.github/workflows/auto-merge.yml` desde la rama BASE (no desde el PR) y el
// agente revisor-riesgo (etapa 7). Cambiar esta tabla es riesgo «alto»: la decide el responsable.
// Las reglas propias del proyecto (su base de datos, su orquestador, sus clientes) están en
// factory.config.json → riesgo.reglas_proyecto (AA11 · DF-031) y se suman al final; solo suben el riesgo. Después
// van las de `riesgo` de cada herramienta de `herramientas[]` (FB-13 · DF-107), con la misma forma y el mismo límite.
// Una config ilegible o inválida responde «alto» (nunca auto-merge), igual que un diff que no se puede leer.
// Una tanda (estado.json de la tarea con «tanda», T7 · DF-043) es «alto» siempre, sin importar qué archivos toca.
// En el repo de la fábrica, su fuente (`rutas.fuente` de la config; «fuente» si no está) es el producto: un cambio ahí
// que toca el núcleo de la llave (NUCLEO de .claude/hooks/llave.mjs), los hooks, `.github/` o esta tabla es «alto»
// siempre (FILAS_FUENTE): es lo que la próxima versión instala en todos los proyectos y los candados de la raíz no lo cierran.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { resolve, win32 } from 'node:path'
import { pathToFileURL } from 'node:url'

import { NUCLEO } from '../../.claude/hooks/llave.mjs'
import { configFactory, POR_DEFECTO } from './config.mjs'

let CFG = POR_DEFECTO
let errorConfig = null
try { CFG = configFactory() } catch (e) { errorConfig = e }

// ── Tabla de reglas ─────────────────────────────────────────────────────────────────────────────
// Un patrón sin «**/» al inicio se ancla en la raíz del repo. «*» no cruza «/»; «**» sí.
// Mayúsculas y minúsculas dan igual (más estricto). «extra» = agregado al contrato por ser una
// vía para debilitar el gate, los permisos o el despliegue sin tocar código de la app.
// excepto: los archivos que cumplen esa condición no caen en la regla.
export const ES_TEST = /(\.(test|spec)\.[cm]?[jt]sx?|\.check\.mjs)$/i
// AD4 · DF-035: de los adjuntos de un pedido solo entra al repo el índice (DD1). Con mayúsculas exactas a propósito:
// un «indice.md» o «Indice.md» commiteado a la fuerza no es el generado y sí cae en la fila de abajo.
export const RE_INDICE_ADJUNTOS = /^\.fabrica\/tareas\/[^/]+\/adjuntos\/INDICE\.md$/
/** Primera línea del índice cuando el documento no traía nada que revisar (la misma de adjuntos.mjs). */
export const MARCA_SIN_REVISION = '<!-- adjuntos-revision: no -->'
/**
 * DD5: las primeras tareas con archivo salen con aviso de rodaje aunque no traigan alertas. Desde DF-063 el rodaje da
 * «medio» (entra solo a dev y el responsable lo revisa en dev antes de promover), no «alto»: un rodaje que solo avanza con merges
 * manuales se traba a sí mismo (6-nov-2026: 4 PR en alto solo por esto llenaron el cupo). Se cerró solo con 8 pedidos.
 */
export const RODAJE_ADJUNTOS = 5
// T7 · DF-043: el estado de una tarea. Si trae «tanda» (DF-003: muchas RF por bloques en un solo PR), el cambio
// es riesgo alto siempre, aunque sus archivos sean bajos: una tanda nunca entra sola a la rama de integración.
export const RE_ESTADO_TAREA = /^\.fabrica\/tareas\/[^/]+\/estado\.json$/i
export const REGLA_TANDA = 'tanda (varias RF por bloques en un PR): nunca entra sola, la revisa el responsable (T7 · DF-043)'
export const REGLA_TANDA_ILEGIBLE = 'estado.json ilegible: no se puede saber si el cambio es una tanda (T7 · DF-043)'
// #409: el gate de la tarea anota en 04-gate.json («sha») el commit que probó. Si un archivo de código del cambio
// (fuera de .fabrica/tareas/) cambió entre ese sha y head, el gate no lo vio: sube a medio. Un 04-gate.json sin «sha»
// (los de antes de #409) no se mira; uno con «sha» que no se puede comprobar, sí sube a medio.
export const RE_GATE_TAREA = /^\.fabrica\/tareas\/[^/]+\/04-gate\.json$/i
export const RE_SHA = /^[0-9a-f]{7,40}$/i
export const REGLA_DESPUES_DEL_GATE = 'cambió después del gate: el código que entra no es el que probó'
export const REGLA_GATE_SIN_COMPROBAR = 'no pude comprobar si el código cambió después del gate'

// Repo de la fábrica (fuente aparte de la copia que corre): la carpeta de la fuente y lo que en ella es «alto» siempre.
// La copia instalada en la raíz no deja que una tarea toque su núcleo, pero la fuente no tiene candado: la próxima
// versión de ese núcleo se escribe ahí y se instala en todos los proyectos al publicarla. Por eso no entra sola.
/** Carpeta de la fuente de la fábrica, relativa a la raíz y sin barras de los extremos. */
export const FUENTE = String(CFG.rutas?.fuente || 'fuente').replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+|\/+$/g, '')
const MOTIVO_FUENTE_NUCLEO = 'fuente de la fábrica · núcleo de la llave (lo que juzga y lo que cierra): la próxima versión lo instala en todos los proyectos'
/** Filas «alto» de la fuente: [nivel, patrón, motivo]. El núcleo de la llave, los hooks, `.github/` y esta tabla. */
export const FILAS_FUENTE = Object.freeze([
  ...NUCLEO.map((p) => ['alto', `${FUENTE}/${p}`, MOTIVO_FUENTE_NUCLEO]),
  ['alto', `${FUENTE}/.claude/hooks/**`, 'fuente de la fábrica · hooks de Claude (candados y guardias de la próxima versión)'],
  ['alto', `${FUENTE}/.github/**`, 'fuente de la fábrica · CI, workflows y acciones que recibirán todos los proyectos'],
  ['alto', `${FUENTE}/scripts/fabrica/riesgo.mjs`, 'fuente de la fábrica · la tabla de riesgo de la próxima versión'],
].filter(([, patron], i, filas) => filas.findIndex(([, p]) => p === patron) === i))

/** Reglas propias de un proyecto (forma de `riesgo.reglas_proyecto`) en la forma de la tabla: [nivel, patrón, motivo, opciones?]. */
const filasDelProyecto = (reglasProyecto) =>
  reglasProyecto.map((r) => [r.nivel, r.patron, r.motivo, ...(r.excepto_tests ? [{ excepto: ES_TEST }] : [])])
/** Reglas de `riesgo` de cada herramienta de la lista (forma de `herramientas[]`, FB-13), en el orden de la lista. */
const filasDeHerramientas = (herramientas) => filasDelProyecto((herramientas ?? []).flatMap((h) => h.riesgo ?? []))

export const REGLAS = [
  // nivel    patrón                        por qué
  // Repo de la fábrica: la fuente del núcleo, de los hooks, de `.github/` y de esta tabla (FILAS_FUENTE).
  ...FILAS_FUENTE,
  ['alto', '.github/**', 'CI, workflows y auto-merge'],
  ['alto', '.claude/**', 'agentes, skills, hooks y permisos de Claude'],
  ['alto', '.mcp.json', 'servidores MCP de Claude (extra)'],
  ['alto', 'scripts/fabrica/**', 'scripts de la factory (riesgo, estado)'],
  ['alto', 'scripts/brain/**', 'verificadores del brain y del mapa de la Spec'],
  ['alto', '.fabrica/aprendizajes/**', 'libro mayor: solo lo escribe el bibliotecario (extra)'],
  ['alto', '.fabrica/*.schema.json', 'esquema de capturas: carril reglas (extra)'],
  // DF-107: una llave de tanda solo vale si entró con el merge del responsable; un PR que la trae, la cambia o la
  // borra nunca entra solo por este camino (la tanda de una llave la juzga aparte llave.mjs, desde la base).
  ['alto', '.fabrica/llave.json', 'llave de tanda: solo entra o sale con el merge del responsable (DF-107)'],
  ['alto', '.fabrica/brain/**', 'cerebro de la factory: sus reglas y decisiones (DF-107)'],
  ['alto', '.fabrica/desvios.json', 'desvíos declarados frente a la factory: tapan un archivo suyo cambiado (DF-107)'],
  ['alto', '.fabrica/proyectos.json', 'proyectos de los que la factory recoge lecciones con el pase del responsable (DF-107)'],
  ['alto', 'plataformas/**', 'fichas de plataforma de la factory (DF-107)'],
  ['alto', 'next.config.*', 'configuración de Next'],
  ['alto', '**/package.json', 'dependencias y scripts'],
  ['alto', 'pnpm-lock.yaml', 'lockfile de dependencias'],
  ['alto', 'pnpm-workspace.yaml', 'configuración de pnpm (extra)'],
  ['alto', '**/.npmrc', 'configuración de pnpm (extra)'],
  ['alto', 'middleware.ts', `middleware de autenticación (${CFG.plataformas.app.autenticacion})`],
  ['alto', 'proxy.ts', 'sucesor de middleware.ts en Next 16 (extra)'],
  ['alto', 'vercel.json', 'despliegue'],
  ['alto', 'railway.*', 'despliegue (extra)'],
  ['alto', 'nixpacks.toml', 'despliegue (extra)'],
  ['alto', '**/Dockerfile', 'despliegue (extra)'],
  ['alto', '**/.gitignore', 'qué entra al repo'],
  ['alto', '.gitattributes', 'qué entra al repo (extra)'],
  ['alto', 'tsconfig*.json', 'puede apagar el typecheck del gate (extra)'],
  ['alto', 'eslint.config.*', 'puede apagar el lint del gate (extra)'],
  ['alto', 'vitest.config.*', 'puede excluir tests del gate (extra)'],
  ['alto', 'docs/_md/**', 'Spec y fuentes canónicas'],
  ['alto', 'docs/brain/reglas/**', 'reglas RO'],
  ['alto', 'docs/brain/decisiones/**', 'decisiones ADR'],
  ['alto', '**/CLAUDE.md', 'instrucciones de Claude'],
  ['alto', '**/CLAUDE.local.md', 'instrucciones de Claude (extra)'],
  ['alto', '**/.env*', 'variables de entorno'],
  // AA3 (31-oct-2026): lo que mide y guía el aprendizaje no entra solo (una tarea no puede «arreglar» su nota).
  ['alto', 'docs/brain/pruebas/**', 'batería ciega: la vara con que se mide el brain (AA3)'],
  ['alto', 'docs/brain/INDICE.md', 'índice del brain: qué lee cada agente antes de tocar algo (AA3)'],
  ['alto', '.fabrica/metricas/**', 'métricas del aprendizaje: solo las escribe el barrido (AA3)'],
  ['alto', 'factory.config.json', 'configuración de la factory (AA3)'],
  // AD4 (2-nov-2026): lo convertido de un adjunto (texto completo, imágenes, PDF, lo escondido) trae datos de clientes y
  // no entra al repo (.gitignore, DD1); si alguien lo commitea a la fuerza, no entra solo. El índice va aparte (DD5).
  ['alto', '.fabrica/tareas/**/adjuntos/**', 'adjunto de un pedido: texto e imágenes con datos de clientes (AD4 · DD1)', { excepto: RE_INDICE_ADJUNTOS }],
  // #410: un test junto a un Route Handler (p. ej. route.test.ts) no es un Route Handler: no lo sube a medio.
  ['medio', 'app/api/**', 'Route Handlers (escrituras y tokens en el servidor)', { excepto: ES_TEST }],
  ['medio', 'app/**/route.*', 'Route Handler fuera de app/api (extra)', { excepto: ES_TEST }],
  // F7 · DF-019 · AA11: las rutas de la base de datos y del orquestador del proyecto (lo que GitHub Actions
  // aplica en producción al llegar a la rama de producción) vienen de la config, al final de la tabla.
  ...filasDelProyecto(CFG.riesgo.reglas_proyecto),
  // FB-13 · DF-107: después, las de `riesgo` de cada herramienta de `herramientas[]` (cero filas sin la lista).
  ...filasDeHerramientas(CFG.herramientas),
]
/** Cuántas filas del final de REGLAS son del proyecto y de sus herramientas (las demás son de la factory). */
const N_PROYECTO = CFG.riesgo.reglas_proyecto.length + filasDeHerramientas(CFG.herramientas).length

// Reglas que no dependen de la ruta.
export const LIMITE_LINEAS = CFG.frenos.limite_lineas_riesgo // más de esto → medio
export const REGLA_BORRA = 'borra un archivo'
export const REGLA_LINEAS = `más de ${LIMITE_LINEAS} líneas cambiadas`
export const REGLA_TEST_RENOMBRADO = 'renombra un test fuera del patrón de tests (el gate dejaría de correrlo)'
export const REGLA_TIPO = 'cambia el tipo de archivo (p. ej. a enlace simbólico)'
// Los informes de la tarea (.fabrica/tareas/**) no cuentan para el límite de líneas: no son código.
const NO_CUENTA_LINEAS = /^\.fabrica\/tareas\//i
// #410: los tests (ES_TEST) tampoco: van aparte en `lineas_tests`. Su ruta se sigue mirando igual (un test bajo
// .claude/** o scripts/fabrica/** sigue alto, y sacar un test del patrón sigue siendo medio).

// #472: confirmación de «bajo» para un módulo puro de lib/. Búsqueda de texto simple (también en comentarios): ante
// la duda, no confirma. No sigue importaciones transitivas.
export const CONFIRMACION_LIB_PURA = 'bajo confirmado: todo el código del cambio es un módulo puro de lib/ (no importa airtable-client, make-client ni orquestador-client y no lee process.env)'
export const RE_LIB = /^lib\//
export const TEXTOS_NO_PUROS = ['airtable-client', 'make-client', 'orquestador-client', 'process.env']
/** Rutas de lib/ que no son test ni borradas: las que hay que leer para confirmar. */
export const modulosLib = (cambios) => cambios
  .filter((c) => (c.estado || 'M')[0].toUpperCase() !== 'D')
  .map((c) => normalizar(c.ruta))
  .filter((r) => RE_LIB.test(r) && !ES_TEST.test(r))

const ORDEN = { bajo: 0, medio: 1, alto: 2 }
const mayor = (a, b) => (ORDEN[b] > ORDEN[a] ? b : a)

// ── Patrones ────────────────────────────────────────────────────────────────────────────────────
export function globARegex(patron) {
  let re = ''
  for (let i = 0; i < patron.length; i++) {
    const c = patron[i]
    if (c === '*' && patron[i + 1] === '*') {
      const antes = i === 0 || patron[i - 1] === '/'
      const despues = patron[i + 2] === '/'
      if (antes && despues) { re += '(?:.*/)?'; i += 2 } // «**/»: cero o más carpetas
      else { re += '.*'; i += 1 }
    } else if (c === '*') re += '[^/]*'
    else if (c === '?') re += '[^/]'
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${re}$`, 'i')
}

const compilar = (tabla) => tabla.map(([nivel, patron, regla, opciones = {}]) => ({
  nivel, patron, regla, re: globARegex(patron), excepto: opciones.excepto,
}))
const REGLAS_COMPILADAS = compilar(REGLAS)
const compiladasCon = new WeakMap()
const DE_LA_CONFIG = Object.freeze({}) // llave del caché cuando una de las dos opciones no viene
/**
 * Tabla compilada con otras reglas del proyecto o de las herramientas en vez de las de la config (FB-02 · FB-13: las
 * pruebas usan reglas de juguete y no dependen de las del repo donde corren). La opción que no viene, de la config;
 * sin ninguna de las dos, la de siempre.
 */
function tablaPara(reglasProyecto, herramientas) {
  if (!reglasProyecto && !herramientas) return REGLAS_COMPILADAS
  const k1 = reglasProyecto ?? DE_LA_CONFIG
  const k2 = herramientas ?? DE_LA_CONFIG
  if (!compiladasCon.has(k1)) compiladasCon.set(k1, new WeakMap())
  const porHerramientas = compiladasCon.get(k1)
  if (!porHerramientas.has(k2))
    porHerramientas.set(k2, compilar([...REGLAS.slice(0, REGLAS.length - N_PROYECTO),
      ...filasDelProyecto(reglasProyecto ?? CFG.riesgo.reglas_proyecto), ...filasDeHerramientas(herramientas ?? CFG.herramientas)]))
  return porHerramientas.get(k2)
}

const normalizar = (ruta) => ruta.replace(/\\/g, '/').replace(/^\.\//, '')

/**
 * Regla de ruta más severa que aplica a un archivo, o null si es «bajo». `reglasProyecto` (opcional, la forma de
 * `riesgo.reglas_proyecto`) reemplaza a las del proyecto de la config; `herramientas` (opcional, la forma de
 * `herramientas[]`, FB-13), a las de las herramientas de la config.
 */
export function reglaDeRuta(ruta, { reglasProyecto, herramientas } = {}) {
  const r = normalizar(ruta)
  let mejor = null
  for (const regla of tablaPara(reglasProyecto, herramientas)) {
    if (!regla.re.test(r)) continue
    if (regla.excepto && regla.excepto.test(r)) continue
    if (!mejor || ORDEN[regla.nivel] > ORDEN[mejor.nivel]) mejor = regla
  }
  return mejor && { nivel: mejor.nivel, regla: `${mejor.regla} (${mejor.patron})` }
}

/**
 * cambios: [{ estado: 'A'|'M'|'D'|'R'|'C'|'T'|…, ruta, rutaAnterior?, agregadas?, borradas? }]
 * contexto.adjuntos (DD5, solo si el cambio trae un índice de adjuntos) = { previas: tareas con índice que ya están
 * en la base, primeraLinea(ruta): primera línea del índice en el cambio }. Sin él, un índice de adjuntos es «alto».
 * contexto.tanda (T7, solo si el cambio trae un estado.json de tarea) = { estadoDe(ruta): el estado.json del cambio ya
 * leído, o null si no se pudo leer }. Un estado con «tanda» o ilegible es «alto». Sin contexto (--archivos) no se mira.
 * contexto.gate (#409, solo si el cambio trae un 04-gate.json con «sha») = [{ archivo, sha, rutas }]: rutas = las que
 * cambiaron entre el sha y head, o null si no se pudo saber. Cuentan las que el cambio toca fuera de .fabrica/tareas/.
 * contexto.contenido (#472) = { de(ruta): texto del archivo en head, o null si no se pudo leer }. Sin él no confirma.
 * Devuelve la salida del contrato.
 */
export function evaluar(cambios, { adjuntos, tanda, gate, contenido, reglasProyecto, herramientas } = {}) {
  let nivel = 'bajo'
  const motivos = []
  let lineas = 0
  let lineasFabrica = 0
  let lineasTests = 0
  const anotar = (archivo, n, regla) => {
    motivos.push({ archivo, nivel: n, regla })
    nivel = mayor(nivel, n)
  }
  for (const c of cambios) {
    const ruta = normalizar(c.ruta)
    const estado = (c.estado || 'M')[0].toUpperCase()
    const n = (Number(c.agregadas) || 0) + (Number(c.borradas) || 0)
    if (NO_CUENTA_LINEAS.test(ruta)) lineasFabrica += n
    else if (ES_TEST.test(ruta)) lineasTests += n
    else lineas += n

    // Rutas que el cambio afecta: en un renombre, la de antes también (sacar algo de .github/ es tocar .github/).
    const rutas = [ruta]
    if (estado === 'R' && c.rutaAnterior) rutas.push(normalizar(c.rutaAnterior))
    for (const r of rutas) {
      const regla = reglaDeRuta(r, { reglasProyecto, herramientas })
      if (regla) anotar(r, regla.nivel, regla.regla)
    }
    if (RE_INDICE_ADJUNTOS.test(ruta) && estado !== 'D') {
      if (!adjuntos) anotar(ruta, 'alto', 'índice de adjuntos: no pude revisar el rodaje ni su marca de revisión (DD5)')
      else {
        if (!(adjuntos.previas >= RODAJE_ADJUNTOS)) anotar(ruta, 'medio', `rodaje de pedidos con archivo: van ${adjuntos.previas} de ${RODAJE_ADJUNTOS} (DD5) · revísalo en dev antes de promover a qa`)
        if (adjuntos.primeraLinea?.(ruta) !== MARCA_SIN_REVISION)
          anotar(ruta, 'alto', 'el adjunto traía texto escondido o frases con forma de orden, o el índice no es el generado (DD5)')
      }
    }
    if (tanda && RE_ESTADO_TAREA.test(ruta) && estado !== 'D') {
      const e = tanda.estadoDe(ruta)
      if (!e || typeof e !== 'object' || Array.isArray(e)) anotar(ruta, 'alto', REGLA_TANDA_ILEGIBLE)
      else if (e.tanda != null) {
        const n = Array.isArray(e.tanda.bloques) ? e.tanda.bloques.length : 0
        anotar(ruta, 'alto', `${REGLA_TANDA} · ${n} bloque${n === 1 ? '' : 's'}`)
      }
    }
    if (estado === 'D') anotar(ruta, 'medio', REGLA_BORRA)
    if (estado === 'T') anotar(ruta, 'medio', REGLA_TIPO)
    if (estado === 'U' || estado === 'X') anotar(ruta, 'alto', `estado de git inesperado («${c.estado}»)`)
    if (estado === 'R' && c.rutaAnterior && ES_TEST.test(c.rutaAnterior) && !ES_TEST.test(ruta))
      anotar(`${normalizar(c.rutaAnterior)} → ${ruta}`, 'medio', REGLA_TEST_RENOMBRADO)
  }
  if (lineas > LIMITE_LINEAS) anotar('*', 'medio', `${REGLA_LINEAS} (${lineas})`)
  if (gate?.length) {
    // Solo lo que el cambio trae (con la ruta de antes de un renombre): lo que una mezcla de la integración trajo y el
    // cambio no toca no es código de la tarea.
    const delCambio = new Set(cambios.flatMap((c) => [c.ruta, c.rutaAnterior].filter(Boolean).map((r) => normalizar(r).toLowerCase())))
    for (const g of gate) {
      const sha = String(g.sha ?? '')
      if (!RE_SHA.test(sha) || !Array.isArray(g.rutas)) {
        anotar(normalizar(g.archivo), 'medio', `${REGLA_GATE_SIN_COMPROBAR} (sha «${sha.slice(0, 40)}» de ${normalizar(g.archivo)})`)
        continue
      }
      for (const r of new Set(g.rutas.map(normalizar))) {
        if (NO_CUENTA_LINEAS.test(r) || !delCambio.has(r.toLowerCase())) continue
        anotar(r, 'medio', `${REGLA_DESPUES_DEL_GATE} (sha ${sha.slice(0, 7)} de ${normalizar(g.archivo)})`)
      }
    }
  }
  motivos.sort((a, b) => ORDEN[b.nivel] - ORDEN[a.nivel] || a.archivo.localeCompare(b.archivo))
  // DF-057 (5-nov-2026, con el OK del responsable): bajo y medio admiten auto-merge a la integración; alto nunca.
  return {
    nivel, auto_merge: nivel !== 'alto', motivos, lineas, lineas_fabrica: lineasFabrica, lineas_tests: lineasTests,
    archivos: cambios.length, confirmacion: confirmarLibPura(nivel, cambios, contenido),
  }
}

/** #472: CONFIRMACION_LIB_PURA o null. Solo informa; el nivel ya está calculado y no se toca. */
function confirmarLibPura(nivel, cambios, contenido) {
  if (nivel !== 'bajo' || typeof contenido?.de !== 'function') return null
  // Toda ruta del cambio (y la de antes de un renombre) es un test, un informe de la tarea o está bajo lib/.
  const rutas = cambios.flatMap((c) => [c.ruta, c.rutaAnterior].filter(Boolean).map(normalizar))
  if (!rutas.every((r) => ES_TEST.test(r) || NO_CUENTA_LINEAS.test(r) || RE_LIB.test(r))) return null
  const modulos = modulosLib(cambios)
  if (!modulos.length) return null
  for (const r of modulos) {
    const texto = contenido.de(r)
    if (typeof texto !== 'string') return null
    if (TEXTOS_NO_PUROS.some((t) => texto.includes(t))) return null
  }
  return CONFIRMACION_LIB_PURA
}

// ── Lectura del diff con git (salida -z: rutas con espacios o acentos sin comillas) ────────────
export function parsearNameStatus(z) {
  const t = z.split('\0')
  const out = []
  for (let i = 0; i < t.length; ) {
    const estado = t[i++]
    if (!estado) continue
    if (/^[RC]/.test(estado)) out.push({ estado, rutaAnterior: t[i++], ruta: t[i++] })
    else out.push({ estado, ruta: t[i++] })
  }
  return out
}

export function parsearNumstat(z) {
  const t = z.split('\0')
  const out = new Map() // ruta nueva → { agregadas, borradas }
  for (let i = 0; i < t.length; ) {
    const rec = t[i++]
    if (!rec) continue
    const [a, b, ruta] = rec.split('\t')
    const destino = ruta ? ruta : (i++, t[i++]) // renombre: «a\tb\t» + anterior + nueva
    // Binarios: «-\t-». Cuentan 0 líneas.
    out.set(destino, { agregadas: a === '-' ? 0 : Number(a), borradas: b === '-' ? 0 : Number(b) })
  }
  return out
}

// ── Qué git usar ────────────────────────────────────────────────────────────────────────────────
const hayGitEnPath = () => !spawnSync('git', ['--version'], { stdio: 'ignore' }).error

/**
 * git de GitHub Desktop: %LOCALAPPDATA%\GitHubDesktop\app-<versión>\resources\app\git\cmd\git.exe,
 * de la versión mayor que lo tenga. null si no hay. `leerDir` y `existe` se inyectan en las pruebas.
 */
export function buscarGitDeGitHubDesktop({ env = process.env, leerDir = readdirSync, existe = existsSync } = {}) {
  if (!env.LOCALAPPDATA) return null
  const base = win32.join(env.LOCALAPPDATA, 'GitHubDesktop')
  let carpetas
  try { carpetas = leerDir(base) } catch { return null }
  const versiones = carpetas
    .map((n) => String(n).match(/^app-(\d+(?:\.\d+)*)$/))
    .filter(Boolean)
    .map((m) => ({ carpeta: m[0], partes: m[1].split('.').map(Number) }))
    .sort((a, b) => {
      for (let i = 0; i < Math.max(a.partes.length, b.partes.length); i++) {
        const d = (b.partes[i] || 0) - (a.partes[i] || 0)
        if (d) return d
      }
      return 0
    })
  for (const v of versiones) {
    const ruta = win32.join(base, v.carpeta, 'resources', 'app', 'git', 'cmd', 'git.exe')
    if (existe(ruta)) return ruta
  }
  return null
}

/**
 * Git a usar: el explícito (`--git`), si no FABRICA_GIT, si no `git`. Solo en Windows y solo si `git`
 * no está en el PATH busca el de GitHub Desktop; si tampoco hay, devuelve `git` (y el diff fallará → «alto»).
 */
export function elegirGit({ explicito, env = process.env, plataforma = process.platform,
  hayEnPath = hayGitEnPath, buscar = buscarGitDeGitHubDesktop } = {}) {
  if (explicito) return explicito
  if (env.FABRICA_GIT) return env.FABRICA_GIT
  if (plataforma !== 'win32' || hayEnPath()) return 'git'
  return buscar({ env }) || 'git'
}

export function cambiosDesdeGit(base, head, git = elegirGit(), cwd = process.cwd()) {
  const correr = (args) =>
    execFileSync(git, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  const rango = `${base}...${head}`
  const comunes = ['-c', 'core.quotepath=off', 'diff', '-M', '--no-ext-diff', '--no-textconv', '-z']
  const estados = parsearNameStatus(correr([...comunes, '--name-status', rango, '--']))
  const numeros = parsearNumstat(correr([...comunes, '--numstat', rango, '--']))
  return estados.map((c) => ({ ...c, ...(numeros.get(c.ruta) || { agregadas: 0, borradas: 0 }) }))
}

/**
 * DD5: si el cambio trae índices de adjuntos, cuántas tareas con índice hay ya en `base` y la primera línea de cada
 * índice en `head`. undefined si no trae ninguno. Un índice que no se puede leer queda sin marca (→ alto).
 */
export function contextoAdjuntos(base, head, cambios, git = elegirGit(), cwd = process.cwd()) {
  const indices = cambios.filter((c) => (c.estado || 'M')[0] !== 'D').map((c) => normalizar(c.ruta)).filter((r) => RE_INDICE_ADJUNTOS.test(r))
  if (!indices.length) return undefined
  const correr = (args) =>
    execFileSync(git, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  const enBase = correr(['-c', 'core.quotepath=off', 'ls-tree', '-r', '--name-only', '-z', base, '--', '.fabrica/tareas'])
    .split('\0').filter((r) => RE_INDICE_ADJUNTOS.test(r))
  const primeras = new Map(indices.map((r) => {
    let t = ''
    try { t = correr(['show', `${head}:${r}`]) } catch { /* ilegible: sin marca */ }
    return [r, t.split(/\r?\n/)[0]]
  }))
  return { previas: new Set(enBase.map((r) => r.split('/')[2])).size, primeraLinea: (r) => primeras.get(r) }
}

/** JSON de un texto (con o sin BOM), o null si no lo es. */
export function leerJson(texto) {
  try { return JSON.parse(String(texto).replace(/^﻿/, '')) } catch { return null }
}

/**
 * T7: si el cambio trae estado.json de tareas, cada uno leído de `head` (null si no se pudo leer o no es JSON).
 * undefined si no trae ninguno.
 */
export function contextoTanda(head, cambios, git = elegirGit(), cwd = process.cwd()) {
  const estados = cambios.filter((c) => (c.estado || 'M')[0] !== 'D').map((c) => normalizar(c.ruta)).filter((r) => RE_ESTADO_TAREA.test(r))
  if (!estados.length) return undefined
  const leidos = new Map(estados.map((r) => {
    let t = null
    try { t = execFileSync(git, ['show', `${head}:${r}`], { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }) } catch { /* ilegible */ }
    return [r, t === null ? null : leerJson(t)]
  }))
  return { estadoDe: (r) => leidos.get(r) ?? null }
}

/**
 * #409: por cada 04-gate.json de tarea que el cambio trae (leído de `head`) con «sha», las rutas que cambiaron entre ese
 * sha y `head` (sin renombres: la ruta de antes y la de después). undefined si no trae ninguno con «sha». Un 04-gate.json
 * ilegible o un sha que git no conoce quedan con rutas null (→ medio). Sin «sha» no se mira (gates de antes de #409).
 */
export function contextoGate(head, cambios, git = elegirGit(), cwd = process.cwd()) {
  const gates = cambios.filter((c) => (c.estado || 'M')[0] !== 'D').map((c) => normalizar(c.ruta)).filter((r) => RE_GATE_TAREA.test(r))
  if (!gates.length) return undefined
  const correr = (args) =>
    execFileSync(git, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  const out = []
  for (const archivo of gates) {
    let j = null
    try { j = leerJson(correr(['show', `${head}:${archivo}`])) } catch { /* ilegible */ }
    if (!j || typeof j !== 'object' || Array.isArray(j)) { out.push({ archivo, sha: null, rutas: null }); continue }
    if (j.sha == null) continue
    const sha = String(j.sha)
    let rutas = null
    if (RE_SHA.test(sha)) {
      try {
        rutas = correr(['-c', 'core.quotepath=off', 'diff', '--no-renames', '--no-ext-diff', '--no-textconv', '--name-only', '-z', `${sha}^{commit}`, head, '--'])
          .split('\0').filter(Boolean)
      } catch { /* sha desconocido: rutas null */ }
    }
    out.push({ archivo, sha, rutas })
  }
  return out.length ? out : undefined
}

/**
 * #472: el texto en `head` de cada archivo de lib/ que no es test ni borrado (null si no se pudo leer). Solo se usa para
 * buscar texto; nunca se imprime.
 */
export function contextoContenido(head, cambios, git = elegirGit(), cwd = process.cwd()) {
  const leidos = new Map(modulosLib(cambios).map((r) => {
    let t = null
    try { t = execFileSync(git, ['show', `${head}:${r}`], { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }) } catch { /* ilegible */ }
    return [r, t]
  }))
  return { de: (r) => leidos.get(r) ?? null }
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────
function leerArgs(argv) {
  const opts = { posicionales: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--git') opts.git = argv[++i]
    else if (a === '--archivos') opts.archivos = argv[++i]
    else if (a === '--borrados') opts.borrados = argv[++i]
    else if (a === '--lineas') opts.lineas = argv[++i]
    else opts.posicionales.push(a)
  }
  return opts
}

const lista = (s) => (s || '').split(',').map((x) => x.trim()).filter(Boolean)

export function principal(argv, { cwd = process.cwd() } = {}) {
  if (errorConfig) throw errorConfig // la línea de comandos responde «alto»
  const o = leerArgs(argv)
  if (o.archivos !== undefined || o.borrados !== undefined) {
    const cambios = [
      ...lista(o.archivos).map((ruta) => ({ estado: 'M', ruta })),
      ...lista(o.borrados).map((ruta) => ({ estado: 'D', ruta })),
    ]
    if (cambios[0]) cambios[0].agregadas = Number(o.lineas) || 0
    return evaluar(cambios)
  }
  if (o.posicionales.length !== 2) throw new Error('uso: riesgo.mjs <base> <head> [--git <ruta>] | --archivos a,b [--lineas N] [--borrados x]')
  const [base, head] = o.posicionales
  if (!/^[\w./@^~-]+$/.test(base) || !/^[\w./@^~-]+$/.test(head) || base.startsWith('-') || head.startsWith('-'))
    throw new Error('base o head con caracteres no válidos')
  const git = elegirGit({ explicito: o.git })
  const cambios = cambiosDesdeGit(base, head, git, cwd)
  return evaluar(cambios, {
    adjuntos: contextoAdjuntos(base, head, cambios, git, cwd),
    tanda: contextoTanda(head, cambios, git, cwd),
    gate: contextoGate(head, cambios, git, cwd),
    contenido: contextoContenido(head, cambios, git, cwd),
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    console.log(JSON.stringify(principal(process.argv.slice(2)), null, 2))
  } catch (e) {
    const detalle = String(e?.stderr || e?.message || e).trim().split('\n')[0]
    console.log(JSON.stringify({
      nivel: 'alto', auto_merge: false,
      motivos: [{ archivo: '*', nivel: 'alto', regla: `no pude calcular el riesgo: ${detalle}` }],
      lineas: 0, lineas_fabrica: 0, lineas_tests: 0, archivos: 0,
    }, null, 2))
    process.exit(1)
  }
}
