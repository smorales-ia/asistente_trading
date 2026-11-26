#!/usr/bin/env node
// Respuestas de la fábrica a las lecciones que le mandan los proyectos (FB-12 · DF-012). Node puro, sin dependencias.
//
//   node scripts/fabrica/respuestas-fabrica.mjs validar [--raiz <dir>]
//   node scripts/fabrica/respuestas-fabrica.mjs aplicar [--raiz <dir>] [--registro <archivo>] [--fecha AAAA-MM-DD] [--escribir]
//
// `.fabrica/brain/respuestas.json` lo escribe el bibliotecario de la fábrica (`proyecto.es_fabrica` = true), una clave
// por cada firma recogida que decidió, en el mismo commit de su propuesta del PR «Aprendizajes de la fábrica» (entra
// con el botón del responsable). Viaja en el manifiesto: cada proyecto lo recibe con la versión nueva de la fábrica.
//   { "_leeme": "<qué es>", "version": 1, "respuestas": { "<dominio/tema>": "<respuesta>" } }
// Una respuesta es una de tres: `FA-<n>` (una FA que define .fabrica/brain/reglas.md), `ficha:<nombre>` (minúsculas,
// dígitos y guiones) o el texto exacto `es tuya`.
//
// validar: 0 = bien («OK …», también si el archivo no existe) · 1 = nombra cada firma o campo malo.
// aplicar: si .fabrica/VERSION es distinta de `barrido.version_fabrica` del libro mayor (o ese campo falta), cada firma
// con `escalon: "enviada"` que tenga respuesta se cierra:
//   FA-<n>          → escalon «fabrica», fa y destino_actual = la FA
//   ficha:<nombre>  → escalon «fabrica», ficha = <nombre>, destino_actual = «ficha:<nombre>»
//   es tuya         → escalon «captura» (vuelve al primer escalón de la escalera local), respuesta = «es tuya»
// y las tres con `respondida` (la fecha) y `version_respuesta`. Después `barrido.version_fabrica` = la versión. No toca
// ninguna otra clave (ni ro, ni alcance, ni ocurrencias). Con la misma versión no cambia nada.
// Imprime JSON { version_anterior, version, cambio_version, cambios: [{ firma, de, a, respuesta }] }. Sin --escribir no
// escribe; con --escribir reescribe el libro mayor (JSON con 2 espacios y salto final): solo cambian `barrido` y las
// firmas cerradas, cada una en el estilo que ya tenía (una línea o bloque); si eso no calza, el archivo entero. Respuestas inválidas o
// .fabrica/VERSION ausente o inválida → 1 sin escribir. Sin archivo de respuestas = ninguna respuesta.
// Salida: 0 = bien · 1 = error · 2 = uso incorrecto.
// Respuestas, reglas FA y libro mayor son estado de la fábrica: con `rutas.fuente` en la config de --raiz se leen y
// escriben bajo esa carpeta (raizDeLaFabrica de config.mjs); `.fabrica/VERSION` es la de la copia que corre (la raíz).
// Sin la clave, todo en la raíz.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

import { raizDeLaFabrica } from './config.mjs'
import { leerVersion } from './manifiesto.mjs'

export const ARCHIVO = '.fabrica/brain/respuestas.json'
export const REGLAS = '.fabrica/brain/reglas.md'
export const REGISTRO = '.fabrica/aprendizajes/registro.json'
export const ES_TUYA = 'es tuya'
// Escalón de una firma que la fábrica cerró (FA o ficha). Va en plantilla porque el nombre coincide con un prefijo de
// rama de este repo y la prueba de portabilidad lo leería como palabra del proyecto: aquí es el nombre del escalón.
export const ESCALON_FABRICA = `fabrica`
export const ESCALON_LOCAL = 'captura'

const RE_FIRMA = /^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/
const RE_FA = /^FA-\d+$/
const RE_FICHA = /^ficha:([a-z0-9]+(-[a-z0-9]+)*)$/
const RE_DEF_FA = /^\s*-\s+\*\*(FA-\d+)\b/
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/
const CLAVES = ['_leeme', 'version', 'respuestas']
const USO = 'Uso: respuestas-fabrica.mjs validar [--raiz <dir>] · aplicar [--raiz <dir>] [--registro <archivo>] [--fecha AAAA-MM-DD] [--escribir]'

const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const leerTexto = (r) => fs.readFileSync(r, 'utf8').replace(/^﻿/, '')

/** FA que define reglas.md de la raíz (Set de «FA-nn»), o null si no se puede leer. */
export function faDefinidas(raiz) {
  let t
  try { t = leerTexto(path.join(raiz, REGLAS)) } catch { return null }
  const fa = new Set()
  for (const l of t.split(/\r?\n/)) { const m = RE_DEF_FA.exec(l); if (m) fa.add(m[1]) }
  return fa
}

/** Problemas de forma de un objeto de respuestas ([] = válido). `fa` = Set de FA definidas (null = no se pudo leer). */
export function problemasRespuestas(obj, fa) {
  if (!esObjeto(obj)) return ['el archivo debe ser un objeto { _leeme, version, respuestas }']
  const p = []
  for (const k of Object.keys(obj)) if (!CLAVES.includes(k)) p.push(`clave «${k}» de más (solo van ${CLAVES.join(', ')})`)
  if (typeof obj._leeme !== 'string' || !obj._leeme.trim()) p.push('«_leeme» debe ser un texto no vacío')
  if (obj.version !== 1) p.push('«version» debe ser 1')
  if (!esObjeto(obj.respuestas)) { p.push('«respuestas» debe ser un objeto firma → respuesta'); return p }
  for (const [firma, r] of Object.entries(obj.respuestas)) {
    if (!RE_FIRMA.test(firma)) p.push(`firma «${firma}»: debe tener la forma dominio/tema (minúsculas, dígitos y guiones)`)
    if (typeof r !== 'string') { p.push(`firma «${firma}»: la respuesta debe ser un texto`); continue }
    if (RE_FA.test(r)) {
      if (fa === null) p.push(`firma «${firma}»: no pude leer ${REGLAS} para comprobar ${r}`)
      else if (!fa.has(r)) p.push(`firma «${firma}»: ${r} no está definida en ${REGLAS}`)
    } else if (!RE_FICHA.test(r) && r !== ES_TUYA) {
      p.push(`firma «${firma}»: la respuesta «${r}» no es FA-<n>, ficha:<nombre> ni «${ES_TUYA}»`)
    }
  }
  return p
}

/** Lee y valida las respuestas de la raíz → { existe, respuestas, problemas }. */
export function leerRespuestas(raiz) {
  const ruta = path.join(raiz, ARCHIVO)
  if (!fs.existsSync(ruta)) return { existe: false, respuestas: {}, problemas: [] }
  let obj
  try { obj = JSON.parse(leerTexto(ruta)) } catch (e) { return { existe: true, respuestas: {}, problemas: [`no es JSON válido: ${e.message}`] } }
  const problemas = problemasRespuestas(obj, faDefinidas(raiz))
  return { existe: true, respuestas: problemas.length ? {} : obj.respuestas, problemas }
}

/** Cómo queda una firma enviada con su respuesta (copia; no toca otra clave). */
export function cerrarFirma(f, respuesta, { fecha, version }) {
  const n = { ...f }
  if (respuesta === ES_TUYA) Object.assign(n, { escalon: ESCALON_LOCAL, respuesta: ES_TUYA })
  else if (RE_FA.test(respuesta)) Object.assign(n, { escalon: ESCALON_FABRICA, fa: respuesta, destino_actual: respuesta })
  else Object.assign(n, { escalon: ESCALON_FABRICA, ficha: RE_FICHA.exec(respuesta)[1], destino_actual: respuesta })
  return Object.assign(n, { respondida: fecha, version_respuesta: version })
}

/** Aplica las respuestas al libro mayor (objeto) → { libro, resumen }. `libro` es una copia; sin cambio de versión, el mismo. */
export function aplicarRespuestas(libro, respuestas, { version, fecha }) {
  const anterior = esObjeto(libro.barrido) && typeof libro.barrido.version_fabrica === 'string' ? libro.barrido.version_fabrica : null
  const resumen = { version_anterior: anterior, version, cambio_version: anterior !== version, cambios: [] }
  if (!resumen.cambio_version) return { libro, resumen }
  const firmas = { ...(libro.firmas ?? {}) }
  for (const [nombre, f] of Object.entries(firmas)) {
    const r = Object.hasOwn(respuestas, nombre) ? respuestas[nombre] : null
    if (!r || !esObjeto(f) || f.escalon !== 'enviada') continue
    firmas[nombre] = cerrarFirma(f, r, { fecha, version })
    resumen.cambios.push({ firma: nombre, de: f.escalon, a: firmas[nombre].escalon, respuesta: r })
  }
  const nuevo = { ...libro, barrido: { ...(esObjeto(libro.barrido) ? libro.barrido : {}), version_fabrica: version } }
  if (libro.firmas !== undefined) nuevo.firmas = firmas
  return { libro: nuevo, resumen }
}

const sangria = (l) => /^\s*/.exec(l)[0]
const enLinea = (obj) => `{ ${Object.entries(obj).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`
const esPar = (trim) => { try { JSON.parse(`{${trim.replace(/,$/, '')}}`); return true } catch { return false } }

/** Reemplaza en `lineas` el valor de `clave` (con sangría `ind`, desde la línea `desde`) en el mismo estilo: una línea o bloque. */
function reemplazar(lineas, desde, ind, clave, valor) {
  const k = JSON.stringify(clave)
  const i = lineas.findIndex((l, n) => n >= desde && sangria(l) === ind && l.trim().startsWith(`${k}:`))
  if (i < 0) return false
  const unaLinea = esPar(lineas[i].trim())
  let fin = i
  if (!unaLinea) {
    for (fin = i + 1; fin < lineas.length && !(sangria(lineas[fin]) === ind && lineas[fin].trim().startsWith('}')); fin++);
    if (fin >= lineas.length) return false
  }
  const coma = lineas[fin].trim().endsWith(',') ? ',' : ''
  if (unaLinea) { lineas[i] = `${ind}${k}: ${enLinea(valor)}${coma}`; return true }
  if (editarClaves(lineas, i, fin, `${ind}  `, valor)) return true
  lineas.splice(i, fin - i + 1, ...`${ind}${k}: ${JSON.stringify(valor, null, 2)}${coma}`.split('\n').map((l, n) => (n ? `${ind}${l}` : l)))
  return true
}

/**
 * Objeto en bloque (líneas i..fin): cambia la línea de cada clave cuyo valor cambió y agrega las nuevas al final,
 * sin tocar las demás. false si una clave que cambia no está en una sola línea (entonces se reescribe el bloque).
 */
function editarClaves(lineas, i, fin, ind2, valor) {
  let viejo
  try { viejo = JSON.parse(`{${lineas.slice(i + 1, fin).join('\n')}}`) } catch { return false }
  const pares = new Map()
  for (let n = i + 1; n < fin; n++) {
    const t = lineas[n].trim()
    if (sangria(lineas[n]) !== ind2) continue
    const m = /^("(?:[^"\\]|\\.)*"):/.exec(t)
    if (m) pares.set(JSON.parse(m[1]), { n, unaLinea: esPar(t) })
  }
  const nuevas = []
  for (const [k, v] of Object.entries(valor)) {
    const p = pares.get(k)
    if (!p) { nuevas.push(`${ind2}${JSON.stringify(k)}: ${JSON.stringify(v)}`); continue }
    if (isDeepStrictEqual(viejo[k], v)) continue
    if (!p.unaLinea) return false
    const t = lineas[p.n].trim()
    lineas[p.n] = `${ind2}${JSON.stringify(k)}: ${JSON.stringify(v)}${t.endsWith(',') ? ',' : ''}`
  }
  if (!nuevas.length) return true
  let ultima = fin - 1
  while (ultima > i && !lineas[ultima].trim()) ultima--
  if (ultima > i && !lineas[ultima].trimEnd().endsWith(',')) lineas[ultima] = `${lineas[ultima].trimEnd()},`
  lineas.splice(fin, 0, ...nuevas.map((l, n) => (n < nuevas.length - 1 ? `${l},` : l)))
  return true
}

/**
 * Texto nuevo del libro mayor: cambia solo `barrido` y las firmas cerradas, sin reformatear el resto (como
 * sembrar-registro.mjs y entradas.mjs: el libro mayor real lleva líneas de una sola firma). Si no lo logra con
 * certeza (el resultado no es exactamente `nuevo`), lo escribe entero en JSON con 2 espacios.
 */
export function textoNuevo(texto, nuevo, cambios) {
  const entero = `${JSON.stringify(nuevo, null, 2)}\n`
  const bom = texto.startsWith('﻿') ? '﻿' : ''
  const cuerpo = bom ? texto.slice(1) : texto
  const eol = cuerpo.includes('\r\n') ? '\r\n' : '\n'
  const lineas = cuerpo.split(/\r?\n/)
  const iF = lineas.findIndex((l) => sangria(l) === '  ' && /^"firmas": \{\s*$/.test(l.trim()))
  if (!reemplazar(lineas, 0, '  ', 'barrido', nuevo.barrido)) return entero
  for (const { firma } of cambios) if (iF < 0 || !reemplazar(lineas, iF, '    ', firma, nuevo.firmas[firma])) return entero
  let salida = lineas.join(eol)
  if (!salida.endsWith(eol)) salida += eol
  try { if (!isDeepStrictEqual(JSON.parse(salida), nuevo)) return entero } catch { return entero }
  return bom + salida
}

function opciones(argv) {
  const o = { orden: null, raiz: null, registro: null, fecha: null, escribir: false }
  const valores = { '--raiz': 'raiz', '--registro': 'registro', '--fecha': 'fecha' }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (valores[a]) { if (!argv[i + 1] || argv[i + 1].startsWith('--')) return null; o[valores[a]] = argv[++i] }
    else if (a === '--escribir') o.escribir = true
    else if (!o.orden && ['validar', 'aplicar'].includes(a)) o.orden = a
    else return null
  }
  if (!o.orden || (o.fecha && !RE_FECHA.test(o.fecha))) return null
  if (o.orden === 'validar' && (o.registro || o.fecha || o.escribir)) return null
  return o
}

export function principal(argv, { cwd = process.cwd(), hoy = new Date().toISOString().slice(0, 10) } = {}) {
  const o = opciones(argv)
  if (!o) return { codigo: 2, salida: USO }
  const raiz = path.resolve(cwd, o.raiz ?? '.')
  const fallo = (texto) => ({ codigo: 1, salida: `ERROR: ${texto}` })
  let datos
  try { datos = raizDeLaFabrica(raiz) } catch (e) { return fallo(`no pude leer la config: ${e?.message ?? e}`) }
  const resp = leerRespuestas(datos)
  const malas = resp.problemas.length ? `${ARCHIVO} inválido: ${resp.problemas.join(' · ')}` : null

  if (o.orden === 'validar') {
    if (malas) return fallo(malas)
    const n = Object.keys(resp.respuestas).length
    return { codigo: 0, salida: resp.existe ? `OK · ${ARCHIVO}: ${n} respuesta(s) con forma válida` : `OK · no hay ${ARCHIVO} (ninguna respuesta)` }
  }

  if (malas) return fallo(`${malas}. No escribo nada.`)
  let version
  try { version = leerVersion(raiz) } catch (e) { return fallo(`${e.message}. No escribo nada.`) }
  const rutaLibro = o.registro ? path.resolve(cwd, o.registro) : path.join(datos, REGISTRO)
  let libro, texto
  try { texto = fs.readFileSync(rutaLibro, 'utf8'); libro = JSON.parse(texto.replace(/^﻿/, '')) } catch (e) { return fallo(`no pude leer el libro mayor «${rutaLibro}»: ${e?.code ?? e?.message ?? e}`) }
  if (!esObjeto(libro) || (libro.firmas !== undefined && !esObjeto(libro.firmas))) return fallo(`el libro mayor «${rutaLibro}» no es un objeto con «firmas»`)
  const { libro: nuevo, resumen } = aplicarRespuestas(libro, resp.respuestas, { version, fecha: o.fecha ?? hoy })
  if (o.escribir && resumen.cambio_version) fs.writeFileSync(rutaLibro, textoNuevo(texto, nuevo, resumen.cambios))
  return { codigo: 0, salida: JSON.stringify(resumen, null, 2) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { codigo, salida } = principal(process.argv.slice(2))
  if (codigo === 0) console.log(salida)
  else console.error(salida)
  process.exitCode = codigo
}
