#!/usr/bin/env node
// Siembra del libro mayor (AA6 · DF-012): una lección por cada regla RO vigente. Node puro, sin dependencias.
//
//   node scripts/fabrica/sembrar-registro.mjs               muestra lo que haría (no escribe nada)
//   node scripts/fabrica/sembrar-registro.mjs --escribir    agrega a registro.json las lecciones que faltan
//   node scripts/fabrica/sembrar-registro.mjs --comprobar   toda RO vigente tiene su lección y ninguna apunta a una lápida
// Opciones: --raiz <dir> (raíz del repo) · --fecha AAAA-MM-DD (fecha de siembra; por defecto hoy en UTC) · --json
// Las reglas RO son del repo (`docs/brain/reglas/` de --raiz); el libro mayor es estado de la fábrica: con `rutas.fuente`
// en la config de --raiz va bajo esa carpeta (raizDeLaFabrica de config.mjs); sin la clave, en la raíz.
// Código de salida: 0 = bien · 1 = problemas o error · 2 = uso incorrecto.
//
// Solo AGREGA (carril-registro.mjs lo exige): nunca cambia ni borra un valor que ya está. El enlace de una
// lección con su regla es su campo «ro». Una RO nueva sin lección con «ro» se liga a la lección de la que nació
// (destino_actual que empieza por «RO-nn» o dice «propuesta RO-nn»): solo se le suman «ro», «alcance» y, si la
// regla es crítica, la marca; si no hay ninguna, se siembra una. Las lápidas quedan fuera.
// En el gate: sembrar-registro.check.mjs corre --comprobar sobre el repo real (desde el 1-nov-2026), así que una
// RO no entra a dev sin su lección. Quien agrega una RO corre --escribir en el mismo commit.
// Las sembradas se escriben una por línea al principio de «firmas», sin reformatear el resto del archivo.
// Olvido (recolectar-senales.mjs firmas): una sembrada de factory cuenta desde la siembra; una de proyecto nace
// sin citas (ultima_cita null) y cuenta desde la primera tarea que toque su tema.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

import { raizDeLaFabrica } from './config.mjs'
import { dominioDeTema } from './recolectar-senales.mjs'

export const REGLAS_DIR = 'docs/brain/reglas'
export const REGISTRO = '.fabrica/aprendizajes/registro.json'
// La misma forma de reconocer una regla y una lápida que scripts/brain/verificar-brain.mjs.
const RE_REGLA = /^\s*-\s+(?:\S+\s+)?\*\*RO-(\d+)\b(.*)/
const RE_FUNDIDA = /^[\s·*]*fundida en \**RO-(\d+)/i
const RE_RETIRADA = /^[\s·*]*(retirad|anulad)/i
// La lápida «pasó a FA-yy» (cerebro.mjs): solo la escribe el proyecto de origen de la fábrica, cuando una regla suya pasa
// a ella. Las tablas de clasificación de abajo numeran SUS reglas: en otro proyecto los mismos números son otras reglas.
const RE_PASO = /^[\s·*]*pas[oó] a \**FA-(\d+)/i

// ── Clasificación (decisión D2 del plan de autoaprendizaje · Excel «Pendientes» A15) ──────────────────
// La revisó el equipo regla por regla; el responsable la acepta en el PR de siembra. Una RO sin fila aquí toma el
// alcance de su tema. Criterio: nombra una tabla, un escenario, una herramienta o una regla de negocio de
// este producto → proyecto; principio general (aunque traiga un ejemplo del producto) → factory.
// Las tablas de abajo son datos de la siembra de ESTE proyecto (números de RO): otro proyecto siembra las suyas.
export const ALCANCE_POR_TEMA = {
  comandos: 'factory', metodo: 'factory',
  airtable: 'proyecto', make: 'proyecto', carbone: 'proyecto', ui: 'proyecto', api: 'proyecto', tests: 'proyecto',
}
export const ALCANCE_EXCEPCIONES = {
  // las 24 dudosas (14 factory · 10 proyecto)
  5: 'factory', 24: 'factory', 28: 'factory', 49: 'factory', 67: 'factory', 68: 'factory', 70: 'factory',
  92: 'factory', 93: 'factory', 95: 'factory', 96: 'factory', 97: 'factory', 120: 'factory', 124: 'factory',
  26: 'proyecto', 36: 'proyecto', 45: 'proyecto', 46: 'proyecto', 86: 'proyecto', 99: 'proyecto',
  105: 'proyecto', 106: 'proyecto', 110: 'proyecto', 118: 'proyecto',
  // claras que no siguen a su tema: FA-52 (recordId del producto) y dos principios generales de tests
  52: 'proyecto', 6: 'factory', 98: 'factory',
  // nuevas del PR #99, propuesta de la sesión AA6 (1-nov-2026)
  132: 'factory', 133: 'factory', 134: 'proyecto', 135: 'factory',
  // nueva del PR #120 (avisos a la plataforma de errores desde un Route Handler, reportarError)
  136: 'proyecto',
}
// 12 claras (secretos, producción, irreversible) + FA-03 (gobernanza) + 4 dudosas aceptadas (FA-56, 57, 81, 93),
// y FA-136 (PR #120: que un aviso de error no saque secretos ni datos personales).
export const CRITICAS = new Set([3, 10, 31, 32, 35, 56, 57, 59, 60, 61, 81, 93, 103, 105, 112, 126, 127, 136])
// Dudosas que no son críticas pero se pueden comprobar con código: van al escalón a código.
export const VERIFICABLES = new Set([65, 90])
// Lecciones que ya existían para una RO sin nombrarla en destino_actual (FA-132…135 nacieron de ellas, PR #99).
export const FUSIONES = {
  132: 'comandos/commit-mensaje-archivo', 133: 'comandos/guardia-lee-archivos-citados',
  134: 'tests/vi-fn-tipado-calls', 135: 'factory/candado-copia-test',
}

class ErrorUso extends Error {}

const numeroRo = (x) => { const m = /^RO-(\d+)\b/.exec(String(x ?? '')); return m ? Number(m[1]) : null }

/** Reglas de docs/brain/reglas/*.md (sin README): { num, ro, tema, dominio, archivo, linea, lapida, paso }. */
export function leerReglas(raiz) {
  const dir = path.join(raiz, REGLAS_DIR)
  const reglas = []
  for (const nombre of fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md').sort()) {
    const tema = nombre.slice(0, -3)
    const archivo = `${REGLAS_DIR}/${nombre}`
    fs.readFileSync(path.join(dir, nombre), 'utf8').split(/\r?\n/).forEach((txt, i) => {
      const m = RE_REGLA.exec(txt)
      if (!m) return
      const lapida = RE_FUNDIDA.test(m[2]) || RE_RETIRADA.test(m[2])
      const paso = RE_PASO.exec(m[2])
      reglas.push({ num: Number(m[1]), ro: `RO-${m[1]}`, tema, dominio: dominioDeTema(tema), archivo, linea: i + 1, lapida, paso: paso ? Number(paso[1]) : null })
    })
  }
  return reglas.sort((a, b) => a.num - b.num)
}

/**
 * ¿Es el proyecto de origen de la fábrica? Lo prueba una lápida «pasó a FA-yy» en sus archivos de tema: ningún otro
 * proyecto las escribe (issue #10). Un libro viejo sin la marca «semilla» (sembrado a mano) no lo convierte en origen.
 */
export const esOrigen = (reglas) => reglas.some((r) => r.paso != null)

/**
 * Alcance, marca crítica y si se puede comprobar con código, según la clasificación de arriba. Fuera del proyecto de
 * origen (issue #10) las tablas no valen: toda RO es de alcance proyecto, sin marca crítica ni escalón a código.
 */
export function clasificar(regla, { origen = true } = {}) {
  if (!origen) return { alcance: 'proyecto', critica: false, verificable: false }
  return {
    alcance: ALCANCE_EXCEPCIONES[regla.num] ?? ALCANCE_POR_TEMA[regla.dominio] ?? 'proyecto',
    critica: CRITICAS.has(regla.num),
    verificable: VERIFICABLES.has(regla.num),
  }
}

/** Número de la RO de una lección: su campo «ro» (el único enlace que cuenta para --comprobar). */
export function vinculo(firma) {
  return numeroRo(firma?.ro)
}

/**
 * Para sembrar una RO que aún no tiene lección con «ro»: la lección de la que nació, si la hay. Es la que
 * tiene un destino_actual que empieza por «RO-nn» o que dice «propuesta RO-nn» (así lo escribe el barrido).
 */
export function vinculoCandidato(firma) {
  const d = String(firma?.destino_actual ?? '')
  return numeroRo(d) ?? (/\bpropuesta (RO-\d+)\b/.exec(d) ? numeroRo(/\bpropuesta (RO-\d+)\b/.exec(d)[1]) : null)
}

/** Una lección archivada (escalón «archivada») ya no cuenta: puede apuntar a una lápida. */
const viva = (f) => f?.escalon !== 'archivada'

/** Lección nueva para una RO, con los campos de siempre del libro mayor más ro, alcance, origen y sembrada. */
export function nuevaFirma(regla, { alcance, critica, verificable }, fecha) {
  return {
    ro: regla.ro, alcance, critica, escalon: 'regla', destino_actual: `${regla.ro} (${regla.archivo})`,
    origen: 'siembra', sembrada: fecha,
    ultima_cita: alcance === 'factory' ? fecha : null, // proyecto: el olvido cuenta desde la primera tarea del tema
    guarda: null, alias: [], ocurrencias: [], fugas: 0, carpetas: [],
    ...(verificable ? { verificable_con_codigo: true } : {}),
  }
}

const lapidasDe = (registro, reglas) => new Set([
  ...reglas.filter((r) => r.lapida).map((r) => r.num),
  ...Object.keys(registro?.lapidas ?? {}).map(numeroRo).filter((n) => n !== null),
])

/**
 * Qué haría la siembra: { nuevas: [{ nombre, firma }], fusiones: [{ nombre, ro, agregar, critica }],
 * ligadas: [{ ro, nombre }], lapidas: [RO-nn], avisos: [] }. Pura: no lee ni escribe archivos.
 */
export function planSiembra(registro, reglas, { fecha, origen = true }) {
  const firmas = registro?.firmas ?? {}
  const lapidas = lapidasDe(registro, reglas)
  const porNum = new Map()
  const ligar = (num, nombre) => { if (!porNum.has(num)) porNum.set(num, []); if (!porNum.get(num).includes(nombre)) porNum.get(num).push(nombre) }
  for (const [nombre, f] of Object.entries(firmas)) { const n = vinculo(f); if (n !== null && viva(f)) ligar(n, nombre) }
  // sin lección con «ro»: la lección de la que nació la regla (destino «RO-nn…» o «propuesta RO-nn»), o la tabla FUSIONES
  const conRo = new Set(porNum.keys())
  for (const [nombre, f] of Object.entries(firmas)) {
    const n = vinculoCandidato(f)
    if (n !== null && !conRo.has(n) && vinculo(f) === null && viva(f)) ligar(n, nombre)
  }
  for (const [num, nombre] of Object.entries(origen ? FUSIONES : {})) if (firmas[nombre] && vinculo(firmas[nombre]) === null && !conRo.has(Number(num))) ligar(Number(num), nombre)

  const plan = { nuevas: [], fusiones: [], ligadas: [], lapidas: [...lapidas].sort((a, b) => a - b).map((n) => `RO-${String(n).padStart(2, '0')}`), avisos: [] }
  const vistas = new Set()
  for (const r of reglas) {
    if (r.lapida || lapidas.has(r.num) || vistas.has(r.num)) continue
    vistas.add(r.num)
    const clas = clasificar(r, { origen })
    const ligadas = porNum.get(r.num) ?? []
    if (ligadas.length) {
      if (ligadas.length > 1) plan.avisos.push(`${r.ro} tiene ${ligadas.length} lecciones (${ligadas.join(', ')}): se completa solo la primera`)
      const nombre = ligadas[0]
      const f = firmas[nombre]
      plan.ligadas.push({ ro: r.ro, nombre })
      const agregar = {}
      if (f.ro === undefined) agregar.ro = r.ro
      if (f.alcance === undefined) agregar.alcance = clas.alcance
      else if (f.alcance !== clas.alcance) plan.avisos.push(`«${nombre}» (${r.ro}) ya dice alcance «${f.alcance}» y la clasificación «${clas.alcance}»: no se cambia (carril reglas)`)
      const critica = clas.critica && f.critica !== true
      if (Object.keys(agregar).length || critica) plan.fusiones.push({ nombre, ro: r.ro, agregar, critica })
      continue
    }
    const nombre = `${r.dominio}/ro-${r.ro.slice(3)}`
    if (firmas[nombre]) { plan.avisos.push(`ya existe «${nombre}» sin apuntar a ${r.ro}: no se siembra`); continue }
    plan.nuevas.push({ nombre, firma: nuevaFirma(r, clas, fecha) })
  }
  return plan
}

/** El libro mayor con el plan aplicado (para comparar con lo que deja el texto). */
export function aplicarAlObjeto(registro, plan) {
  const r = structuredClone(registro)
  r.firmas ??= {}
  for (const { nombre, agregar, critica } of plan.fusiones) {
    Object.assign(r.firmas[nombre], agregar)
    if (critica) r.firmas[nombre].critica = true
  }
  r.firmas = { ...Object.fromEntries(plan.nuevas.map(({ nombre, firma }) => [nombre, firma])), ...r.firmas }
  return r
}

const enLinea = (obj) => `{ ${Object.entries(obj).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`
const sangria = (linea) => /^\s*/.exec(linea)[0]

/**
 * Aplica el plan al TEXTO del libro mayor sin reformatearlo: inserta líneas y, en una lección crítica, cambia
 * «"critica": false» por true. Comprueba que el JSON resultante sea exactamente aplicarAlObjeto; si no, lanza.
 */
export function aplicarAlTexto(texto, plan) {
  const bom = texto.startsWith('﻿') ? '﻿' : ''
  const cuerpo = bom ? texto.slice(1) : texto
  const eol = cuerpo.includes('\r\n') ? '\r\n' : '\n'
  const lineas = cuerpo.split(/\r?\n/)
  const antes = JSON.parse(cuerpo)
  const buscar = (clave) => lineas.findIndex((l) => l.trim() === `${JSON.stringify(clave)}: {`)

  for (const { nombre, agregar, critica } of plan.fusiones) {
    const i = buscar(nombre)
    if (i < 0) throw new Error(`no encuentro la lección «${nombre}» en varias líneas: no la sé completar sin reformatear`)
    const ind = sangria(lineas[i])
    if (critica) {
      let j = i + 1
      for (; j < lineas.length && !(sangria(lineas[j]) === ind && lineas[j].trim().startsWith('}')); j++) {
        if (lineas[j].trim().startsWith('"critica": false')) { lineas[j] = lineas[j].replace('"critica": false', '"critica": true'); break }
      }
      if (j >= lineas.length || lineas[j].trim().startsWith('}')) throw new Error(`no encuentro «"critica": false» en «${nombre}»`)
    }
    const nuevas = Object.entries(agregar).map(([k, v]) => `${ind}  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    lineas.splice(i + 1, 0, ...nuevas)
  }
  if (plan.nuevas.length) {
    const i = buscar('firmas')
    if (i < 0) throw new Error('no encuentro «"firmas": {» en su propia línea')
    const ind = `${sangria(lineas[i])}  `
    const hayOtras = Object.keys(antes.firmas ?? {}).length > 0
    const nuevas = plan.nuevas.map(({ nombre, firma }, k) =>
      `${ind}${JSON.stringify(nombre)}: ${enLinea(firma)}${k < plan.nuevas.length - 1 || hayOtras ? ',' : ''}`)
    lineas.splice(i + 1, 0, ...nuevas)
  }
  const salida = bom + lineas.join(eol)
  if (!isDeepStrictEqual(JSON.parse(salida.replace(/^﻿/, '')), aplicarAlObjeto(antes, plan)))
    throw new Error('el texto editado no da el libro mayor esperado: no se escribe nada')
  return salida
}

// ── Semilla (issue #10): el libro mayor de un proyecto que aún no lo tiene ──────────────────────────
/** Plazos de los datos que vencen en un libro recién nacido (las clases que no son de ninguna plataforma). */
export const VENCIMIENTOS_SEMILLA = Object.freeze({ 'cuentas-y-accesos': 90, 'entorno-maquina': 30, otro: 90 })

/** Reglas del repo, o ninguna si el repo aún no tiene `docs/brain/reglas/`. */
export const reglasSiHay = (raiz) => (fs.existsSync(path.join(raiz, REGLAS_DIR)) ? leerReglas(raiz) : [])

/**
 * Texto del libro mayor recién nacido: sin tareas, sesiones, barrido, lápidas ni salud, y una lección por RO vigente
 * del repo (la siembra de siempre, en el formato que editan aplicarAlTexto, entradas y respuestas-fabrica). Toda
 * lección nace de alcance «proyecto»: un repo sin libro mayor nunca pasó una regla a la fábrica (sus lecciones de
 * alcance factory viajan por el buzón), y la tabla de equivalencias del cerebro numera las reglas del proyecto de origen.
 */
export const DESCRIPCION_SEMILLA = 'Libro mayor del aprendizaje de la fábrica en este repo (DF-012). Lo escribe solo el bibliotecario en su barrido; nació como semilla de instalar.mjs (una lección por cada RO vigente).'
const CLAVES_SEMILLA = ['_descripcion', 'version', 'semilla', 'actualizado', 'tareas_procesadas', 'sesiones_procesadas', 'barrido',
  'firmas', 'lapidas', 'salud', 'vencimientos', 'issues_pedidos']
const CLAVES_FIRMA_SEMILLA = ['ro', 'alcance', 'critica', 'escalon', 'destino_actual', 'origen', 'sembrada', 'ultima_cita', 'guarda',
  'alias', 'ocurrencias', 'fugas', 'carpetas']

export function semilla(reglas, { fecha }) {
  const base = [
    '{',
    `  "_descripcion": ${JSON.stringify(DESCRIPCION_SEMILLA)},`,
    '  "version": 1,',
    `  "semilla": ${JSON.stringify(fecha)},`,
    `  "actualizado": ${JSON.stringify(fecha)},`,
    '  "tareas_procesadas": [],', '  "sesiones_procesadas": [],', '  "barrido": {},',
    '  "firmas": {', '  },',
    '  "lapidas": {},', '  "salud": {},',
    `  "vencimientos": ${enLinea(VENCIMIENTOS_SEMILLA)},`,
    '  "issues_pedidos": []', '}', '',
  ].join('\n')
  return aplicarAlTexto(base, planSiembra(JSON.parse(base), reglas, { fecha, origen: false }))
}

/**
 * ¿El texto es exactamente una semilla, tal como la escribe semilla()? La usa carril-actualizacion.mjs para dejarla
 * entrar sin el bibliotecario, así que es estricta: las mismas claves, nada procesado ni contado, la descripción de
 * siempre y cada lección de alcance proyecto, sin marca crítica, sin citas y apuntando a su RO.
 */
export function esSemilla(texto) {
  let j
  try { j = JSON.parse(String(texto).replace(/^\uFEFF/, '')) } catch { return false }
  const vacia = (x) => Array.isArray(x) && x.length === 0
  const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
  const objVacio = (x) => obj(x) && Object.keys(x).length === 0
  const mismas = (o, claves) => { const k = Object.keys(o); return k.length === claves.length && claves.every((c) => k.includes(c)) }
  if (!obj(j) || !mismas(j, CLAVES_SEMILLA)) return false
  if (j._descripcion !== DESCRIPCION_SEMILLA || j.version !== 1) return false
  if (typeof j.semilla !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(j.semilla) || j.actualizado !== j.semilla) return false
  if (!vacia(j.tareas_procesadas) || !vacia(j.sesiones_procesadas) || !vacia(j.issues_pedidos)) return false
  if (!objVacio(j.barrido) || !objVacio(j.lapidas) || !objVacio(j.salud) || !obj(j.firmas)) return false
  if (!isDeepStrictEqual(j.vencimientos, { ...VENCIMIENTOS_SEMILLA })) return false
  return Object.entries(j.firmas).every(([nombre, f]) => {
    if (!obj(f) || !mismas(f, CLAVES_FIRMA_SEMILLA)) return false
    const m = typeof f.ro === 'string' ? /^RO-(\d+)$/.exec(f.ro) : null
    if (!m || !new RegExp(`^[a-z0-9-]+/ro-${m[1]}$`).test(nombre)) return false
    if (typeof f.destino_actual !== 'string' || !new RegExp(`^RO-${m[1]} \\(${REGLAS_DIR}/[a-z0-9-]+\\.md\\)$`).test(f.destino_actual)) return false
    return f.alcance === 'proyecto' && f.critica === false && f.escalon === 'regla' && f.origen === 'siembra' && f.sembrada === j.semilla &&
      f.ultima_cita === null && f.guarda === null && vacia(f.alias) && vacia(f.ocurrencias) && vacia(f.carpetas) && f.fugas === 0
  })
}

/** Problemas del libro mayor frente a las reglas (vacío = en verde). */
export function comprobar(registro, reglas, { origen = esOrigen(reglas) } = {}) {
  const p = []
  const firmas = registro?.firmas ?? {}
  const lapidas = lapidasDe(registro, reglas)
  const existentes = new Set(reglas.map((r) => r.num))
  const porNum = new Map()
  for (const [nombre, f] of Object.entries(firmas)) {
    const n = vinculo(f)
    if (n === null || !viva(f)) continue
    if (!porNum.has(n)) porNum.set(n, [])
    porNum.get(n).push(nombre)
    const ro = `RO-${String(n).padStart(2, '0')}`
    if (lapidas.has(n)) p.push(`«${nombre}» apunta a la lápida ${ro}`)
    else if (!existentes.has(n)) p.push(`«${nombre}» apunta a ${ro}, que no existe en ${REGLAS_DIR}`)
    if (!['factory', 'proyecto'].includes(f.alcance)) p.push(`«${nombre}» (${ro}) no tiene alcance factory o proyecto`)
    if (f.origen === 'siembra' && f.alcance === 'proyecto' && f.ultima_cita && !(f.ocurrencias ?? []).length)
      p.push(`«${nombre}» es de proyecto, sin citas, y ya cuenta su olvido (ultima_cita debe ser null hasta su primera cita)`)
  }
  const vistas = new Set()
  for (const r of reglas) {
    if (r.lapida || lapidas.has(r.num) || vistas.has(r.num)) continue
    vistas.add(r.num)
    const ligadas = porNum.get(r.num) ?? []
    if (!ligadas.length) p.push(`${r.ro} (${r.archivo}:${r.linea}) no tiene lección en el libro mayor`)
    else if (ligadas.length > 1) p.push(`${r.ro} tiene ${ligadas.length} lecciones: ${ligadas.join(', ')}`)
    else if (origen && CRITICAS.has(r.num) && firmas[ligadas[0]].critica !== true) p.push(`${r.ro} es crítica y su lección «${ligadas[0]}» no lo marca`)
  }
  return p
}

/** Conteo de la clasificación de las RO vigentes: { vigentes, factory, proyecto, criticas }. */
export function resumen(reglas, registro = null, { origen = esOrigen(reglas) } = {}) {
  const lapidas = lapidasDe(registro, reglas)
  const vig = [...new Map(reglas.filter((r) => !r.lapida && !lapidas.has(r.num)).map((r) => [r.num, r])).values()]
  const c = vig.map((r) => clasificar(r, { origen }))
  return { vigentes: vig.length, factory: c.filter((x) => x.alcance === 'factory').length, proyecto: c.filter((x) => x.alcance === 'proyecto').length,
    criticas: c.map((x, i) => (x.critica ? vig[i].ro : null)).filter(Boolean) }
}

// ── línea de comandos ────────────────────────────────────────────────────────
const leerRegistro = (ruta) => {
  let texto
  try { texto = fs.readFileSync(ruta, 'utf8') } catch (e) { throw new Error(`no pude leer el libro mayor «${ruta}»: ${e.message}`) }
  try { return { texto, valor: JSON.parse(texto.replace(/^﻿/, '')) } } catch (e) { throw new Error(`el libro mayor no es JSON válido: ${e.message}`) }
}

function textoPlan(plan, res, fecha) {
  const n = plan.nuevas
  const fac = n.filter((x) => x.firma.alcance === 'factory').length
  return [
    `Siembra del libro mayor · ${fecha}`,
    `Reglas vigentes: ${res.vigentes} (factory ${res.factory} · proyecto ${res.proyecto} · ${res.criticas.length} críticas) · lápidas fuera: ${plan.lapidas.join(', ') || 'ninguna'}`,
    `Ya tenían lección: ${plan.ligadas.length}${plan.ligadas.length ? ` (${plan.ligadas.map((x) => `${x.ro} → ${x.nombre}`).join(' · ')})` : ''}`,
    `Lecciones nuevas: ${n.length} (factory ${fac} · proyecto ${n.length - fac} · críticas ${n.filter((x) => x.firma.critica).length})`,
    `Lecciones existentes que se completan: ${plan.fusiones.length}${plan.fusiones.length ? ` (${plan.fusiones.map((x) => `${x.nombre} + ${[...Object.keys(x.agregar), ...(x.critica ? ['crítica'] : [])].join(', ')}`).join(' · ')})` : ''}`,
    ...plan.avisos.map((a) => `AVISO: ${a}`),
  ].join('\n')
}

export function principal(argv) {
  const op = { raiz: process.cwd(), fecha: null, modo: 'mostrar', json: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--escribir' || a === '--comprobar' || a === '--semilla') {
      if (op.modo !== 'mostrar') throw new ErrorUso('usa solo uno: --escribir, --comprobar o --semilla')
      op.modo = a.slice(2)
    } else if (a === '--json') op.json = true
    else if (a === '--raiz' || a === '--fecha') {
      if (!argv[i + 1]) throw new ErrorUso(`${a} necesita un valor`)
      op[a.slice(2)] = argv[++i]
    } else throw new ErrorUso(`opción desconocida «${a}». Usa: [--escribir | --comprobar] [--raiz <dir>] [--fecha AAAA-MM-DD] [--json]`)
  }
  if (op.fecha && !/^\d{4}-\d{2}-\d{2}$/.test(op.fecha)) throw new ErrorUso('--fecha debe ser AAAA-MM-DD')
  const fecha = op.fecha ?? new Date().toISOString().slice(0, 10)
  const raiz = path.resolve(op.raiz)
  const rutaReg = path.join(raizDeLaFabrica(raiz), REGISTRO)
  if (op.modo === 'semilla') {
    if (fs.existsSync(rutaReg)) return { codigo: 0, salida: `${REGISTRO} ya existe: la semilla no lo toca.` }
    const texto = semilla(reglasSiHay(raiz), { fecha })
    fs.mkdirSync(path.dirname(rutaReg), { recursive: true })
    fs.writeFileSync(rutaReg, texto)
    return { codigo: 0, salida: `Sembré ${REGISTRO} con ${Object.keys(JSON.parse(texto).firmas).length} lección(es).` }
  }
  const reglas = leerReglas(raiz)
  let { texto, valor } = leerRegistro(rutaReg)

  if (op.modo === 'comprobar') {
    const problemas = comprobar(valor, reglas)
    const salida = op.json ? JSON.stringify({ ok: !problemas.length, problemas }, null, 2)
      : problemas.length ? `EN ROJO: ${problemas.length} problema(s)\n${problemas.map((x) => `- ${x}`).join('\n')}`
        : `EN VERDE: las ${resumen(reglas, valor).vigentes} RO vigentes tienen su lección y ninguna lección apunta a una lápida.`
    return { codigo: problemas.length ? 1 : 0, salida }
  }
  // Fuera del proyecto de origen (sin lápidas «pasó a FA-yy»: una semilla o un libro viejo sembrado a mano) toda lección
  // nueva nace de alcance proyecto: las tablas de clasificación de arriba numeran las reglas del origen (issue #10).
  const plan = planSiembra(valor, reglas, { fecha, origen: esOrigen(reglas) })
  const res = resumen(reglas, valor)
  if (op.modo === 'mostrar') {
    return { codigo: 0, salida: op.json ? JSON.stringify({ ...plan, resumen: res }, null, 2) : `${textoPlan(plan, res, fecha)}\nNo escribí nada. Para escribir: --escribir` }
  }
  const hay = plan.nuevas.length || plan.fusiones.length
  if (hay) {
    texto = aplicarAlTexto(texto, plan)
    fs.writeFileSync(rutaReg, texto)
    valor = JSON.parse(texto.replace(/^﻿/, ''))
  }
  const problemas = comprobar(valor, reglas)
  const salida = op.json ? JSON.stringify({ escrito: Boolean(hay), ...plan, resumen: res, problemas }, null, 2)
    : `${textoPlan(plan, res, fecha)}\n${hay ? `Escribí ${REGISTRO}.` : 'Nada que sembrar: el libro mayor ya estaba completo.'}\n${problemas.length ? `EN ROJO:\n${problemas.map((x) => `- ${x}`).join('\n')}` : 'Comprobación: EN VERDE.'}`
  return { codigo: problemas.length ? 1 : 0, salida }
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
