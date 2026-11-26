#!/usr/bin/env node
// Llave de tanda (ADR-107). Node puro, sin dependencias. Lo que decide permisos del candado vive en
// `.claude/hooks/llave.mjs` (núcleo); aquí va el resto: qué tanda toca, qué issue admite, qué requisitos suma,
// la revisión del gate y el juicio del auto-merge.
//
//   node scripts/fabrica/llave.mjs ver    [--raiz <dir>] [--integracion <rama>] [--json]
//        Estado de la llave leída del REMOTO (refs/remotes/origin/<integración>) y qué tanda toca. Sale 0 siempre
//        que pudo responder (también «sin llave»).
//   node scripts/fabrica/llave.mjs arbol  [--raiz <dir>] [--json]
//        Revisa la llave del árbol de trabajo. NO da permisos: solo dice si hay que borrarla (vencida, inválida o
//        con todas sus tandas cerradas). Es lo que mira el gate (llave.check.mjs). Sale 1 si hay problemas.
//   node scripts/fabrica/llave.mjs juzgar <base> <head> --rama <rama del PR> [--issue <archivo.json>]
//        [--auditoria <estado de auditoria-vigente.mjs>] [--git <ruta>] [--raiz <dir>]
//        ¿El PR base...head es el de una tanda de la llave y puede entrar solo? Lo corre auto-merge.yml desde la
//        rama BASE (nunca desde el PR). Salida JSON:
//          { aplica, entra, en_curso, llave, tanda, tarea, borra_llave, motivos: [texto] }
//        aplica = el PR es la tanda de una llave que está en la base; entra = cumple todo; en_curso = el director
//        todavía no cierra la tanda (se vuelve a juzgar con el próximo push). Ante cualquier duda, entra = false.
//
// La llave que da permisos sale SIEMPRE del remoto (o, en el auto-merge, del commit base del PR, que GitHub trae de
// la rama de integración). El árbol de trabajo solo se lee para restringir (subcomando `arbol`).
// Este archivo y su prueba son del núcleo de la llave: una tanda con llave no los cambia. No importa ningún módulo
// que la llave abra (solo los de `.claude/hooks/`).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ejecutorGit } from '../../.claude/hooks/guardia-comandos.mjs'
import {
  ARCHIVO_LLAVE, esNucleo, hoyUtc, huella, huellasDe, juzgarTexto, leerLlaveRemota, llaveDeIssueMd, refIntegracion, rutaAbierta,
} from '../../.claude/hooks/llave.mjs'

export { ARCHIVO_LLAVE }
/** Quien crea los issues de la llave: el workflow, con su propio token. */
export const BOT_DE_ACTIONS = 'github-actions[bot]'
const CARPETA_TAREAS = '.fabrica/tareas'
const RE_ISSUE_MD = /^\.fabrica\/tareas\/([a-z0-9][a-z0-9-]{0,59})\/issue\.md$/
const RE_ESTADO = /^\.fabrica\/tareas\/([a-z0-9][a-z0-9-]{0,59})\/estado\.json$/

class ErrorUso extends Error {}
const leerJson = (texto) => { try { return JSON.parse(String(texto).replace(/^﻿/, '')) } catch { return null } }
const intentar = (fn) => { try { return fn() } catch { return null } }
const lineas = (t) => String(t ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)

/** Ejecutor de git propio (sin tope de tiempo: un diff de tanda puede ser largo). */
export function crearGit(cwd = process.cwd(), exe = 'git') {
  return (args) => execFileSync(exe, ['-c', 'core.quotepath=off', ...args], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
}

// ── qué tandas de la llave ya entraron ──────────────────────────────────────
/**
 * Tareas de la llave que están en `ref` (un commit o una ref completa): las carpetas de tarea cuyo issue.md trae en la
 * cabecera la línea de esta llave. → [{ id, letra, etapa, fase }] o null si `ref` no se puede leer (no se sabe).
 */
export function tareasDeLlave(git, ref, llave) {
  if (intentar(() => git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])) === null) return null
  // `git grep` sale 1 si no encuentra nada: eso es «ninguna».
  const salida = intentar(() => git(['grep', '-l', '--fixed-strings', '-e', 'Llave de tanda:', ref, '--', CARPETA_TAREAS])) ?? ''
  const tareas = []
  for (const l of lineas(salida)) {
    const ruta = l.startsWith(`${ref}:`) ? l.slice(ref.length + 1) : l
    const m = RE_ISSUE_MD.exec(ruta)
    if (!m) continue
    const marca = llaveDeIssueMd(intentar(() => git(['cat-file', 'blob', `${ref}:${ruta}`])))
    if (!marca || marca.id !== llave.id) continue
    const e = leerJson(intentar(() => git(['cat-file', 'blob', `${ref}:${CARPETA_TAREAS}/${m[1]}/estado.json`])))
    tareas.push({ id: m[1], letra: marca.letra, etapa: e?.etapa ?? null, fase: e?.tanda?.fase ?? null })
  }
  return tareas
}

/**
 * Dónde va cada tanda de la llave, con las tareas que ya están en la rama de integración. Una tanda «entró» cuando su
 * tarea está ahí con la etapa `cerrada` (el PR se mergeó). `toca` = la primera que no entró; null si entraron todas.
 */
export function estadoDeTandas(llave, tareas) {
  const tandas = llave.tandas.map((t) => {
    const suyas = (tareas ?? []).filter((x) => x.letra === t.letra)
    const cerrada = suyas.find((x) => x.etapa === 'cerrada')
    return { letra: t.letra, nombre: t.nombre, tarea: (cerrada ?? suyas[0])?.id ?? null, entro: Boolean(cerrada) }
  })
  const toca = tandas.find((t) => !t.entro)?.letra ?? null
  return { tandas, toca, agotada: toca === null }
}

/**
 * La llave del remoto y sus tandas: { estado, llave, integracion, motivo, tandas, toca, agotada, sabe }.
 * `sabe: false` = hay llave vigente pero no se pudo leer qué tandas entraron (nadie debe suponer cuál toca).
 */
export function resumenRemoto({ git, integracion = null, hoy = hoyUtc() } = {}) {
  const r = leerLlaveRemota(git, { integracion, hoy })
  if (!r.llave) return { ...r, tandas: [], toca: null, agotada: false, sabe: false }
  const tareas = r.integracion ? tareasDeLlave(git, refIntegracion(r.integracion), r.llave) : null
  return { ...r, ...estadoDeTandas(r.llave, tareas ?? []), sabe: tareas !== null, ...(tareas === null ? { toca: null, agotada: false } : {}) }
}

// ── arranque sin etiqueta: qué issue admite la llave (issue.mjs) ────────────
/**
 * ¿La llave del remoto nombra este issue? `issue` = el JSON de la API (title, body, user) · `etiqueto` = quien puso
 * la etiqueta de disparo por última vez (actor del evento) · `resumen` = resumenRemoto(). Todo debe calzar: llave
 * vigente con el permiso, issue creado y etiquetado por el workflow, una sola huella de esta llave, y que su tanda
 * sea la que toca. → { ok, letra, motivo }.
 * `etiquetoUnaPersona: true` = quien llama ya comprobó que la etiqueta la puso una persona con permiso (volvió a
 * etiquetar el issue para reintentar la tanda): se salta solo la comprobación de quién etiquetó; el issue debe seguir
 * siendo el que creó el workflow.
 */
export function admiteIssue({ issue, etiqueto, resumen, etiquetoUnaPersona = false }) {
  const no = (motivo) => ({ ok: false, letra: null, motivo })
  if (!resumen || resumen.estado !== 'vigente' || !resumen.llave) return no(resumen?.motivo ?? 'sin llave de tanda')
  const llave = resumen.llave
  if (!llave.abre.includes('arranque-sin-etiqueta')) return no(`la llave «${llave.id}» no abre el arranque sin etiqueta`)
  const esElBot = (a) => a?.login === BOT_DE_ACTIONS && (a?.type ?? 'Bot') === 'Bot'
  if (!etiquetoUnaPersona && !esElBot(etiqueto)) return no('la etiqueta no la puso el workflow de la factory')
  if (!esElBot(issue?.user)) return no('el issue no lo creó el workflow de la factory')
  if (!/^Tanda:/.test(String(issue?.title ?? ''))) return no('el issue de la llave debe ser una tanda («Tanda: …»)')
  const marcas = huellasDe(issue?.body)
  if (marcas.length !== 1 || marcas[0].id !== llave.id) return no(`el issue no trae la huella de la llave «${llave.id}»`)
  const { letra } = marcas[0]
  if (!llave.tandas.some((t) => t.letra === letra)) return no(`la llave «${llave.id}» no tiene la tanda ${letra}`)
  if (!resumen.sabe) return no('no pude leer qué tandas de la llave ya entraron')
  if (resumen.toca !== letra) return no(resumen.agotada ? `la llave «${llave.id}» ya cerró todas sus tandas` : `la tanda ${letra} no es la que toca (toca la ${resumen.toca})`)
  return { ok: true, letra, motivo: `la nombra la llave de tanda «${llave.id}» (tanda ${letra}, vigente hasta el ${llave.vence})` }
}

// ── permiso de una tarea ya empezada (estado.mjs y frenos.mjs) ───────────────
/**
 * ¿La tarea `id` (su carpeta en `raiz`) es de una tanda de la llave vigente del remoto, y la llave da `permiso`?
 * → { ok, llave, letra, motivo }. Nunca lanza; sin git o sin llave, `ok: false`.
 */
export function permisoDeTarea({ raiz, id, permiso, git = null, hoy = hoyUtc() }) {
  const no = (motivo) => ({ ok: false, llave: null, letra: null, motivo })
  let g = git
  if (!g) { try { g = ejecutorGit(raiz) } catch (e) { return no(`sin git (${e?.message ?? e})`) } }
  const r = leerLlaveRemota(g, { hoy })
  if (r.estado !== 'vigente') return no(r.motivo)
  if (!r.llave.abre.includes(permiso)) return no(`la llave «${r.llave.id}» no da «${permiso}»`)
  const marca = llaveDeIssueMd(intentar(() => fs.readFileSync(path.join(raiz, CARPETA_TAREAS, String(id), 'issue.md'), 'utf8')))
  if (!marca || marca.id !== r.llave.id || !r.llave.tandas.some((t) => t.letra === marca.letra))
    return no(`la tarea ${id} no es de una tanda de la llave «${r.llave.id}»`)
  return { ok: true, llave: r.llave, letra: marca.letra, integracion: r.integracion, motivo: `tanda ${marca.letra} de la llave «${r.llave.id}»` }
}

/** IDs de requisito de un documento: la primera celda de cada fila de tabla («| **FB-01** | …», «| RF-02 | …»). */
export function idsDeRequisitos(texto) {
  return new Set([...String(texto ?? '').matchAll(/^\|\s*\*{0,2}([A-Z]{2,4}-[A-Za-z0-9.]+)\*{0,2}\s*\|/gm)].map((m) => m[1]))
}

/**
 * Requisitos que la llave suma a una tanda suya (candado 1): los IDs del documento que nombra la llave, leído de la
 * rama de integración del remoto. Conjunto vacío si la tarea no es de la llave o algo no se puede leer.
 */
export function requisitosDeLlave({ raiz, id, git = null, hoy = hoyUtc() }) {
  let g = git
  if (!g) { try { g = ejecutorGit(raiz) } catch { return new Set() } }
  const p = permisoDeTarea({ raiz, id, permiso: 'requisitos-fb', git: g, hoy })
  if (!p.ok) return new Set()
  const doc = intentar(() => g(['cat-file', 'blob', `${refIntegracion(p.integracion)}:${p.llave.requisitos}`]))
  return doc === null ? new Set() : idsDeRequisitos(doc)
}

// ── los issues de las tandas (crear-issues.mjs) ─────────────────────────────
/**
 * Los textos de los issues que trae el documento de requisitos: cada bloque cercado cuya primera línea empieza con
 * «Tanda:». → [{ titulo, cuerpo }] en el orden del documento.
 */
export function textosDeIssues(documento) {
  const out = []
  let dentro = null
  for (const l of String(documento ?? '').replace(/\r\n/g, '\n').split('\n')) {
    if (/^```/.test(l.trim())) {
      if (dentro === null) { dentro = []; continue }
      if (dentro.length && /^Tanda:/.test(dentro[0])) out.push({ titulo: dentro[0].trim(), cuerpo: dentro.slice(1).join('\n').trim() })
      dentro = null
      continue
    }
    if (dentro !== null) dentro.push(l)
  }
  return out
}

/** Título y cuerpo del issue de una tanda (con su huella), o null si el documento no trae el texto de esa tanda. */
export function issueDeTanda(llave, letra, documento) {
  const k = llave.tandas.findIndex((t) => t.letra === letra)
  const textos = textosDeIssues(documento)
  const t = textos.length === llave.tandas.length ? textos[k] : null
  if (!t || !t.titulo.includes(` ${letra} · `) || !t.cuerpo) return null
  return { title: t.titulo.slice(0, 200), body: `${t.cuerpo}\n\n${huella(llave.id, letra)}\n` }
}

// ── la llave del árbol de trabajo: solo para restringir (gate) ───────────────
/**
 * Problemas de la llave que hay en el árbol de `raiz` (lista vacía = bien, también si no hay llave). Nunca da
 * permisos: sirve para que el gate quede rojo mientras haya que borrarla.
 */
export function revisarArbol(raiz, { hoy = hoyUtc() } = {}) {
  const ruta = path.join(raiz, ARCHIVO_LLAVE)
  if (!fs.existsSync(ruta)) return { hay: false, llave: null, problemas: [] }
  const r = juzgarTexto(fs.readFileSync(ruta, 'utf8'), { hoy })
  if (r.estado === 'invalida') return { hay: true, llave: null, problemas: [r.motivo] }
  const problemas = []
  if (r.estado === 'vencida') problemas.push(`${r.motivo}: bórrala con un PR que quite ${ARCHIVO_LLAVE}`)
  if (!fs.existsSync(path.join(raiz, r.llave.requisitos))) problemas.push(`el documento de requisitos de la llave no existe: ${r.llave.requisitos}`)
  const tareas = []
  const dir = path.join(raiz, CARPETA_TAREAS)
  for (const d of intentar(() => fs.readdirSync(dir, { withFileTypes: true })) ?? []) {
    if (!d.isDirectory()) continue
    const marca = llaveDeIssueMd(intentar(() => fs.readFileSync(path.join(dir, d.name, 'issue.md'), 'utf8')))
    if (!marca || marca.id !== r.llave.id) continue
    const e = leerJson(intentar(() => fs.readFileSync(path.join(dir, d.name, 'estado.json'), 'utf8')))
    tareas.push({ id: d.name, letra: marca.letra, etapa: e?.etapa ?? null })
  }
  const t = estadoDeTandas(r.llave, tareas)
  if (t.agotada) problemas.push(`las ${r.llave.tandas.length} tandas de la llave «${r.llave.id}» ya cerraron: bórrala con un PR que quite ${ARCHIVO_LLAVE}`)
  return { hay: true, llave: r.llave, problemas, ...t }
}

// ── el juicio del auto-merge ────────────────────────────────────────────────
export const VEREDICTO_PASA = 'VEREDICTO: PASA'
export const INTEGRACION_PASA = 'INTEGRACIÓN: PASA'

/** Cambios base...head: [{ estado: 'A'|'M'|'D'|'R'…, ruta, rutaAnterior? }] (como GitHub muestra un PR). */
export function cambiosDe(git, base, head) {
  const t = git(['diff', '-M', '--no-ext-diff', '--no-textconv', '-z', '--name-status', `${base}...${head}`, '--']).split('\0')
  const out = []
  for (let i = 0; i < t.length;) {
    const estado = t[i++]
    if (!estado) continue
    if (/^[RC]/.test(estado)) out.push({ estado: estado[0], rutaAnterior: t[i++], ruta: t[i++] })
    else out.push({ estado: estado[0], ruta: t[i++] })
  }
  return out
}

const RE_AGENTE = /^\.claude\/agents\/.+\.md$/i

/**
 * Cabecera de un agente: el bloque entre los dos «---» del inicio, con los saltos de línea normalizados y sin
 * espacios al final de cada línea. '' si el archivo no tiene cabecera; null si no hay archivo.
 */
export function cabeceraDeAgente(texto) {
  if (texto === null || texto === undefined) return null
  const m = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(String(texto).replace(/^﻿/, '').replace(/\r\n/g, '\n'))
  return m ? m[1].replace(/[ \t]+$/gm, '') : ''
}

/**
 * Agentes del PR cuya cabecera no es la misma en `base` y en `head` (también uno nuevo, uno borrado o uno
 * renombrado). → rutas, ordenadas. Cambiar solo el cuerpo de un agente no cuenta.
 */
export function agentesConCabeceraCambiada(git, base, head, cambios) {
  const blob = (ref, ruta) => intentar(() => git(['cat-file', 'blob', `${ref}:${ruta}`]))
  const out = new Set()
  for (const c of cambios) {
    if (![c.ruta, c.rutaAnterior].some((r) => r && RE_AGENTE.test(r))) continue
    const antes = cabeceraDeAgente(blob(base, c.rutaAnterior ?? c.ruta))
    const despues = c.estado === 'D' ? null : cabeceraDeAgente(blob(head, c.ruta))
    if (c.rutaAnterior || antes !== despues) out.add(c.ruta)
  }
  return [...out].sort()
}

/**
 * ¿El PR `base...head` (rama `rama`) es la tanda de una llave que está en `base`, y puede entrar solo?
 * `issue` = el JSON del issue de la tarea leído de la API (o null si no se pudo) · `auditoria` = el estado que dio
 * auditoria-vigente.mjs de la base. Devuelve la salida del contrato (ver la cabecera). Lanza solo si git falla de
 * una forma inesperada (la línea de comandos responde `aplica: false` con el error).
 */
export function juzgar({ git, base, head, rama, issue = null, auditoria = null, hoy = hoyUtc() }) {
  const fuera = (motivo) => ({ aplica: false, entra: false, en_curso: false, llave: null, tanda: null, tarea: null, borra_llave: false, motivos: [motivo] })
  const textoLlave = intentar(() => git(['cat-file', 'blob', `${base}:${ARCHIVO_LLAVE}`]))
  if (textoLlave === null) return fuera('la base no tiene llave de tanda')
  const r = juzgarTexto(textoLlave, { hoy })
  if (!r.llave) return fuera(r.motivo)
  const llave = r.llave
  const cambios = cambiosDe(git, base, head)

  // ¿Qué tarea trae el PR? Una sola carpeta de tarea de esta rama, que sea tanda y lleve la línea de esta llave.
  const candidatas = []
  for (const c of cambios) {
    const m = RE_ESTADO.exec(c.ruta)
    if (!m || c.estado === 'D') continue
    const e = leerJson(intentar(() => git(['cat-file', 'blob', `${head}:${c.ruta}`])))
    if (!e || e.rama !== rama || !e.tanda || typeof e.tanda !== 'object' || Array.isArray(e.tanda)) continue
    const marca = llaveDeIssueMd(intentar(() => git(['cat-file', 'blob', `${head}:${CARPETA_TAREAS}/${m[1]}/issue.md`])))
    if (marca && marca.id === llave.id) candidatas.push({ id: m[1], letra: marca.letra, e })
  }
  if (!candidatas.length) return fuera('el PR no trae una tanda de la llave')

  const motivos = []
  const salida = (extra = {}) => ({
    aplica: true, entra: motivos.length === 0, en_curso: false, llave: llave.id, tanda: candidatas[0].letra, tarea: candidatas[0].id,
    borra_llave: false, motivos, ...extra,
  })
  if (candidatas.length > 1) { motivos.push(`el PR trae más de una tanda de la llave (${candidatas.map((c) => c.id).join(', ')})`); return salida() }
  const { id, letra, e } = candidatas[0]
  const ultima = llave.tandas[llave.tandas.length - 1].letra

  if (r.estado !== 'vigente') motivos.push(r.motivo)
  if (!llave.abre.includes('auto-merge-si-verde')) motivos.push(`la llave «${llave.id}» no abre el auto-merge`)
  if (!llave.tandas.some((t) => t.letra === letra)) motivos.push(`la llave «${llave.id}» no tiene la tanda ${letra}`)

  // El issue, leído de la API: lo creó el workflow y trae la huella de esta tanda.
  if (!issue || typeof issue !== 'object') motivos.push(`no pude comprobar en GitHub el issue #${id}`)
  else {
    const marcas = huellasDe(issue.body)
    if (String(issue.number) !== String(id) || issue.pull_request) motivos.push(`el issue leído no es el #${id}`)
    else if (issue.user?.login !== BOT_DE_ACTIONS || (issue.user?.type ?? 'Bot') !== 'Bot') motivos.push(`el issue #${id} no lo creó el workflow de la factory`)
    else if (marcas.length !== 1 || marcas[0].id !== llave.id || marcas[0].letra !== letra) motivos.push(`el issue #${id} no trae la huella de la tanda ${letra} de la llave`)
  }

  // Que sea la tanda que toca, según lo que ya entró a la base.
  const enBase = tareasDeLlave(git, base, llave)
  if (enBase === null) motivos.push('no pude leer en la base qué tandas de la llave ya entraron')
  else {
    const t = estadoDeTandas(llave, enBase)
    if (t.toca !== letra) motivos.push(t.agotada ? 'la llave ya cerró todas sus tandas' : `la tanda ${letra} no es la que toca (toca la ${t.toca})`)
  }

  // El diff: nada del núcleo y nada fuera de lo que la llave abre (más la carpeta de la propia tarea).
  const propia = `${CARPETA_TAREAS}/${id}/`
  let borraLlave = false
  const malas = []
  for (const c of cambios) {
    for (const ruta of [c.ruta, c.rutaAnterior].filter(Boolean)) {
      if (ruta === ARCHIVO_LLAVE) {
        if (c.estado === 'D' && letra === ultima) borraLlave = true
        else malas.push(`${ruta} (la llave: solo la borra el PR de la última tanda)`)
      } else if (ruta.startsWith(propia)) continue
      else if (esNucleo(ruta)) malas.push(`${ruta} (núcleo)`)
      else if (!rutaAbierta(ruta)) malas.push(`${ruta} (fuera de lo que la llave abre)`)
    }
  }
  if (malas.length) motivos.push(`el PR toca ${malas.length} archivo(s) que la llave no abre: ${[...new Set(malas)].slice(0, 8).join(', ')}${malas.length > 8 ? '…' : ''}`)
  if (letra === ultima && !borraLlave) motivos.push(`es la última tanda y el PR no borra ${ARCHIVO_LLAVE}`)

  // La cabecera de un agente (hooks, tools, model, skills) decide qué candado lleva y qué puede hacer: una tanda
  // edita el cuerpo de los agentes, no su cabecera. Si la cambia, crea un agente o borra uno, lo decide el responsable.
  const cabeceras = agentesConCabeceraCambiada(git, base, head, cambios)
  if (cabeceras.length) motivos.push(`el PR cambia la cabecera (frontmatter) de ${cabeceras.length} agente(s): ${cabeceras.slice(0, 8).join(', ')}${cabeceras.length > 8 ? '…' : ''}`)

  // Auditoría ciega: PASA, integración PASA y vigente.
  const informe = intentar(() => git(['cat-file', 'blob', `${head}:${propia}08-auditoria.md`]))
  const l = String(informe ?? '').replace(/^﻿/, '').split('\n').map((x) => x.replace(/\r/g, '').replace(/\s+$/, ''))
  if (informe === null) motivos.push('el PR no trae la auditoría de la tanda (08-auditoria.md)')
  else {
    if (l[0] !== VEREDICTO_PASA) motivos.push(`la auditoría no dice «${VEREDICTO_PASA}»`)
    if (l[2] !== INTEGRACION_PASA) motivos.push(`la auditoría no dice «${INTEGRACION_PASA}» en su tercera línea`)
  }
  if (auditoria !== 'pasa') motivos.push(`la auditoría no está vigente (${auditoria ?? 'sin revisar'})`)

  // Bloques: todos listos; y la tanda, cerrada por el director.
  const bloques = Array.isArray(e.tanda.bloques) ? e.tanda.bloques : []
  if (!bloques.length) motivos.push('la tanda no tiene bloques')
  const pendientes = bloques.filter((b) => b?.resultado !== 'listo')
  const enCurso = e.etapa !== 'cerrada' || e.tanda.fase !== 'cerrada'
  const sinCerrar = pendientes.filter((b) => b?.resultado)
  if (sinCerrar.length) motivos.push(`bloques que no quedaron listos: ${sinCerrar.map((b) => `${b.k} «${b.nombre ?? ''}» (${b.resultado})`).join(', ')}`)
  if (e.etapa === 'bloqueada') motivos.push(`la tanda está bloqueada: ${String(e.bloqueo?.motivo ?? 'sin motivo').slice(0, 160)}`)
  else if (enCurso) motivos.push(`el director todavía no cierra la tanda (etapa «${e.etapa}», fase «${e.tanda.fase}»)`)
  return salida({ borra_llave: borraLlave, en_curso: enCurso && e.etapa !== 'bloqueada' && motivos.length === 1 })
}

// ── línea de comandos ───────────────────────────────────────────────────────
const RE_REF = /^[\w./@^~-]+$/
const RE_RAMA = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/

function leerArgs(argv) {
  const [orden, ...resto] = argv
  const o = { orden, posicionales: [], raiz: process.cwd(), json: false, integracion: null, rama: null, issue: null, auditoria: null, git: null }
  for (let i = 0; i < resto.length; i++) {
    const a = resto[i]
    if (a === '--json') o.json = true
    else if (['--raiz', '--integracion', '--rama', '--issue', '--auditoria', '--git'].includes(a)) {
      const v = resto[++i]
      if (!v) throw new ErrorUso(`falta el valor de ${a}`)
      o[a.slice(2)] = v
    } else if (a.startsWith('--')) throw new ErrorUso(`opción desconocida «${a}»`)
    else o.posicionales.push(a)
  }
  if (!['ver', 'arbol', 'juzgar'].includes(orden)) throw new ErrorUso('uso: llave.mjs ver | arbol | juzgar <base> <head> --rama <rama>')
  if (o.integracion !== null && !RE_RAMA.test(o.integracion)) throw new ErrorUso('--integracion no es un nombre de rama')
  return o
}

function textoVer(r) {
  if (!r.llave) return `SIN LLAVE · ${r.motivo}`
  const estado = r.estado === 'vigente' ? 'VIGENTE' : r.estado.toUpperCase()
  const l = [`LLAVE ${estado} · «${r.llave.id}» · vence el ${r.llave.vence} · ${r.llave.autorizo}`]
  if (!r.sabe) l.push('  No pude leer qué tandas ya entraron.')
  else {
    for (const t of r.tandas) l.push(`  ${t.entro ? 'entró  ' : t.letra === r.toca ? 'TOCA   ' : 'espera '} ${t.nombre}${t.tarea ? ` (tarea ${t.tarea})` : ''}`)
    if (r.agotada) l.push(`  Todas las tandas entraron: falta borrar ${ARCHIVO_LLAVE}.`)
  }
  return l.join('\n')
}

export function principal(argv, { log = console.log, error = console.error, git: gitInyectado = null, hoy = hoyUtc() } = {}) {
  let o
  try { o = leerArgs(argv) } catch (e) { if (e instanceof ErrorUso) { error(e.message); return 2 } throw e }
  if (o.orden === 'ver') {
    const git = gitInyectado ?? (o.git ? crearGit(o.raiz, o.git) : ejecutorGit(o.raiz))
    const r = resumenRemoto({ git, integracion: o.integracion, hoy })
    log(o.json ? JSON.stringify(r, null, 2) : textoVer(r))
    return 0
  }
  if (o.orden === 'arbol') {
    const r = revisarArbol(o.raiz, { hoy })
    if (o.json) log(JSON.stringify(r, null, 2))
    else if (!r.hay) log(`OK · no hay ${ARCHIVO_LLAVE} en este árbol`)
    else if (!r.problemas.length) log(`OK · llave «${r.llave.id}» en regla (vence el ${r.llave.vence}); toca la tanda ${r.toca}`)
    else log(`LLAVE CON PROBLEMAS:\n${r.problemas.map((p) => `- ${p}`).join('\n')}`)
    return r.problemas.length ? 1 : 0
  }
  // juzgar: siempre responde JSON; un error deja `aplica: false` (el PR sigue por el camino de siempre, que nunca
  // deja entrar sola una tanda).
  const responder = (x) => log(JSON.stringify(x, null, 2))
  const error1 = (motivo) => { responder({ aplica: false, entra: false, en_curso: false, llave: null, tanda: null, tarea: null, borra_llave: false, motivos: [motivo] }); return 1 }
  const [base, head] = o.posicionales
  if (o.posicionales.length !== 2 || !RE_REF.test(base) || !RE_REF.test(head) || base.startsWith('-') || head.startsWith('-')) return error1('uso: llave.mjs juzgar <base> <head> --rama <rama>')
  if (!o.rama || !RE_RAMA.test(o.rama)) return error1('falta --rama (la rama del PR)')
  let issue = null
  if (o.issue) issue = leerJson(intentar(() => fs.readFileSync(o.issue, 'utf8')) ?? '')
  try {
    responder(juzgar({ git: gitInyectado ?? crearGit(o.raiz, o.git ?? 'git'), base, head, rama: o.rama, issue, auditoria: o.auditoria, hoy }))
    return 0
  } catch (e) {
    return error1(`no pude juzgar la tanda: ${String(e?.stderr || e?.message || e).trim().split('\n')[0]}`)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = principal(process.argv.slice(2))
}
