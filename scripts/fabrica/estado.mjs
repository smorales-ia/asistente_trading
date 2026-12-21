#!/usr/bin/env node
// Estado de una tarea de la Software Factory (contrato F6 · DF-007). Node puro, sin dependencias.
// Lo usa SOLO el director (skill `fabrica`); los agentes nunca escriben estado.json.
//
//   node scripts/fabrica/estado.mjs iniciar  <id> "<titulo>" <rama>
//   node scripts/fabrica/estado.mjs avanzar  <id> <etapa> <resultado>   (cierra la etapa ACTUAL y pasa a la siguiente)
//   node scripts/fabrica/estado.mjs vuelta   <id>                       (aprobador pidió otra vuelta: vuelve a construccion)
// «vueltas» = número de la vuelta de construcción en curso: 0 antes de construir, 1 la primera
// (al cerrar «pruebas»), 2 y 3 las que pide el aprobador. No hay 4.ª: se bloquea.
//   node scripts/fabrica/estado.mjs bloquear <id> "<motivo>"
//   node scripts/fabrica/estado.mjs ver      <id> [--json]
//   node scripts/fabrica/estado.mjs pedido   <id>                       (el texto exacto para lanzar un agente, con la vuelta del estado)
//   node scripts/fabrica/estado.mjs validar  <id>                       (revisa los informes de la etapa actual, sin cambiar nada)
//   node scripts/fabrica/estado.mjs esperar  <id> "<motivo>"            (frenos, DF-020: sin cupo o archivos reservados)
//   node scripts/fabrica/estado.mjs reanudar <id>                       (se liberó lo que esperaba: sigue en la misma etapa)
//   node scripts/fabrica/estado.mjs retomar  <id>                       (reanudador, DF-021: la retoma tras un corte; máx. 2 seguidas)
//   node scripts/fabrica/estado.mjs desbloquear <id> "<qué se arregló>" [--desde <k>]
//                                                                        (DF-108: arreglada la causa, sigue donde quedó sin rehacer
//                                                                        lo hecho; en una tanda, desde el bloque que se bloqueó)
//   node scripts/fabrica/estado.mjs reabrir  <id> <k> "<qué se arregló>" (FA-187: tanda en integración; rehace desde el bloque k)
//   node scripts/fabrica/estado.mjs reparar  <id> <k> "<cómo>"          (FA-187: anota cómo se resolvió un bloque PARCIAL sin rehacerlo)
//   node scripts/fabrica/estado.mjs reparaciones <id>                    (FA-187: lo que falta reparar antes de la tanda siguiente)
//   node scripts/fabrica/estado.mjs respuestas <id>                     (DF-047: ¿el issue cambió desde la spec? RESPEC = rehacer las specs)
//   node scripts/fabrica/estado.mjs mezcla   <id> "<archivos>"          (§5.0: conflicto con la integración → una vuelta más de
//                                                                        construcción; desde auditoria o pr; con el tope, «tope» y nada cambia)
// Modo tanda (T1 · T2 · T4 · DF-041): un pedido grande en un PR, fase «solo specs» y construcción por bloques.
//   node scripts/fabrica/estado.mjs iniciar  <id> "<titulo>" <rama> --tanda
//   node scripts/fabrica/estado.mjs tanda    <id> construir             (cierra la fase specs: empieza el primer bloque)
//   node scripts/fabrica/estado.mjs tanda    <id> bloquear "<motivo>"   (el bloque actual queda PARCIAL y la tanda sigue; uno base la detiene)
//   node scripts/fabrica/estado.mjs tanda    <id> candado               (tests de los bloques cerrados: no se tocan más)
//   node scripts/fabrica/estado.mjs tanda    <id> resumen               (reescribe tanda.md; cada paso de la tanda ya lo hace)
// Opciones: --raiz <dir> (por defecto, el directorio actual = raíz del repo).
// Salida: texto legible; código 0 = bien, 1 = rechazado por el estado, 2 = uso incorrecto.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { criteriosCiegos } from '../../.claude/hooks/ceguera.mjs'
import { leerMarca, textoPerdido } from '../../.claude/hooks/lease-marca.mjs'
import { alcanceDeTarea, leerTabla } from './alcance.mjs'
import { declaraBloqueo, lineaBloqueo } from './bloqueo.mjs'
import { configFactory } from './config.mjs'
import { crearGit, MOTIVO_RELEVO } from './frenos.mjs'
import { requisitosDeLlave } from './llave.mjs'
import { elegirGit } from './riesgo.mjs'

// Lo propio del proyecto (ramas, topes) sale de factory.config.json (AA11 · DF-031).
const CFG = configFactory()
const escaparRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const ETAPAS = ['recepcion', 'spec', 'pruebas', 'construccion', 'gate', 'revision',
  'aprobacion', 'riesgo', 'auditoria', 'pr', 'cerrada', 'bloqueada']
const FLUJO = ETAPAS.slice(0, ETAPAS.indexOf('bloqueada')) // orden lineal, sin «bloqueada»
export const MAX_VUELTAS = CFG.frenos.max_vueltas
export const REVISORES = ['seguridad', 'codigo', 'ux', 'ui']
const TOLERANCIA_MS = 1000 // un informe vale si se escribió después de empezar la etapa (menos 1 s)

export class ErrorEstado extends Error {}
class ErrorUso extends Error {}
const falla = (msg) => { throw new ErrorEstado(msg) }

const RE_ID = /^[a-z0-9][a-z0-9-]{0,59}$/
// Rama de tarea: <prefijo de tarea>/… (el primero es el de la factory; los demás, de las sesiones en la nube).
const [PREFIJO_TAREA, ...OTROS_PREFIJOS] = CFG.repo.prefijos_tarea
const RE_RAMA = new RegExp(`^(${CFG.repo.prefijos_tarea.map(escaparRe).join('|')})\\/[A-Za-z0-9._/-]+$`)
const PROTEGIDAS = new Set(CFG.repo.ramas_protegidas)
// Un informe se declara bloqueado con una línea que EMPIEZA con «BLOQUEADO» o «Estado: BLOQUEADO» (mayúsculas); la
// continuación de una viñeta no cuenta y «Estado: LISTA» manda sobre la prosa (#651): declaraBloqueo, en bloqueo.mjs.

const ahora = () => new Date().toISOString()
/**
 * Id de la sesión de la nube que hace el paso (AM5): así cada línea del historial dice qué sesión la
 * escribió y una tarea retomada muestra sus dos sesiones. Fuera de la nube no hay id y no se anota.
 * El motor de respaldo en GitHub Actions (DF-060) no tiene ese id: pone FABRICA_SESION=gha_<run>_<intento>.
 */
export function sesionActual(env = process.env) {
  for (const v of [env.CLAUDE_CODE_REMOTE_SESSION_ID, env.FABRICA_SESION]) {
    const s = String(v ?? '').trim()
    if (/^[A-Za-z0-9_-]{1,100}$/.test(s)) return s
  }
  return null
}
/** Motor que escribe el paso (DF-060): «respaldo» solo con FABRICA_MOTOR=respaldo; sin el campo = la principal. */
export const motorActual = (env = process.env) => (env.FABRICA_MOTOR === 'respaldo' ? 'respaldo' : 'principal')
export function marca(fecha = ahora(), env = process.env) {
  const s = sesionActual(env)
  return { fecha, ...(s ? { sesion: s } : {}), ...(motorActual(env) === 'respaldo' ? { motor: 'respaldo' } : {}) }
}
// El constructor escribe su informe-esqueleto con esta línea ANTES de tocar código (AM5) y la cambia al terminar.
const RE_EN_CURSO = /^\s*(?:\*\*)?[Ee]stado:\s*(?:\*\*)?\s*EN CURSO\b/m
export const carpetaTarea = (raiz, id) => path.join(raiz, '.fabrica', 'tareas', id)
const rutaEstado = (raiz, id) => path.join(carpetaTarea(raiz, id), 'estado.json')

function validarId(id) {
  if (!id || !RE_ID.test(id)) falla(`id inválido «${id ?? ''}»: usa el número del issue o un slug corto (minúsculas, dígitos y guiones)`)
}

export function leer(raiz, id) {
  validarId(id)
  const r = rutaEstado(raiz, id)
  if (!fs.existsSync(r)) falla(`no existe la tarea «${id}» (falta .fabrica/tareas/${id}/estado.json): usa «iniciar»`)
  let e
  try { e = JSON.parse(fs.readFileSync(r, 'utf8').replace(/^﻿/, '')) } catch (err) { falla(`estado.json ilegible: ${err.message}`) }
  if (!ETAPAS.includes(e.etapa)) falla(`estado.json trae una etapa desconocida «${e.etapa}»`)
  return e
}

// Escritura atómica: archivo temporal en la misma carpeta + rename (nunca queda un estado.json a medias).
function escribir(raiz, id, e) {
  // DF-109: una sesión que perdió el lease de la tarea (otra la tomó) no escribe su estado, ni siquiera el motivo.
  const lease = leerMarca(raiz, id)
  if (lease?.perdido) falla(textoPerdido(id, lease.motivo))
  if (e.tanda) anotarCommits(raiz, e)
  const r = rutaEstado(raiz, id)
  const tmp = `${r}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(e, null, 2) + '\n', 'utf8')
  try { fs.renameSync(tmp, r) } catch (err) { fs.rmSync(tmp, { force: true }); throw err }
  // tanda.md es derivado: el resumen que lee el responsable (y el cuerpo del PR borrador) siempre al día.
  if (e.tanda) fs.writeFileSync(path.join(carpetaTarea(raiz, id), ARCHIVO_RESUMEN), resumenTanda(raiz, e), 'utf8')
}

export function iniciar(raiz, id, titulo, rama, { tanda = false } = {}) {
  validarId(id)
  if (!titulo || !String(titulo).trim()) falla('falta el título de la tarea')
  const otras = OTROS_PREFIJOS.map((p) => `${p}/*`).join(', ')
  if (!rama || !RE_RAMA.test(rama)) falla(`rama inválida «${rama ?? ''}»: debe ser ${PREFIJO_TAREA}/<id>-<slug>${otras ? ` (o ${otras} de la sesión en la nube)` : ''}`)
  if (PROTEGIDAS.has(rama.split('/').pop().toLowerCase())) falla(`rama inválida «${rama}»: no puede terminar en una rama protegida`)
  if (rama.startsWith(`${PREFIJO_TAREA}/`) && !rama.startsWith(`${PREFIJO_TAREA}/${id}-`)) falla(`rama inválida «${rama}»: debe empezar con ${PREFIJO_TAREA}/${id}-`)
  const dir = carpetaTarea(raiz, id)
  if (fs.existsSync(rutaEstado(raiz, id))) falla(`la tarea «${id}» ya existe: usa «ver ${id}»`)
  fs.mkdirSync(path.join(dir, 'aprendizajes'), { recursive: true })
  const e = {
    id, titulo: String(titulo).trim(), rama, etapa: 'recepcion', vueltas: 0, riesgo: null, bloqueo: null, espera: null,
    historial: [{ etapa: 'recepcion', resultado: tanda ? 'iniciada (tanda)' : 'iniciada', ...marca() }],
  }
  // Sin «tanda», la tarea es la de siempre (la clave ni existe). Contrato de la tanda: DF-041.
  if (tanda) e.tanda = { fase: 'specs', rfs: [], bloque_actual: 1, bloques: [] }
  escribir(raiz, id, e)
  return e
}

// ── revisión de los informes que debe dejar cada etapa ───────────────────────
/**
 * ¿El archivo está commiteado y sin cambios respecto de HEAD? true = sí (informe viejo) · false = nuevo
 * o modificado · null = no se sabe (la carpeta no es un repo git o no hay git): entonces vale solo la hora.
 * Desde DF-020 el director commitea y sube tras CADA etapa, y una sesión que reanuda trae la rama con
 * un clon nuevo: ahí todos los archivos tienen la hora del clon, así que la hora sola no distingue un
 * informe de esta pasada de uno de la anterior. Lo que sí lo distingue es que el nuevo no está commiteado.
 */
export function igualAlCommit(raiz, ruta, git = elegirGit()) {
  const correr = (args) => spawnSync(git, args, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const st = correr(['status', '--porcelain', '--', ruta])
  if (st.error || st.status !== 0) return null
  if (st.stdout.trim()) return false
  const ls = correr(['ls-files', '--error-unmatch', '--', ruta])
  if (ls.error) return null
  return ls.status === 0
}

function inicioEtapa(e) {
  const ult = e.historial[e.historial.length - 1]
  return ult ? Date.parse(ult.fecha) - TOLERANCIA_MS : 0
}

/**
 * #1129: un revisor que aprueba sin hallazgos en dos vueltas escribe el mismo JSON byte a byte, así que «sin cambios
 * frente al commit» no prueba que su informe sea viejo. Lo que prueba que corrió en ESTA vuelta es su captura
 * `aprendizajes/05-revisor-<x>[-bloque<k>]-vuelta<K>[-sufijo].json`: escrita en esta etapa y todavía sin commitear (o
 * distinta del commit). Un checkout solo cambia la hora: su captura llega commiteada y no cuenta.
 */
function capturaDeLaVuelta(raiz, e, revisor, desde) {
  const dir = path.join(carpetaTarea(raiz, e.id), 'aprendizajes')
  if (!fs.existsSync(dir)) return false
  const base = prefijoCaptura(e, revisor)
  return fs.readdirSync(dir).some((f) => {
    if (f !== `${base}.json` && !(f.startsWith(`${base}-`) && f.endsWith('.json'))) return false
    const r = path.join(dir, f)
    if (fs.statSync(r).mtimeMs < desde || igualAlCommit(raiz, r) === true) return false
    try { return JSON.parse(fs.readFileSync(r, 'utf8').replace(/^﻿/, ''))?.agente === `revisor-${revisor}` } catch { return false }
  })
}
const prefijoCaptura = (e, revisor) =>
  `05-revisor-${revisor}${e.tanda ? `-bloque${e.tanda.bloque_actual}` : ''}-vuelta${e.vueltas}`

/**
 * Carril de la tarea (AM7 · DF-023): lo calcula alcance.mjs con la spec y lo que la rama ya cambió,
 * nunca lo declara el director. Sin git (pruebas en carpetas temporales) vale solo la spec.
 */
function carril(raiz, id) {
  let git = null
  try { git = crearGit(elegirGit(), raiz) } catch { /* sin git: solo la spec */ }
  return alcanceDeTarea(raiz, id, { git })
}

/** Devuelve la lista de problemas de los informes de `etapa` (vacía = todo bien). */
export function revisarInformes(raiz, e, etapa, resultado) {
  const dir = carpetaTarea(raiz, e.id)
  const desde = inicioEtapa(e)
  const p = []
  // `revisor`: solo en los 05-rev-*.json; un informe idéntico al commiteado vale con la captura nueva de la vuelta (#1129).
  const archivo = (nombre, { fresco = true, revisor = null } = {}) => {
    const r = path.join(dir, nombre)
    if (!fs.existsSync(r)) { p.push(`falta ${nombre}`); return null }
    const st = fs.statSync(r)
    if (st.size === 0) { p.push(`${nombre} está vacío`); return null }
    if (fresco && (st.mtimeMs < desde || (igualAlCommit(raiz, r) === true && !(revisor && capturaDeLaVuelta(raiz, e, revisor, desde))))) {
      const pista = revisor ? ` (si lo reescribió igual, falta su captura nueva aprendizajes/${prefijoCaptura(e, revisor)}.json)` : ''
      p.push(`${nombre} es de una pasada anterior: el agente no lo actualizó en esta etapa${pista}`); return null
    }
    return fs.readFileSync(r, 'utf8').replace(/^﻿/, '')
  }
  const md = (nombre) => {
    const t = archivo(nombre)
    if (t !== null && declaraBloqueo(t)) p.push(`${nombre} declara BLOQUEADO: usa «bloquear» con su motivo`)
    return t
  }
  const json = (nombre, opts) => {
    const t = archivo(nombre, opts)
    if (t === null) return null
    try { return JSON.parse(t) } catch (err) { p.push(`${nombre} no es JSON válido (${err.message})`); return null }
  }
  // #408 · FA-137: un criterio que el auditor ciego no podrá correr se corrige ahora, no en la etapa 8.
  const ciegos = (nombre, t) => criteriosCiegos(t, raiz).map((h) => `${nombre} · ${h} (FA-137: reescribe ese criterio)`)
  const esperado = (valor, permitidos, que) => {
    if (resultado !== undefined && resultado !== valor) p.push(`el resultado «${resultado}» no calza con ${que} «${valor}»`)
    if (!permitidos.includes(valor)) p.push(`${que} «${valor}» no es uno de: ${permitidos.join(', ')}`)
  }

  switch (etapa) {
    case 'recepcion': {
      const t = md('00-recepcion.md'); archivo('contexto.md')
      // DF-036 · fabrica#5: si el pedido trajo adjuntos (su índice adjuntos/INDICE.md), la recepción no se cierra sin
      // su resumen 00-adjuntos.md (una vez se dio por buena sin él y hubo que relanzarla a mano).
      if (fs.existsSync(path.join(dir, 'adjuntos', 'INDICE.md'))) {
        if (!fs.existsSync(path.join(dir, '00-adjuntos.md'))) {
          p.push('falta 00-adjuntos.md: el pedido trae adjuntos (adjuntos/INDICE.md) y la recepción deja su resumen (DF-036)')
        } else archivo('00-adjuntos.md')
      }
      if (e.tanda && t !== null) {
        const { bloques, problemas } = leerBloques(t)
        const todos = problemas.length ? problemas : requisitosDeTanda(bloques, idsDeTanda(raiz, e.id))
        p.push(...todos.map((x) => `00-recepcion.md · «Bloques de la tanda»: ${x}`))
      }
      break
    }
    case 'spec': {
      if (e.tanda) {
        // Fase «solo specs» (T1): una spec por RF. Una spec BLOQUEADA no frena la fase: es una duda para el responsable.
        for (const rf of e.tanda.rfs) {
          const t = archivo(specDeRf(rf))
          if (t !== null && !declaraBloqueo(t) && !/\bC1\b/.test(t)) p.push(`${specDeRf(rf)} no trae criterios numerados (C1..Cn) ni declara BLOQUEADO`)
          if (t !== null && !declaraBloqueo(t)) p.push(...ciegos(specDeRf(rf), t))
        }
        break
      }
      const t = md('01-spec.md')
      if (t !== null && !/\bC1\b/.test(t)) p.push('01-spec.md no trae criterios numerados (C1..Cn)')
      if (t !== null) p.push(...ciegos('01-spec.md', t))
      break
    }
    case 'pruebas': {
      if (resultado === 'omitida') {
        const a = carril(raiz, e.id)
        if (!a.omitir_pruebas) p.push(`«pruebas omitida» solo vale en el carril sin-codigo (el de esta tarea es «${a.carril}»: ${a.motivos.join('; ')})`)
        break
      }
      md('02-pruebas.md')
      break
    }
    case 'construccion': {
      const t = md('03-construccion.md')
      if (t !== null && RE_EN_CURSO.test(t)) p.push('03-construccion.md sigue «Estado: EN CURSO»: el constructor no terminó (mira git status antes de relanzarlo)')
      break
    }
    case 'gate': {
      const g = json('04-gate.json')
      if (!g) break
      if (typeof g.ok !== 'boolean') p.push('04-gate.json: «ok» debe ser true o false')
      if (!Array.isArray(g.pasos) || g.pasos.some((x) => typeof x?.nombre !== 'string' || typeof x?.ok !== 'boolean'))
        p.push('04-gate.json: «pasos» debe ser una lista de { nombre, ok, resumen }')
      if (typeof g.ok === 'boolean') esperado(g.ok ? 'verde' : 'rojo', ['verde', 'rojo'], 'el gate')
      if (Array.isArray(g.pasos)) {
        // El gate liviano solo vale en el carril sin-codigo: con código, todos los pasos del CI.
        const a = carril(raiz, e.id)
        const corridos = new Set(g.pasos.map((x) => x?.nombre))
        const faltan = a.pasos.filter((x) => !corridos.has(x))
        if (faltan.length) p.push(`04-gate.json: en el carril «${a.carril}» faltan los pasos ${faltan.join(', ')}`)
      }
      break
    }
    case 'revision': {
      if (resultado === 'omitida') {
        const g = json('04-gate.json', { fresco: false })
        if (g && g.ok !== false) p.push('«omitida» solo vale con el gate en rojo (04-gate.json ok=false)')
        break
      }
      // Solo los revisores del carril (seguridad y código siempre); los demás, si dejaron informe, no cuentan.
      for (const r of carril(raiz, e.id).revisores) {
        const v = json(`05-rev-${r}.json`, { revisor: r })
        if (!v) continue
        if (!['aprobado', 'cambios', 'bloqueante'].includes(v.veredicto)) p.push(`05-rev-${r}.json: veredicto «${v.veredicto}» inválido`)
        if (!Array.isArray(v.hallazgos) || v.hallazgos.some((h) => !['alta', 'media', 'baja'].includes(h?.severidad)))
          p.push(`05-rev-${r}.json: «hallazgos» debe ser una lista con severidad alta|media|baja`)
      }
      break
    }
    case 'aprobacion': {
      const a = json('06-aprobacion.json')
      if (!a) break
      if (!Number.isInteger(a.vuelta) || a.vuelta < 0) p.push('06-aprobacion.json: «vuelta» debe ser un entero')
      if (!Array.isArray(a.pendientes)) p.push('06-aprobacion.json: «pendientes» debe ser una lista')
      if (a.decision === 'otra_vuelta' && resultado !== undefined) p.push('el aprobador pidió otra vuelta: usa «vuelta»')
      else if (a.decision === 'bloqueado' && resultado !== undefined) p.push('el aprobador bloqueó la tarea: usa «bloquear» con su motivo')
      else esperado(a.decision, ['listo', 'otra_vuelta', 'bloqueado'], 'la decisión')
      break
    }
    case 'riesgo': {
      const r = json('07-riesgo.json')
      if (!r) break
      esperado(r.nivel, ['bajo', 'medio', 'alto'], 'el nivel')
      if (typeof r.auto_merge !== 'boolean' || r.auto_merge !== (r.nivel !== 'alto')) p.push('07-riesgo.json: «auto_merge» debe ser true con nivel bajo o medio y false con alto (DF-057)')
      if (!Array.isArray(r.motivos)) p.push('07-riesgo.json: «motivos» debe ser una lista')
      break
    }
    case 'auditoria': {
      const t = archivo('08-auditoria.md')
      if (t === null) break
      const m = /^VEREDICTO: (PASA|FALLA)\s*$/.exec(t.split(/\r?\n/)[0])
      if (!m) p.push('08-auditoria.md: la primera línea debe ser «VEREDICTO: PASA» o «VEREDICTO: FALLA»')
      else esperado(m[1], ['PASA', 'FALLA'], 'el veredicto')
      break
    }
    case 'pr': break // el resultado es la URL o el número del PR
    default: p.push(`la etapa «${etapa}» no tiene informes que revisar`)
  }
  return p
}

const noEnEspera = (e) => {
  if (e.espera) falla(`la tarea «${e.id}» está en espera (${e.espera.motivo}): usa «reanudar» cuando se libere`)
}

export function avanzar(raiz, id, etapa, resultado) {
  const e = leer(raiz, id)
  if (e.etapa === 'bloqueada') falla(`la tarea «${id}» está bloqueada (${e.bloqueo?.motivo ?? 'sin motivo'}): no avanza`)
  if (e.etapa === 'cerrada') falla(`la tarea «${id}» ya está cerrada`)
  noEnEspera(e)
  if (!FLUJO.includes(etapa) || etapa === 'cerrada') falla(`etapa inválida «${etapa}»: las que se cierran son ${FLUJO.slice(0, -1).join(', ')}`)
  if (etapa !== e.etapa) falla(`fuera de orden: la etapa actual es «${e.etapa}» y no se puede cerrar «${etapa}» (no se saltan etapas)`)
  if (!resultado || !String(resultado).trim()) falla('falta el resultado de la etapa')
  if (e.tanda?.fase === 'specs' && !['recepcion', 'spec'].includes(etapa))
    falla(`la tanda «${id}» está detenida en la fase specs: la construcción empieza con «tanda ${id} construir» cuando el responsable responde las dudas`)
  const problemas = revisarInformes(raiz, e, etapa, String(resultado).trim())
  if (problemas.length) falla(`no se puede cerrar «${etapa}»:\n  - ${problemas.join('\n  - ')}`)
  // Con qué versión del pedido se escribió la spec (DF-047): si después el responsable responde en el issue,
  // «respuestas» lo nota y la spec se rehace antes de construir.
  if (etapa === 'spec') e.issue_huella = huellaDe(raiz, id)
  if (etapa === 'riesgo') e.riesgo = String(resultado).trim()
  if (etapa === 'pruebas') e.vueltas = 1 // empieza la vuelta 1 de construcción (también con «pruebas omitida»)
  if (etapa === 'construccion') delete e.conflicto_dev // la vuelta por el conflicto con la integración ya construyó
  e.historial.push({ etapa, resultado: String(resultado).trim(), ...marca() })
  e.etapa = FLUJO[FLUJO.indexOf(etapa) + 1]
  if (e.tanda) avanzarTanda(raiz, e, etapa)
  escribir(raiz, id, e)
  return e
}

export function vuelta(raiz, id) {
  const e = leer(raiz, id)
  if (e.etapa !== 'aprobacion') falla(`«vuelta» solo se usa en la etapa aprobacion (la actual es «${e.etapa}»)`)
  noEnEspera(e)
  if (e.vueltas >= MAX_VUELTAS) {
    if (e.tanda?.fase === 'construccion') {
      const b = bloqueActual(e)
      falla(`tope de ${MAX_VUELTAS} vueltas de construcción alcanzado en el bloque ${b.k}/${e.tanda.bloques.length}: usa «tanda ${id} bloquear» (la ${MAX_VUELTAS + 1}.ª no existe)`)
    }
    falla(`tope de ${MAX_VUELTAS} vueltas de construcción alcanzado: usa «bloquear» (la ${MAX_VUELTAS + 1}.ª no existe)`)
  }
  const p = revisarInformes(raiz, e, 'aprobacion')
  let a = null
  try { a = JSON.parse(fs.readFileSync(path.join(carpetaTarea(raiz, id), '06-aprobacion.json'), 'utf8').replace(/^﻿/, '')) } catch { /* ya reportado */ }
  if (!p.length && a?.decision !== 'otra_vuelta') p.push(`06-aprobacion.json dice «${a?.decision}», no «otra_vuelta»`)
  if (p.length) falla(`no se puede dar otra vuelta:\n  - ${p.join('\n  - ')}`)
  e.vueltas += 1
  e.historial.push({ etapa: 'aprobacion', resultado: `otra_vuelta ${e.vueltas}`, ...marca() })
  e.etapa = 'construccion'
  if (e.tanda?.fase === 'construccion') Object.assign(bloqueActual(e), { etapa: 'construccion', vueltas: e.vueltas })
  escribir(raiz, id, e)
  return e
}

export function bloquear(raiz, id, motivo) {
  const e = leer(raiz, id)
  if (!motivo || !String(motivo).trim()) falla('falta el motivo del bloqueo (nunca se bloquea sin causa)')
  if (e.etapa === 'bloqueada') falla(`la tarea «${id}» ya está bloqueada: ${e.bloqueo?.motivo ?? ''}`)
  if (e.etapa === 'cerrada') falla(`la tarea «${id}» ya está cerrada`)
  const fecha = ahora()
  // En plena construcción de una tanda, el bloque en curso queda «bloqueado» (detuvo la tanda: freno, conflicto, base).
  if (e.tanda?.fase === 'construccion') {
    const b = bloqueActual(e)
    const m = String(motivo).trim()
    // El motivo ya suele traer la etapa («<etapa>: <motivo>», skill fabrica §Bloqueo): no se repite.
    const causa = m.startsWith(`${e.etapa}:`) ? m : `${e.etapa}: ${m}`
    if (!b.resultado) Object.assign(b, { resultado: 'bloqueado', etapa: 'bloqueada', causa, vueltas: e.vueltas })
  }
  e.bloqueo = { etapa: e.etapa, motivo: String(motivo).trim(), fecha }
  e.historial.push({ etapa: e.etapa, resultado: `BLOQUEADO: ${e.bloqueo.motivo}`, ...marca(fecha) })
  e.etapa = 'bloqueada'
  e.espera = null
  escribir(raiz, id, e)
  return e
}

/**
 * Frenos (DF-020): la tarea no puede seguir AHORA (sin cupo de PR o archivos reservados por otra), pero
 * no está bloqueada. Queda en la misma etapa con `espera`; el reanudador la retoma con «reanudar».
 * Repetirlo actualiza el motivo y conserva desde cuándo espera; con el mismo motivo no escribe nada
 * (`sinCambios: true`, DF-063): el reanudador lo corre en cada vuelta y así el motivo nunca queda viejo.
 */
export function esperar(raiz, id, motivo) {
  const e = leer(raiz, id)
  if (!motivo || !String(motivo).trim()) falla('falta el motivo de la espera')
  if (e.etapa === 'bloqueada') falla(`la tarea «${id}» está bloqueada: no espera`)
  if (e.etapa === 'cerrada') falla(`la tarea «${id}» ya está cerrada`)
  if (e.espera?.motivo === String(motivo).trim()) return { ...e, sinCambios: true }
  const fecha = ahora()
  e.espera = { motivo: String(motivo).trim(), desde: e.espera?.desde ?? fecha, ultima: fecha }
  e.historial.push({ etapa: e.etapa, resultado: `en espera: ${e.espera.motivo}`, ...marca(fecha) })
  escribir(raiz, id, e)
  return e
}

/**
 * DF-109: los relevos que dejó un corte que puede repetirse por culpa de la tarea (el lease venció sin señal, o la
 * sesión terminó sin cerrar) cuentan como retoma al reanudarlos: dos seguidos sin avance la bloquean, igual que
 * `retomar`. Los demás relevos (límite de uso, error de la API, cambio de cuenta o de motor, tope de bloques) no.
 */
export const CORTES_QUE_CUENTAN = ['corte: sin señal', 'corte: la sesión terminó sin cerrar']
export const relevoCuenta = (motivo) => typeof motivo === 'string' && motivo.startsWith(MOTIVO_RELEVO) && CORTES_QUE_CUENTAN.some((c) => motivo.includes(c))

/** Retomas seguidas sin avance en la etapa actual (las esperas y reanudaciones no cortan la cuenta). */
function retomasSeguidas(e) {
  let seguidas = 0
  for (let i = e.historial.length - 1; i >= 0; i--) {
    const h = e.historial[i]
    if (h.etapa !== e.etapa) break
    if (h.resultado === 'retomada') seguidas++
    else if (!h.resultado.startsWith('en espera') && h.resultado !== 'reanudada') break
  }
  return seguidas
}

export function reanudar(raiz, id) {
  const e = leer(raiz, id)
  if (!e.espera) falla(`la tarea «${id}» no está en espera`)
  const cuenta = relevoCuenta(e.espera.motivo)
  if (cuenta) {
    const seguidas = retomasSeguidas(e)
    if (seguidas >= MAX_RETOMAS)
      falla(`la tarea «${id}» ya se retomó ${seguidas} veces en «${e.etapa}» sin avanzar: usa «bloquear» con «${MAX_RETOMAS} reanudaciones sin avance en ${e.etapa}»`)
  }
  e.espera = null
  e.historial.push({ etapa: e.etapa, resultado: cuenta ? 'retomada' : 'reanudada', ...marca() })
  escribir(raiz, id, e)
  return e
}

/**
 * Conflicto con la rama de integración antes del PR (§5.0 de la skill, tras `mezcla.mjs` en CONFLICTO): la tarea
 * vuelve a construcción con una vuelta más para resolverlo (probador-rojo y constructor), en vez de bloquearse.
 * Solo desde «auditoria» o «pr». Con las vueltas al tope responde «tope» sin cambiar nada (el director bloquea).
 * Una tanda no vuelve: un conflicto la bloquea entera (§Tanda). «conflicto_dev» lo limpia el próximo avance de construcción.
 */
export function mezcla(raiz, id, archivos) {
  const e = leer(raiz, id)
  if (e.etapa === 'bloqueada') falla(`la tarea «${id}» está bloqueada (${e.bloqueo?.motivo ?? 'sin motivo'})`)
  if (e.etapa === 'cerrada') falla(`la tarea «${id}» ya está cerrada`)
  noEnEspera(e)
  if (!['auditoria', 'pr'].includes(e.etapa)) falla(`«mezcla» solo vale en la etapa auditoria o pr (la actual es «${e.etapa}»)`)
  if (e.tanda) falla(`la tanda «${id}» no vuelve a construir por un conflicto con ${CFG.repo.rama_integracion}: usa «bloquear» (vale para toda la tanda)`)
  const lista = [...new Set(String(archivos ?? '').split(/[,\s]+/).map((x) => x.trim()).filter(Boolean))]
  if (!lista.length) falla('faltan los archivos en conflicto (los que nombró mezcla.mjs)')
  if (e.vueltas >= MAX_VUELTAS)
    falla(`tope de ${MAX_VUELTAS} vueltas de construcción alcanzado: no queda vuelta para el conflicto con ${CFG.repo.rama_integracion} (usa «bloquear»)`)
  e.vueltas += 1
  e.conflicto_dev = lista
  e.historial.push({ etapa: 'pr', resultado: `conflicto con ${CFG.repo.rama_integracion}: ${lista.join(', ')} · vuelta ${e.vueltas}`, ...marca() })
  e.etapa = 'construccion'
  escribir(raiz, id, e)
  return e
}

export const MAX_RETOMAS = CFG.frenos.max_retomas

/** Tope de desbloqueos de una misma tarea: más que eso, algo la rompe cada vez y la decide el responsable. */
export const MAX_DESBLOQUEOS = 3
const ETAPAS_DE_VUELTA = ['construccion', 'gate', 'revision', 'aprobacion']

/**
 * DF-108 (pedido del responsable, 22-nov-2026): una tarea bloqueada no se tira ni se rehace desde cero. Una sesión
 * arregla la causa en la integración y, en la rama de la tarea, la desbloquea:
 * - tanda en construcción: los bloques ya «listo» quedan como están; se reabren los demás desde `desde` (por defecto,
 *   el primero sin terminar), salvo los PARCIAL por una spec BLOQUEADA (sin spec no hay qué construir), y sigue el
 *   primero de ellos desde sus pruebas;
 * - si no: vuelve a la etapa donde se bloqueó; si era del ciclo construcción → aprobación, a construcción con la vuelta 1
 *   (el tope de vueltas cuenta de nuevo: la causa ya se arregló).
 * Queda «en relevo» para que el reanudador la retome en su próxima corrida, sin el candado de horas.
 */
export function desbloquear(raiz, id, arreglo, { desde = null } = {}) {
  const e = leer(raiz, id)
  if (e.etapa !== 'bloqueada') falla(`la tarea «${id}» no está bloqueada (etapa «${e.etapa}»): no hay qué desbloquear`)
  const que = String(arreglo ?? '').trim().replace(/\s+/g, ' ')
  if (!que) falla('falta qué se arregló (nunca se desbloquea sin decir la causa que se resolvió)')
  const previos = Array.isArray(e.desbloqueos) ? e.desbloqueos.length : 0
  if (previos >= MAX_DESBLOQUEOS)
    falla(`la tarea «${id}» ya se desbloqueó ${previos} veces: algo la rompe cada vez y la decide el responsable`)
  const bloqueo = e.bloqueo ?? { etapa: null, motivo: 'sin motivo', fecha: null }
  const fecha = ahora()
  let donde
  const t = e.tanda
  if (t && t.fase === 'construccion') {
    // Por defecto, desde el bloque que se bloqueó (o el primero sin empezar): un PARCIAL anterior ya cerró con su
    // causa y se repara por FA-187 (`reabrir` o `reparar`); para rehacerlo aquí, `--desde <k>`.
    const sinEmpezar = t.bloques.filter((b) => b.resultado === 'bloqueado' || b.resultado === null)
    const k0 = desde === null || desde === undefined ? (sinEmpezar.length ? Math.min(...sinEmpezar.map((b) => b.k)) : null) : desde
    if (k0 === null) falla(`la tanda «${id}» no tiene un bloque bloqueado ni sin empezar: di desde cuál con «--desde <k>»`)
    const reabiertos = reabrirBloques(raiz, e, k0, `desbloqueada: ${que}`, fecha)
    e.bloqueo = null
    donde = `bloque ${t.bloque_actual}/${nDe(e)}`
    if (!reabiertos.length) falla(`la tanda «${id}» no tiene bloques sin terminar desde el ${k0} que reabrir`)
  } else {
    const etapa = ETAPAS_DE_VUELTA.includes(bloqueo.etapa) ? 'construccion' : FLUJO.includes(bloqueo.etapa) ? bloqueo.etapa : null
    if (!etapa) falla(`no sé en qué etapa se bloqueó la tarea «${id}» (bloqueo.etapa = «${bloqueo.etapa}»)`)
    if (etapa === 'construccion') e.vueltas = 1
    e.etapa = etapa
    e.bloqueo = null
    if (t?.fase === 'construccion') Object.assign(bloqueActual(e), { etapa, vueltas: e.vueltas })
    e.historial.push({ etapa, resultado: `desbloqueada: ${que}`, ...marca(fecha) })
    donde = `etapa ${etapa}`
  }
  e.desbloqueos = [...(Array.isArray(e.desbloqueos) ? e.desbloqueos : []), { fecha, arreglo: que, bloqueo }]
  e.espera = { motivo: `${MOTIVO_RELEVO} · desbloqueada: ${que}`, desde: fecha, ultima: fecha }
  escribir(raiz, id, e)
  return { e, donde }
}

/**
 * Reabre los bloques sin terminar (no «listo») desde el `k0` de la tanda —salvo los PARCIAL por una spec BLOQUEADA:
 * sin spec no hay qué construir— y empieza el primero de ellos desde sus pruebas. Los listos quedan intactos. Borra la
 * reparación anotada de los que reabre (se van a rehacer). → los bloques reabiertos.
 */
function reabrirBloques(raiz, e, k0, motivo, fecha) {
  const t = e.tanda
  const k = Number(k0)
  if (!Number.isInteger(k) || !t.bloques.some((b) => b.k === k)) falla(`la tanda «${e.id}» no tiene el bloque «${k0}»`)
  const sinSpec = (b) => /^spec:/.test(String(b.causa ?? ''))
  const reabiertos = t.bloques.filter((b) => b.k >= k && b.resultado !== 'listo' && !sinSpec(b))
  if (!reabiertos.length) return []
  for (const b of reabiertos) {
    Object.assign(b, { etapa: 'spec', resultado: null, causa: null, vueltas: 0, commit: null, archivos: [] })
    if (t.reparaciones) delete t.reparaciones[String(b.k)]
  }
  t.fase = 'construccion'
  e.espera = null
  e.historial.push({ etapa: e.etapa, resultado: `${motivo} · se reabren los bloques ${reabiertos.map((b) => b.k).join(', ')}`, ...marca(fecha) })
  siguienteBloque(raiz, e)
  return reabiertos
}

const ETAPAS_DE_INTEGRACION = ['riesgo', 'auditoria', 'pr', 'cerrada']

/**
 * FA-187 · autoreparación: una tanda que ya terminó sus bloques (fase integración, o cerrada con su PR abierto: el
 * estado cierra al abrir el PR) y dejó un bloque PARCIAL cuya causa ya se arregló fuera de la tanda vuelve a construir
 * desde ese bloque, sin rehacer los listos. Solo antes de que su PR entre a la integración (eso no lo sabe el estado: lo
 * comprueba quien la reabre). Cuenta para el mismo tope que `desbloquear` y queda en relevo para el reanudador.
 */
export function reabrir(raiz, id, k, arreglo) {
  const e = leer(raiz, id)
  const t = tandaDe(e, id)
  const que = String(arreglo ?? '').trim().replace(/\s+/g, ' ')
  if (!que) falla('falta qué se arregló (nunca se reabre un bloque sin decir la causa que se resolvió)')
  if (e.etapa === 'bloqueada') falla(`la tanda «${id}» está bloqueada: usa «desbloquear ${id} "<qué se arregló>" --desde ${k}»`)
  if (!['integracion', 'cerrada'].includes(t.fase) || !ETAPAS_DE_INTEGRACION.includes(e.etapa))
    falla(`«reabrir» vale con los bloques terminados (fase integración o cerrada, etapa riesgo, auditoria, pr o cerrada); la tanda «${id}» está en fase «${t.fase}», etapa «${e.etapa}»`)
  const previos = Array.isArray(e.desbloqueos) ? e.desbloqueos.length : 0
  if (previos >= MAX_DESBLOQUEOS)
    falla(`la tanda «${id}» ya se desbloqueó o reabrió ${previos} veces: algo la rompe cada vez y la decide el responsable`)
  const fecha = ahora()
  const desde = e.etapa
  const reabiertos = reabrirBloques(raiz, e, k, `reabierta: ${que}`, fecha)
  if (!reabiertos.length) falla(`la tanda «${id}» no tiene bloques sin terminar desde el ${k} que reabrir`)
  e.desbloqueos = [...(Array.isArray(e.desbloqueos) ? e.desbloqueos : []), { fecha, arreglo: que, reabierta: { etapa: desde, bloques: reabiertos.map((b) => b.k) } }]
  e.espera = { motivo: `${MOTIVO_RELEVO} · reabierta: ${que}`, desde: fecha, ultima: fecha }
  escribir(raiz, id, e)
  return { e, donde: `bloque ${t.bloque_actual}/${nDe(e)}`, reabiertos: reabiertos.map((b) => b.k) }
}

/** Cómo se resuelve un bloque PARCIAL sin rehacerlo (FA-187). Otra forma = rehacerlo con `reabrir` o `desbloquear`. */
export const FORMAS_DE_REPARAR = Object.freeze([
  ['arreglado:', 'se arregló fuera de la tanda (PR) y sus criterios ya se cumplen'],
  ['decisión #', 'espera una decisión del responsable, con su issue'],
  ['cierre:', 'toca el núcleo: va en la sesión de cierre'],
  ['tanda ', 'pasa a los requisitos de una tanda siguiente («tanda B: …»)'],
])
const RE_REPARAR = /^(arreglado:\s*\S|decisión #\d+|cierre:\s*\S|tanda [A-Z][A-Z0-9]{0,3}:\s*\S)/

export function reparar(raiz, id, k, como) {
  const e = leer(raiz, id)
  const t = tandaDe(e, id)
  const n = Number(k)
  const b = t.bloques.find((x) => x.k === n)
  if (!b) falla(`la tanda «${id}» no tiene el bloque «${k}»`)
  if (!['parcial', 'bloqueado'].includes(b.resultado)) falla(`el bloque ${n} de la tanda «${id}» no quedó PARCIAL ni bloqueado (resultado «${b.resultado}»): no hay qué reparar`)
  const c = String(como ?? '').trim().replace(/\s+/g, ' ')
  if (!RE_REPARAR.test(c))
    falla(`di cómo se resolvió, empezando con una de estas formas: ${FORMAS_DE_REPARAR.map(([f, x]) => `«${f}…» (${x})`).join(' · ')}`)
  const fecha = ahora()
  t.reparaciones = { ...(t.reparaciones ?? {}), [String(n)]: { como: c, fecha } }
  e.historial.push({ etapa: e.etapa, resultado: `reparación del bloque ${n}/${nDe(e)}: ${c}`, ...marca(fecha) })
  escribir(raiz, id, e)
  return e
}

/**
 * FA-187 · lo que la tanda dejó sin resolver: bloques PARCIAL o bloqueados sin reparación anotada. Mientras haya
 * alguno, la tanda siguiente de la llave no se crea (`crear-issues.mjs`). Acepta el estado ya leído (o null).
 */
export function reparacionesPendientes(e) {
  const t = e?.tanda
  if (!t || !Array.isArray(t.bloques)) return []
  const hechas = t.reparaciones ?? {}
  return t.bloques.filter((b) => ['parcial', 'bloqueado'].includes(b.resultado) && !hechas[String(b.k)])
    .map((b) => ({ k: b.k, nombre: b.nombre, causa: b.causa ?? null }))
}

/**
 * El reanudador retoma una tarea cortada (F8 · DF-021). Deja constancia en el historial; si ya la
 * retomó MAX_RETOMAS veces seguidas en la misma etapa sin que avanzara, rechaza: algo la rompe cada vez
 * y la decide el responsable del proyecto (el director la bloquea con ese motivo).
 */
export function retomar(raiz, id) {
  const e = leer(raiz, id)
  if (e.etapa === 'bloqueada') falla(`la tarea «${id}» está bloqueada: no se retoma`)
  if (e.etapa === 'cerrada') falla(`la tarea «${id}» ya está cerrada`)
  const seguidas = retomasSeguidas(e)
  if (seguidas >= MAX_RETOMAS)
    falla(`la tarea «${id}» ya se retomó ${seguidas} veces en «${e.etapa}» sin avanzar: usa «bloquear» con «${MAX_RETOMAS} reanudaciones sin avance en ${e.etapa}»`)
  e.historial.push({ etapa: e.etapa, resultado: 'retomada', ...marca() })
  escribir(raiz, id, e)
  return { e, vez: seguidas + 1 }
}

// ── Respuestas del responsable en el issue (DF-047) ─────────────────────────
// Ensayo T8 (#189, PR #193): el responsable contestó en el issue 3 preguntas «Bloquea: no» al revés del supuesto de
// la spec y la construcción no aplicó ninguna, porque solo se rehacían las specs BLOQUEADAS o con «Bloquea: sí».
// Ahora la spec guarda la huella del pedido con que se escribió; si el issue cambió, se rehacen TODAS antes de construir.
export const ARCHIVO_ISSUE = 'issue.md'
/**
 * Huella del pedido: el cuerpo de issue.md (desde «## Cuerpo»), sin la cabecera que cambia en cada escritura
 * («Recibido», etiquetas). null si no hay issue.md.
 */
export function huellaIssue(texto) {
  if (texto === null || texto === undefined) return null
  const t = String(texto).replace(/^﻿/, '').replace(/\r\n/g, '\n')
  const i = t.search(/^## Cuerpo/m)
  const cuerpo = i >= 0 ? t.slice(i) : t.split('\n').filter((l) => !/^- \*\*(?:Recibido|Etiquetas|Puso la etiqueta)/.test(l)).join('\n')
  return createHash('sha256').update(cuerpo.replace(/[ \t]+$/gm, '').trim()).digest('hex').slice(0, 16)
}
const huellaDe = (raiz, id) => huellaIssue(leerSiExiste(path.join(carpetaTarea(raiz, id), ARCHIVO_ISSUE)))
// INT-1 (el bloque de integración) lee las demás specs: se rehace al final.
const ordenRespec = (rfs) => [...rfs.filter((rf) => !/^INT-/.test(rf)), ...rfs.filter((rf) => /^INT-/.test(rf))]

/**
 * ¿El pedido cambió desde que se escribió la spec? Se corre tras `issue.mjs escribir` (que trae el issue de nuevo):
 *  - tanda detenida tras la fase specs → si cambió (o es de antes de DF-047, sin huella), anota `tanda.respec` y
 *    pide rehacer TODAS las specs; `tanda construir` no deja seguir hasta que estén rehechas;
 *  - tarea suelta con la spec cerrada y sin pruebas (etapa `pruebas`, p. ej. al retomar una espera) → si cambió,
 *    vuelve a la etapa `spec` (se rehace con «avanzar <id> spec ok»);
 *  - tarea suelta que ya empezó a construir → `tarde`: no se mezcla (para cambiar el pedido, el freno de DF-037).
 * → { e, accion: respec | sin-cambios | sin-huella | sin-issue | tarde, rfs }
 */
export function respuestas(raiz, id) {
  const e = leer(raiz, id)
  if (e.etapa === 'bloqueada') falla(`la tarea «${id}» está bloqueada (${e.bloqueo?.motivo ?? 'sin motivo'})`)
  if (e.etapa === 'cerrada') falla(`la tarea «${id}» ya está cerrada`)
  noEnEspera(e)
  const h = huellaDe(raiz, id)
  if (h === null) return { e, accion: 'sin-issue', rfs: [] }
  const conHuella = Object.hasOwn(e, 'issue_huella') && e.issue_huella !== null
  const t = e.tanda
  if (t) {
    if (t.fase !== 'specs' || e.etapa !== 'pruebas')
      falla(`«respuestas» de una tanda vale solo tras la fase specs (fase «${t.fase}», etapa «${e.etapa}»)`)
    if (conHuella && e.issue_huella === h) return { e, accion: 'sin-cambios', rfs: [] }
    const fecha = ahora()
    t.respec = { huella: h, desde: fecha }
    e.historial.push({ etapa: e.etapa, resultado: 'respuestas: el issue cambió desde la fase specs; se rehacen todas las specs', ...marca(fecha) })
    escribir(raiz, id, e)
    return { e, accion: 'respec', rfs: ordenRespec(t.rfs) }
  }
  if (['recepcion', 'spec'].includes(e.etapa)) return { e, accion: 'sin-cambios', rfs: [] } // la spec aún no se cierra: ya lee el issue nuevo
  if (!conHuella) return { e, accion: 'sin-huella', rfs: [] }
  if (e.issue_huella === h) return { e, accion: 'sin-cambios', rfs: [] }
  if (e.etapa !== 'pruebas') return { e, accion: 'tarde', rfs: [] }
  e.etapa = 'spec'
  e.historial.push({ etapa: 'spec', resultado: 'respuestas: el issue cambió; se rehace la spec', ...marca() })
  escribir(raiz, id, e)
  return { e, accion: 'respec', rfs: [] }
}

/** Antes de construir una tanda: si el pedido cambió, todas sus specs deben ser posteriores a «respuestas». */
function revisarRespuestas(raiz, e) {
  const t = e.tanda
  const h = huellaDe(raiz, e.id)
  if (t.respec) {
    if (h !== t.respec.huella) falla(`el issue cambió otra vez después de «respuestas»: corre «respuestas ${e.id}» de nuevo y rehaz todas las specs`)
    const desde = Date.parse(t.respec.desde) - TOLERANCIA_MS
    const viejas = t.rfs.filter((rf) => {
      const r = path.join(carpetaTarea(raiz, e.id), specDeRf(rf))
      if (!fs.existsSync(r)) return false // falta: lo dice specsDeTanda
      return fs.statSync(r).mtimeMs < desde || igualAlCommit(raiz, r) === true
    })
    if (viejas.length)
      falla(`el issue trae respuestas de ${CFG.proyecto.responsable} y estas specs no se rehicieron después: ${viejas.map(specDeRf).join(', ')} (relanza redactor-spec para TODAS las RF)`)
    return h
  }
  if (h !== null && e.issue_huella !== h)
    falla(`el issue cambió desde la fase specs (respuestas de ${CFG.proyecto.responsable}): corre «respuestas ${e.id}», rehaz todas las specs y vuelve a «tanda ${e.id} construir»`)
  return h
}

// ── Modo tanda (T1 · T2 · T4 · DF-041) ──────────────────────────────────────
// Un pedido grande = una tarea, una rama y un PR, con `tanda` en estado.json:
//   fase «specs»        recepción (con la tabla «Bloques de la tanda») + una spec por RF; se detiene;
//   fase «construccion» las etapas 2–6 (pruebas → aprobación) corren por bloque, en orden; la etapa y las vueltas
//                       de arriba son las del bloque en curso; al cerrarse, sus informes 02–06 pasan a bloques/<k>/;
//   fase «integracion»  riesgo, auditoría y PR, una vez para toda la tanda (T6 · T7);
//   fase «cerrada»      el PR quedó abierto.
// Un bloque bloqueado queda PARCIAL con su causa y la tanda sigue; uno base (acceso, navegación) la detiene (DT3).
export const FASES_TANDA = ['specs', 'construccion', 'integracion', 'cerrada']
export const RESULTADOS_BLOQUE = ['listo', 'parcial', 'bloqueado']
export const ARCHIVO_RESUMEN = 'tanda.md'
const BASE_GIT = `origin/${CFG.repo.rama_integracion}`
const RE_REQUISITO = /^[A-Z]{2,4}-[A-Za-z0-9.]+$/
const TITULO_BLOQUES = /^##\s*bloques de la tanda/i
const TITULO_PREGUNTAS = /^##\s*(?:\d+\.?\s*)?preguntas abiertas/i
const TITULO_ARCHIVOS_SPEC = /^##\s*4\b.*archivos/i
// Rutas de tests en un 02-pruebas.md (la misma forma que lee el candado del constructor).
const RE_RUTA_TEST = /(?:[\w@.\-[\]]+\/|\([\w.-]+\)\/)*[\w@.\-[\]]+\.(?:(?:test|spec)\.[cm]?[jt]sx?|check\.mjs)\b/gi
export const specDeRf = (rf) => `01-spec-${rf}.md`
export const carpetaBloque = (raiz, id, k) => path.join(carpetaTarea(raiz, id), 'bloques', String(k))
const leerSiExiste = (r) => { try { return fs.readFileSync(r, 'utf8').replace(/^﻿/, '') } catch { return null } }
const celda = (s) => String(s ?? '—').replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim() || '—'

function tandaDe(e, id = e.id) {
  if (!e.tanda) falla(`la tarea «${id}» no es una tanda (se inicia con «iniciar … --tanda»)`)
  return e.tanda
}
function bloqueActual(e) {
  const b = e.tanda.bloques.find((x) => x.k === e.tanda.bloque_actual)
  if (!b) falla(`la tanda «${e.id}» no tiene el bloque ${e.tanda.bloque_actual}`)
  return b
}
const nDe = (e) => e.tanda.bloques.length

/**
 * Tabla «## Bloques de la tanda» de 00-recepcion.md: `| k | Bloque | RF | Base |`, una fila por bloque, en el orden
 * en que se construyen (por dependencia: lo que sostiene al resto primero). → { bloques, problemas }.
 */
export function leerBloques(texto) {
  const bloques = []
  const problemas = []
  const vistos = new Set()
  let dentro = false
  let hayTabla = false
  for (const l of String(texto ?? '').split(/\r?\n/)) {
    if (/^##\s/.test(l)) { dentro = TITULO_BLOQUES.test(l); if (dentro) hayTabla = true; continue }
    if (!dentro || !l.trim().startsWith('|')) continue
    const c = l.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim())
    if (/^:?-{2,}/.test(c[0]) || /^(k|#|n\.?º?)$/i.test(c[0])) continue
    const k = Number(c[0])
    const nombre = (c[1] ?? '').replace(/[`*]/g, '').trim()
    const rfs = (c[2] ?? '').split(/[,;\s]+/).map((x) => x.replace(/[`*]/g, '')).filter(Boolean)
    const base = (c[3] ?? '').replace(/[`*]/g, '').trim().toLowerCase()
    const fila = `fila «${l.trim().slice(0, 80)}»`
    if (!Number.isInteger(k) || k !== bloques.length + 1) { problemas.push(`${fila}: k debe ser ${bloques.length + 1} (1, 2, 3… en orden)`); continue }
    if (!nombre || nombre.length > 60) problemas.push(`${fila}: falta el nombre del bloque (máx. 60 caracteres)`)
    if (!rfs.length) problemas.push(`${fila}: el bloque no tiene requisitos (RF-xx)`)
    for (const rf of rfs) {
      if (!RE_REQUISITO.test(rf)) problemas.push(`${fila}: «${rf}» no es un requisito (RF-xx)`)
      else if (vistos.has(rf)) problemas.push(`${fila}: ${rf} ya está en otro bloque (cada requisito va en uno solo)`)
      vistos.add(rf)
    }
    if (!['sí', 'si', 'no'].includes(base)) problemas.push(`${fila}: la columna «Base» debe ser «sí» o «no»`)
    bloques.push({ k, nombre, rfs, base: base === 'sí' || base === 'si' })
  }
  if (!hayTabla) problemas.push('falta la sección «## Bloques de la tanda» (k · Bloque · RF · Base)')
  else if (!bloques.length && !problemas.length) problemas.push('la tabla no trae ningún bloque')
  return { bloques, problemas }
}

// ── La tanda trae requisitos de la Spec (DF-049) ───────────────────────────
// Ensayo T8 (#189, 1.er intento): la recepción dejó la tabla solo con INT-1 (las RF sin ID de la Spec se fueron a
// Dudas), el estado lo aceptó y la tanda entera se bloqueó después, en la spec. Ahora se rechaza en la recepción.
const RE_INTEGRACION = /^INT-\d+$/
/** IDs del mapa de la Spec (primera columna «| RF-xx |», también «| RF-10 ⚠ |»); null si el mapa no está (p. ej. una carpeta de prueba). */
export function idsDelMapa(raiz) {
  const t = leerSiExiste(path.join(raiz, CFG.rutas.spec_mapa))
  if (t === null) return null
  return new Set([...t.matchAll(/^\| ([A-Z]{2,4}-[A-Za-z0-9.]+)\b/gm)].map((m) => m[1]))
}
/**
 * IDs que valen para la tanda `id`: los del mapa de la Spec y, si la tarea es de una tanda con llave (DF-107), los del
 * documento de requisitos que nombra la llave, leído de la rama de integración del remoto. Sin llave es `idsDelMapa`.
 * `deLlave` se inyecta en las pruebas.
 */
export function idsDeTanda(raiz, id, { deLlave = requisitosDeLlave } = {}) {
  const mapa = idsDelMapa(raiz)
  let extra = new Set()
  try { extra = deLlave({ raiz, id }) } catch { /* sin llave legible: solo el mapa */ }
  if (!extra.size) return mapa
  return new Set([...(mapa ?? []), ...extra])
}
/**
 * Problemas de los requisitos de una tanda (lista vacía = bien): debe traer al menos uno aparte del bloque de
 * integración (INT-n), y cada uno debe estar en el mapa de la Spec (si el mapa se puede leer).
 */
export function requisitosDeTanda(bloques, ids = null) {
  const rfs = bloques.flatMap((b) => b.rfs)
  const propios = rfs.filter((rf) => !RE_INTEGRACION.test(rf))
  if (!propios.length) {
    return ['la tanda no trae ningún requisito de la Spec, solo el bloque de integración: escribe en el issue los RF-xx o RN-xx ' +
      'de la Spec que pides (una mejora sin RF en la Spec va como tarea suelta, no como tanda)']
  }
  if (!ids) return []
  return propios.filter((rf) => !ids.has(rf)).map((rf) => `«${rf}» no está en el mapa de la Spec (${CFG.rutas.spec_mapa}): ` +
    'una RF que la Spec no tiene no entra a la tabla, va a «Dudas»')
}

/** Estado de cada spec de la fase specs: [{ rf, k, estado: lista|bloqueada|falta|sin criterios, causa, preguntas[] }]. */
export function specsDeTanda(raiz, e) {
  const t = tandaDe(e)
  return t.rfs.map((rf) => {
    const k = t.bloques.find((b) => b.rfs.includes(rf))?.k ?? null
    const texto = leerSiExiste(path.join(carpetaTarea(raiz, e.id), specDeRf(rf)))
    if (texto === null) return { rf, k, estado: 'falta', causa: null, preguntas: [] }
    const preguntas = []
    let dentro = false
    let ultima = null
    for (const l of texto.split(/\r?\n/)) {
      if (/^##\s/.test(l)) { dentro = TITULO_PREGUNTAS.test(l); ultima = null; continue }
      if (!dentro) continue
      if (/^\s*-\s+\S/.test(l)) {
        ultima = null
        if (/^\s*-\s*(ninguna|no hay)\b/i.test(l) || /<pregunta>/.test(l)) continue
        ultima = { texto: l.replace(/^\s*-\s+/, '').trim(), bloquea: false }
        preguntas.push(ultima)
      } else if (ultima && /^\s+\S/.test(l) && !/^\s*<!--/.test(l)) ultima.texto += ` ${l.trim()}` // pregunta en varias líneas
      else ultima = null
    }
    for (const q of preguntas) q.bloquea = /bloquea:\**\s*s[ií]\b/i.test(q.texto)
    const linea = lineaBloqueo(texto)
    if (linea !== null) {
      return { rf, k, estado: 'bloqueada', causa: linea.replace(/^.*?BLOQUEADO\b[\s*:—–-]*/, '').trim() || 'sin causa escrita', preguntas }
    }
    if (!/\bC1\b/.test(texto)) return { rf, k, estado: 'sin criterios', causa: null, preguntas }
    return { rf, k, estado: 'lista', causa: null, preguntas }
  })
}

/** Rutas de la tabla «Archivos a tocar» de las specs del bloque. */
function rutasDeSpecs(raiz, id, rfs) {
  const rutas = new Set()
  for (const rf of rfs) {
    const t = leerSiExiste(path.join(carpetaTarea(raiz, id), specDeRf(rf)))
    for (const r of leerTabla(t, TITULO_ARCHIVOS_SPEC).rutas) rutas.add(r)
  }
  return [...rutas]
}

/** 01-spec.md del bloque = sus specs de la fase specs, una tras otra (alcance.mjs y los agentes leen esa). */
function componerSpec(raiz, e, b) {
  const dir = carpetaTarea(raiz, e.id)
  const partes = b.rfs.map((rf) => {
    const t = leerSiExiste(path.join(dir, specDeRf(rf)))
    if (t === null) falla(`falta ${specDeRf(rf)} para el bloque ${b.k}`)
    return [`---`, '', `<!-- ${specDeRf(rf)} -->`, t.trim(), '']
  })
  const texto = [
    `# Spec · bloque ${b.k}/${nDe(e)} · ${b.nombre} (tarea ${e.id})`, '',
    'Estado: LISTA',
    `<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.`,
    `     Con varias RF, los criterios se citan con su RF: «${b.rfs[0]} · C1». -->`, '',
    `- **Bloque:** ${b.k}/${nDe(e)} · **RF:** ${b.rfs.join(', ')} · **Base:** ${b.base ? 'sí' : 'no'}`, '',
    ...partes.flat(),
  ].join('\n')
  fs.writeFileSync(path.join(dir, '01-spec.md'), texto, 'utf8')
}

function empezarBloque(raiz, e, b) {
  e.tanda.bloque_actual = b.k
  Object.assign(b, { etapa: 'pruebas', vueltas: 0, archivos: rutasDeSpecs(raiz, e.id, b.rfs).sort() })
  e.etapa = 'pruebas'
  e.vueltas = 0
  componerSpec(raiz, e, b)
  e.historial.push({ etapa: 'pruebas', resultado: `bloque ${b.k}/${nDe(e)} «${b.nombre}»: empieza`, ...marca() })
}

/** Pasa al siguiente bloque sin resultado o, si no queda ninguno, a la fase de integración (riesgo de toda la tanda). */
function siguienteBloque(raiz, e) {
  const sig = e.tanda.bloques.find((x) => x.resultado === null)
  if (sig) return empezarBloque(raiz, e, sig)
  e.tanda.fase = 'integracion'
  e.etapa = 'riesgo'
  e.historial.push({ etapa: 'riesgo', resultado: 'tanda: bloques terminados, empieza la integración', ...marca() })
}

/** Los informes 02–06 del bloque (y una copia de su 01-spec.md) pasan a bloques/<k>/: el bloque siguiente empieza limpio. */
function archivarInformes(raiz, id, k) {
  const dir = carpetaTarea(raiz, id)
  const destino = carpetaBloque(raiz, id, k)
  const informes = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isFile() && /^0[2-6]-/.test(d.name))
  if (!informes.length) return
  fs.mkdirSync(destino, { recursive: true })
  for (const d of informes) fs.renameSync(path.join(dir, d.name), path.join(destino, d.name))
  if (fs.existsSync(path.join(dir, '01-spec.md'))) fs.copyFileSync(path.join(dir, '01-spec.md'), path.join(destino, '01-spec.md'))
}

const gitDe = (raiz) => { try { return crearGit(elegirGit(), raiz) } catch { return null } }
const lineasDe = (t) => String(t ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)

/**
 * Archivos del bloque: los de su spec + los que cambiaron desde el commit de cierre del bloque anterior (o desde la
 * rama de integración, en el primero), sin la carpeta de la tarea. Sin git: solo los de la spec.
 *
 * DF-042: de lo que cambió desde el bloque anterior se descuenta lo que vino de ponerse al día con la integración. Ese
 * diff es contra un commit propio, así que un merge de la integración en medio de la tanda mete en el bloque todos los
 * archivos que la integración ganó entre medio, y la tanda los reserva (frenos.mjs · A4) frenando tareas con las que no
 * se pisa. Un archivo es del bloque solo si además difiere de la integración; lo que no está en git (`--others`) es
 * propio siempre, y sin la ref de la integración a la vista no se descuenta nada.
 */
function archivosDelBloque(raiz, e, b) {
  const rutas = new Set(rutasDeSpecs(raiz, e.id, b.rfs))
  const git = gitDe(raiz)
  if (git) {
    try {
      const previo = [...e.tanda.bloques].reverse().find((x) => x.k < b.k && x.commit)
      const desde = previo?.commit ?? lineasDe(git(['merge-base', BASE_GIT, 'HEAD']))[0]
      const nuevos = lineasDe(git(['ls-files', '--others', '--exclude-standard']))
      // null = no se pudo mirar la integración (no está esa ref): entonces no se descuenta nada, como antes.
      let deLaRama = null
      try {
        if (lineasDe(git(['rev-parse', '--verify', `${BASE_GIT}^{commit}`]))[0]) {
          deLaRama = new Set([...nuevos, ...lineasDe(git(['diff', '--name-only', BASE_GIT]))])
        }
      } catch { deLaRama = null }
      const cambiados = [...lineasDe(git(['diff', '--name-only', desde])), ...nuevos]
      for (const r of cambiados) {
        if (/^\.fabrica\//.test(r)) continue
        if (!deLaRama || deLaRama.has(r)) rutas.add(r.replace(/\\/g, '/'))
      }
    } catch { /* sin base o sin repo: valen las de la spec */ }
  }
  return [...rutas].sort()
}

/**
 * El commit de cierre de cada bloque terminado: el último cuyo mensaje dice «cierra el bloque k/n de #<id>» (skill
 * fabrica §Tanda). Se anota en la escritura siguiente al commit; sin git, queda null.
 */
function anotarCommits(raiz, e) {
  const pendientes = e.tanda.bloques.filter((b) => b.resultado && !b.commit)
  if (!pendientes.length) return
  const git = gitDe(raiz)
  if (!git) return
  for (const b of pendientes) {
    try {
      const sha = lineasDe(git(['log', '-1', '--format=%H', '--fixed-strings', `--grep=cierra el bloque ${b.k}/${nDe(e)} de #${e.id}`]))[0]
      if (sha && /^[0-9a-f]{40}$/.test(sha)) b.commit = sha
    } catch { /* no es un repo o no hay commits: se intenta en la próxima escritura */ }
  }
}

/** Cierra el bloque en curso (listo o parcial), archiva sus informes y sigue con el próximo. */
function cerrarBloque(raiz, e, resultado, causa) {
  const b = bloqueActual(e)
  anotarCommits(raiz, e)
  Object.assign(b, { resultado, causa, vueltas: e.vueltas, etapa: resultado === 'listo' ? 'cerrada' : 'bloqueada' })
  b.archivos = archivosDelBloque(raiz, e, b)
  archivarInformes(raiz, e.id, b.k)
  siguienteBloque(raiz, e)
}

/** Lo propio de la tanda tras `avanzar` (la etapa de arriba ya pasó a la siguiente). */
function avanzarTanda(raiz, e, cerrada) {
  const t = e.tanda
  if (cerrada === 'recepcion') {
    const { bloques } = leerBloques(leerSiExiste(path.join(carpetaTarea(raiz, e.id), '00-recepcion.md')))
    t.bloques = bloques.map(({ k, nombre, rfs, base }) =>
      ({ k, nombre, rfs, base, etapa: 'spec', resultado: null, vueltas: 0, causa: null, commit: null, archivos: [] }))
    t.rfs = bloques.flatMap((b) => b.rfs)
    t.bloque_actual = 1
    return
  }
  if (t.fase === 'construccion') {
    if (cerrada === 'aprobacion') return cerrarBloque(raiz, e, 'listo', null)
    Object.assign(bloqueActual(e), { etapa: e.etapa, vueltas: e.vueltas })
    return
  }
  if (t.fase === 'integracion' && cerrada === 'pr') t.fase = 'cerrada'
}

/** Cierra la fase specs (T1 → T2): las specs bloqueadas de bloques no base quedan PARCIAL; las de un bloque base, no dejan. */
export function construir(raiz, id) {
  const e = leer(raiz, id)
  const t = tandaDe(e, id)
  if (e.etapa === 'bloqueada') falla(`la tanda «${id}» está bloqueada (${e.bloqueo?.motivo ?? 'sin motivo'})`)
  if (e.etapa === 'cerrada') falla(`la tanda «${id}» ya está cerrada`)
  noEnEspera(e)
  if (t.fase !== 'specs' || e.etapa !== 'pruebas')
    falla(`«tanda construir» solo vale con la fase specs cerrada (fase «${t.fase}», etapa «${e.etapa}»)`)
  const huella = revisarRespuestas(raiz, e)
  const specs = specsDeTanda(raiz, e)
  const p = specs.filter((s) => ['falta', 'sin criterios'].includes(s.estado)).map((s) => `${specDeRf(s.rf)}: ${s.estado}`)
  for (const b of t.bloques) {
    const bloqueadas = specs.filter((s) => b.rfs.includes(s.rf) && s.estado === 'bloqueada')
    if (b.base && bloqueadas.length)
      p.push(`el bloque base ${b.k} «${b.nombre}» tiene la spec de ${bloqueadas.map((s) => s.rf).join(', ')} BLOQUEADA (${bloqueadas[0].causa}): sin él la tanda no se construye`)
  }
  if (p.length) falla(`no se puede empezar la construcción:\n  - ${p.join('\n  - ')}`)
  const parciales = []
  for (const b of t.bloques) {
    const s = specs.find((x) => b.rfs.includes(x.rf) && x.estado === 'bloqueada')
    if (!s) continue
    Object.assign(b, { resultado: 'parcial', etapa: 'bloqueada', causa: `spec: ${s.rf} BLOQUEADA — ${s.causa}` })
    parciales.push(b.k)
  }
  t.fase = 'construccion'
  if (t.respec) e.issue_huella = huella // las specs ya se rehicieron con este pedido
  delete t.respec
  e.historial.push({ etapa: 'pruebas', resultado: `tanda: empieza la construcción (${nDe(e)} bloques${parciales.length ? `; PARCIAL desde la spec: ${parciales.join(', ')}` : ''})`, ...marca() })
  siguienteBloque(raiz, e)
  escribir(raiz, id, e)
  return { e, parciales }
}

/**
 * T4: el bloque en curso no se pudo cerrar (el aprobador lo bloqueó, 3 vueltas sin cerrar, un agente declaró
 * BLOQUEADO, dos fallas técnicas). No base → PARCIAL con su causa y la tanda sigue. Base → la tanda entera se bloquea.
 */
export function bloquearBloque(raiz, id, motivo) {
  const e = leer(raiz, id)
  const t = tandaDe(e, id)
  if (!motivo || !String(motivo).trim()) falla('falta el motivo del bloqueo del bloque (nunca se bloquea sin causa)')
  if (e.etapa === 'bloqueada') falla(`la tanda «${id}» ya está bloqueada: ${e.bloqueo?.motivo ?? ''}`)
  if (e.etapa === 'cerrada') falla(`la tanda «${id}» ya está cerrada`)
  if (t.fase !== 'construccion') falla(`«tanda bloquear» solo vale en la construcción (la fase es «${t.fase}»): fuera de ella, «bloquear» detiene la tanda entera`)
  const b = bloqueActual(e)
  // «<etapa>: <motivo>» como pide la skill; si el motivo ya trae la etapa, no se repite.
  const m = String(motivo).trim().replace(new RegExp(`^${e.etapa}:\\s*`), '')
  const causa = `${e.etapa}: ${m}`
  if (b.base) {
    const r = bloquear(raiz, id, `bloque base ${b.k}/${nDe(e)} «${b.nombre}»: ${causa}`)
    return { e: r, bloque: { ...b, resultado: 'bloqueado' }, base: true }
  }
  e.espera = null
  e.historial.push({ etapa: e.etapa, resultado: `PARCIAL bloque ${b.k}/${nDe(e)} «${b.nombre}»: ${m}`, ...marca() })
  cerrarBloque(raiz, e, 'parcial', causa)
  escribir(raiz, id, e)
  return { e, bloque: b, base: false }
}

/** Tests de los bloques ya cerrados (sus 02-pruebas.md archivados): ningún bloque posterior los toca. */
export function candadoTanda(raiz, id) {
  const e = leer(raiz, id)
  const t = tandaDe(e, id)
  const rutas = new Set()
  for (const b of t.bloques) {
    if (!b.resultado) continue
    const texto = leerSiExiste(path.join(carpetaBloque(raiz, id, b.k), '02-pruebas.md'))
    for (const m of String(texto ?? '').replace(/\\/g, '/').matchAll(RE_RUTA_TEST)) rutas.add(m[0])
  }
  return [...rutas].sort()
}

/** tanda.md: lo que lee el responsable (y el PR borrador): bloques con su estado, specs y preguntas. */
export function resumenTanda(raiz, e) {
  const t = tandaDe(e)
  const n = t.bloques.length
  const cuenta = (r) => t.bloques.filter((b) => b.resultado === r).length
  const actual = t.bloques.find((b) => b.k === t.bloque_actual)
  const l = [
    `# Tanda #${e.id} · ${e.titulo}`, '',
    '<!-- Lo escribe scripts/fabrica/estado.mjs en cada paso de la tanda (DF-041): no se edita a mano. -->', '',
    `- **Fase:** ${t.fase} · **Etapa:** ${e.etapa}${actual && t.fase === 'construccion' ? ` · **Bloque en curso:** ${actual.k}/${n} «${actual.nombre}»` : ''}`,
    `- **Bloques:** ${n} · listos ${cuenta('listo')} · parciales ${cuenta('parcial')} · bloqueados ${cuenta('bloqueado')} · por hacer ${t.bloques.filter((b) => !b.resultado).length}`,
  ]
  if (t.fase === 'specs' && e.etapa === 'pruebas') {
    l.push(`- **Detenida:** terminó la fase «solo specs». La construcción empieza cuando ${CFG.proyecto.responsable} responde las preguntas de abajo.`)
    l.push(`- **Cómo responder:** edita el texto del issue y agrega al final una sección \`## Respuestas\` con una línea por pregunta ` +
      `(«RF-53 · P2: solo horas»; la factory no lee comentarios); después quita la etiqueta «${CFG.etiquetas.revision}» de este PR. ` +
      'Cada respuesta manda sobre lo que la spec suponía: la factory rehace todas las specs con ellas antes de construir.')
  }
  if (t.respec) l.push('- **Respuestas recibidas:** el issue cambió; se están rehaciendo todas las specs antes de construir.')
  if (e.bloqueo) l.push(`- **BLOQUEADA** en «${e.bloqueo.etapa}»: ${celda(e.bloqueo.motivo)}`)
  l.push('', '## Bloques', '| k | Bloque | RF | Base | Etapa | Resultado | Vueltas | Causa |', '|---|---|---|---|---|---|---|---|')
  for (const b of t.bloques) {
    const res = b.resultado ? (b.resultado === 'listo' ? 'listo' : b.resultado.toUpperCase()) : '—'
    l.push(`| ${b.k} | ${celda(b.nombre)} | ${b.rfs.join(', ')} | ${b.base ? 'sí' : 'no'} | ${b.etapa} | ${res} | ${b.vueltas} | ${celda(b.causa)} |`)
  }
  if (!n) l.push('| — | (la recepción todavía no fijó los bloques) | | | | | | |')
  const specs = specsDeTanda(raiz, e)
  l.push('', '## Specs de la fase «solo specs»', '| RF | Bloque | Spec | Causa |', '|---|---|---|---|')
  for (const s of specs) l.push(`| ${s.rf} | ${s.k ?? '—'} | ${s.estado === 'bloqueada' ? 'BLOQUEADA' : s.estado} | ${celda(s.causa)} |`)
  if (!specs.length) l.push('| — | | | |')
  const preguntas = specs.flatMap((s) => [
    ...(s.estado === 'bloqueada' ? [`- **${s.rf}** · BLOQUEADA: ${s.causa} · **Bloquea:** sí`] : []),
    ...s.preguntas.map((q) => `- **${s.rf}** · ${q.texto}`),
  ])
  l.push('', `## Preguntas para ${CFG.proyecto.responsable}`)
  l.push(...(preguntas.length ? preguntas : ['Ninguna: las specs no dejaron preguntas abiertas.']), '')
  return l.join('\n')
}

// El texto exacto con que el director lanza a un agente (SKILL.md §2), con la vuelta tomada del estado tal cual:
// así nunca va «vuelta 0» cuando el estado ya dice 1 (#88, #112, #114 · pedido #188).
export function pedido(raiz, id) {
  const e = leer(raiz, id)
  if (e.etapa === 'bloqueada') falla(`la tarea «${id}» está bloqueada (${e.bloqueo?.motivo ?? 'sin motivo'}): no se lanza ningún agente`)
  if (e.etapa === 'cerrada') falla(`la tarea «${id}» ya está cerrada: no se lanza ningún agente`)
  if (e.tanda) falla(`«${id}» es una tanda: el pedido lleva el bloque y la RF (SKILL.md §Tanda), no sale de «pedido»`)
  return `Tarea ${id} · carpeta .fabrica/tareas/${id}/ · vuelta ${e.vueltas}${e.etapa === 'recepcion' ? ` · el issue está en ${ARCHIVO_ISSUE}` : ''}`
}

export function texto(e) {
  const l = [
    `Tarea ${e.id} · ${e.titulo}`,
    `  rama: ${e.rama}`,
    `  etapa: ${e.etapa} · vueltas: ${e.vueltas}/${MAX_VUELTAS} · riesgo: ${e.riesgo ?? '—'}`,
  ]
  if (e.bloqueo) l.push(`  BLOQUEADA en «${e.bloqueo.etapa}»: ${e.bloqueo.motivo}`)
  if (e.espera) l.push(`  EN ESPERA desde ${e.espera.desde}: ${e.espera.motivo}`)
  if (e.conflicto_dev?.length) l.push(`  CONFLICTO con ${CFG.repo.rama_integracion} por resolver en: ${e.conflicto_dev.join(', ')}`)
  if (e.tanda) {
    const t = e.tanda
    const cuenta = (r) => t.bloques.filter((b) => b.resultado === r).length
    l.push(`  TANDA · fase ${t.fase} · bloque ${t.bloque_actual}/${t.bloques.length} · listos ${cuenta('listo')} · parciales ${cuenta('parcial')} · bloqueados ${cuenta('bloqueado')}`)
    const pend = reparacionesPendientes(e)
    if (pend.length) l.push(`  REPARACIÓN PENDIENTE (FA-187) · bloques ${pend.map((x) => x.k).join(', ')}: la tanda siguiente no parte hasta resolverlos`)
    if (t.fase === 'specs' && e.etapa === 'pruebas')
      l.push(`  DETENIDA tras la fase specs: espera las respuestas del responsable (${ARCHIVO_RESUMEN}); sigue con «respuestas ${e.id}» y «tanda ${e.id} construir»`)
    if (t.respec) l.push(`  RESPUESTAS desde ${t.respec.desde}: el issue cambió; rehaz todas las specs antes de «tanda ${e.id} construir»`)
    for (const b of t.bloques) {
      l.push(`    ${b.k}. ${b.nombre}${b.base ? ' [base]' : ''} · ${b.rfs.join(', ')} · ${b.etapa} · ${b.resultado ?? '—'} · vueltas ${b.vueltas}${b.causa ? ` · ${b.causa}` : ''}`)
    }
  }
  const sesiones = [...new Set(e.historial.map((h) => h.sesion).filter(Boolean))]
  if (sesiones.length) l.push(`  sesiones: ${sesiones.join(', ')} (la última va en la línea «Sesión:» de cada commit)`)
  l.push('  historial:')
  for (const h of e.historial) l.push(`    ${h.fecha}  ${h.etapa.padEnd(12)} ${h.resultado}${h.sesion ? `  [${h.sesion}]` : ''}${h.motor ? `  (motor ${h.motor})` : ''}`)
  return l.join('\n')
}

// ── línea de comandos ────────────────────────────────────────────────────────
export function main(argv) {
  const args = [...argv]
  let raiz = process.cwd()
  let comoJson = false
  let esTanda = false
  let desde = null
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--raiz') {
      if (!args[i + 1]) throw new ErrorUso('--raiz necesita una carpeta')
      raiz = path.resolve(args[i + 1]); args.splice(i, 2); i--
    } else if (args[i] === '--json') { comoJson = true; args.splice(i, 1); i-- }
    else if (args[i] === '--tanda') { esTanda = true; args.splice(i, 1); i-- }
    else if (args[i] === '--desde') {
      if (!/^\d+$/.test(args[i + 1] ?? '')) throw new ErrorUso('--desde necesita el número de un bloque')
      desde = Number(args[i + 1]); args.splice(i, 2); i--
    }
  }
  const [sub, id, a, b] = args
  const pide = (n) => { if (args.length - 1 !== n) throw new ErrorUso(`«${sub}» lleva ${n} argumento(s); recibió ${args.length - 1}`) }
  if (esTanda && sub !== 'iniciar') throw new ErrorUso('--tanda solo va con «iniciar»')
  if (desde !== null && sub !== 'desbloquear') throw new ErrorUso('--desde solo va con «desbloquear»')
  // En una tanda, cada salida dice en qué bloque quedó (o la fase, fuera de la construcción).
  const dondeTanda = (e) => {
    if (!e.tanda) return ''
    const t = e.tanda
    if (t.fase !== 'construccion') return ` · fase: ${t.fase}`
    const x = t.bloques.find((y) => y.k === t.bloque_actual)
    return ` · bloque ${x.k}/${t.bloques.length} «${x.nombre}»`
  }
  switch (sub) {
    case 'iniciar': {
      pide(3)
      const e = iniciar(raiz, id, a, b, { tanda: esTanda })
      return `OK · ${esTanda ? 'tanda' : 'tarea'} ${id} iniciada en «${e.rama}» · etapa: recepcion${esTanda ? ' · fase: specs' : ''}`
    }
    case 'avanzar': { pide(3); const e = avanzar(raiz, id, a, b); return `OK · tarea ${id} · ${a} = ${b} → etapa: ${e.etapa}${dondeTanda(e)}` }
    case 'tanda': {
      if (!['construir', 'bloquear', 'candado', 'resumen'].includes(a))
        throw new ErrorUso('«tanda» lleva: <id> construir · <id> bloquear "<motivo>" · <id> candado · <id> resumen')
      if (a === 'bloquear') {
        pide(3)
        const r = bloquearBloque(raiz, id, b)
        if (r.base) return `OK · tanda ${id} BLOQUEADA: el bloque base ${r.bloque.k} «${r.bloque.nombre}» no se pudo cerrar (${String(b).trim()})`
        return `OK · tanda ${id} · bloque ${r.bloque.k} «${r.bloque.nombre}» PARCIAL (${r.bloque.causa}) → etapa: ${r.e.etapa}${dondeTanda(r.e)}`
      }
      pide(2)
      if (a === 'construir') {
        const { e, parciales } = construir(raiz, id)
        return `OK · tanda ${id} en construcción → etapa: ${e.etapa}${dondeTanda(e)}${parciales.length ? ` · PARCIAL desde la spec: bloque(s) ${parciales.join(', ')}` : ''}`
      }
      if (a === 'candado') return candadoTanda(raiz, id).join('\n')
      const e = leer(raiz, id)
      tandaDe(e, id)
      escribir(raiz, id, e)
      return `OK · ${ARCHIVO_RESUMEN} de la tanda ${id} al día`
    }
    case 'vuelta': { pide(1); const e = vuelta(raiz, id); return `OK · tarea ${id} · vuelta ${e.vueltas}/${MAX_VUELTAS} → etapa: construccion` }
    case 'bloquear': { pide(2); bloquear(raiz, id, a); return `OK · tarea ${id} BLOQUEADA: ${String(a).trim()}` }
    case 'esperar': {
      pide(2); const e = esperar(raiz, id, a)
      return `${e.sinCambios ? 'SIN CAMBIOS' : 'OK'} · tarea ${id} ${e.sinCambios ? 'sigue' : ''} EN ESPERA en «${e.etapa}»: ${e.espera.motivo}`.replace('  ', ' ')
    }
    case 'reanudar': { pide(1); const e = reanudar(raiz, id); return `OK · tarea ${id} reanudada · etapa: ${e.etapa}` }
    case 'desbloquear': {
      pide(2)
      const { e, donde } = desbloquear(raiz, id, a, { desde })
      return `OK · tarea ${id} desbloqueada · sigue en ${donde}${dondeTanda(e)} · queda en relevo para el reanudador`
    }
    case 'reabrir': {
      pide(3)
      const { e, donde, reabiertos } = reabrir(raiz, id, a, b)
      return `OK · tanda ${id} reabierta (bloques ${reabiertos.join(', ')}) · sigue en ${donde}${dondeTanda(e)} · queda en relevo para el reanudador`
    }
    case 'reparar': { pide(3); reparar(raiz, id, a, b); return `OK · tanda ${id} · bloque ${a}: reparación anotada` }
    case 'reparaciones': {
      pide(1)
      const p = reparacionesPendientes(leer(raiz, id))
      if (!p.length) return `SIN PENDIENTES · tanda ${id}: nada que reparar antes de la tanda siguiente`
      const ex = new ErrorEstado(`PENDIENTES · tanda ${id}:\n${p.map((x) => `  - bloque ${x.k} «${x.nombre}»: ${x.causa ?? 'sin causa'}`).join('\n')}\n` +
        `Cada uno se rehace (\`reabrir ${id} <k> "<qué se arregló>"\`) o se anota (\`reparar ${id} <k> "<cómo>"\`).`)
      ex.codigo = 3
      throw ex
    }
    case 'retomar': { pide(1); const { e, vez } = retomar(raiz, id); return `OK · tarea ${id} retomada (vez ${vez}/${MAX_RETOMAS}) · etapa: ${e.etapa}` }
    case 'mezcla': {
      pide(2)
      const e = mezcla(raiz, id, a)
      return `OK · tarea ${id} · conflicto con ${CFG.repo.rama_integracion} en ${e.conflicto_dev.join(', ')} → vuelta ${e.vueltas}/${MAX_VUELTAS} · etapa: construccion`
    }
    case 'respuestas': {
      pide(1)
      const { e, accion, rfs } = respuestas(raiz, id)
      if (accion === 'respec' && e.tanda) {
        const sinInt = rfs.filter((rf) => !/^INT-/.test(rf))
        const int = rfs.filter((rf) => /^INT-/.test(rf))
        return `RESPEC · el issue de la tanda ${id} cambió desde la fase specs (respuestas de ${CFG.proyecto.responsable}): relanza ` +
          `redactor-spec para TODAS las RF, en paralelo: ${sinInt.join(', ') || '—'}${int.length ? `; después ${int.join(', ')}` : ''}. ` +
          `Una respuesta en el issue manda sobre el supuesto o el criterio de la spec. Luego «tanda ${id} construir».`
      }
      if (accion === 'respec') return `RESPEC · el issue de la tarea ${id} cambió desde su spec: etapa spec otra vez; relanza redactor-spec (vuelta 0) y «avanzar ${id} spec ok»`
      if (accion === 'tarde') return `TARDE · el issue de la tarea ${id} cambió, pero ya va en «${e.etapa}»: no se rehace (para cambiar el pedido: quitar la etiqueta y empezar de nuevo, DF-037). Anótalo en los pendientes del PR`
      if (accion === 'sin-issue') return `SIN ISSUE · la tarea ${id} no tiene ${ARCHIVO_ISSUE}: nada que comparar`
      if (accion === 'sin-huella') return `SIN HUELLA · la spec de la tarea ${id} es de antes de DF-047: nada que comparar, sigue`
      return `SIN CAMBIOS · el issue de la tarea ${id} es el mismo con que se escribió la spec: sigue`
    }
    case 'ver': { pide(1); const e = leer(raiz, id); return comoJson ? JSON.stringify(e, null, 2) : texto(e) }
    case 'pedido': { pide(1); return pedido(raiz, id) }
    case 'validar': {
      pide(1)
      const e = leer(raiz, id)
      if (['cerrada', 'bloqueada'].includes(e.etapa)) return `tarea ${id} en «${e.etapa}»: nada que validar`
      if (e.tanda?.fase === 'specs' && e.etapa === 'pruebas') return `tanda ${id} detenida tras la fase specs: nada que validar (sigue con «tanda ${id} construir»)`
      const p = revisarInformes(raiz, e, e.etapa)
      if (p.length) falla(`informes de «${e.etapa}» con problemas:\n  - ${p.join('\n  - ')}`)
      return `OK · informes de «${e.etapa}» en orden`
    }
    default:
      throw new ErrorUso('subcomando desconocido. Usa: iniciar <id> "<titulo>" <rama> [--tanda] · avanzar <id> <etapa> <resultado> · ' +
        'vuelta <id> · bloquear <id> "<motivo>" · desbloquear <id> "<qué se arregló>" [--desde <k>] · reabrir <id> <k> "<qué se arregló>" · ' +
        'reparar <id> <k> "<cómo>" · reparaciones <id> · esperar <id> "<motivo>" · ' +
        'reanudar <id> · retomar <id> · respuestas <id> · ' +
        'mezcla <id> "<archivos>" · ver <id> [--json] · pedido <id> · ' +
        'validar <id> · tanda <id> construir|bloquear "<motivo>"|candado|resumen  (opción --raiz <dir>)')
  }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) {
  try {
    console.log(main(process.argv.slice(2)))
  } catch (err) {
    if (err instanceof ErrorUso) { console.error(`Uso incorrecto: ${err.message}`); process.exit(2) }
    if (err instanceof ErrorEstado && err.codigo === 3) { console.log(err.message); process.exit(3) } // «reparaciones» con pendientes
    if (err instanceof ErrorEstado) { console.error(`RECHAZADO: ${err.message}`); process.exit(1) }
    console.error(`ERROR: ${err.message}`); process.exit(1)
  }
}
