#!/usr/bin/env node
// Buzón de salida de un proyecto hacia la fábrica (FB-08). Node puro, sin dependencias.
//
// Cuando un proyecto que lleva una copia de la fábrica (`proyecto.es_fabrica` = false) aprende algo de alcance
// `factory` o `plataforma:<nombre>`, su bibliotecario lo anota como un pedido en el buzón y marca la firma como
// `enviada` en el libro mayor. El buzón solo AGREGA (los pedidos de antes no cambian ni se mueven) y lleva UN
// pedido por firma (la firma es la clave, como en los issues pedidos · DF-026). Viaja por el carril registro.
//
//   node scripts/fabrica/buzon.mjs revisar [--buzon <archivo>]   ¿el buzón está bien escrito?
//
// Salida: 0 = bien (o no hay buzón) · 1 = con problemas (uno por línea) o no se pudo leer · 2 = uso incorrecto.
// La seguridad de lo que viaja (claves, datos personales, adjuntos, producción) es de buzon-seguro.mjs (FB-09).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Ruta del buzón, relativa a la raíz del proyecto que lo escribe. */
export const BUZON = '.fabrica/aprendizajes/para-la-fabrica.json'

/** Las nueve claves de un pedido, todas obligatorias y sin otras. */
export const CLAVES_PEDIDO = ['firma', 'alcance', 'resumen', 'sintoma', 'causa_raiz', 'prevencion', 'evidencia', 'tarea', 'version_fabrica']
const CLAVES_RAIZ = ['version', 'pedidos']
const CLAVES_EVIDENCIA = ['ruta', 'linea']

// Las mismas formas que la captura (.fabrica/aprendizajes.schema.json): firma dominio/tema y nombre de una sesión.
export const RE_FIRMA = /^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/
const RE_SESION = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)*$/
// Solo viaja lo que no es del producto: `proyecto` se queda en el libro mayor del proyecto.
const RE_ALCANCE = /^(factory|plataforma:[a-z0-9]+(-[a-z0-9]+)*)$/
// La forma de .fabrica/VERSION (la misma RE_VERSION de manifiesto.mjs).
const RE_VERSION = /^\d+\.\d+\.\d+$/
export const MAX_RESUMEN = 200
// La firma y los nombres de clave son texto del proyecto: un mensaje los cita solo si tienen su forma; si no, podrían
// traer una clave o un dato y los mensajes llegan al log del CI (carril registro). Sin forma: estos textos fijos.
export const SIN_FIRMA = '(sin firma)'
export const RE_NOMBRE_CLAVE = /^[a-z_][a-z0-9_]{0,29}$/

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const textoLleno = (v) => typeof v === 'string' && v.trim() !== ''
const enteroPositivo = (v) => Number.isInteger(v) && v >= 1
const firmaCitable = (pedido) => esObjeto(pedido) && typeof pedido.firma === 'string' && RE_FIRMA.test(pedido.firma)
/** «nombre» si el nombre de la clave tiene su forma; si no, su posición (n = 1, 2…) sin el nombre. */
const claveDeMas = (k, n) => (RE_NOMBRE_CLAVE.test(k) ? `clave de más «${k}»` : `clave de más n.º ${n} (su nombre no se cita)`)
const extras = (objeto, permitidas) => Object.keys(objeto).flatMap((k, i) => (permitidas.includes(k) ? [] : [claveDeMas(k, i + 1)]))

/** Problemas de forma de un buzón ya leído (lista vacía = bien). Cada problema nombra la clave y, si la hay, la firma. */
export function validarBuzon(buzon) {
  if (!esObjeto(buzon)) return ['el buzón no es un objeto { version, pedidos }']
  const p = []
  for (const x of extras(buzon, CLAVES_RAIZ)) p.push(`${x} en la raíz del buzón`)
  if (buzon.version !== 1) p.push('version: debe ser 1')
  if (!Array.isArray(buzon.pedidos)) { p.push('pedidos: falta o no es una lista'); return p }
  buzon.pedidos.forEach((pedido, i) => {
    const firma = firmaCitable(pedido) ? ` «${pedido.firma}»` : ` ${SIN_FIRMA}`
    const no = (texto) => p.push(`pedido ${i + 1}${firma}: ${texto}`)
    if (!esObjeto(pedido)) { no('no es un objeto'); return }
    for (const k of CLAVES_PEDIDO) if (!Object.hasOwn(pedido, k)) no(`falta la clave «${k}»`)
    for (const x of extras(pedido, CLAVES_PEDIDO)) no(`${x} (un pedido trae solo ${CLAVES_PEDIDO.join(', ')})`)
    const tiene = (k) => Object.hasOwn(pedido, k)
    if (tiene('firma') && !(typeof pedido.firma === 'string' && RE_FIRMA.test(pedido.firma))) no('firma: debe tener la forma dominio/tema')
    if (tiene('alcance') && !(typeof pedido.alcance === 'string' && RE_ALCANCE.test(pedido.alcance)))
      no('alcance: debe ser «factory» o «plataforma:<nombre>» (lo de alcance «proyecto» no viaja)')
    if (tiene('resumen')) {
      if (!textoLleno(pedido.resumen)) no('resumen: debe ser un texto no vacío')
      else if (pedido.resumen.length > MAX_RESUMEN) no(`resumen: tiene ${pedido.resumen.length} caracteres (máx. ${MAX_RESUMEN})`)
    }
    for (const k of ['sintoma', 'causa_raiz', 'prevencion']) if (tiene(k) && !textoLleno(pedido[k])) no(`${k}: debe ser un texto no vacío`)
    if (tiene('evidencia')) {
      if (!Array.isArray(pedido.evidencia) || pedido.evidencia.length === 0) no('evidencia: debe ser una lista con al menos una ruta y línea')
      else pedido.evidencia.forEach((e, j) => {
        const donde = `evidencia[${j}]`
        if (!esObjeto(e)) { no(`${donde}: debe ser { ruta, linea }`); return }
        for (const x of extras(e, CLAVES_EVIDENCIA)) no(`${donde}: ${x} (la evidencia es solo ruta y línea, sin extracto)`)
        if (!textoLleno(e.ruta)) no(`${donde}.ruta: debe ser un texto no vacío`)
        if (!enteroPositivo(e.linea)) no(`${donde}.linea: debe ser un entero ≥ 1`)
      })
    }
    if (tiene('tarea') && !(enteroPositivo(pedido.tarea) || (typeof pedido.tarea === 'string' && RE_SESION.test(pedido.tarea))))
      no('tarea: debe ser el número del issue (entero ≥ 1) o el nombre de la captura de una sesión (AAAA-MM-DD-slug)')
    if (tiene('version_fabrica') && !(typeof pedido.version_fabrica === 'string' && RE_VERSION.test(pedido.version_fabrica)))
      no('version_fabrica: debe ser «X.Y.Z», el contenido de .fabrica/VERSION al enviar')
  })
  return p
}

/** JSON con las claves en orden: dos pedidos iguales dan el mismo texto aunque cambie el orden de sus claves. */
function canonico(v) {
  if (Array.isArray(v)) return `[${v.map(canonico).join(',')}]`
  if (esObjeto(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonico(v[k])}`).join(',')}}`
  return JSON.stringify(v)
}

const leer = (texto) => JSON.parse(String(texto).replace(/^﻿/, ''))
const firmaDe = (pedido) => (firmaCitable(pedido) ? pedido.firma : SIN_FIRMA)

/**
 * ¿El buzón nuevo es el de antes con pedidos agregados al final, un pedido por firma? `antesTexto` null o
 * undefined = buzón nuevo. Devuelve la lista de problemas (vacía = bien).
 */
export function revisarBuzon(antesTexto, despuesTexto) {
  let despues
  try { despues = leer(despuesTexto) } catch { return ['el buzón nuevo no es JSON válido'] }
  const p = validarBuzon(despues)
  const pedidosD = esObjeto(despues) && Array.isArray(despues.pedidos) ? despues.pedidos : []
  if (antesTexto != null) {
    let antes
    try { antes = leer(antesTexto) } catch { return [...p, 'el buzón de la base no es JSON válido: no se puede comprobar que solo agrega'] }
    if (!esObjeto(antes) || !Array.isArray(antes.pedidos)) p.push('el buzón de la base no trae la lista de pedidos: no se puede comprobar que solo agrega')
    else antes.pedidos.forEach((a, i) => {
      if (i >= pedidosD.length || canonico(a) !== canonico(pedidosD[i]))
        p.push(`el pedido «${firmaDe(a)}» de la base cambió o ya no está en su lugar (${i + 1}): el buzón solo agrega al final`)
    })
  }
  // Una firma sin su forma no se cuenta (validarBuzon ya la marcó) para no citarla aquí.
  const vistas = new Map()
  for (const [i, d] of pedidosD.entries()) {
    if (!firmaCitable(d)) continue
    vistas.set(d.firma, (vistas.get(d.firma) ?? 0) + 1)
    if (vistas.get(d.firma) === 2) p.push(`la firma «${d.firma}» tiene más de un pedido (el ${i + 1} repite): un pedido por firma`)
  }
  return p
}

// ── línea de comandos ────────────────────────────────────────────────────────
const USO = 'uso: buzon.mjs revisar [--buzon <archivo>]'

/** CLI sin lanzar procesos: devuelve { codigo, salida }. */
export function principal(argv, { cwd = process.cwd() } = {}) {
  const [orden, ...resto] = argv
  let archivo = null
  if (orden !== 'revisar') return { codigo: 2, salida: USO }
  for (let i = 0; i < resto.length; i++) {
    if (resto[i] === '--buzon' && archivo === null && resto[i + 1]) archivo = resto[++i]
    else return { codigo: 2, salida: USO }
  }
  const ruta = path.resolve(cwd, archivo ?? BUZON)
  let texto
  try { texto = fs.readFileSync(ruta, 'utf8') } catch (e) {
    if (e?.code === 'ENOENT') return { codigo: 0, salida: `OK · sin buzón (${archivo ?? BUZON}): nada que revisar.` }
    return { codigo: 1, salida: `no pude leer ${archivo ?? BUZON}: ${e?.code ?? e?.message}` }
  }
  const problemas = revisarBuzon(null, texto)
  if (problemas.length) return { codigo: 1, salida: problemas.join('\n') }
  const n = leer(texto).pedidos.length
  return { codigo: 0, salida: `OK · el buzón tiene ${n} ${n === 1 ? 'pedido' : 'pedidos'} bien escritos (uno por firma).` }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { codigo, salida } = principal(process.argv.slice(2))
  if (codigo === 0) console.log(salida)
  else console.error(salida)
  process.exit(codigo)
}
