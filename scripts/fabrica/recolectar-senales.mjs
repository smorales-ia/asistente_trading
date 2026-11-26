#!/usr/bin/env node
// Señales de la Software Factory (AA2 · DF-012). Node puro, sin dependencias. SOLO LEE: nunca escribe.
// Cuenta, por tarea, lo que dice si la factory aprende: vueltas extra, gates rojos, hallazgos por
// severidad, retomas, esperas, minutos por etapa, capturas válidas, fugas declaradas, «no encontrado»,
// modelos y (AM5) el rastro del director (sesión, relanzados, bloqueos del guardia).
//
//   node scripts/fabrica/recolectar-senales.mjs tarea <id>                    señales de una tarea (JSON)
//   node scripts/fabrica/recolectar-senales.mjs todas [--desde AAAA-MM-DD]    todas + totales (JSON)
//   node scripts/fabrica/recolectar-senales.mjs salud [--fecha AAAA-MM-DD]    `salud` nueva del libro mayor, con flechas y `fabrica` (FB-12) (JSON)
//   node scripts/fabrica/recolectar-senales.mjs firmas [--fecha AAAA-MM-DD]   decisión por firma: reforzar · control · mantener · archivar
// Opciones: --raiz <dir> (raíz del repo) · --registro <archivo> (por defecto .fabrica/aprendizajes/registro.json, bajo
// `rutas.fuente` si la config de --raiz la trae: el libro mayor es estado de la fábrica; las tareas son del repo)
//           · --bateria <archivo> (salud: puntaje de bateria.mjs calificar).
// Código de salida: 0 = bien · 1 = error · 2 = uso incorrecto. Los avisos (captura inválida…) van en «avisos».
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { raizDeLaFabrica } from './config.mjs'
import { archivosDeSpec } from './frenos.mjs'

export const VENTANA_TAREAS = 10
export const VENTANA_DIAS = 30
export const TOPE_HISTORIAL = 30
const AGENTES = new Set(['recepcion', 'redactor-spec', 'probador-rojo', 'constructor', 'probador-gate', 'revisor-seguridad',
  'revisor-codigo', 'revisor-ux', 'revisor-ui', 'aprobador', 'revisor-riesgo', 'auditor-ciego', 'bibliotecario', 'director'])
const AGENTES_SESION = new Set(['sesion-local', 'sesion-nube'])
const REQ_CAPTURA = ['version', 'agente', 'modelo', 'fecha', 'paso', 'lecturas', 'items']
const RE_NOMBRE_SESION = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)*$/
const REQ_ITEM = ['id', 'tipo', 'resumen', 'firma', 'evidencia', 'destino_sugerido', 'verificable_con_codigo', 'severidad', 'confianza']
const RE_FIRMA = /^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/
// De quién es la lección (FB-07): el mismo patrón que «alcance» en .fabrica/aprendizajes.schema.json.
const RE_ALCANCE = /^(factory|proyecto|plataforma:[a-z0-9]+(-[a-z0-9]+)*)$/
/** Alcance con que se lee un ítem de versión 1 o 2 que no trae el campo (FB-07). */
export const SIN_CLASIFICAR = 'sin clasificar'
// Un archivo de reglas leído por la tarea dice qué tema tocó (AA6): docs/brain/reglas/<tema>.md → dominio.
const RE_REGLAS_TEMA = /(?:^|\/)docs\/brain\/reglas\/([a-z0-9-]+)\.md$/i

/** Dominio de firma de un archivo de reglas: el nombre del tema, salvo carbone-informe → carbone. */
export const dominioDeTema = (tema) => (tema === 'carbone-informe' ? 'carbone' : tema)

class ErrorUso extends Error {}

const leerTexto = (r) => { try { return fs.readFileSync(r, 'utf8').replace(/^﻿/, '') } catch { return null } }
const leerJson = (r) => { const t = leerTexto(r); if (t === null) return { ok: false, error: 'no existe' }; try { return { ok: true, valor: JSON.parse(t) } } catch (e) { return { ok: false, error: e.message } } }
const redondear = (x, d = 1) => (x === null || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d)
const promedio = (xs) => (xs.length ? xs.reduce((s, n) => s + n, 0) / xs.length : null)

/**
 * Problemas de forma de una captura (versión ligera del esquema; vacía = válida). Una captura de tarea
 * (versión 1, 2 o 3, sin «origen» o «tarea») lleva issue y un agente de la factory; una de sesión manual
 * (AA4: versión 2 o 3, «origen: sesion») lleva nombre, título y agente sesion-local o sesion-nube.
 * En la versión 3 (FB-07) cada ítem exige «alcance»; en cualquier versión, si viene, cumple RE_ALCANCE.
 */
export function validarCaptura(c) {
  const p = []
  if (!c || typeof c !== 'object' || Array.isArray(c)) return ['no es un objeto']
  for (const k of REQ_CAPTURA) if (!(k in c)) p.push(`falta «${k}»`)
  if (c.origen === 'sesion') {
    if (![2, 3].includes(c.version)) p.push('una captura de sesión es versión 2 o 3')
    if (!AGENTES_SESION.has(c.agente)) p.push(`agente «${c.agente}»: una sesión es sesion-local o sesion-nube`)
    if (!RE_NOMBRE_SESION.test(c.nombre ?? '')) p.push('falta «nombre» (AAAA-MM-DD-slug) o tiene otra forma')
    if (!c.titulo || !String(c.titulo).trim()) p.push('falta «titulo»')
  } else {
    if (c.origen !== undefined && c.origen !== 'tarea') p.push(`origen «${c.origen}» desconocido`)
    if (![1, 2, 3].includes(c.version)) p.push('version debe ser 1, 2 o 3')
    if (!('issue' in c)) p.push('falta «issue»')
    if (c.agente !== undefined && !AGENTES.has(c.agente)) p.push(`agente «${c.agente}» desconocido`)
  }
  if (c.lecturas && (!Array.isArray(c.lecturas.archivos) || !Array.isArray(c.lecturas.no_encontrado))) p.push('lecturas sin archivos/no_encontrado')
  const reqItem = c.version === 3 ? [...REQ_ITEM, 'alcance'] : REQ_ITEM
  if (!Array.isArray(c.items)) p.push('items no es una lista')
  else c.items.forEach((it, i) => {
    const faltan = reqItem.filter((k) => !(k in (it ?? {})))
    if (faltan.length) p.push(`ítem ${i + 1}: falta ${faltan.join(', ')}`)
    else if (!RE_FIRMA.test(it.firma)) p.push(`ítem ${i + 1}: firma «${it.firma}» con forma inválida`)
    const obj = it && typeof it === 'object'
    if (obj && 'alcance' in it && (typeof it.alcance !== 'string' || !RE_ALCANCE.test(it.alcance))) p.push(`ítem ${i + 1}: alcance «${it.alcance}» fuera de factory, proyecto o plataforma:<nombre>`)
    if (obj && 'candidata_fabrica' in it && typeof it.candidata_fabrica !== 'boolean') p.push(`ítem ${i + 1}: candidata_fabrica debe ser true o false`)
  })
  return p
}

/** Índice firma → canónica, desde las firmas del libro mayor y sus alias. */
export function indiceFirmas(registro) {
  const m = new Map()
  for (const [canonica, f] of Object.entries(registro?.firmas ?? {})) {
    m.set(canonica, canonica)
    for (const a of f?.alias ?? []) if (!m.has(a)) m.set(a, canonica)
  }
  return m
}

const minutos = (a, b) => (Date.parse(b) - Date.parse(a)) / 60000

/** Señales de UNA tarea a partir de su carpeta (estado.json + informes + capturas). */
export function senalesTarea(dirTarea, { indice = new Map() } = {}) {
  const avisos = []
  const est = leerJson(path.join(dirTarea, 'estado.json'))
  if (!est.ok) return { id: path.basename(dirTarea), avisos: [`estado.json ilegible: ${est.error}`] }
  const e = est.valor
  const h = Array.isArray(e.historial) ? e.historial : []
  const de = (etapa) => h.filter((x) => x.etapa === etapa)
  const contiene = (pre) => h.filter((x) => String(x.resultado ?? '').startsWith(pre)).length

  const porEtapa = {}
  for (let i = 1; i < h.length; i++) {
    const m = minutos(h[i - 1].fecha, h[i].fecha)
    if (Number.isFinite(m) && m >= 0) porEtapa[h[i].etapa] = redondear((porEtapa[h[i].etapa] ?? 0) + m)
  }
  const total = h.length > 1 ? redondear(minutos(h[0].fecha, h[h.length - 1].fecha)) : null

  const revision = { aprobado: 0, cambios: 0, bloqueante: 0, omitidas: 0 }
  for (const x of de('revision')) {
    const r = String(x.resultado ?? '')
    if (r === 'omitida') { revision.omitidas++; continue }
    const m = /aprobado\s+(\d+).*?cambios\s+(\d+).*?bloqueante\s+(\d+)/.exec(r)
    if (m) { revision.aprobado += +m[1]; revision.cambios += +m[2]; revision.bloqueante += +m[3] }
  }

  const hallazgos = { alta: 0, media: 0, baja: 0 }
  for (const f of fs.existsSync(dirTarea) ? fs.readdirSync(dirTarea) : []) {
    if (!/^05-rev-[a-z]+\.json$/.test(f)) continue
    const j = leerJson(path.join(dirTarea, f))
    if (!j.ok) { avisos.push(`${f} ilegible`); continue }
    for (const x of j.valor.hallazgos ?? []) if (x?.severidad in hallazgos) hallazgos[x.severidad]++
  }

  const capturas = { validas: 0, invalidas: [], items: 0, fugas: 0, no_encontrado: 0, verificables: 0 }
  const modelos = {}
  const firmas = []
  const dominios = new Set() // temas que tocó la tarea (AA6): por sus firmas y por los archivos de reglas que leyó
  let director = null
  const dirAp = path.join(dirTarea, 'aprendizajes')
  for (const f of fs.existsSync(dirAp) ? fs.readdirSync(dirAp).filter((x) => x.endsWith('.json')).sort() : []) {
    const j = leerJson(path.join(dirAp, f))
    const problemas = j.ok ? validarCaptura(j.valor) : [`JSON inválido: ${j.error}`]
    if (problemas.length) { capturas.invalidas.push({ archivo: f, problemas }); continue }
    const c = j.valor
    capturas.validas++
    modelos[c.agente] = c.modelo
    capturas.no_encontrado += c.lecturas.no_encontrado.length
    for (const a of c.lecturas.archivos) {
      const m = RE_REGLAS_TEMA.exec(String(a?.ruta ?? '').replace(/\\/g, '/'))
      if (m && m[1].toLowerCase() !== 'readme') dominios.add(dominioDeTema(m[1].toLowerCase()))
    }
    for (const it of c.items) {
      dominios.add(String(it.firma).split('/')[0])
      capturas.items++
      if (it.fuga === true) capturas.fugas++
      if (it.verificable_con_codigo === true) capturas.verificables++
      firmas.push({ firma: it.firma, canonica: indice.get(it.firma) ?? null, agente: c.agente, tipo: it.tipo, fuga: it.fuga === true, verificable: it.verificable_con_codigo === true,
        alcance: it.alcance ?? SIN_CLASIFICAR })
    }
    if (c.agente === 'director') {
      const op = c.operacion ?? {}
      director = { modelo: c.modelo, sesion: c.sesion ?? null, minutos: op.minutos ?? null,
        relanzados: (op.relanzados ?? []).length, bloqueos_guardia: (op.bloqueos_guardia ?? []).length }
    }
  }
  if (capturas.invalidas.length) avisos.push(`${capturas.invalidas.length} captura(s) inválida(s)`)

  const sesiones = [...new Set(h.map((x) => x.sesion).filter(Boolean))]
  const auditoria = de('auditoria').map((x) => x.resultado).pop() ?? null
  const gate = { verdes: de('gate').filter((x) => x.resultado === 'verde').length, rojos: de('gate').filter((x) => x.resultado === 'rojo').length }
  return {
    id: String(e.id ?? path.basename(dirTarea)), titulo: e.titulo ?? '', etapa: e.etapa, riesgo: e.riesgo ?? null,
    inicio: h[0]?.fecha ?? null, fin: h[h.length - 1]?.fecha ?? null,
    vueltas: e.vueltas ?? 0, vueltas_extra: Math.max(0, (e.vueltas ?? 0) - 1), gate, revision, hallazgos,
    aprobacion: { otra_vuelta: contiene('otra_vuelta'), ultima: de('aprobacion').map((x) => x.resultado).pop() ?? null },
    auditoria, bloqueada: e.etapa === 'bloqueada', bloqueo: e.bloqueo?.motivo ?? null,
    retomas: contiene('retomada'), esperas: contiene('en espera'),
    minutos: { total, por_etapa: porEtapa },
    archivos_spec: archivosDeSpec(leerTexto(path.join(dirTarea, '01-spec.md'))).length,
    capturas, modelos, firmas, dominios: [...dominios].sort(), sesiones, director, avisos,
  }
}

/**
 * Olvido especial (AA6): una lección sembrada de proyecto nace sin citas (ultima_cita null) y su plazo no
 * corre desde la siembra (si no, las 75 vencerían juntas) sino desde la primera tarea que toque su tema.
 */
export const olvidoDesdeTema = (f) => f?.origen === 'siembra' && f?.alcance === 'proyecto'

/** Fecha (AAAA-MM-DD) de la primera tarea que empezó en `desde` o después y tocó el dominio; null si ninguna. */
export function inicioDelTema(senales, dominio, desde = null) {
  const fechas = senales.filter((t) => (t.dominios ?? []).includes(dominio))
    .map((t) => String(t.inicio ?? t.fin ?? '').slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && (!desde || d >= desde)).sort()
  return fechas[0] ?? null
}

/** Carpetas de tareas (con estado.json) bajo <raiz>/.fabrica/tareas, ordenadas por número. */
export function carpetasTareas(raiz) {
  const base = path.join(raiz, '.fabrica', 'tareas')
  if (!fs.existsSync(base)) return []
  return fs.readdirSync(base).filter((d) => fs.existsSync(path.join(base, d, 'estado.json')))
    .sort((a, b) => (Number(a) - Number(b)) || a.localeCompare(b)).map((d) => path.join(base, d))
}

/** Totales sobre una lista de señales de tareas. */
export function totales(lista) {
  const n = lista.length
  const suma = (f) => lista.reduce((s, t) => s + (f(t) ?? 0), 0)
  const porTarea = (f) => (n ? redondear(suma(f) / n, 2) : null)
  const modelos = {}
  for (const t of lista) for (const m of Object.values(t.modelos ?? {})) modelos[m] = (modelos[m] ?? 0) + 1
  const sinCanon = [...new Set(lista.flatMap((t) => (t.firmas ?? []).filter((f) => !f.canonica).map((f) => f.firma)))].sort()
  return {
    tareas: n,
    vueltas_extra_promedio: porTarea((t) => t.vueltas_extra),
    gates_rojos_por_tarea: porTarea((t) => t.gate?.rojos),
    hallazgos: { alta: suma((t) => t.hallazgos?.alta), media: suma((t) => t.hallazgos?.media), baja: suma((t) => t.hallazgos?.baja) },
    auditorias_falla: lista.filter((t) => t.auditoria === 'FALLA').length,
    bloqueadas: lista.filter((t) => t.bloqueada).length,
    retomas: suma((t) => t.retomas), esperas: suma((t) => t.esperas),
    fugas_declaradas: suma((t) => t.capturas?.fugas),
    no_encontrado_por_tarea: porTarea((t) => t.capturas?.no_encontrado),
    capturas_invalidas: suma((t) => t.capturas?.invalidas?.length),
    minutos_promedio: redondear(promedio(lista.map((t) => t.minutos?.total).filter((x) => Number.isFinite(x)))),
    modelos, firmas_sin_canonizar: sinCanon,
  }
}

/** Ventana de AA2: tareas terminadas en los últimos VENTANA_DIAS días, como máximo las VENTANA_TAREAS más nuevas. */
export function ventana(lista, fecha) {
  const limite = Date.parse(`${fecha}T23:59:59Z`)
  const desde = limite - VENTANA_DIAS * 864e5
  return lista.filter((t) => t.fin && Date.parse(t.fin) <= limite && Date.parse(t.fin) >= desde)
    .sort((a, b) => Date.parse(b.fin) - Date.parse(a.fin)).slice(0, VENTANA_TAREAS)
}

const flecha = (antes, ahora, mejorSiBaja = true) => {
  if (antes === null || antes === undefined || ahora === null || ahora === undefined) return '·'
  if (ahora === antes) return '='
  const baja = ahora < antes
  return `${baja ? '↓' : '↑'} ${baja === mejorSiBaja ? 'mejor' : 'peor'}` // la flecha es el número; la palabra, si conviene
}

/**
 * `salud` nueva del libro mayor (AA2 · 1.5). Mantiene los campos de siempre (fecha, bateria_ciega,
 * vueltas_promedio_aprobador, fugas), agrega los de la ventana, `anterior` (la foto previa, sin su historial),
 * `flechas` y `historial` (máx. TOPE_HISTORIAL fotos). `ultimo_barrido` va aparte, en `barrido` del registro.
 */
/** La batería de `bateria.mjs calificar` en la forma corta de `salud.bateria_ciega`. */
export const fotoBateria = (bateria, fecha = null) => (bateria ? { puntaje: bateria.puntaje ?? null,
  factory: bateria.por_ambito?.factory?.puntaje ?? null, proyecto: bateria.por_ambito?.proyecto?.puntaje ?? null,
  fecha: bateria.fecha ?? fecha } : null)

const sinAnidados = (s) => (s ? Object.fromEntries(Object.entries(s).filter(([k]) => !['historial', 'anterior', 'flechas'].includes(k))) : null)

/** Fotos previas de una `salud` (su historial y su `anterior`, sin anidar), de la más vieja a la más nueva. */
export const fotosPrevias = (salud) => [...(salud?.historial ?? []), ...(salud?.anterior ? [sinAnidados(salud.anterior)] : [])]

/**
 * Compara una foto con la última de `previas` de un DÍA ANTERIOR. Dos barridos del mismo día (el ligero y el
 * completo) no se comparan entre sí: el parte del 14-nov decía «barrido del 12-nov comparado con el del 12-nov».
 */
export function compararSalud(foto, previas = []) {
  const f = String(foto?.fecha ?? '')
  const anterior = sinAnidados([...previas].reverse().find((p) => p?.fecha && String(p.fecha) < f) ?? null)
  const flechas = anterior ? {
    vueltas_extra_promedio: flecha(anterior.vueltas_extra_promedio, foto.vueltas_extra_promedio),
    gates_rojos_por_tarea: flecha(anterior.gates_rojos_por_tarea, foto.gates_rojos_por_tarea),
    fugas_30d: flecha(anterior.fugas_30d, foto.fugas_30d),
    no_encontrado_por_tarea: flecha(anterior.no_encontrado_por_tarea, foto.no_encontrado_por_tarea),
    bateria_ciega: flecha(anterior.bateria_ciega?.puntaje, foto.bateria_ciega?.puntaje, false),
  } : null
  return { anterior, flechas }
}

/**
 * FB-12: `salud.fabrica` de las firmas del libro mayor. enviadas = escalón «enviada» · respondidas = con
 * `respondida` · fugas_fa = ocurrencias con fuga desde el día en que la fábrica respondió con una FA.
 */
export function saludFabrica(firmas = {}) {
  const lista = Object.values(firmas ?? {}).filter((f) => f && typeof f === 'object')
  const fugasFa = lista.filter((f) => f.fa && f.respondida).reduce((s, f) =>
    s + (f.ocurrencias ?? []).filter((o) => o?.fuga === true && String(o.fecha ?? '') >= String(f.respondida)).length, 0)
  return { enviadas: lista.filter((f) => f.escalon === 'enviada').length, respondidas: lista.filter((f) => f.respondida).length, fugas_fa: fugasFa }
}

export function nuevaSalud(senales, saludAnterior, { fecha, bateria = null, firmas = {} } = {}) {
  const v = ventana(senales, fecha)
  const t = totales(v)
  const fugas30 = v.reduce((s, x) => s + (x.capturas?.fugas ?? 0), 0)
  const bat = bateria ? fotoBateria(bateria, fecha) : (saludAnterior?.bateria_ciega ?? null)
  const foto = {
    fecha, ventana_tareas: v.length,
    vueltas_promedio_aprobador: v.length ? redondear(promedio(v.map((x) => x.vueltas)), 2) : (saludAnterior?.vueltas_promedio_aprobador ?? null),
    vueltas_extra_promedio: t.vueltas_extra_promedio, gates_rojos_por_tarea: t.gates_rojos_por_tarea,
    auditorias_falla: t.auditorias_falla, fugas_30d: fugas30, no_encontrado_por_tarea: t.no_encontrado_por_tarea,
    firmas_sin_canonizar: t.firmas_sin_canonizar.length, bateria_ciega: bat,
    fugas: saludAnterior?.fugas ?? null, // fugas del libro mayor (deducidas por el bibliotecario): las cuenta él
    fabrica: saludFabrica(firmas),
  }
  // La foto previa del MISMO día queda reemplazada por esta (no entra al historial ni es la «anterior»).
  const previa = sinAnidados(saludAnterior)
  const historial = [...(saludAnterior?.historial ?? []), ...(previa && previa.fecha !== fecha ? [previa] : [])].slice(-TOPE_HISTORIAL)
  const { anterior, flechas } = compararSalud(foto, [...(saludAnterior?.historial ?? []), ...(previa ? [previa] : [])])
  return { ...foto, anterior, flechas, historial }
}

/**
 * Regla de decisión por firma (AA2): reforzar (≥ 2 fugas en ≥ 2 tareas) · control (crítica, o fuga después
 * del refuerzo, o lección verificable con código) · archivar (olvido de DF-012; nunca una crítica) · mantener.
 * El olvido cuenta desde ultima_cita; una sembrada de proyecto sin citas, desde `inicioTema` (AA6).
 */
export function decidirFirma(nombre, f, { hoy, verificable = false, inicioTema = null } = {}) {
  const ocurr = f?.ocurrencias ?? []
  const tareasConFuga = new Set(ocurr.filter((o) => o.fuga).map((o) => String(o.issue)))
  const fugas = ocurr.filter((o) => o.fuga).length
  const porTema = !f?.ultima_cita && olvidoDesdeTema(f) && inicioTema
  const desde = f?.ultima_cita || (porTema ? inicioTema : null)
  const dias = desde ? Math.floor((Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 864e5) : null
  if (!f?.critica && dias !== null && (dias >= 180 || (dias >= 120 && f?.guarda))) return { firma: nombre, decision: 'archivar', motivo: `${dias} días sin citas${porTema ? ' desde la primera tarea de su tema' : ''}${f?.guarda ? ' (tiene guarda)' : ''}` }
  // FB-08: una firma enviada al buzón de salida ya es de la fábrica; aquí no sube a regla ni a código (la cierra FB-12).
  if (f?.escalon === 'enviada') return { firma: nombre, decision: 'mantener', motivo: 'enviada al buzón de la fábrica: espera su respuesta' }
  if (f?.critica) return { firma: nombre, decision: 'control', motivo: 'firma crítica: va a test, hook o check' }
  if (f?.escalon === 'claude_carpeta' && fugas > 0) return { firma: nombre, decision: 'control', motivo: 'tuvo fuga después del refuerzo' }
  if (verificable && f?.escalon !== 'codigo') return { firma: nombre, decision: 'control', motivo: 'una captura dice que se puede comprobar con código' }
  if (fugas >= 2 && tareasConFuga.size >= 2) return { firma: nombre, decision: 'reforzar', motivo: `${fugas} fugas en ${tareasConFuga.size} tareas` }
  return { firma: nombre, decision: 'mantener', motivo: fugas ? `${fugas} fuga(s), aún bajo el umbral` : 'sin fugas' }
}

// ── línea de comandos ────────────────────────────────────────────────────────
export function principal(argv) {
  const args = [...argv]
  const op = { raiz: process.cwd(), registro: null, desde: null, fecha: null, bateria: null }
  const claves = { '--raiz': 'raiz', '--registro': 'registro', '--desde': 'desde', '--fecha': 'fecha', '--bateria': 'bateria' }
  for (let i = 0; i < args.length; i++) {
    const k = claves[args[i]]
    if (!k) continue
    if (!args[i + 1]) throw new ErrorUso(`${args[i]} necesita un valor`)
    op[k] = args[i + 1]; args.splice(i, 2); i--
  }
  for (const k of ['desde', 'fecha']) if (op[k] && !/^\d{4}-\d{2}-\d{2}$/.test(op[k])) throw new ErrorUso(`--${k} debe ser AAAA-MM-DD`)
  const [sub, id, ...resto] = args
  if (resto.length) throw new ErrorUso(`argumentos de más: ${resto.join(' ')}`)
  const raiz = path.resolve(op.raiz)
  const rutaReg = op.registro ? path.resolve(op.registro) : path.join(raizDeLaFabrica(raiz), '.fabrica', 'aprendizajes', 'registro.json')
  const reg = leerJson(rutaReg)
  if (!reg.ok && ['salud', 'firmas'].includes(sub)) throw new Error(`no pude leer el libro mayor «${rutaReg}»: ${reg.error}`)
  const registro = reg.ok ? reg.valor : null
  const indice = indiceFirmas(registro)
  const fecha = op.fecha ?? new Date().toISOString().slice(0, 10)
  const todas = () => carpetasTareas(raiz).map((d) => senalesTarea(d, { indice }))
  const json = (x) => ({ codigo: 0, salida: JSON.stringify(x, null, 2) })

  if (sub === 'tarea') {
    if (!id || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(id)) throw new ErrorUso('«tarea» necesita el número del issue')
    const dir = path.join(raiz, '.fabrica', 'tareas', id)
    if (!fs.existsSync(path.join(dir, 'estado.json'))) throw new Error(`no existe .fabrica/tareas/${id}/estado.json`)
    return json(senalesTarea(dir, { indice }))
  }
  if (id !== undefined) throw new ErrorUso(`«${sub}» no lleva argumentos posicionales`)
  if (sub === 'todas') {
    let lista = todas()
    if (op.desde) lista = lista.filter((t) => t.fin && t.fin.slice(0, 10) >= op.desde)
    return json({ tareas: lista, totales: totales(lista), avisos: lista.flatMap((t) => (t.avisos ?? []).map((a) => `#${t.id}: ${a}`)) })
  }
  if (sub === 'salud') {
    let bateria = null
    if (op.bateria) { const b = leerJson(path.resolve(op.bateria)); if (!b.ok) throw new Error(`no pude leer la batería: ${b.error}`); bateria = b.valor }
    return json(nuevaSalud(todas(), registro?.salud ?? null, { fecha, bateria, firmas: registro?.firmas ?? {} }))
  }
  if (sub === 'firmas') {
    const senales = todas()
    const verificables = new Set(senales.flatMap((t) => (t.firmas ?? []).filter((f) => f.verificable && f.canonica).map((f) => f.canonica)))
    return json(Object.entries(registro.firmas ?? {}).map(([n, f]) => decidirFirma(n, f, {
      hoy: fecha, verificable: verificables.has(n) || f?.verificable_con_codigo === true,
      inicioTema: olvidoDesdeTema(f) ? inicioDelTema(senales, n.split('/')[0], f.sembrada ?? null) : null,
    })))
  }
  throw new ErrorUso('subcomando desconocido. Usa: tarea <id> · todas [--desde AAAA-MM-DD] · salud [--fecha AAAA-MM-DD] [--bateria <archivo>] · firmas [--fecha AAAA-MM-DD]  (opciones --raiz <dir> --registro <archivo>)')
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
