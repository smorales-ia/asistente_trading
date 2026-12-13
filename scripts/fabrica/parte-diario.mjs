#!/usr/bin/env node
// Parte diario de la Software Factory (AA9). Node puro, `fetch` global, sin dependencias.
//
//   node scripts/fabrica/parte-diario.mjs
//
// Lo corre SOLO `.github/workflows/fabrica-parte.yml` (varias veces al día y con «Run workflow»): comenta en GitHub,
// así que una sesión no puede correrlo por su nombre (guardia, DF-024). Sirve para saber en 5 minutos qué se
// mergeó, qué espera, qué se atascó y si la factory aprende. No decide ni calcula nada nuevo: junta lo que ya
// dicen frenos.mjs (tareas en ramas y cupo de PR, DF-020), recolectar-senales.mjs (señales y salud, AA2) e
// issues-pedidos.mjs (issues que esperan el clic del responsable, AA7), y lo deja como comentario en el issue fijo
// «Parte diario de la factory» (etiquetas.parte_diario), con @mención al responsable para que le llegue por email,
// y en el resumen del run.
//
// Un parte por cada día de Chile, sin saltarse ninguno. GitHub atrasa muchas horas las corridas programadas o se las
// salta, así que la hora a la que corre no dice de qué día es el parte. Las reglas:
//   - el día del parte empieza a las HORA_CORTE de Chile: la corrida del jueves que llega el viernes a la 01:21 es el
//     parte del jueves, y el viernes tendrá el suyo (`diaDelParte`);
//   - cada comentario lleva escrito su día (`marcaDia`); si el del día ya está, la corrida termina sin publicar;
//   - si falta el de alguno de los últimos DIAS_RECUPERAR días, la corrida que llegue lo publica, corto y marcado como
//     recuperado (`armarRecuperado`): el estado de las tareas de ese día no se guarda, los PR mergeados sí;
//   - si no se puede leer qué partes ya salieron, no publica: la corrida siguiente lo hace sin repetir.
//
// Variables de entorno (ningún valor se imprime):
//   DATOS_DEV          carpeta con el `.fabrica/` de `dev` (libro mayor y tareas que entraron; solo como dato).
//   REGISTRO_DEV       (opcional) ruta al libro mayor de `dev`. El libro mayor es estado de la fábrica: en su repo vive
//                      bajo `rutas.fuente` y el workflow pasa esa ruta; sin la variable, `<DATOS_DEV>/.fabrica/aprendizajes/registro.json`.
//   GITHUB_TOKEN       el token del workflow (`issues: write`, `pull-requests: read`).
//   GITHUB_REPOSITORY  «dueño/repo».
//   PARTE_MENCION      usuario de GitHub a mencionar (por defecto proyecto.mencion_github).
//   PARTE_ISSUE        número del issue fijo (opcional: si falta, se busca por etiqueta y huella; si no hay, se crea).
//   PARTE_SIMULAR      «1» → arma el parte y lo deja solo en el resumen del run, sin comentar ni crear nada.
//   PARTE_FORZAR       «1» → publica el parte aunque el del día ya esté («Run workflow»).
// Las tareas vivas salen de las ramas remotas con prefijo de tarea del checkout (el workflow trae todas).
// Etiquetas, mención y ramas salen de factory.config.json (AA11 · DF-031).
// Salida JSON: { dia, issue, comentario, omitido, recuperados, simulado, avisos, errores }. Código 1 si algo no se pudo leer o publicar.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { configFactory } from './config.mjs'
import { crearGh } from './crear-issues.mjs'
import { MAX_VUELTAS } from './estado.mjs'
import { CLASE_TEXTO, contarCupo, crearGit, esPrDeFabrica, esperaLiberada, listarTareas, paraRetomar } from './frenos.mjs'
import { ETIQUETA_ORIGEN, esperandoClic, textoSeguro } from './issues-pedidos.mjs'
import { ARCHIVO_LLAVE, resumenRemoto } from './llave.mjs'
import { carpetasTareas, compararSalud, fotoBateria, fotosPrevias, indiceFirmas, senalesTarea, totales, VENTANA_DIAS, VENTANA_TAREAS, ventana } from './recolectar-senales.mjs'
import { elegirGit } from './riesgo.mjs'

export const MARCA_PARTE = '<!-- fabrica-parte -->'
export const MARCA_ISSUE = '<!-- fabrica-parte-issue -->'
const CFG = configFactory()
const INTEGRACION = CFG.repo.rama_integracion
const PAUSA = CFG.etiquetas.pausa
export const ETIQUETA_PARTE = { name: CFG.etiquetas.parte_diario, color: '075899', description: 'Issue fijo donde la factory deja su parte de cada mañana (AA9)' }
export const TITULO_ISSUE = 'Parte diario de la factory'
export const MENCION_POR_DEFECTO = CFG.proyecto.mencion_github
export const HORAS_QUIETA = 3 // ramas sin lease (de antes de DF-109): viva y sin commits hace 3 h. Con lease: vencido y 20 min sin commit
export const HORAS_MERGE = 24
export const ETIQUETA_REVISION = CFG.etiquetas.revision
export const ZONA = 'America/Santiago'
// El día del parte empieza a esta hora de Chile. Más tarde que las corridas atrasadas que se han visto (hasta la 01:21)
// y no después de la primera corrida a su hora (10:07 UTC = 06:07 en invierno, 07:07 en verano).
export const HORA_CORTE = 6
export const DIAS_RECUPERAR = 7
const BOT = 'github-actions[bot]' // el autor de los partes: un comentario ajeno con la misma marca no cuenta
const MAX_PAGINAS_CERRADOS = 5
const MAX_FILAS = 20
const LARGO_MAX = 60000 // GitHub corta un comentario en 65 536 caracteres
const REPO = /^[\w.-]+\/[\w.-]+$/
const USUARIO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/

// Todo título o motivo viene de afuera (issues, PR, ramas): sin HTML ni menciones que avisen a otro.
const una = (t, largo = 100) => textoSeguro(t, largo, { unaLinea: true }) || '(sin título)'
const nombresEtiquetas = (x) => (x?.labels ?? []).map((l) => l?.name ?? l)
const mensaje = (e) => String(e?.message || e).split('\n')[0].slice(0, 200)
const fmt = (x) => (x === null || x === undefined || Number.isNaN(x) ? '—' : String(x))

/** «hace 40 min» · «hace 5 h» · «hace 3 días». */
export function hace(desde, ahora = Date.now()) {
  const ms = ahora - Date.parse(desde)
  if (!Number.isFinite(ms)) return 'sin fecha'
  const min = Math.max(0, Math.round(ms / 60000))
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  return h < 48 ? `hace ${h} h` : `hace ${Math.round(h / 24)} días`
}

export function fechaChile(ahora = new Date()) {
  try {
    const f = new Intl.DateTimeFormat('es-CL', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ahora)
    return `${f} (hora de Chile)`
  } catch { return `${ahora.toISOString().slice(0, 16).replace('T', ' ')} UTC` }
}

const partesChile = (fecha) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(fecha)).map((p) => [p.type, p.value]))
/** Día del calendario de Chile (AAAA-MM-DD) de un instante. */
export function diaCalendario(fecha) {
  const p = partesChile(fecha)
  return `${p.year}-${p.month}-${p.day}`
}
/** `n` días después (o antes) de un día AAAA-MM-DD. */
export const sumarDias = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
/** A qué día de Chile corresponde el parte de una corrida: antes de HORA_CORTE todavía es el del día anterior. */
export function diaDelParte(fecha) {
  const dia = diaCalendario(fecha)
  return Number(partesChile(fecha).hour) < HORA_CORTE ? sumarDias(dia, -1) : dia
}
/** «martes, 8 de diciembre». */
export const nombreDia = (dia) => new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${dia}T12:00:00Z`))

export const marcaDia = (dia) => `<!-- fabrica-parte-dia:${dia} -->`
const RE_MARCA_DIA = /<!-- fabrica-parte-dia:(\d{4}-\d{2}-\d{2}) -->/

/** Días que ya tienen su parte (Set). Uno de antes de la marca de día cuenta para el día que le toca por su hora. */
export function diasPublicados(comentarios) {
  const dias = new Set()
  for (const c of comentarios ?? []) {
    const cuerpo = String(c?.body ?? '')
    if (c?.user?.login !== BOT || !cuerpo.startsWith(MARCA_PARTE)) continue
    const dia = RE_MARCA_DIA.exec(cuerpo)?.[1] ?? (Number.isFinite(Date.parse(c.created_at)) ? diaDelParte(c.created_at) : null)
    if (dia) dias.add(dia)
  }
  return dias
}

/** Días anteriores a `dia` sin parte, del más antiguo al más nuevo: hasta DIAS_RECUPERAR atrás y nunca antes del issue fijo. */
export function diasQueFaltan(dia, publicados, issueDesde) {
  if (!Number.isFinite(Date.parse(issueDesde))) return []
  const primero = diaDelParte(issueDesde)
  return Array.from({ length: DIAS_RECUPERAR }, (_, i) => sumarDias(dia, i - DIAS_RECUPERAR)).filter((x) => x >= primero && !publicados.has(x))
}

/**
 * Reparte las tareas de `listarTareas` (frenos.mjs). Las que ya entraron a dev no cuentan; las que abrieron PR
 * (etapa cerrada) van a la sección de PR. `quieta` = viva con el lease vencido o libre y sin commits en 20 min (DF-109; sin lease, HORAS_QUIETA): la retoma el relanzador.
 */
export function clasificarTareas(tareas, ahora = Date.now()) {
  const pendientes = (tareas ?? []).filter((t) => !t.mergeada)
  const vivas = pendientes.filter((t) => !['cerrada', 'bloqueada'].includes(t.etapa))
  const trabajando = vivas.filter((t) => !t.espera)
  const quietas = new Set(paraRetomar(trabajando, { horas: HORAS_QUIETA, ahora }).map((t) => t.id))
  return {
    trabajando: trabajando.map((t) => ({ ...t, quieta: quietas.has(t.id) })),
    // DF-067 (F5): `liberada` = el motivo guardado ya no vale (lo que esperaba entró o se bloqueó).
    enEspera: vivas.filter((t) => t.espera).map((t) => ({ ...t, liberada: esperaLiberada(t, tareas) })),
    bloqueadas: pendientes.filter((t) => t.etapa === 'bloqueada'),
    conPr: pendientes.filter((t) => t.etapa === 'cerrada'),
  }
}

/**
 * Saca de la clasificación las tareas cuyo issue ya está cerrado (`cerrados`: Set de ids): su rama queda viva,
 * pero no trabaja, no espera ni hay nada que decidir (el parte del 14-nov listaba #89, cerrado el 1-nov).
 */
export function sinIssuesCerrados(t, cerrados) {
  if (!t || !cerrados?.size) return t ? { ...t, cerradas: [] } : t
  const queda = (x) => !cerrados.has(String(x.id))
  const todas = [...t.trabajando, ...t.enEspera, ...t.bloqueadas]
  return { trabajando: t.trabajando.filter(queda), enEspera: t.enEspera.filter(queda), bloqueadas: t.bloqueadas.filter(queda),
    conPr: t.conPr, cerradas: todas.filter((x) => !queda(x)).map((x) => x.id) }
}

/**
 * Ids de las tareas (trabajando, en espera, bloqueadas) cuyo issue está cerrado. Un 404 no es cerrado (tarea sin
 * issue); otro error va a `avisos` y la tarea se queda en el parte (mejor de más que esconderla).
 */
export async function issuesCerrados(gh, repo, tareas, avisos = []) {
  const cerrados = new Set()
  let fallos = 0
  for (const x of (tareas ?? []).slice(0, 40)) {
    if (!/^\d{1,9}$/.test(String(x?.id ?? ''))) continue
    try {
      const { datos } = await gh.pedir(`repos/${repo}/issues/${x.id}`)
      if (datos?.state === 'closed') cerrados.add(String(x.id))
    } catch (e) { if (e.status !== 404) fallos++ }
  }
  if (fallos) avisos.push(`el estado de ${fallos} issue(s) de tareas (siguen en el parte)`)
  return cerrados
}

/** La batería más nueva de `<raiz>/.fabrica/metricas/bateria-AAAA-MM-DD.json` (null si no hay ninguna). */
export function ultimaBateria(raiz) {
  let nombres = []
  try { nombres = fs.readdirSync(path.join(raiz, '.fabrica', 'metricas')) } catch { return null }
  const ultimo = nombres.filter((n) => /^bateria-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort().at(-1)
  if (!ultimo) return null
  const b = JSON.parse(fs.readFileSync(path.join(raiz, '.fabrica', 'metricas', ultimo), 'utf8').replace(/^﻿/, ''))
  return fotoBateria(b, ultimo.slice(8, 18))
}

/**
 * Lo que muestra la sección Salud: la foto del libro mayor con la batería vigente (si se midió después del
 * barrido, manda la medición) comparada con la última foto de un día anterior (compararSalud).
 */
export function saludVigente(salud, bateria = null) {
  if (!salud) return null
  const propia = salud.bateria_ciega ?? null
  const nueva = bateria?.fecha && Number.isFinite(bateria.puntaje) && (!propia?.fecha || bateria.fecha > propia.fecha)
  const foto = nueva ? { ...salud, bateria_ciega: bateria } : salud
  const { anterior, flechas } = compararSalud(foto, fotosPrevias(salud))
  return { ...foto, anterior, flechas, bateriaMasNueva: nueva ? bateria.fecha : null }
}

/** PR mergeados en las últimas `horas` (cualquier base), el más nuevo primero. */
export function mergeadosRecientes(prs, ahora = Date.now(), horas = HORAS_MERGE) {
  return (prs ?? []).filter((p) => p?.merged_at && ahora - Date.parse(p.merged_at) <= horas * 3600e3 && Date.parse(p.merged_at) <= ahora)
    .sort((a, b) => Date.parse(b.merged_at) - Date.parse(a.merged_at))
}

const conRevision = (prs) => (prs ?? []).filter((p) => p && p.state !== 'closed' && nombresEtiquetas(p).includes(ETIQUETA_REVISION))
  .sort((a, b) => a.number - b.number)

function lista(filas, linea) {
  const out = filas.slice(0, MAX_FILAS).map(linea)
  if (filas.length > MAX_FILAS) out.push(`- … y ${filas.length - MAX_FILAS} más`)
  return out
}

// Indicadores de `salud` del libro mayor (los calcula nuevaSalud de recolectar-senales.mjs en cada barrido).
export const INDICADORES = [
  ['vueltas_extra_promedio', 'Vueltas extra por tarea'],
  ['gates_rojos_por_tarea', 'Gates rojos por tarea'],
  ['fugas_30d', 'Fugas declaradas (30 días)'],
  ['no_encontrado_por_tarea', '«No encontrado» por tarea'],
  ['bateria_ciega', 'Batería ciega (puntaje; más alto, mejor)'],
]
const valorSalud = (s, k) => (k === 'bateria_ciega' ? s?.bateria_ciega?.puntaje : s?.[k])

/** FB-12: lo que el proyecto mandó a la fábrica y lo que volvió (`salud.fabrica`, la calcula nuevaSalud). */
export function lineaFabrica(f) {
  if (!f || typeof f !== 'object') return 'Lecciones para la fábrica: sin cuenta todavía (la saca el barrido).'
  return `Lecciones para la fábrica: enviadas **${fmt(f.enviadas)}** · respondidas **${fmt(f.respondidas)}** · fugas de FA **${fmt(f.fugas_fa)}**.`
}

/** Una frase con lo que dicen las flechas: ¿la factory aprende? */
export function veredictoSalud(flechas) {
  const v = Object.values(flechas ?? {})
  const mejor = v.filter((x) => /mejor/.test(x)).length
  const peor = v.filter((x) => /peor/.test(x)).length
  if (!v.length) return 'Todavía no hay una foto anterior para comparar.'
  if (mejor > peor) return `Aprendiendo: ${mejor} indicador(es) mejoran y ${peor} empeoran.`
  if (peor > mejor) return `Atención: ${peor} indicador(es) empeoran y ${mejor} mejoran.`
  return `Estable: ${mejor} mejoran, ${peor} empeoran.`
}

/**
 * Aviso «llave abierta» (DF-107): mientras la rama de integración tenga una llave de tanda, el parte lo dice cada
 * mañana, hasta que desaparece. `ll` = resumenRemoto() de llave.mjs (o null). → líneas del aviso ([] si no hay llave).
 */
export function avisoLlave(ll) {
  if (!ll?.llave) return []
  const { id, vence } = ll.llave
  const cierre = `Para cerrarla antes: un PR que borre \`${ARCHIVO_LLAVE}\`, o la etiqueta \`${PAUSA}\` para detener todo.`
  if (ll.estado === 'vencida') return [`> ⚠️ **La llave de tanda «${una(id, 80)}» venció el ${vence}** y sigue en \`${INTEGRACION}\`: ya no abre nada y deja el gate en rojo hasta que un PR borre \`${ARCHIVO_LLAVE}\`.`, '']
  if (!ll.sabe) return [`> 🔑 **Llave de tanda abierta** («${una(id, 80)}») · vence el ${vence} · no pude leer en qué tanda va. ${cierre}`, '']
  if (ll.agotada) return [`> ⚠️ **La llave de tanda «${una(id, 80)}» ya cerró todas sus tandas** y sigue en \`${INTEGRACION}\`: falta el PR que borre \`${ARCHIVO_LLAVE}\` (el gate queda en rojo hasta entonces).`, '']
  const actual = ll.tandas.find((x) => x.letra === ll.toca)
  const hechas = ll.tandas.filter((x) => x.entro).map((x) => x.letra)
  const donde = actual?.tarea ? `tanda ${ll.toca} en curso (issue #${una(actual.tarea, 12)})` : `toca la tanda ${ll.toca} (su issue lo crea \`fabrica-issues\` en su próxima corrida)`
  return [`> 🔑 **Llave de tanda abierta** («${una(id, 80)}»): ${donde}${hechas.length ? ` · ya entraron: ${hechas.join(', ')}` : ''} · vence el ${vence}. ${cierre}`, '']
}

/**
 * Texto del parte (Markdown). `d` trae lo leído; un campo en null = no se pudo leer (lo dice, no inventa).
 * { ahora, dia (el del parte; por defecto, el que toca a `ahora`), mencion, pausa, tareas (clasificarTareas), mergeados, cupo (contarCupo), otrosAbiertos,
 *   senales (totales de la ventana), salud (del libro mayor), hayRegistro, dudas: { issues, revision, bloqueadas }, avisos,
 *   llave (resumenRemoto de llave.mjs, DF-107) }
 */
export function armarParte(d) {
  const ahora = d.ahora instanceof Date ? d.ahora : new Date(d.ahora ?? Date.now())
  const ms = ahora.getTime()
  const sinLeer = (que) => `_No pude leer ${que} en esta corrida (el detalle está en el log del run)._`
  const mencion = USUARIO.test(String(d.mencion ?? '')) ? `@${d.mencion} · ` : ''
  const t = d.tareas
  const dia = d.dia ?? diaDelParte(ahora)
  const fecha = dia === diaCalendario(ahora) ? fechaChile(ahora) : `${nombreDia(dia)} · salió con atraso, el ${fechaChile(ahora)}`
  const l = [MARCA_PARTE, `${mencion}**Parte diario de la factory** · ${fecha}`, marcaDia(dia), '']
  if (d.pausa === true) l.push(`> ⏸️ **La factory está en pausa** (etiqueta \`${PAUSA}\`): no empieza ni retoma tareas.`, '')
  l.push(...avisoLlave(d.llave))

  // En 5 segundos
  const dudasN = (d.dudas?.issues?.length ?? 0) + (d.dudas?.revision?.length ?? 0) + (d.dudas?.bloqueadas?.length ?? 0)
  const quietasN = t ? t.trabajando.filter((x) => x.quieta).length : null
  l.push('### En 5 segundos',
    `- Mergeado en ${HORAS_MERGE} h: **${d.mergeados ? d.mergeados.length : '?'}** · tareas vivas: **${t ? t.trabajando.length : '?'}**` +
      ` (quietas ${fmt(quietasN)}) · en espera: **${t ? t.enEspera.length : '?'}** · bloqueadas: **${t ? t.bloqueadas.length : '?'}**`,
    `- PR de la factory: **${d.cupo ? `${d.cupo.abiertos.length} de ${d.cupo.tope}` : '?'}** activos` +
      `${d.cupo?.esperanRevision ? ` · esperan tu revisión: **${d.cupo.esperanRevision.length} de ${d.cupo.topeRevision}**` : ''} · dudas para ti: **${dudasN}**`, '')

  // 1. Tareas
  l.push('### 1. Tareas')
  if (!t) l.push(sinLeer('las ramas de tareas'))
  else {
    l.push(`**Trabajando (${t.trabajando.length})**`)
    if (!t.trabajando.length) l.push('- Ninguna.')
    else l.push(...lista(t.trabajando, (x) => `- #${x.id} · ${una(x.titulo, 90)} — etapa **${x.etapa}** · vuelta ${x.vueltas}/${MAX_VUELTAS}` +
      ` · último avance ${x.ultimoCommit ? hace(x.ultimoCommit, ms) : 'sin fecha'}${x.quieta ? ' · ⚠️ quieta (la retoma el relanzador en ≤ 30 min)' : ''}${x.ultimoLatido?.estado === 'vivo' && !x.quieta ? ' · late' : ''}`))
    l.push('', `**En espera (${t.enEspera.length})** — frenos, DF-020: sin cupo o archivos tomados por otra tarea`)
    if (!t.enEspera.length) l.push('- Ninguna.')
    else l.push(...lista(t.enEspera, (x) => `- #${x.id} · ${una(x.titulo, 90)} — en **${x.etapa}** · ` +
      `${x.liberada ? '**ya liberada** (lo que esperaba entró o se bloqueó; la retoma el relanzador en su próxima pasada) · antes: ' : ''}` +
      `${una(x.espera?.motivo ?? 'sin motivo', 160)}` +
      `${x.espera?.desde ? ` (${hace(x.espera.desde, ms)})` : ''}`))
    l.push('', `**Bloqueadas (${t.bloqueadas.length})**`)
    if (!t.bloqueadas.length) l.push('- Ninguna.')
    else l.push(...lista(t.bloqueadas, (x) => `- #${x.id} · ${una(x.titulo, 90)} — ${una(x.bloqueo ?? 'sin motivo', 200)}`))
    if (t.cerradas?.length) l.push('', `No cuento ${t.cerradas.length} tarea(s) cuyo issue ya está cerrado: ${t.cerradas.slice(0, MAX_FILAS).map((id) => `#${id}`).join(', ')}.`)
    if (t.conPr.length) l.push('', `Con PR abierto esperando el merge: ${t.conPr.length} (sección 3).`)
  }
  l.push('')

  // 2. Mergeado
  l.push(`### 2. Mergeado en las últimas ${HORAS_MERGE} h`)
  if (!d.mergeados) l.push(sinLeer('los PR cerrados'))
  else if (!d.mergeados.length) l.push('- Nada.')
  else l.push(...lista(d.mergeados, (p) => `- PR #${p.number} → \`${una(p.base?.ref ?? '?', 30)}\` · ${una(p.title)}` +
    ` (${hace(p.merged_at, ms)})${esPrDeFabrica(p) ? ' · factory' : ''}`))
  l.push('')

  // 3. Cupo
  if (!d.cupo) l.push('### 3. PR abiertos de la factory', sinLeer('los PR abiertos'))
  else {
    const c = d.cupo
    const cola = c.esperanRevision ?? []
    l.push(`### 3. PR abiertos de la factory: ${c.abiertos.length} de ${c.tope} (tope de frenos, DF-020)`,
      c.hayCupo ? `Hay cupo para ${c.tope - c.abiertos.length} más.`
        : c.abiertos.length >= c.tope ? '**Sin cupo:** las tareas nuevas esperan hasta que entre o se cierre uno.'
          : `**Sin cupo:** la factory está parada hasta que revises ${cola.length} PR (tope ${c.topeRevision}).`)
    l.push(...lista(c.abiertos, (p) => `- PR #${p.numero} · \`${una(p.rama, 60)}\` · ${una(p.titulo)}`))
    if (cola.length) {
      const bloqueados = cola.filter((p) => p.clase === 'bloqueado').length
      l.push(`Esperan tu revisión (no ocupan el cupo de trabajo, DF-063): ${cola.length} de ${c.topeRevision}${bloqueados ? `, de ellos ${bloqueados} bloqueados` : ''}.`)
      l.push(...lista(cola, (p) => `- PR #${p.numero} · \`${una(p.rama, 60)}\` · ${una(p.titulo)}${CLASE_TEXTO[p.clase] ? ` · ${CLASE_TEXTO[p.clase]}` : ''}`))
    }
    if (Number.isInteger(d.otrosAbiertos)) l.push(`Otros PR abiertos (no cuentan para el tope): ${d.otrosAbiertos}.`)
  }
  l.push('')

  // 4. Señales (AA2)
  const s = d.senales
  l.push(`### 4. Señales (AA2) · últimas ${s ? s.tareas : '?'} tareas terminadas (máx. ${VENTANA_TAREAS}, ${VENTANA_DIAS} días)`)
  if (!s) l.push(sinLeer(`las tareas de ${INTEGRACION}`))
  else if (!s.tareas) l.push('- Ninguna tarea terminó en la ventana.')
  else {
    l.push('| Señal | Valor |', '|---|---|',
      `| Vueltas extra por tarea | ${fmt(s.vueltas_extra_promedio)} |`,
      `| Gates rojos por tarea | ${fmt(s.gates_rojos_por_tarea)} |`,
      `| Hallazgos de revisores (alta · media · baja) | ${s.hallazgos.alta} · ${s.hallazgos.media} · ${s.hallazgos.baja} |`,
      `| Auditorías que fallaron | ${s.auditorias_falla} |`,
      `| Bloqueadas · retomas · esperas | ${s.bloqueadas} · ${s.retomas} · ${s.esperas} |`,
      `| Fugas declaradas | ${s.fugas_declaradas} |`,
      `| «No encontrado» por tarea | ${fmt(s.no_encontrado_por_tarea)} |`,
      `| Capturas inválidas | ${s.capturas_invalidas} |`,
      `| Minutos promedio por tarea | ${fmt(s.minutos_promedio)} |`)
  }
  l.push('')

  // 5. Salud
  const sa = saludVigente(d.salud, d.bateria)
  l.push('### 5. Salud (¿la factory aprende?)')
  if (d.hayRegistro === false) l.push(sinLeer('el libro mayor'))
  else if (!sa) l.push('- Sin foto de salud todavía: la saca el barrido completo del bibliotecario.')
  else {
    const dias = Math.floor((ms - Date.parse(`${sa.fecha}T00:00:00Z`)) / 864e5)
    l.push(`Foto del barrido del ${fmt(sa.fecha)}${sa.anterior?.fecha ? ` comparada con la del ${sa.anterior.fecha}` : ''}` +
      `${dias > 2 ? ` · ⚠️ tiene ${dias} días (no hubo barrido completo desde entonces)` : ''}.` +
      `${sa.bateriaMasNueva ? ` La batería ciega es la medida el ${sa.bateriaMasNueva}, después de ese barrido.` : ''}`, '',
      '| Indicador | Antes | Ahora | Tendencia |', '|---|---|---|---|',
      ...INDICADORES.map(([k, nombre]) => `| ${nombre} | ${fmt(valorSalud(sa.anterior, k))} | ${fmt(valorSalud(sa, k))} | ${sa.flechas?.[k] ?? '·'} |`),
      '', `**${veredictoSalud(sa.flechas)}**`, '', lineaFabrica(sa.fabrica))
  }
  l.push('')

  // 6. Dudas
  const du = d.dudas ?? {}
  l.push('### 6. Dudas para ti')
  const filas = []
  for (const i of du.issues ?? []) filas.push(`- Issue #${i.numero} · ${una(i.titulo)} — ponle \`fabrica\` para construirlo o ciérralo como «not planned».`)
  for (const p of du.revision ?? []) filas.push(`- PR #${p.number} · ${una(p.title)} — tiene \`${ETIQUETA_REVISION}\`: espera tu revisión y tu clic.`)
  for (const x of du.bloqueadas ?? []) filas.push(`- Tarea #${x.id} bloqueada — decide si se reintenta o se cierra.`)
  if (du.issues === null) filas.push(`- ${sinLeer('los issues del bibliotecario')}`)
  if (du.revision === null) filas.push(`- ${sinLeer(`los PR con ${ETIQUETA_REVISION}`)}`)
  l.push(...(filas.length ? lista(filas, (x) => x) : ['- Nada espera tu clic.']), '')

  if (d.avisos?.length) l.push('### ⚠️ No pude leer', ...d.avisos.map((a) => `- ${una(a, 220)}`), '')
  l.push('<sub>Lo escribe `fabrica-parte.yml` (AA9) cada mañana y con «Run workflow». Junta frenos.mjs, recolectar-senales.mjs e issues-pedidos.mjs.</sub>')
  const texto = l.join('\n')
  return texto.length > LARGO_MAX ? `${texto.slice(0, LARGO_MAX - 40)}\n\n_(recortado: el parte era muy largo)_` : texto
}

/** El parte de un día que se quedó sin el suyo: lo que se puede saber después, sin inventar el resto. */
export function armarRecuperado({ dia, ahora, mencion, mergeados, completo = true }) {
  const quien = USUARIO.test(String(mencion ?? '')) ? `@${mencion} · ` : ''
  const l = [MARCA_PARTE, `${quien}**Parte diario de la factory** · ${nombreDia(dia)} · recuperado`, marcaDia(dia), '',
    `> El parte de ese día no salió; este lo reemplaza y se publicó el ${fechaChile(ahora)}. Cómo estaban las tareas ese día no queda guardado: lo de ahora está en el parte más nuevo.`, '',
    '### Mergeado ese día']
  if (!mergeados.length) l.push('- Nada.')
  else l.push(...lista(mergeados, (p) => `- PR #${p.number} → \`${una(p.base?.ref ?? '?', 30)}\` · ${una(p.title)}${esPrDeFabrica(p) ? ' · factory' : ''}`))
  if (!completo) l.push('- _Puede faltar alguno: hubo demasiados PR cerrados desde entonces._')
  return l.join('\n')
}

/** PR cerrados tocados desde `desde` (ms), por páginas. `completo` = false si hubo que cortar antes de llegar. */
export async function cerradosDesde(gh, repo, desde) {
  const prs = []
  for (let p = 1; p <= MAX_PAGINAS_CERRADOS; p++) {
    const { datos } = await gh.pedir(`repos/${repo}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=${p}`)
    if (!Array.isArray(datos)) throw new Error('GitHub devolvió algo que no es una lista')
    prs.push(...datos)
    if (datos.length < 100 || Date.parse(datos.at(-1)?.updated_at) < desde) return { prs, completo: true }
  }
  return { prs, completo: false }
}

export function cuerpoIssueFijo() {
  return [MARCA_ISSUE,
    'Aquí la factory deja **cada mañana** su parte diario (AA9): qué se mergeó, qué espera, qué se atascó, el tope de PR,',
    'las señales, la salud con flechas y las dudas que esperan tu clic. Te llega por email porque cada parte te menciona.',
    '', 'No lo cierres: si se cierra, el siguiente parte abre otro. Lo escribe `.github/workflows/fabrica-parte.yml`;',
    '«Run workflow» lo saca al tiro. Sale uno por día; si un día falta, llega después marcado como recuperado. No le pongas la etiqueta `fabrica`.'].join('\n')
}

/** El issue fijo { numero, creado, desde }: el de PARTE_ISSUE, o el abierto con la etiqueta y la huella; si no hay, lo crea. */
export async function issueFijo(gh, repo, numero = '') {
  const n = String(numero ?? '').trim()
  if (n) {
    if (!/^\d{1,9}$/.test(n)) throw new Error('PARTE_ISSUE no es un número de issue')
    const { datos } = await gh.pedir(`repos/${repo}/issues/${n}`)
    if (datos?.state !== 'open' || datos.pull_request) throw new Error(`el issue #${n} de PARTE_ISSUE no es un issue abierto`)
    return { numero: datos.number, creado: false, desde: datos.created_at ?? null }
  }
  const abiertos = await gh.todas(`repos/${repo}/issues?${new URLSearchParams({ labels: ETIQUETA_PARTE.name, state: 'open', per_page: '100' })}`)
  const fijo = abiertos.filter((i) => i && !i.pull_request && String(i.body ?? '').includes(MARCA_ISSUE)).sort((a, b) => a.number - b.number)[0]
  if (fijo) return { numero: fijo.number, creado: false, desde: fijo.created_at ?? null }
  try { await gh.pedir(`repos/${repo}/labels/${encodeURIComponent(ETIQUETA_PARTE.name)}`) } catch (e) {
    if (e.status !== 404) throw e
    try { await gh.pedir(`repos/${repo}/labels`, { metodo: 'POST', cuerpo: ETIQUETA_PARTE }) } catch (e2) { if (e2.status !== 422) throw e2 } // 422 = ya existe
  }
  const { datos } = await gh.pedir(`repos/${repo}/issues`, { metodo: 'POST', cuerpo: { title: TITULO_ISSUE, body: cuerpoIssueFijo(), labels: [ETIQUETA_PARTE.name] } })
  return { numero: datos.number, creado: true, desde: datos.created_at ?? null }
}

/**
 * Corre una vez. Nunca lanza: lo que no se pudo leer va en `avisos` (y en el parte); lo que no se pudo publicar,
 * en `errores`. `fetchFn`, `env`, `ahora` y `leerTareas` se inyectan en las pruebas.
 */
export async function principal({ fetchFn = globalThis.fetch, env = process.env, ahora = new Date(), leerTareas = null, leerLlave = null } = {}) {
  const res = { dia: diaDelParte(ahora), issue: null, comentario: null, omitido: null, recuperados: [], simulado: false, avisos: [], errores: [], texto: '' }
  const repo = String(env.GITHUB_REPOSITORY || '').trim()
  res.simulado = env.PARTE_SIMULAR === '1' || env.PARTE_SIMULAR === 'true'
  if (!REPO.test(repo)) res.errores.push('GITHUB_REPOSITORY vacío o no tiene la forma dueño/repo')
  if (!env.GITHUB_TOKEN) res.errores.push('falta GITHUB_TOKEN')
  if (res.errores.length) return res
  const gh = crearGh(fetchFn, env.GITHUB_TOKEN)
  const leerA = async (que, fn) => { try { return await fn() } catch (e) { res.avisos.push(`${que}: ${mensaje(e)}`); return null } }
  const ms = ahora.getTime()
  const mencion = String(env.PARTE_MENCION || MENCION_POR_DEFECTO).trim()
  const forzar = env.PARTE_FORZAR === '1' || env.PARTE_FORZAR === 'true'
  const publicar = async (body) => (await gh.pedir(`repos/${repo}/issues/${res.issue.numero}/comments`, { metodo: 'POST', cuerpo: { body } })).datos?.html_url ?? null

  // 0. Qué días ya tienen su parte. Va primero: casi todas las corridas del día terminan aquí. Si no se puede leer, el
  // parte se arma igual para el resumen del run, pero no se publica (podría repetirse); lo hace la corrida siguiente.
  if (!res.simulado) {
    try {
      const issue = await issueFijo(gh, repo, env.PARTE_ISSUE)
      const desde = new Date(Date.parse(`${sumarDias(res.dia, -DIAS_RECUPERAR)}T00:00:00Z`)).toISOString()
      const publicados = issue.creado ? new Set()
        : diasPublicados(await gh.todas(`repos/${repo}/issues/${issue.numero}/comments?${new URLSearchParams({ since: desde, per_page: '100' })}`))
      res.issue = issue
      await recuperar({ gh, repo, res, ahora, mencion, publicar, faltan: diasQueFaltan(res.dia, publicados, issue.desde) })
      if (publicados.has(res.dia) && !forzar) {
        res.omitido = `el parte del ${nombreDia(res.dia)} ya está en el issue #${issue.numero}`
        return res
      }
    } catch (e) { res.errores.push(`GitHub (ver qué partes ya salieron): ${mensaje(e)}`) }
  }

  // 1. Tareas en las ramas remotas (el registro de tareas son las ramas, frenos.mjs).
  const tareas = await leerA('las ramas de tareas', () => (leerTareas ?? (() => listarTareas(crearGit(elegirGit(), process.cwd()))))())
  // 1b. Llave de tanda (DF-107): de la rama de integración del remoto, como las tareas. Sin llave no dice nada.
  const llave = await leerA('la llave de tanda', () => (leerLlave ?? (() => resumenRemoto({
    git: crearGit(elegirGit(), process.cwd()), integracion: INTEGRACION, hoy: ahora.toISOString().slice(0, 10),
  })))())
  // 2. GitHub: PR abiertos y cerrados, issues del bibliotecario y la pausa.
  const abiertos = await leerA('los PR abiertos', () => gh.todas(`repos/${repo}/pulls?state=open&per_page=100`))
  const cerrados = await leerA('los PR cerrados', async () => {
    const { datos } = await gh.pedir(`repos/${repo}/pulls?state=closed&sort=updated&direction=desc&per_page=100`)
    if (!Array.isArray(datos)) throw new Error('GitHub devolvió algo que no es una lista')
    return datos
  })
  const biblio = await leerA('los issues del bibliotecario', () => gh.todas(`repos/${repo}/issues?${new URLSearchParams({ labels: ETIQUETA_ORIGEN, state: 'open', per_page: '100' })}`))
  const pausa = await leerA(`la etiqueta ${PAUSA}`, async () => {
    try { await gh.pedir(`repos/${repo}/labels/${PAUSA}`); return true } catch (e) { if (e.status === 404) return false; throw e }
  })
  // 3. Libro mayor y tareas terminadas, de dev (solo datos).
  const datos = path.resolve(String(env.DATOS_DEV || '.'))
  const registro = await leerA(`el libro mayor de ${INTEGRACION}`, () =>
    JSON.parse(fs.readFileSync(env.REGISTRO_DEV ? path.resolve(String(env.REGISTRO_DEV)) : path.join(datos, '.fabrica', 'aprendizajes', 'registro.json'), 'utf8').replace(/^﻿/, '')))
  const senales = await leerA(`las tareas de ${INTEGRACION}`, () => carpetasTareas(datos).map((dir) => senalesTarea(dir, { indice: indiceFirmas(registro) })))

  const bateria = await leerA(`la batería ciega de ${INTEGRACION}`, () => ultimaBateria(datos))
  const c0 = tareas ? clasificarTareas(tareas, ms) : null
  const yaCerrados = c0 ? await issuesCerrados(gh, repo, [...c0.trabajando, ...c0.enEspera, ...c0.bloqueadas], res.avisos) : null
  const t = c0 ? sinIssuesCerrados(c0, yaCerrados) : null
  const cupo = abiertos ? contarCupo({ prs: abiertos }) : null
  res.texto = armarParte({
    ahora, dia: res.dia, mencion, pausa, tareas: t,
    mergeados: cerrados ? mergeadosRecientes(cerrados, ms) : null,
    cupo, otrosAbiertos: abiertos ? abiertos.filter((p) => !esPrDeFabrica(p)).length : null,
    senales: senales ? totales(ventana(senales, ahora.toISOString().slice(0, 10))) : null,
    salud: registro?.salud ?? null, bateria, hayRegistro: registro !== null,
    dudas: { issues: biblio ? esperandoClic(biblio) : null, revision: abiertos ? conRevision(abiertos) : null, bloqueadas: t ? t.bloqueadas : [] },
    avisos: res.avisos, llave,
  })
  if (res.simulado || !res.issue) return res

  // 4. Comentario en el issue fijo (la @mención es la que manda el email).
  try { res.comentario = await publicar(res.texto) } catch (e) { res.errores.push(`GitHub (publicar el parte): ${mensaje(e)}`) }
  return res
}

/**
 * Publica el parte corto de cada día que falta. Lo que falle no frena al parte de hoy ni a los otros días: ese día sigue
 * faltando y lo reintenta la corrida siguiente.
 */
async function recuperar({ gh, repo, res, ahora, mencion, publicar, faltan }) {
  if (!faltan.length) return
  let cerrados
  try { cerrados = await cerradosDesde(gh, repo, Date.parse(`${faltan[0]}T00:00:00Z`)) } catch (e) {
    res.avisos.push(`los PR cerrados de los días sin parte (${faltan.join(', ')}): ${mensaje(e)}`)
    return
  }
  for (const dia of faltan) {
    const mergeados = cerrados.prs.filter((p) => p?.merged_at && diaCalendario(p.merged_at) === dia)
      .sort((a, b) => Date.parse(b.merged_at) - Date.parse(a.merged_at))
    try {
      await publicar(armarRecuperado({ dia, ahora, mencion, mergeados, completo: cerrados.completo }))
      res.recuperados.push(dia)
    } catch (e) { res.errores.push(`GitHub (recuperar el parte del ${dia}): ${mensaje(e)}`) }
  }
}

/** Lo que va a la página del run (GITHUB_STEP_SUMMARY): el mismo parte, más cómo terminó. */
export function resumen(res) {
  const l = [res.texto || `## Parte diario de la factory\n\n${res.omitido ? 'Nada nuevo que publicar.' : 'No se pudo armar el parte.'}`, '', '---']
  for (const dia of res.recuperados ?? []) l.push(`- Recuperado el parte que faltaba: ${nombreDia(dia)}.`)
  if (res.omitido) l.push(`- No se publicó otro: ${res.omitido}.`)
  else if (res.simulado) l.push('- (simulado) no se comentó en el issue fijo.')
  else if (res.issue && !res.errores.some((e) => /publicar el parte/.test(e))) l.push(`- Publicado en el issue #${res.issue.numero}${res.issue.creado ? ' (creado en esta corrida)' : ''}.`)
  for (const e of res.errores) l.push(`- ❌ ${e}`)
  return l.join('\n')
}

/** 1 si algo no se pudo leer o publicar (el run queda en rojo y se ve), 0 si no. */
export const codigoSalida = (res) => (res.errores.length || res.avisos.length ? 1 : 0)

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const res = await principal().catch((e) => ({ issue: null, comentario: null, omitido: null, recuperados: [], simulado: false, avisos: [], errores: [`inesperado: ${mensaje(e)}`], texto: '' }))
  for (const a of res.avisos) console.error(`::warning::no pude leer ${a}`)
  for (const e of res.errores) console.error(`::warning::${e}`)
  if (process.env.GITHUB_STEP_SUMMARY) { try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${resumen(res)}\n`) } catch { /* sin resumen */ } }
  const { texto, ...salida } = res
  console.log(JSON.stringify(salida, null, 2))
  process.exitCode = codigoSalida(res)
}
