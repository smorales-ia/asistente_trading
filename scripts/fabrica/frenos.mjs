#!/usr/bin/env node
// Frenos de la Software Factory (DF-020). Node puro, sin dependencias. Lo usan el director (skill
// `fabrica`) y el reanudador; nunca escribe nada: solo mira ramas y PR y dice «sigue» o «espera».
//
//   node scripts/fabrica/frenos.mjs tareas   [--json] [--quietas <horas>]          tareas vivas en ramas remotas
//                                    (--quietas: solo las que el reanudador puede retomar, la primera es la que toca)
//   node scripts/fabrica/frenos.mjs cupo     [--prs <archivo>] [--propia <rama>] [--tope 5]
//   node scripts/fabrica/frenos.mjs reservas <id> [--prs <archivo>]
//   node scripts/fabrica/frenos.mjs nuevas   --issues <archivo>                     issues `fabrica` abiertos sin rama (F8)
//   node scripts/fabrica/frenos.mjs barrido  [--json] [--hoy AAAA-MM-DD]            ¿barrido del bibliotecario? (AA1 · AM4)
//                                    (0 = ligero o completo · 3 = nada que barrer)
//   node scripts/fabrica/frenos.mjs bloque   <id> [--desde <k>] [--json]            tanda: qué bloque toca y en qué etapa (T3 · DF-042)
//                                    (lee estado.json del disco; 0 = trabaja · 3 = relevo, respuestas, cerrada o detenida)
//   node scripts/fabrica/frenos.mjs respuestas --eventos <archivo> [--json]       tanda tras «solo specs»: ¿ya respondió? (T3)
//                                    (0 = quitaron la etiqueta de revisión del PR borrador: a construir · 3 = sigue esperando)
// Opciones comunes: --raiz <dir> · --git <ruta> · --sin-fetch (no trae ramas remotas; para pruebas).
// --prs = el JSON de `gh api "repos/<repo.github>/pulls?state=open&per_page=100"` guardado
// en un archivo FUERA del repo. Sin él, todo se calcula solo con git (menos exacto: ver cada función).
// Código de salida: 0 = sigue · 3 = espera · 1 = error · 2 = uso incorrecto.
//
// El registro de tareas son las RAMAS: una rama remota con un prefijo de tarea (repo.prefijos_tarea) y
// `.fabrica/tareas/<id>/estado.json` cuyo campo `rama` es ella misma. Nada vive en otro lado.
// Repo, ramas, etiqueta y tope salen de factory.config.json (AA11 · DF-031).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { huellasDe } from '../../.claude/hooks/llave.mjs'
import { declaraBloqueo } from './bloqueo.mjs'
import { configFactory, leerConfig, rutaDeLaFabrica } from './config.mjs'
import { estadoLease, latidoLocal, PREFIJO_LATIDO, tiempos } from './latido.mjs'
import { permisoDeTarea } from './llave.mjs'
import { elegirGit } from './riesgo.mjs'

const CFG = configFactory()
const INTEGRACION = CFG.repo.rama_integracion
const BASE = `origin/${INTEGRACION}`
const ETIQUETA = CFG.etiquetas.disparo
export const ETIQUETA_REVISION = CFG.etiquetas.revision
export const TOPE_PR = CFG.frenos.tope_pr
export const TOPE_REVISION = CFG.frenos.tope_revision
export const ETIQUETA_CONFLICTO = CFG.etiquetas.conflicto
// F4 · DF-067: un PR listo (no borrador) que lleva este rato abierto sin el auto-merge encendido no va a entrar solo
// (auditoría vieja, sin ruleset…): espera a una persona. Sin la lista de GitHub, una tarea cerrada que no entró a la
// rama de integración en estas horas tampoco (el auto-merge entra en minutos, cuando el gate queda verde).
export const MINUTOS_SIN_AUTO_MERGE = 60
export const HORAS_SIN_ENTRAR = 2
export const SIGUE = 0
export const ESPERA = 3
// Las ramas del bibliotecario no son tareas ni cuentan para el cupo (DF-012).
const RAMAS_BIBLIOTECARIO = Object.values(CFG.repo.ramas_bibliotecario)
const esRamaBibliotecario = (rama) => RAMAS_BIBLIOTECARIO.some((r) => rama === r || rama.startsWith(`${r}/`))
const PREFIJOS = CFG.repo.prefijos_tarea
const TERMINADAS = new Set(['cerrada', 'bloqueada'])
// Tandas (T3 · DT4 · DF-042): una sesión cierra a lo más estos bloques y deja el resto a otra con contexto limpio.
export const BLOQUES_POR_SESION = 3
// Motivo con que el director deja una tanda «en espera de reanudación»: el reanudador la retoma sin esperar 3 h.
export const MOTIVO_RELEVO = 'relevo de sesión'
export const esRelevo = (espera) => typeof espera?.motivo === 'string' && espera.motivo.startsWith(MOTIVO_RELEVO)

class ErrorUso extends Error {}

/** Corre git y devuelve su salida; lanza si git sale distinto de 0. */
export function crearGit(git = elegirGit(), cwd = process.cwd()) {
  return (args) => execFileSync(git, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
}
const intentar = (fn) => { try { return fn() } catch { return null } }
const lineas = (t) => (t ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)

/** Trae la rama de integración y las ramas de tareas (borra las referencias de ramas que ya no existen en GitHub). */
export function traerRamas(git) {
  git(['fetch', '--quiet', '--prune', 'origin', `+refs/heads/${INTEGRACION}:refs/remotes/${BASE}`,
    ...PREFIJOS.map((p) => `+refs/heads/${p}/*:refs/remotes/origin/${p}/*`),
    // DF-109: los leases (latidos) de las tareas, en su rama aparte.
    `+refs/heads/${PREFIJO_LATIDO}/*:refs/remotes/origin/${PREFIJO_LATIDO}/*`])
}

/**
 * Tareas en ramas remotas: { id, titulo, rama, ref, etapa, vueltas, espera, bloqueo (motivo), mergeada, ultimoCommit }.
 * `mergeada` = la punta de la rama ya está en la de integración (el auto-merge no borra la rama: queda viva).
 */
export function listarTareas(git, base = BASE) {
  const refs = lineas(git(['for-each-ref', '--format=%(refname:short)', ...PREFIJOS.map((p) => `refs/remotes/origin/${p}`)]))
  const tareas = []
  for (const ref of refs) {
    const rama = ref.replace(/^origin\//, '')
    if (esRamaBibliotecario(rama)) continue
    const rutas = lineas(intentar(() => git(['ls-tree', '-r', '--name-only', ref, '--', '.fabrica/tareas'])))
    for (const ruta of rutas) {
      const m = /^\.fabrica\/tareas\/([^/]+)\/estado\.json$/.exec(ruta)
      if (!m) continue
      const e = intentar(() => JSON.parse(git(['show', `${ref}:${ruta}`]).replace(/^﻿/, '')))
      if (!e || e.rama !== rama) continue // carpeta heredada de dev u otra rama: no es la tarea de esta rama
      const mergeada = intentar(() => (git(['merge-base', '--is-ancestor', ref, base]), true)) === true
      // Último commit de la rama = última señal de vida de la sesión que la trabaja (sube tras cada etapa).
      const segundos = Number(intentar(() => git(['log', '-1', '--format=%ct', ref]).trim()))
      const ultimoCommit = Number.isFinite(segundos) && segundos > 0 ? new Date(segundos * 1000).toISOString() : null
      // DF-060: qué motor escribió la última línea del historial (sin campo = la principal) y cuándo; y cuándo empezó.
      const historial = Array.isArray(e.historial) ? e.historial : []
      const ultima = historial[historial.length - 1] ?? null
      tareas.push({ id: String(e.id ?? m[1]), titulo: e.titulo ?? '', rama, ref, etapa: e.etapa,
        vueltas: e.vueltas ?? 0, espera: e.espera ?? null, bloqueo: e.bloqueo?.motivo ?? null, mergeada, ultimoCommit,
        tanda: resumenTanda(e.tanda), ultimoMotor: ultima?.motor === 'respaldo' ? 'respaldo' : 'principal',
        ultimaMarca: typeof ultima?.fecha === 'string' ? ultima.fecha : null,
        iniciada: typeof historial[0]?.fecha === 'string' ? historial[0].fecha : null,
        // DF-109: último latido del lease del issue (null = esta tarea nunca tuvo lease: rama de antes del latido).
        ultimoLatido: latidoLocal(git, String(e.id ?? m[1])) })
    }
  }
  return marcarDuplicadas(tareas).sort((a, b) => compararIds(a.id, b.id))
}

const viva = (t) => !t.mergeada && !TERMINADAS.has(t.etapa)
/** De dos ramas vivas, ¿cuál empezó antes? (la fecha «iniciada» del historial; empate o sin fecha → por nombre de rama) */
export const empezoAntes = (a, b) => {
  const fa = Date.parse(a.iniciada ?? ''), fb = Date.parse(b.iniciada ?? '')
  if (Number.isFinite(fa) && Number.isFinite(fb) && fa !== fb) return fa < fb
  if (Number.isFinite(fa) !== Number.isFinite(fb)) return Number.isFinite(fa)
  return a.rama.localeCompare(b.rama) < 0
}
/**
 * DF-060: dos motores pueden empezar el mismo issue en ramas distintas (el nombre lo elige cada sesión). Entre las
 * ramas VIVAS de un mismo id, la que empezó antes es la tarea; las demás quedan `duplicada: true` con `original`.
 */
export function marcarDuplicadas(tareas) {
  const porId = new Map()
  for (const t of tareas) if (viva(t)) porId.set(t.id, [...(porId.get(t.id) ?? []), t])
  for (const grupo of porId.values()) {
    if (grupo.length < 2) continue
    const original = grupo.reduce((a, b) => (empezoAntes(b, a) ? b : a))
    for (const t of grupo) if (t !== original) Object.assign(t, { duplicada: true, original: original.rama })
  }
  return tareas
}

/**
 * Resumen del bloque `tanda` de un estado.json (contrato de estado.mjs, T2): fase, bloque actual, total y los
 * archivos de TODOS los bloques (T5: la tanda los reserva desde el inicio). null si la tarea no es una tanda.
 */
export function resumenTanda(tanda) {
  if (!tanda || typeof tanda !== 'object' || Array.isArray(tanda)) return null
  const bloques = Array.isArray(tanda.bloques) ? tanda.bloques : []
  const archivos = bloques.flatMap((b) => (Array.isArray(b?.archivos) ? b.archivos : []))
    .map((r) => String(r).trim().replace(/^\.\//, '')).filter(Boolean)
  return { fase: tanda.fase ?? null, bloque_actual: tanda.bloque_actual ?? null, total: bloques.length, archivos: sinFabrica(archivos) }
}

/**
 * Lo que el reanudador puede retomar (F8 · DF-021): vivas (ni cerrada ni bloqueada, rama aún no en dev) y
 * quietas hace al menos `horas` (si su último commit es más nuevo, otra sesión puede estar trabajándola).
 * Ordenadas por número de issue: el reanudador toma la primera. Primero van las tandas que su director dejó
 * en relevo (T3), luego las tareas EN ESPERA (reserva o cupo, DF-051) y después las tandas detenidas tras la fase
 * «solo specs» (DF-049): esas sesiones ya terminaron, así que se revisan sin esperar las `horas` (una espera solo
 * repite su chequeo y una tanda que espera respuestas solo mira la señal; si no se liberó, se pasa a la siguiente).
 */
export function paraRetomar(tareas, { horas = 3, venceMin = tiempos().venceMin, ahora = Date.now() } = {}) {
  // DF-109: con un lease vivo (alguien late), nadie más la toca: ni la retoma ni le escribe el motivo.
  const vivas = tareas.filter((t) => !t.mergeada && !TERMINADAS.has(t.etapa) && !leaseVivo(t, { ahora, venceMin }))
  // Sin candado de horas: su sesión ya terminó y nadie las trabaja. El relevo; desde DF-049 la tanda que espera las
  // respuestas (con el candado, la señal tardaba hasta ~5 h y no 2); y desde DF-051 toda tarea EN ESPERA: la sesión
  // que escribe «en espera» sube ese commit y termina (ensayo AD8: #200 habría esperado ~3 h de más tras liberarse).
  // DF-067 (F5): entre las esperas, primero las que ya se liberaron (lo que esperaban entró a la integración).
  const grupo = (t) => (esRelevo(t.espera) ? 0 : t.espera ? (esperaLiberada(t, tareas) ? 1 : 2) : esperaRespuestas(t) ? 3 : 4)
  const sinCandado = (t) => grupo(t) < 4
  const primero = vivas.filter(sinCandado).sort((a, b) => grupo(a) - grupo(b) || compararIds(a.id, b.id))
  // DF-109: con lease, «quieta» = lease libre o vencido y sin commit en `venceMin`; una rama que nunca tuvo lease
  // (anterior al latido) conserva el candado de `horas` (transición).
  const quietas = vivas.filter((t) => !sinCandado(t))
    .filter((t) => !t.ultimoCommit || ahora - Date.parse(t.ultimoCommit) >= (t.ultimoLatido ? venceMin * 60e3 : horas * 3600e3))
    .sort((a, b) => compararIds(a.id, b.id))
  return [...primero, ...quietas]
}

/** DF-109: ¿alguien late en el lease de esta tarea? (vivo y no vencido) */
export const leaseVivo = (t, { ahora = Date.now(), venceMin = tiempos().venceMin } = {}) =>
  estadoLease(t?.ultimoLatido ?? null, { ahora, venceMin }) === 'vivo'

/**
 * F5 · DF-067: ¿una espera por archivos reservados ya se liberó? Sí cuando ninguna de las tareas que cita el motivo
 * («archivos reservados por #280, #281 (tanda): …») sigue viva y reservando: entró a la integración, está bloqueada
 * (ya no reserva) o no tiene rama. El estado.json guarda el motivo de cuando se escribió; esto dice si sigue valiendo,
 * para retomarla primero y para que el parte no muestre como vigente un motivo que ya pasó. Otras esperas: false.
 */
export function esperaLiberada(t, tareas = []) {
  const m = /^archivos reservados por (.+?):/.exec(t?.espera?.motivo ?? '')
  if (!m) return false
  const ids = [...m[1].matchAll(/#([a-z0-9][a-z0-9-]{0,59})/gi)].map((x) => x[1])
  if (!ids.length) return false
  return ids.every((id) => !tareas.some((o) => o !== t && o.id === id && !o.mergeada && o.etapa !== 'bloqueada'))
}

/** ¿Es una tanda detenida tras la fase «solo specs», esperando las respuestas del responsable? (T3 · DF-042 · DF-049) */
export const esperaRespuestas = (t) => t?.tanda?.fase === 'specs' && t.etapa === 'pruebas' && !t.espera

/**
 * Issues abiertos con la etiqueta de disparo que todavía no tienen rama de tarea (el disparo falló, la
 * rutina estaba en su tope o el issue llegó mientras no había cupo). El reanudador los empieza, el más bajo primero.
 * `issues` = JSON de `gh api "repos/<repo.github>/issues?labels=<etiquetas.disparo>&state=open&per_page=100"`.
 */
export function sinEmpezar(issues, tareas) {
  const conRama = new Set(tareas.map((t) => String(t.id)))
  return issues
    .filter((i) => i && !i.pull_request && (i.state ?? 'open') === 'open')
    .filter((i) => (i.labels ?? []).some((l) => (l?.name ?? l) === ETIQUETA))
    .filter((i) => !conRama.has(String(i.number)))
    // `llave` (DF-107) solo informa que el cuerpo trae la huella de una llave de tanda: si de verdad corresponde lo
    // decide `issue.mjs revisar`, con la llave del remoto.
    .map((i) => ({ numero: String(i.number), titulo: i.title ?? '', ...(huellasDe(i.body).length ? { llave: true } : {}) }))
    .sort((a, b) => compararIds(a.numero, b.numero))
}

/** Orden de prioridad: el número de issue más bajo gana (ids no numéricos, por texto). */
export function compararIds(a, b) {
  const na = Number(a), nb = Number(b)
  if (Number.isInteger(na) && Number.isInteger(nb)) return na - nb
  return String(a).localeCompare(String(b))
}

const prAbierto = (pr) => pr && pr.state !== 'closed' && !pr.merged_at
export function esPrDeFabrica(pr) {
  const cabeza = pr?.head?.ref ?? ''
  if (esRamaBibliotecario(cabeza)) return false
  return cabeza.startsWith(`${PREFIJOS[0]}/`) || (pr?.labels ?? []).some((l) => (l?.name ?? l) === ETIQUETA)
}

const conEtiqueta = (pr, nombre) => (pr?.labels ?? []).some((l) => (l?.name ?? l) === nombre)
/**
 * DF-063 · DF-067: de qué clase es un PR de la factory para el cupo. 'bloqueado' ([BLOQUEADO] en el título: tarea
 * bloqueada o frenada), 'revision' (lleva la etiqueta de revisión: terminado, espera al responsable), 'conflicto' (lleva
 * la etiqueta de conflicto con la rama de integración: no corre el gate ni entra hasta que alguien mezcle), 'detenido'
 * (listo, sin borrador, abierto hace `MINUTOS_SIN_AUTO_MERGE` o más y GitHub dice que no tiene el auto-merge encendido:
 * no entrará solo) o 'activo' (el resto: en curso, o terminado con el auto-merge por correr). Solo 'activo' ocupa el
 * cupo de trabajo. Una tanda sigue su etiqueta: con ella espera; cuando el responsable la quita, vuelve.
 * Sin el campo `auto_merge` (una lista armada a mano) no se adivina: cuenta como activo, como antes.
 */
export function claseDePr(pr, { ahora = Date.now() } = {}) {
  if (/^\[BLOQUEADO\]/i.test(pr?.title ?? '')) return 'bloqueado'
  if (conEtiqueta(pr, ETIQUETA_REVISION)) return 'revision'
  if (conEtiqueta(pr, ETIQUETA_CONFLICTO)) return 'conflicto'
  if (pr && !pr.draft && pr.auto_merge === null) {
    const desde = Date.parse(pr.created_at ?? '')
    if (Number.isFinite(desde) && ahora - desde >= MINUTOS_SIN_AUTO_MERGE * 60e3) return 'detenido'
  }
  return 'activo'
}

/** Cómo se dice cada clase de PR que no es activo (salida de `cupo` y parte diario). */
export const CLASE_TEXTO = {
  bloqueado: 'bloqueado',
  conflicto: `con conflicto con ${INTEGRACION}`,
  detenido: 'detenido: no entra solo (sin auto-merge)',
}

/** Sin la lista de GitHub: ¿una tarea cerrada lleva `HORAS_SIN_ENTRAR` o más sin entrar? (DF-067) */
const sinEntrar = (t, ahora) => {
  const ultimo = Date.parse(t.ultimoCommit ?? '')
  return Number.isFinite(ultimo) && ahora - ultimo >= HORAS_SIN_ENTRAR * 3600e3
}

/**
 * Tope de PR abiertos de la factory (A3 · DF-063 · DF-067). Con la lista de PR de GitHub: los abiertos hacia la
 * rama de integración de ramas con el prefijo de la factory o con la etiqueta de disparo (sin el bibliotecario ni la
 * tarea propia), en dos cuentas: los activos (tope `tope_pr`) y los que esperan a una persona —con la etiqueta de
 * revisión, [BLOQUEADO], con conflicto o detenidos sin auto-merge, `claseDePr`— (tope `tope_revision`, más alto).
 * Hay cupo solo si las dos cuentas están bajo su tope: un PR que no avanza solo ya no para a la factory entera
 * (6-nov-2026), pero una cola larga sí.
 * Sin la lista: las ramas de tareas que ya abrieron PR (etapa cerrada o bloqueada) y aún no están en la de
 * integración; las bloqueadas y las cerradas que llevan `HORAS_SIN_ENTRAR` sin entrar cuentan en la cola de
 * revisión. Un PR cerrado sin mergear sigue contando (en la cola) hasta que alguien borra su rama.
 */
export function contarCupo({ prs = null, tareas = [], propia = null, tope = TOPE_PR, topeRevision = TOPE_REVISION, ahora = Date.now() }) {
  let todos
  if (prs) {
    todos = prs.filter((pr) => prAbierto(pr) && (pr.base?.ref ?? INTEGRACION) === INTEGRACION && esPrDeFabrica(pr) && pr.head?.ref !== propia)
      .map((pr) => ({ numero: pr.number, rama: pr.head?.ref, titulo: pr.title ?? '', clase: claseDePr(pr, { ahora }) }))
  } else {
    todos = tareas.filter((t) => TERMINADAS.has(t.etapa) && !t.mergeada && t.rama !== propia)
      .map((t) => ({ numero: null, rama: t.rama, titulo: t.titulo,
        clase: t.etapa === 'bloqueada' ? 'bloqueado' : sinEntrar(t, ahora) ? 'detenido' : 'activo' }))
  }
  const abiertos = todos.filter((x) => x.clase === 'activo')
  const esperanRevision = todos.filter((x) => x.clase !== 'activo')
  return {
    fuente: prs ? 'github' : 'git', tope, topeRevision, abiertos, esperanRevision,
    hayCupo: abiertos.length < tope && esperanRevision.length < topeRevision,
  }
}

/** Rutas de la tabla «## 4. Archivos a tocar» de una 01-spec.md (primera columna; con o sin backticks). */
export function archivosDeSpec(texto) {
  const out = new Set()
  let dentro = false
  for (const l of (texto ?? '').split(/\r?\n/)) {
    if (/^##\s/.test(l)) { dentro = /^##\s*4\b.*archivos/i.test(l); continue }
    if (!dentro || !l.trim().startsWith('|')) continue
    const celda = l.trim().split('|')[1]?.trim() ?? ''
    if (!celda || /^:?-{2,}/.test(celda) || /^ruta$/i.test(celda)) continue
    const citadas = [...celda.matchAll(/`([^`]+)`/g)].map((m) => m[1])
    for (const r of citadas.length ? citadas : celda.split(/,|<br\s*\/?>/)) {
      const ruta = r.trim().replace(/^\.\//, '')
      if (ruta && !/\s/.test(ruta) && /[./]/.test(ruta) && !ruta.includes('…')) out.add(ruta)
    }
  }
  return [...out]
}

const sinFabrica = (rutas) => [...new Set(rutas)].filter((r) => !r.startsWith('.fabrica/')).sort()
// Specs de una tarea: 01-spec.md y, en una tanda, una por bloque (01-spec-<RF>.md · T1).
const RE_SPEC = /^01-spec(?:-[^/\\]+)?\.md$/

/**
 * De `rutas`, las que de verdad son de la rama `ref` y no le llegaron de ponerse al día con la integración (DF-042).
 * Se descuenta una ruta solo si ya está en la rama de integración y ahí es idéntica: eso es lo que trae un merge. Una
 * ruta que la integración no tiene (todavía sin escribir, anunciada por la tanda) se queda. Si no se puede mirar la
 * integración (no está esa ref, un clon sin remoto), no se descuenta nada: el comportamiento de antes.
 */
function sinLoDeLaIntegracion(git, ref, base, rutas) {
  if (!rutas.length) return []
  const enLaIntegracion = intentar(() => git(['ls-tree', '-r', '--name-only', base]))
  const difieren = intentar(() => git(['diff', '--name-only', base, ref]))
  if (enLaIntegracion === null || difieren === null) return [...rutas]
  const hay = new Set(lineas(enLaIntegracion))
  const distinta = new Set(lineas(difieren))
  return rutas.filter((r) => !hay.has(r) || distinta.has(r))
}

/**
 * Archivos que una tarea ajena tiene tomados: los de sus specs + los que de verdad cambió frente a dev; si es
 * una tanda, también los de todos sus bloques en estado.json (T5: reserva toda la tanda desde el inicio).
 *
 * DF-042: de los que la tanda tiene anotados en su estado.json se descuenta lo que le llegó de ponerse al día con la
 * integración. Hasta 1.1.16 el cierre de un bloque anotaba como suyos los archivos que la integración ganó entre medio
 * (arreglado en estado.mjs · `archivosDelBloque`), pero eso no cura los estado.json ya escritos: esas tandas siguen
 * reservando archivos ajenos y frenando tareas con las que no se pisan. Por eso el descuento también va al leer. Lo que
 * la tanda declara en sus specs es intención y se reserva siempre, difiera o no.
 */
export function archivosDeRama(git, t, base = BASE) {
  const carpeta = `.fabrica/tareas/${t.id}`
  const specs = lineas(intentar(() => git(['ls-tree', '--name-only', `${t.ref}:${carpeta}`]))).filter((n) => RE_SPEC.test(n))
  const deSpecs = specs.flatMap((n) => archivosDeSpec(intentar(() => git(['show', `${t.ref}:${carpeta}/${n}`]))))
  const diff = lineas(intentar(() => git(['diff', '--name-only', `${base}...${t.ref}`])))
  const anotados = sinLoDeLaIntegracion(git, t.ref, base, (t.tanda?.archivos ?? []).map((r) => String(r).replace(/\\/g, '/')))
  return sinFabrica([...deSpecs, ...diff, ...anotados])
}

const RE_ID = /^[a-z0-9][a-z0-9-]{0,59}$/
/** estado.json de la tarea en disco (la rama ya cambiada), o null si no está o no se lee. */
export function leerEstadoLocal(raiz, id) {
  if (!RE_ID.test(String(id))) return null
  return intentar(() => JSON.parse(fs.readFileSync(path.join(raiz, '.fabrica', 'tareas', String(id), 'estado.json'), 'utf8').replace(/^﻿/, '')))
}

/** Archivos de la tarea propia: sus specs en disco (y los bloques si es tanda) + lo commiteado frente a dev + lo aún sin commitear. */
export function archivosPropios(git, raiz, id, base = BASE) {
  const carpeta = path.join(raiz, '.fabrica', 'tareas', id)
  const specs = (intentar(() => fs.readdirSync(carpeta)) ?? []).filter((n) => RE_SPEC.test(n))
  const deSpecs = specs.flatMap((n) => archivosDeSpec(intentar(() => fs.readFileSync(path.join(carpeta, n), 'utf8'))))
  const tanda = resumenTanda(leerEstadoLocal(raiz, id)?.tanda)
  const diff = lineas(intentar(() => git(['diff', '--name-only', `${base}...HEAD`])))
  // `status --porcelain`: «XY ruta» (o «XY vieja -> nueva»); no se recorta: la columna X puede ser un espacio.
  const sueltos = (intentar(() => git(['status', '--porcelain'])) ?? '').split(/\r?\n/).filter((l) => l.length > 3)
    .map((l) => l.slice(3).replace(/^.* -> /, '').replace(/^"|"$/g, ''))
  return sinFabrica([...deSpecs, ...(tanda?.archivos ?? []), ...diff, ...sueltos])
}

/**
 * Quién se queda con un archivo que comparten la propia (`id`, `tanda`) y otra `t` (T5 · DF-042):
 *  - una tanda gana a una tarea suelta, aunque la suelta tenga un número más bajo: la tanda dura días y lo que
 *    choca con ella espera hasta que entra a dev; salvo que la suelta ya terminó y tiene su PR abierto
 *    (solo le falta el merge): entonces la tanda espera a que entre;
 *  - entre dos sueltas o dos tandas, el issue más bajo (A4).
 */
export function ganador({ id, tanda = false }, t) {
  const propia = String(id)
  if (Boolean(t.tanda) !== Boolean(tanda)) {
    if (t.tanda) return t.id
    return TERMINADAS.has(t.etapa) ? t.id : propia
  }
  return compararIds(t.id, propia) < 0 ? t.id : propia
}

/**
 * Reserva de archivos (A4). Una tarea ajena está activa si su rama no está en dev y (tiene un PR abierto
 * o todavía no terminó). Sin la lista de PR, toda rama de tarea que no esté en dev cuenta como activa.
 * Una tarea bloqueada no reserva nada (F5 · DF-067): no avanza hasta que una persona la mire y, si se retoma, parte
 * de cero (cerrar su PR borra la rama); antes dejaba esperando sin plazo a todo pedido que tocara sus archivos.
 * Si comparten archivos, gana el issue más bajo: la propia espera solo frente a uno más bajo; frente a
 * uno más alto sigue (ese esperará cuando se revise). Con tandas manda `ganador` (T5).
 */
export function revisarReservas({ id, propios, otras, prs = null, tanda = false, rama = null, iniciada = null }) {
  const abiertas = prs ? new Set(prs.filter(prAbierto).map((pr) => pr.head?.ref)) : null
  const choques = []
  // DF-060: otra rama VIVA del mismo issue (otro motor la empezó). La que empezó después no sigue: es la duplicada.
  const propia = { rama: rama ?? '', iniciada }
  const gemela = otras.find((t) => t.id === String(id) && rama && t.rama !== rama && viva(t) && empezoAntes(t, propia))
  if (gemela) return { sigue: false, esperaPor: [], cedeA: [], duplicada: { rama: gemela.rama } }
  for (const t of otras) {
    if (t.id === String(id) || t.mergeada || t.etapa === 'bloqueada') continue
    if (abiertas && !abiertas.has(t.rama) && TERMINADAS.has(t.etapa)) continue
    const comunes = t.archivos.filter((a) => propios.includes(a))
    if (!comunes.length) continue
    choques.push({ id: t.id, rama: t.rama, comunes, tanda: Boolean(t.tanda), gana: ganador({ id, tanda }, t) })
  }
  const esperaPor = choques.filter((c) => c.gana !== String(id))
  return { sigue: esperaPor.length === 0, esperaPor, cedeA: choques.filter((c) => c.gana === String(id)), duplicada: null }
}

// ── tandas: qué bloque toca y cuándo hay relevo (T3 · DF-042) ─────────────────
/**
 * Dónde retomar una tanda, desde su estado.json (contrato de estado.mjs). Un corte a mitad de bloque deja ese
 * bloque sin resultado: se rehace solo ese, desde la etapa que dice (lo de los bloques cerrados ya tiene commit).
 * `desde` = primer bloque de esta sesión: si ya cerró `porSesion` bloques desde ahí, toca relevo.
 * `sinPausa` (DF-107) = la tanda es de una llave que quita la pausa tras «solo specs» y ninguna spec quedó bloqueada:
 * en vez de esperar las respuestas, toca construir.
 * accion: specs | respuestas | construir | bloque | integracion | cerrada | detenida | sin-tanda.
 */
export function siguienteBloque(e, { desde = null, porSesion = BLOQUES_POR_SESION, sinPausa = false } = {}) {
  const t = e?.tanda
  if (!t || typeof t !== 'object' || Array.isArray(t)) return { accion: 'sin-tanda', fase: null, total: 0, bloque: null, hechos: [], relevo: false }
  const bloques = (Array.isArray(t.bloques) ? t.bloques : []).filter((b) => Number.isInteger(b?.k)).sort((a, b) => a.k - b.k)
  const r = { accion: null, fase: t.fase ?? null, total: bloques.length, bloque: null, hechos: [], relevo: false, motivo: null }
  if (e.etapa === 'cerrada' || t.fase === 'cerrada') return { ...r, accion: 'cerrada' }
  if (e.etapa === 'bloqueada') return { ...r, accion: 'detenida', motivo: e.bloqueo?.motivo ?? 'la tanda está bloqueada' }
  // DT3: un bloque base (acceso, navegación) bloqueado detiene la tanda; los demás quedan parciales y se sigue.
  const baseCaida = bloques.find((b) => b.base && b.resultado === 'bloqueado')
  if (baseCaida) return { ...r, accion: 'detenida', bloque: baseCaida, motivo: `el bloque base ${baseCaida.k} «${baseCaida.nombre ?? ''}» quedó bloqueado${baseCaida.causa ? `: ${baseCaida.causa}` : ''}` }
  // Fase «solo specs» terminada: estado.mjs la deja detenida en «pruebas» hasta `tanda <id> construir` (T1 → T2).
  if (t.fase === 'specs' && e.etapa === 'pruebas') return { ...r, accion: sinPausa ? 'construir' : 'respuestas' }
  if (t.fase === 'specs' || !bloques.length) return { ...r, accion: 'specs' }
  const pendientes = bloques.filter((b) => b.resultado == null)
  if (t.fase !== 'integracion' && pendientes.length) {
    // El bloque actual si sigue abierto; si ya cerró (corte entre cerrarlo y pasar al siguiente), el que le sigue.
    r.bloque = pendientes.find((b) => b.k === t.bloque_actual) ?? pendientes.find((b) => b.k > (t.bloque_actual ?? 0)) ?? pendientes[0]
  }
  r.accion = r.bloque ? 'bloque' : 'integracion'
  if (desde !== null) {
    r.hechos = bloques.filter((b) => b.k >= desde && b.resultado != null).map((b) => b.k)
    r.relevo = r.hechos.length >= porSesion
  }
  return r
}

const nombreBloque = (b, total) => `bloque ${b.k}/${total} «${b.nombre ?? ''}»`

/**
 * Señal «ya respondí» de una tanda detenida tras la fase «solo specs» (T3 · DF-042): una persona le quitó la
 * etiqueta de revisión al PR borrador de la tanda. `eventos` = JSON de `gh api "repos/<repo>/issues/<PR>/events"`.
 * Vale solo si la etiqueta se puso, después una persona (no un bot) la quitó y no se volvió a poner; sin eso, se
 * sigue esperando (falla cerrado: mejor una vuelta más que construir sin las respuestas).
 */
export function senalConstruir(eventos, etiqueta = ETIQUETA_REVISION) {
  const hora = (ev) => Date.parse(ev?.created_at ?? '') || 0
  const suyos = (Array.isArray(eventos) ? eventos : [])
    .filter((ev) => ['labeled', 'unlabeled'].includes(ev?.event) && ev?.label?.name === etiqueta)
    .map((ev, i) => ({ ev, i })).sort((a, b) => hora(a.ev) - hora(b.ev) || a.i - b.i).map((x) => x.ev)
  const ultimo = suyos[suyos.length - 1]
  if (!ultimo) return { construir: false, motivo: `el PR borrador nunca tuvo la etiqueta «${etiqueta}»` }
  if (ultimo.event === 'labeled') return { construir: false, motivo: `la etiqueta «${etiqueta}» sigue puesta: espera las respuestas` }
  if (!suyos.some((ev) => ev.event === 'labeled')) return { construir: false, motivo: `la etiqueta «${etiqueta}» se quitó sin haberse puesto en este PR` }
  const quien = ultimo.actor?.login ?? ''
  if (!quien || ultimo.actor?.type === 'Bot' || /\[bot\]$/.test(quien))
    return { construir: false, motivo: `la etiqueta «${etiqueta}» la quitó ${quien || 'alguien sin nombre'}, no una persona` }
  return { construir: true, quien, fecha: ultimo.created_at ?? null, motivo: `${quien} quitó la etiqueta «${etiqueta}»` }
}

// ── barrido del bibliotecario (AA1 · AM4 · DF-022) ───────────────────────────
export const REGISTRO = '.fabrica/aprendizajes/registro.json' // bajo rutas.fuente en el repo de la fábrica (barrido)
const RAMA_BITACORA = `origin/${CFG.repo.ramas_bibliotecario.registro}`
// Lo que cambia el brain: si nada de esto cambió en dev después del día del último barrido completo, no hace
// falta otro. Sin la bitácora: la escribe el propio barrido (su PR entra el mismo día y no debe pedir otro).
const RUTAS_BRAIN = ['docs/brain', '.claude', 'CLAUDE.md', ':(glob)**/CLAUDE.md']
export const DIAS_COMPLETO_FORZADO = 7

/**
 * Libro mayor más nuevo: el de la rama del bibliotecario mientras su PR no entra a dev (así dos corridas
 * seguidas no procesan dos veces la misma tarea); si no, el de dev. { ref, registro } (registro null si no se lee).
 */
export function leerRegistro(git, base = BASE, ruta = REGISTRO) {
  const hayBitacora = intentar(() => git(['rev-parse', '--verify', '--quiet', RAMA_BITACORA]).trim())
  const yaEnDev = hayBitacora && intentar(() => (git(['merge-base', '--is-ancestor', RAMA_BITACORA, base]), true)) === true
  const ref = hayBitacora && !yaEnDev ? RAMA_BITACORA : base
  const registro = intentar(() => JSON.parse(git(['show', `${ref}:${ruta}`]).replace(/^﻿/, '')))
  return { ref, registro }
}

/** Tareas que llegaron a dev con capturas (`.fabrica/tareas/<id>/aprendizajes/*.json`), ordenadas. */
export function tareasConCapturas(git, base = BASE) {
  const ids = new Set()
  for (const ruta of lineas(intentar(() => git(['ls-tree', '-r', '--name-only', base, '--', '.fabrica/tareas'])))) {
    const m = /^\.fabrica\/tareas\/([^/]+)\/aprendizajes\/[^/]+\.json$/.exec(ruta)
    if (m) ids.add(m[1])
  }
  return [...ids].sort(compararIds)
}

/**
 * Capturas de sesiones manuales (AA4): `.fabrica/sesiones/<AAAA-MM-DD>-<slug>.json` que llegaron a dev en el PR
 * de su sesión, o que viven en una rama `<prefijo de sesión>/captura-*` (sesión sin PR; el prefijo es el último
 * de repo.prefijos_tarea). [{ nombre, ref }], los de la rama de integración primero.
 */
export function sesionesConCapturas(git, base = BASE) {
  const vistas = new Map()
  const leer = (ref) => {
    for (const ruta of lineas(intentar(() => git(['ls-tree', '-r', '--name-only', ref, '--', '.fabrica/sesiones'])))) {
      const m = /^\.fabrica\/sesiones\/(\d{4}-\d{2}-\d{2}-[a-z0-9-]+)\.json$/.exec(ruta)
      if (m && !vistas.has(m[1])) vistas.set(m[1], { nombre: m[1], ref })
    }
  }
  leer(base)
  for (const ref of lineas(intentar(() => git(['for-each-ref', '--format=%(refname:short)', `refs/remotes/origin/${PREFIJOS[PREFIJOS.length - 1]}/captura-*`])))) leer(ref)
  return [...vistas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre))
}

/** Fecha (AAAA-MM-DD) del último cambio del brain en dev, o null. */
export function ultimoCambioBrain(git, base = BASE) {
  const f = intentar(() => git(['log', '-1', '--format=%cs', base, '--', ...RUTAS_BRAIN]).trim())
  return /^\d{4}-\d{2}-\d{2}$/.test(f ?? '') ? f : null
}

const diasEntre = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5)

/**
 * Qué barrido toca (el reanudador lo pregunta solo en las corridas sin tarea):
 *  - completo (batería, vencimientos, duplicados): como máximo uno al día, y solo si nunca hubo uno, hay
 *    tareas sin procesar, el brain cambió en dev después del último, o pasaron DIAS_COMPLETO_FORZADO días;
 *  - ligero: hay tareas sin procesar y hoy ya hubo completo;
 *  - nada: lo demás (así un día sin trabajo no gasta un barrido con Opus).
 */
export function decidirBarrido({ conCapturas = [], sesiones = [], registro = null, hoy, cambioBrain = null }) {
  const procesadas = new Set((registro?.tareas_procesadas ?? []).map(String))
  const pendientes = conCapturas.map(String).filter((id) => !procesadas.has(id)).sort(compararIds)
  const sesionesHechas = new Set(registro?.sesiones_procesadas ?? [])
  const sesionesPendientes = sesiones.filter((s) => !sesionesHechas.has(s.nombre))
  const hayNuevo = pendientes.length > 0 || sesionesPendientes.length > 0
  const ultimoCompleto = registro?.barrido?.ultimo_completo ?? null
  let motivo = null
  if (!ultimoCompleto) motivo = 'nunca hubo un barrido completo'
  else if (ultimoCompleto < hoy) {
    if (hayNuevo) motivo = `sin procesar: ${[...pendientes.map((i) => `#${i}`), ...sesionesPendientes.map((s) => s.nombre)].join(', ')}`
    else if (cambioBrain && cambioBrain > ultimoCompleto) motivo = `el brain cambió en ${INTEGRACION} (${cambioBrain})`
    else if (diasEntre(ultimoCompleto, hoy) >= DIAS_COMPLETO_FORZADO) motivo = `${DIAS_COMPLETO_FORZADO} días o más sin barrido completo`
  }
  const tipo = motivo ? 'completo' : hayNuevo ? 'ligero' : 'nada'
  return { tipo, pendientes, sesiones_pendientes: sesionesPendientes, ultimoCompleto, motivo }
}

// ── línea de comandos ────────────────────────────────────────────────────────
function leerLista(archivo, que = 'PR', origen = 'gh api …/pulls') {
  let datos
  try { datos = JSON.parse(fs.readFileSync(archivo, 'utf8').replace(/^﻿/, '')) } catch (err) {
    throw new Error(`no pude leer la lista de ${que} «${archivo}»: ${err.message}`)
  }
  if (!Array.isArray(datos)) throw new Error(`«${archivo}» no es una lista de ${que} (¿salida de ${origen}?)`)
  return datos
}
const leerPrs = (archivo) => leerLista(archivo)

export function principal(argv, { git: gitInyectado } = {}) {
  const args = [...argv]
  const op = { raiz: process.cwd(), git: null, prs: null, issues: null, eventos: null, propia: null, tope: TOPE_PR, json: false, fetch: true, quietas: null, hoy: null, desde: null }
  const valor = (i, nombre) => { if (!args[i + 1]) throw new ErrorUso(`${nombre} necesita un valor`); return args[i + 1] }
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    let quita = 1
    if (a === '--raiz') { op.raiz = path.resolve(valor(i, a)); quita = 2 }
    else if (a === '--git') { op.git = valor(i, a); quita = 2 }
    else if (a === '--prs') { op.prs = leerPrs(valor(i, a)); quita = 2 }
    else if (a === '--propia') { op.propia = valor(i, a); quita = 2 }
    else if (a === '--issues') { op.issues = leerLista(valor(i, a), 'issues', 'gh api …/issues'); quita = 2 }
    else if (a === '--eventos') { op.eventos = leerLista(valor(i, a), 'eventos', 'gh api …/issues/<PR>/events'); quita = 2 }
    else if (a === '--tope') {
      op.tope = Number(valor(i, a)); quita = 2
      if (!Number.isInteger(op.tope) || op.tope < 1) throw new ErrorUso('--tope debe ser un entero mayor que 0')
    }
    else if (a === '--quietas') {
      op.quietas = Number(valor(i, a)); quita = 2
      if (!Number.isFinite(op.quietas) || op.quietas < 0) throw new ErrorUso('--quietas debe ser un número de horas (0 o más)')
    }
    else if (a === '--hoy') {
      op.hoy = valor(i, a); quita = 2
      if (!/^\d{4}-\d{2}-\d{2}$/.test(op.hoy)) throw new ErrorUso('--hoy debe ser una fecha AAAA-MM-DD')
    }
    else if (a === '--desde') {
      op.desde = Number(valor(i, a)); quita = 2
      if (!Number.isInteger(op.desde) || op.desde < 1) throw new ErrorUso('--desde debe ser el número de un bloque (1 o más)')
    }
    else if (a === '--json') op.json = true
    else if (a === '--sin-fetch') op.fetch = false
    else continue
    args.splice(i, quita); i--
  }
  const [sub, id] = args
  const git = gitInyectado ?? crearGit(elegirGit({ explicito: op.git }), op.raiz)
  const pide = (n) => { if (args.length - 1 !== n) throw new ErrorUso(`«${sub}» lleva ${n} argumento(s); recibió ${args.length - 1}`) }
  if (!['tareas', 'cupo', 'reservas', 'nuevas', 'barrido', 'bloque', 'respuestas'].includes(sub))
    throw new ErrorUso('subcomando desconocido. Usa: tareas [--json] [--quietas <horas>] · cupo [--prs <archivo>] [--propia <rama>] [--tope N] · ' +
      'reservas <id> [--prs <archivo>] · nuevas --issues <archivo> · barrido [--json] [--hoy AAAA-MM-DD] · bloque <id> [--desde <k>] [--json] · ' +
      'respuestas --eventos <archivo> [--json]  (opciones --raiz <dir> --git <ruta> --sin-fetch)')
  if (sub === 'nuevas' && !op.issues) throw new ErrorUso('«nuevas» necesita --issues <archivo>')
  if (sub === 'respuestas' && !op.eventos) throw new ErrorUso('«respuestas» necesita --eventos <archivo>')

  if (sub === 'bloque') return bloqueCli(op, args, pide) // solo lee el disco: sin git ni fetch
  if (sub === 'respuestas') { // solo lee el archivo de eventos: sin git ni fetch
    pide(0)
    const s = senalConstruir(op.eventos)
    const codigo = s.construir ? SIGUE : ESPERA
    if (op.json) return { codigo, salida: JSON.stringify(s, null, 2) }
    return { codigo, salida: s.construir ? `CONSTRUIR · ${s.motivo} (${s.fecha ?? 'sin fecha'})` : `ESPERA · ${s.motivo}` }
  }
  if (op.fetch) traerRamas(git)

  if (sub === 'barrido') {
    pide(0)
    // El libro mayor es estado de la fábrica: bajo `rutas.fuente` si la config de --raiz la trae (las tareas, del repo).
    const ruta = rutaDeLaFabrica(REGISTRO, leerConfig({ raiz: op.raiz }).config)
    const { ref, registro } = leerRegistro(git, BASE, ruta)
    // Falla cerrado, nunca «nada»: el bibliotecario no crea el libro de cero (carril-registro.mjs, AA3) y uno que falta
    // es un defecto de la instalación (issue #10), o uno borrado, que alguien tiene que ver.
    if (!registro) throw new Error(`no pude leer ${ruta} en ${ref}: si falta, lo siembra la actualización de la fábrica (instalar.mjs) o «node scripts/fabrica/sembrar-registro.mjs --semilla» en un PR`)
    const hoy = op.hoy ?? new Date().toISOString().slice(0, 10)
    const d = decidirBarrido({ conCapturas: tareasConCapturas(git), sesiones: sesionesConCapturas(git), registro, hoy, cambioBrain: ultimoCambioBrain(git) })
    const codigo = d.tipo === 'nada' ? ESPERA : SIGUE
    if (op.json) return { codigo, salida: JSON.stringify({ ...d, registro: ref, hoy }, null, 2) }
    const pend = d.pendientes.length ? d.pendientes.map((i) => `#${i}`).join(', ') : 'ninguna'
    const ses = d.sesiones_pendientes.length ? ` · sesiones sin procesar: ${d.sesiones_pendientes.map((s) => `${s.nombre} (${s.ref})`).join(', ')}` : ''
    if (d.tipo === 'nada') return { codigo, salida: `NADA · nada que barrer (último completo ${d.ultimoCompleto}; libro mayor de ${ref})` }
    return { codigo, salida: `BARRIDO ${d.tipo} · tareas sin procesar: ${pend}${ses}${d.motivo ? ` · motivo: ${d.motivo}` : ''} · libro mayor de ${ref}` }
  }

  const tareas = listarTareas(git)

  if (sub === 'nuevas') {
    pide(0)
    const nuevas = sinEmpezar(op.issues, tareas)
    if (op.json) return { codigo: SIGUE, salida: JSON.stringify(nuevas, null, 2) }
    return { codigo: SIGUE, salida: nuevas.length ? nuevas.map((n) => `#${n.numero} · ${n.titulo}`).join('\n') : `Ningún issue «${ETIQUETA}» sin empezar.` }
  }

  if (sub === 'tareas') {
    pide(0)
    const lista = op.quietas === null ? tareas : paraRetomar(tareas, { horas: op.quietas })
    if (op.json) return { codigo: SIGUE, salida: JSON.stringify(lista, null, 2) }
    const vivas = lista.filter((t) => !t.mergeada)
    if (!vivas.length) return { codigo: SIGUE, salida: op.quietas === null ? 'Sin tareas vivas en ramas remotas.' : 'Nada que retomar.' }
    const deTanda = (x) => (x ? ` · tanda ${x.fase ?? '?'}${x.fase === 'construccion' && x.bloque_actual ? ` bloque ${x.bloque_actual}/${x.total}` : ''}` : '')
    const minutos = (iso) => { const x = Date.parse(iso ?? ''); return Number.isFinite(x) ? Math.round((Date.now() - x) / 60e3) : null }
    // DF-109: una rama sin lease es de una versión anterior; con commit de hace menos de 3 h, una sesión vieja puede seguir en ella.
    const lease = (t) => (t.ultimoLatido ? ` · lease ${estadoLease(t.ultimoLatido)}${leaseVivo(t) ? ` (${t.ultimoLatido.sesion ?? '?'})` : ''}`
      : ` · sin lease (último commit hace ${minutos(t.ultimoCommit) ?? '?'} min)`)
    return { codigo: SIGUE, salida: vivas.map((t) => `#${t.id} · ${t.etapa}${deTanda(t.tanda)}${t.espera ? ` · EN ESPERA${esperaLiberada(t, tareas) ? ' (ya liberada: lo que esperaba entró o se bloqueó; se retoma en esta vuelta)' : ''}: ${t.espera.motivo}` : ''}${t.duplicada ? ` · DUPLICADA (la tarea es ${t.original})` : ''} · ${t.rama} · ${t.titulo}${lease(t)}`).join('\n') }
  }

  if (sub === 'cupo') {
    pide(0)
    const c = contarCupo({ prs: op.prs, tareas, propia: op.propia, tope: op.tope })
    const fila = (x) => `  - ${x.numero ? `PR #${x.numero} · ` : ''}${x.rama}${CLASE_TEXTO[x.clase] ? ` · ${CLASE_TEXTO[x.clase]}` : ''}`
    const lista = c.abiertos.map(fila).join('\n')
    const cola = c.esperanRevision.map(fila).join('\n')
    const cuenta = `${c.abiertos.length} de ${c.tope} PR abiertos de la factory (fuente: ${c.fuente})` +
      (c.esperanRevision.length ? ` · ${c.esperanRevision.length} de ${c.topeRevision} esperan la revisión de ${CFG.proyecto.responsable}` : '')
    const detalle = `${lista}${cola ? `${lista ? '\n' : ''}  esperan revisión:\n${cola}` : ''}`
    if (c.hayCupo) return { codigo: SIGUE, salida: `SIGUE · ${cuenta}${detalle ? `\n${detalle}` : ''}` }
    const motivo = c.abiertos.length >= c.tope
      ? `sin cupo: ${c.abiertos.length} PR abiertos de la factory (tope ${c.tope})`
      : `sin cupo: ${c.esperanRevision.length} PR esperan la revisión de ${CFG.proyecto.responsable} (tope ${c.topeRevision})`
    return { codigo: ESPERA, salida: `ESPERA · sin cupo: ${cuenta}\n${detalle}\nMotivo para «esperar»: ${motivo}` }
  }

  pide(1)
  const propios = archivosPropios(git, op.raiz, String(id))
  const tanda = Boolean(resumenTanda(leerEstadoLocal(op.raiz, String(id))?.tanda))
  const rama = intentar(() => git(['branch', '--show-current']).trim()) || null
  const iniciada = leerEstadoLocal(op.raiz, String(id))?.historial?.[0]?.fecha ?? null
  const otras = tareas.filter((t) => t.id !== String(id) || (rama && t.rama !== rama)).map((t) => ({ ...t, archivos: t.id === String(id) ? [] : archivosDeRama(git, t) }))
  const r = revisarReservas({ id: String(id), propios, otras, prs: op.prs, tanda, rama, iniciada })
  if (r.duplicada) {
    const motivo = `la tarea #${id} ya tiene otra rama viva (${r.duplicada.rama}): la trabaja otro motor`
    return { codigo: ESPERA, salida: `DUPLICADA · ${motivo}. Esta rama no sigue (no se espera: se bloquea).\nMotivo para «bloquear»: ${motivo}` }
  }
  const quien = tanda ? `la tanda #${id}` : `#${id}`
  const l = [`Archivos de ${quien}: ${propios.length ? propios.join(', ') : '(ninguno todavía)'}`]
  for (const c of r.cedeA) l.push(`  #${c.id}${tanda && !c.tanda ? '' : ' (más nuevo)'} comparte ${c.comunes.join(', ')}: esperará a ${quien}`)
  if (r.sigue) return { codigo: SIGUE, salida: `SIGUE · ${l.join('\n')}` }
  for (const c of r.esperaPor) l.push(`  #${c.id} (${c.rama}) tiene reservados: ${c.comunes.join(', ')}${c.tanda ? ` (es una tanda: espera a que entre a ${INTEGRACION})` : ''}`)
  const motivo = `archivos reservados por ${r.esperaPor.map((c) => `#${c.id}${c.tanda ? ' (tanda)' : ''}`).join(', ')}: ${[...new Set(r.esperaPor.flatMap((c) => c.comunes))].join(', ')}`
  return { codigo: ESPERA, salida: `ESPERA · ${l.join('\n')}\nMotivo para «esperar»: ${motivo}` }
}

/**
 * Specs de la fase «solo specs» que no dejan seguir sin el responsable: las que faltan y las que se declaran
 * BLOQUEADAS (el mismo criterio de estado.mjs, bloqueo.mjs). → lista de RF.
 */
export function specsQueDetienen(raiz, e) {
  const rfs = Array.isArray(e?.tanda?.rfs) ? e.tanda.rfs : []
  return rfs.filter((rf) => {
    const t = intentar(() => fs.readFileSync(path.join(raiz, '.fabrica', 'tareas', String(e.id), `01-spec-${rf}.md`), 'utf8'))
    return t === null || declaraBloqueo(t)
  })
}

/**
 * DF-107 · candado 5: ¿esta tanda, detenida tras «solo specs», sigue sin esperar al responsable? Solo si es de una
 * tanda de la llave vigente del remoto que da «sin-pausa-specs» y ninguna spec falta ni quedó BLOQUEADA.
 * `permiso` se inyecta en las pruebas. → { sinPausa, motivo }.
 */
export function sinPausaTrasSpecs(raiz, e, { permiso = permisoDeTarea } = {}) {
  if (!(e?.tanda?.fase === 'specs' && e.etapa === 'pruebas')) return { sinPausa: false, motivo: null }
  let p = null
  try { p = permiso({ raiz, id: String(e.id), permiso: 'sin-pausa-specs' }) } catch { /* sin llave legible */ }
  if (!p?.ok) return { sinPausa: false, motivo: null }
  const detienen = specsQueDetienen(raiz, e)
  if (detienen.length) return { sinPausa: false, motivo: `la llave «${p.llave.id}» quita la pausa, pero estas specs faltan o quedaron BLOQUEADAS: ${detienen.join(', ')}` }
  if (!e.tanda.rfs?.length) return { sinPausa: false, motivo: null }
  return { sinPausa: true, motivo: `${p.motivo}: ninguna spec quedó BLOQUEADA` }
}

/** `bloque <id> [--desde <k>]`: lee estado.json del disco (la rama de la tanda ya cambiada) y dice qué toca. */
function bloqueCli(op, args, pide) {
  pide(1)
  const id = String(args[1])
  if (!RE_ID.test(id)) throw new ErrorUso(`id inválido «${id}»`)
  const e = leerEstadoLocal(op.raiz, id)
  if (!e) throw new Error(`no pude leer .fabrica/tareas/${id}/estado.json (¿cambiaste a la rama de la tarea?)`)
  const llave = sinPausaTrasSpecs(op.raiz, e)
  const s = siguienteBloque(e, { desde: op.desde, sinPausa: llave.sinPausa })
  if (s.accion === 'sin-tanda') throw new Error(`la tarea #${id} no es una tanda (su estado.json no trae «tanda»)`)
  const espera = s.relevo || ['cerrada', 'detenida', 'respuestas'].includes(s.accion)
  const codigo = espera ? ESPERA : SIGUE
  if (op.json) return { codigo, salida: JSON.stringify(s, null, 2) }
  if (s.accion === 'construir') {
    return { codigo, salida: `CONSTRUIR · la fase «solo specs» de la tanda #${id} terminó y no espera respuestas (${llave.motivo}, DF-107): ` +
      `sigue con «estado.mjs tanda ${id} construir»; las preguntas abiertas van al PR con el supuesto que tomó cada spec` }
  }
  const cerrados = s.total ? `${e.tanda.bloques.filter((b) => b?.resultado != null).length} de ${s.total} bloques cerrados` : 'sin bloques todavía'
  const que = s.bloque ? nombreBloque(s.bloque, s.total) : 'la integración'
  if (s.accion === 'cerrada') return { codigo, salida: `CERRADA · la tanda #${id} ya terminó: nada que retomar` }
  if (s.accion === 'detenida') return { codigo, salida: `DETENIDA · la tanda #${id} está detenida: ${s.motivo}` }
  if (s.relevo) {
    return { codigo, salida: `RELEVO · esta sesión ya cerró ${s.hechos.length} bloques (${s.hechos.join(', ')}; tope ${BLOQUES_POR_SESION}) · ` +
      `${cerrados} · lo que sigue es ${que}\nMotivo para «esperar»: ${MOTIVO_RELEVO}: sigue ${que}` }
  }
  if (s.accion === 'respuestas') {
    return { codigo, salida: `RESPUESTAS · la fase «solo specs» de la tanda #${id} terminó: espera las respuestas del responsable ` +
      `(señal: quitar la etiqueta «${ETIQUETA_REVISION}» del PR borrador; «respuestas --eventos»)${llave.motivo ? ` · ${llave.motivo}` : ''}` }
  }
  if (s.accion === 'specs') return { codigo, salida: `SPECS · la tanda #${id} está en la fase «solo specs» (${cerrados})` }
  if (s.accion === 'integracion') return { codigo, salida: `INTEGRACION · ${cerrados}: toca la integración y la auditoría de toda la tanda` }
  const b = s.bloque
  return { codigo, salida: `BLOQUE ${b.k}/${s.total} «${b.nombre ?? ''}» · RF: ${(b.rfs ?? []).join(', ') || '—'} · etapa: ${b.etapa ?? '—'} · ` +
    `vueltas: ${b.vueltas ?? 0} · ${cerrados}\nLos bloques cerrados ya tienen su commit: no se tocan. Si la sesión anterior se cortó ` +
    `a mitad de este bloque, se rehace solo este, desde su etapa.` }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) {
  try {
    const { codigo, salida } = principal(process.argv.slice(2))
    console.log(salida)
    process.exit(codigo)
  } catch (err) {
    if (err instanceof ErrorUso) { console.error(`Uso incorrecto: ${err.message}`); process.exit(2) }
    console.error(`ERROR: ${err.message}`); process.exit(1)
  }
}
