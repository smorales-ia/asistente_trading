// ¿El PR que trae una versión nueva de la fábrica a un proyecto puede entrar solo a la integración? (FB-18 · DF-107).
// Node puro, sin dependencias.
//
//   node scripts/fabrica/carril-actualizacion.mjs <base> <head> [--git <ruta-a-git>]
//
// El PR de actualización (lo abre fabrica-actualizar.yml en la rama `<prefijo>/actualiza-<versión>`, FB-17) solo
// puede traer lo que la versión publica: archivos del manifiesto de head con la huella que ese manifiesto les da, más
// `.fabrica/VERSION`, el manifiesto y `.fabrica/brain/respuestas.json`. De un parcial (`.claude/settings.json`) solo
// pueden cambiar sus claves de la fábrica, con su huella; lo demás es del proyecto. Borrar o renombrar no entra solo.
// De `CLAUDE.md` (DF-112) solo puede cambiar la sección de la metodología de la fábrica, entre sus marcas, tal como la deja
// `instalar.mjs` (sin `CLAUDE.md` en la base, el título del proyecto y la sección); lo demás del archivo es del proyecto.
// Mismo contrato que carril-registro.mjs. Salida JSON en stdout:
//   { ok, motivos: [{ archivo, regla }], archivos }
// ok = true solo si TODO archivo del diff cabe en lo publicado. Si no puede leer algo, ok = false (falla cerrado).
// Ninguna regla copia el contenido de un archivo: nombra rutas, versiones y claves.
//
// Hoy ningún workflow lo llama: engancharlo en `.github/workflows/auto-merge.yml` es de la sesión de cierre de la
// tanda (núcleo de la llave). Cambiar estas reglas es riesgo alto: las decide el responsable.
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { configFactory } from './config.mjs'
import { CLAUDE_MD, conSeccion, CUERPO_METODOLOGIA, MARCAS_CLAUDE, METODOLOGIA } from './instalar.mjs'
import { ARCHIVO as MANIFIESTO, ARCHIVO_VERSION as VERSION, canonico, erroresDeManifiesto, huella, huellaParcial, RE_VERSION } from './manifiesto.mjs'
import { cambiosDesdeGit, elegirGit } from './riesgo.mjs'
import { esSemilla, REGISTRO } from './sembrar-registro.mjs'

export const RESPUESTAS = '.fabrica/brain/respuestas.json'
/** Entran si se crean o se modifican, sin mirar su huella (plan, fila FB-18: «más VERSION, manifiesto y respuestas.json»). */
export const SIEMPRE = Object.freeze([VERSION, MANIFIESTO, RESPUESTAS])

const normalizar = (ruta) => String(ruta || '').replace(/\\/g, '/').replace(/^\.\//, '')
const sinBom = (t) => String(t).replace(/^﻿/, '')

function nombreProyecto() {
  try { return configFactory().proyecto.nombre } catch { return null }
}

function responsable() {
  try { return configFactory().proyecto.responsable } catch { return 'el responsable' }
}

/** JSON de un texto, o undefined si no lo es. */
function json(texto) {
  try { return JSON.parse(sinBom(texto)) } catch { return undefined }
}

/** El objeto sin las claves dadas (las de la fábrica en un parcial). */
const sinClaves = (obj, claves) => Object.fromEntries(Object.entries(obj).filter(([k]) => !claves.includes(k)))

/**
 * cambios: [{ estado, ruta, rutaAnterior?, agregadas?, borradas? }] (formato de riesgo.mjs).
 * opciones.textos(ruta) → { antes, despues } (contenido en el ancestro común y en head; null si no existe ahí).
 * Sin `textos`, o si lanza, lo que lo necesita se rechaza. Devuelve { ok, motivos, archivos }.
 */
export function evaluarActualizacion(cambios, { textos } = {}) {
  const motivos = []
  const quien = responsable()
  const no = (archivo, regla) => motivos.push({ archivo, regla: `${regla}: lo decide ${quien}` })
  const fin = () => ({ ok: motivos.length === 0, motivos, archivos: cambios.length })
  /** { antes, despues } de una ruta, o null si no se pudo leer. */
  const leer = (ruta) => {
    if (typeof textos !== 'function') return null
    try { return textos(ruta) ?? null } catch { return null }
  }

  // 1. Sin cambios no hay nada que juzgar.
  if (!cambios.length) { no('*', 'el PR no trae cambios'); return fin() }

  // 2. El manifiesto y la versión de head, estén o no en el diff.
  let manifiesto = null
  const tm = leer(MANIFIESTO)
  if (!tm || tm.despues == null) no(MANIFIESTO, 'no pude leer el manifiesto de head: no se puede comprobar ninguna huella')
  else {
    const m = json(tm.despues)
    if (m === undefined) no(MANIFIESTO, 'el manifiesto de head no es JSON válido: no se puede comprobar ninguna huella')
    else {
      const errores = erroresDeManifiesto(m)
      if (errores.length) no(MANIFIESTO, `el manifiesto de head no tiene la forma esperada (${errores.join(' · ')})`)
      else manifiesto = m
    }
  }
  let version = null
  const tv = leer(VERSION)
  if (!tv || tv.despues == null) no(VERSION, `no pude leer ${VERSION} de head`)
  else if (!RE_VERSION.test(String(tv.despues).trim())) no(VERSION, `${VERSION} de head no tiene la forma «X.Y.Z»`)
  else version = String(tv.despues).trim()
  if (manifiesto && version && manifiesto.version !== version)
    no(MANIFIESTO, `la versión del manifiesto (${manifiesto.version}) no es la de ${VERSION} (${version})`)
  // Con el manifiesto o la versión sin entender, ningún archivo se da por bueno.
  if (motivos.length) return fin()

  for (const c of cambios) {
    const ruta = normalizar(c.ruta)
    const estado = String(c.estado || 'M')[0].toUpperCase()
    // 6. Borrar, renombrar o copiar no entra solo (tampoco para los tres de siempre).
    if (estado !== 'A' && estado !== 'M') {
      no(ruta, `estado «${c.estado}»: una actualización solo crea o modifica archivos (no borra, renombra ni copia)`)
      continue
    }
    // 3. La versión, el manifiesto y las respuestas de la fábrica.
    if (SIEMPRE.includes(ruta)) continue
    // 3b. El libro mayor (issue #10): la actualización solo lo crea, como semilla, en un proyecto que no lo tenía.
    if (ruta === REGISTRO) {
      const t = leer(ruta)
      if (estado !== 'A') no(ruta, 'el libro mayor ya existe: solo lo cambia el bibliotecario (carril registro)')
      else if (!t || t.despues == null || !esSemilla(t.despues)) no(ruta, 'el libro mayor nuevo no es una semilla (trae tareas, ocurrencias o lápidas)')
      continue
    }
    // 5. Un parcial: solo sus claves de la fábrica, con su huella; lo demás es del proyecto y no cambia.
    if (Object.hasOwn(manifiesto.parciales, ruta)) {
      const { claves, huella: esperada } = manifiesto.parciales[ruta]
      const t = leer(ruta)
      if (!t || t.despues == null) { no(ruta, 'no pude leer el parcial en head: no se puede comprobar su huella'); continue }
      let calculada
      try { calculada = huellaParcial(t.despues, claves) } catch { no(ruta, 'el parcial de head no es JSON válido'); continue }
      if (calculada !== esperada) { no(ruta, `la huella de sus claves (${claves.join(', ')}) no calza con la del manifiesto ${manifiesto.version}`); continue }
      const despues = json(t.despues)
      const antes = t.antes == null ? {} : json(t.antes)
      if (antes === undefined || antes === null || typeof antes !== 'object' || despues === null || typeof despues !== 'object') {
        no(ruta, 'no pude leer el parcial de la base como objeto JSON: no se puede comprobar que lo del proyecto no cambia')
        continue
      }
      if (canonico(sinClaves(despues, claves)) !== canonico(sinClaves(antes, claves)))
        no(ruta, `cambia claves que son del proyecto (fuera de ${claves.join(', ')}, las de la fábrica en el manifiesto ${manifiesto.version})`)
      continue
    }
    // 4b. CLAUDE.md (DF-112): la actualización solo pone o renueva la sección de la metodología, entre sus marcas, tal
    // como la deja instalar.mjs; lo demás del archivo es del proyecto y no cambia.
    if (ruta === CLAUDE_MD) {
      if (!Object.hasOwn(manifiesto.archivos, METODOLOGIA)) { no(ruta, `no es un archivo del manifiesto ${manifiesto.version} y esa versión no trae ${METODOLOGIA}`); continue }
      const t = leer(ruta)
      if (!t || t.despues == null) { no(ruta, 'no pude leer CLAUDE.md en head: no se puede comprobar que solo cambia la sección de la metodología'); continue }
      const nombre = t.antes == null ? nombreProyecto() : null
      if (t.antes == null && !nombre) { no(ruta, 'CLAUDE.md nuevo y la config no da el nombre del proyecto: no se puede comprobar su título'); continue }
      const base = t.antes == null ? `# CLAUDE.md — ${nombre}\n` : t.antes
      const esperado = conSeccion(base, 'metodologia', CUERPO_METODOLOGIA, { comentario: () => MARCAS_CLAUDE })
      const lf = (s) => String(s).replace(/\r\n/g, '\n')
      if (lf(t.despues) !== lf(esperado)) no(ruta, 'cambia más que la sección de la metodología de la fábrica (entre sus marcas): lo demás de CLAUDE.md es del proyecto')
      continue
    }
    // 4. Cualquier otro archivo: del manifiesto y con su huella.
    if (!Object.hasOwn(manifiesto.archivos, ruta)) {
      const donde = Object.hasOwn(manifiesto.deriva, ruta) ? ' (el manifiesto lo deja en deriva: es del proyecto)' : ''
      no(ruta, `no es un archivo del manifiesto ${manifiesto.version} de la fábrica${donde}`)
      continue
    }
    const t = leer(ruta)
    if (!t || t.despues == null) { no(ruta, 'no pude leer el archivo en head: no se puede comprobar su huella'); continue }
    if (huella(t.despues) !== manifiesto.archivos[ruta]) no(ruta, `su huella no calza con la del manifiesto ${manifiesto.version}`)
  }
  return fin()
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────
export function principal(argv, { cwd = process.cwd() } = {}) {
  const posicionales = []
  let git
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--git') git = argv[++i]
    else posicionales.push(argv[i])
  }
  if (posicionales.length !== 2) throw new Error('uso: carril-actualizacion.mjs <base> <head> [--git <ruta>]')
  const [base, head] = posicionales
  if (!/^[\w./@^~-]+$/.test(base) || !/^[\w./@^~-]+$/.test(head) || base.startsWith('-') || head.startsWith('-'))
    throw new Error('base o head con caracteres no válidos')
  const gitBin = elegirGit({ explicito: git })
  const correr = (args) => execFileSync(gitBin, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  const existeEn = (commit, ruta) => {
    try { correr(['cat-file', '-e', `${commit}:${ruta}`]); return true } catch { return false }
  }
  const leerEn = (commit, ruta) => (existeEn(commit, ruta) ? correr(['show', `${commit}:${ruta}`]) : null)
  // Mismo punto de comparación que el diff de tres puntos (base...head): el ancestro común.
  let comun = null
  const textos = (ruta) => {
    comun ??= correr(['merge-base', base, head]).trim()
    return { antes: leerEn(comun, ruta), despues: leerEn(head, ruta) }
  }
  return evaluarActualizacion(cambiosDesdeGit(base, head, gitBin, cwd), { textos })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    console.log(JSON.stringify(principal(process.argv.slice(2)), null, 2))
  } catch (e) {
    const detalle = String(e?.stderr || e?.message || e).trim().split('\n')[0]
    console.log(JSON.stringify({ ok: false, motivos: [{ archivo: '*', regla: `no pude leer el diff: ${detalle}` }], archivos: 0 }, null, 2))
    process.exit(1)
  }
}
