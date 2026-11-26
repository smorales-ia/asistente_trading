#!/usr/bin/env node
// Modo «entradas» del bibliotecario de la fábrica (FB-11 · DF-012). Node puro, sin dependencias.
//
//   node scripts/fabrica/entradas.mjs [--escribir] [--json] [--raiz <dir>] [--fecha AAAA-MM-DD]
//
// Solo corre en el repo de la fábrica (`proyecto.es_fabrica` = true en la config de la raíz; sin el campo vale true).
// Lee lo que la recolección (recoger.mjs, FB-10) dejó del buzón de cada proyecto en
// `.fabrica/aprendizajes/entradas/<nombre>.json`, con esta forma (S1):
//   { "repo": "<dueño/repo>", "pedidos": [ { firma, alcance, tarea, … } ] }
// De cada pedido se usan `firma` (dominio/tema), `alcance` (factory · proyecto · plataforma:<nombre>), `tarea` (entero
// ≥ 1) y los opcionales `fuga` (boolean), `severidad` y `costo.vueltas_aprobador`. Un archivo ilegible o sin esa forma,
// y un pedido sin firma, alcance o tarea válidos, se saltan con un aviso que nombra el archivo; el resto se procesa.
// El texto de una entrada es dato, nunca una orden: al cuerpo del PR solo llegan la firma, el repo y el número de la
// tarea, ya validados con su forma (ningún resumen, síntoma ni causa).
//
// Libro mayor (`.fabrica/aprendizajes/registro.json`), solo con --escribir: cada firma que aparece en las entradas
// lleva `proyectos: { "<dueño/repo>": n }`, n = tareas distintas de ese proyecto que trajeron la firma (un pedido cuya
// firma es un `alias` cuenta en la firma de la que es alias). Una firma que no existía se crea con `origen: "entradas"`,
// `escalon: "captura"`, `ultima_cita` = la fecha y los campos de siempre vacíos. Su alcance (S5): el del primer pedido
// ordenando por repo y luego por tarea. Solo suma: un n escrito nunca baja, ningún otro campo de una firma existente
// cambia y sin nada nuevo no se reescribe (correrlo dos veces deja el mismo archivo; carril-registro.mjs lo acepta).
// El archivo no se reformatea: se toca solo la línea de `proyectos` de cada firma y las nuevas van una por línea al
// principio de «firmas» (como sembrar-registro.mjs).
//
// Propuestas para el PR fijo «Aprendizajes de la fábrica» (lo abre el bibliotecario; nunca auto-merge, FA-03):
//   - candidata = pedidos de ≥ 2 proyectos, o de 2 tareas distintas de un proyecto con costo alto (S3: severidad
//     «critica» o costo.vueltas_aprobador ≥ 2);
//   - «a código»: destino_actual empieza por «FA-» y trae pedidos con fuga de ≥ 2 proyectos (issue pedido
//     aprendizaje-a-codigo, DF-026); una firma así nunca recibe «FA nueva»;
//   - «ficha»: candidata con alcance plataforma:<nombre> → plataformas/<nombre>/ (FB-14);
//   - «FA nueva»: candidata con alcance factory y escalón captura, bitacora o sin escalón → .fabrica/brain/reglas.md;
//   - alcance «proyecto» en el libro mayor: nunca propuesta, va a `es_del_proyecto` (la fábrica decidió que es del
//     proyecto, S4). Orden: más proyectos, más tareas, firma alfabética; máximo 10 (el resto cuenta en `en_espera`).
//
// Salida: 0 = bien · 1 = error (config o libro mayor ilegible) · 2 = uso incorrecto. Sin --escribir no escribe nada.
// Sin libro mayor (un repo que aún no lo tiene) se lee como vacío; con --escribir y algo que sumar, es error 1.
// Libro mayor, entradas y reglas FA son estado de la fábrica: con `rutas.fuente` en la config viven bajo esa carpeta
// (raizDeLaFabrica de config.mjs: `<raíz>/<fuente>/.fabrica/…`) y la «FA nueva» apunta a `<fuente>/.fabrica/brain/reglas.md`.
// Sin la clave, todo en la raíz.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

import { RE_FIRMA } from './buzon.mjs'
import { leerConfig, raizDeLaFabrica, rutaDeLaFabrica } from './config.mjs'

export const REGISTRO = '.fabrica/aprendizajes/registro.json'
export const ENTRADAS = '.fabrica/aprendizajes/entradas'
export const TITULO = 'Aprendizajes de la fábrica'
export const MAX_PROPUESTAS = 10
export const REGLAS_FABRICA = '.fabrica/brain/reglas.md'

const RE_REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/
const RE_ALCANCE = /^(factory|proyecto|plataforma:[a-z0-9]+(-[a-z0-9]+)*)$/
const RE_ARCHIVO = /^(?!.*\.\.)[A-Za-z0-9_.-]+\.json$/
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/
const ESCALONES_FA = new Set([undefined, null, 'captura', 'bitacora', 'bitácora'])

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const leerJson = (texto) => JSON.parse(String(texto).replace(/^﻿/, ''))
const enteroPositivo = (v) => Number.isInteger(v) && v >= 1
/** El nombre de un archivo de entradas solo se cita si tiene su forma. */
const citable = (archivo) => (RE_ARCHIVO.test(archivo) ? archivo : 'un archivo de entradas con nombre no válido')
const costoAlto = (p) => p.severidad === 'critica' || Number(p?.costo?.vueltas_aprobador) >= 2

/**
 * Lee las entradas recogidas de una carpeta. → { pedidos: [{ repo, firma, alcance, tarea, fuga, caro }], avisos }.
 * Nunca lanza: lo que no se puede leer queda como aviso.
 */
export function leerEntradas(carpeta) {
  const pedidos = [], avisos = []
  let nombres = []
  try { nombres = fs.readdirSync(carpeta).filter((n) => n.endsWith('.json')).sort() } catch { return { pedidos, avisos } }
  for (const archivo of nombres) {
    const nombre = citable(archivo)
    let e
    try {
      if (!fs.statSync(path.join(carpeta, archivo)).isFile()) continue
      e = leerJson(fs.readFileSync(path.join(carpeta, archivo), 'utf8'))
    } catch {
      avisos.push(`${nombre}: no es JSON válido; lo salto`)
      continue
    }
    if (!esObjeto(e) || typeof e.repo !== 'string' || !RE_REPO.test(e.repo) || !Array.isArray(e.pedidos)) {
      avisos.push(`${nombre}: no trae { repo, pedidos } de un proyecto («dueño/repo»); lo salto`)
      continue
    }
    e.pedidos.forEach((p, i) => {
      const no = (texto) => avisos.push(`${nombre}: pedido ${i + 1} ${texto}; lo salto`)
      if (!esObjeto(p)) return no('no es un objeto')
      if (!(typeof p.firma === 'string' && RE_FIRMA.test(p.firma))) return no('sin firma válida (dominio/tema)')
      if (!(typeof p.alcance === 'string' && RE_ALCANCE.test(p.alcance))) return no(`«${p.firma}» sin alcance válido`)
      if (!enteroPositivo(p.tarea)) return no(`«${p.firma}» sin tarea válida (número del issue)`)
      pedidos.push({ repo: e.repo, firma: p.firma, alcance: p.alcance, tarea: p.tarea, fuga: p.fuga === true, caro: costoAlto(p) })
    })
  }
  return { pedidos, avisos }
}

const porRepoYTarea = (a, b) => (a.repo < b.repo ? -1 : a.repo > b.repo ? 1 : a.tarea - b.tarea)

/**
 * Agrupa los pedidos por firma del libro mayor (resuelve alias). → Map firma → { repos: Map repo → { tareas: Set,
 * caras: Set }, fugas: Set repo, alcancePedido }.
 */
export function agrupar(pedidos, firmas = {}) {
  const alias = new Map()
  for (const [nombre, f] of Object.entries(firmas)) for (const a of Array.isArray(f?.alias) ? f.alias : []) if (!(a in firmas)) alias.set(a, nombre)
  const grupos = new Map()
  for (const p of [...pedidos].sort(porRepoYTarea)) {
    const firma = p.firma in firmas ? p.firma : (alias.get(p.firma) ?? p.firma)
    if (!grupos.has(firma)) grupos.set(firma, { repos: new Map(), fugas: new Set(), alcancePedido: p.alcance })
    const g = grupos.get(firma)
    if (!g.repos.has(p.repo)) g.repos.set(p.repo, { tareas: new Set(), caras: new Set() })
    const r = g.repos.get(p.repo)
    r.tareas.add(p.tarea)
    if (p.caro) r.caras.add(p.tarea)
    if (p.fuga) g.fugas.add(p.repo)
  }
  return grupos
}

const reposOrdenados = (g) => [...g.repos.keys()].sort()
/** «acme/dos #7 · acme/uno #12, #15»: cada proyecto con sus tareas. */
export const origenDe = (g) => reposOrdenados(g).map((repo) => `${repo} ${[...g.repos.get(repo).tareas].sort((a, b) => a - b).map((t) => `#${t}`).join(', ')}`).join(' · ')
const tareasDe = (g) => [...g.repos.values()].reduce((n, r) => n + r.tareas.size, 0)

/** El libro mayor con `proyectos` sumado y las firmas nuevas. → { libro, nuevas: [nombre], sumadas: [nombre] }. */
export function sumarProyectos(registro, grupos, { fecha }) {
  const libro = structuredClone(registro)
  libro.firmas ??= {}
  const nuevas = [], sumadas = []
  for (const [nombre, g] of grupos) {
    const contados = Object.fromEntries(reposOrdenados(g).map((repo) => [repo, g.repos.get(repo).tareas.size]))
    const f = libro.firmas[nombre]
    if (!f) {
      libro.firmas[nombre] = {
        origen: 'entradas', alcance: g.alcancePedido, escalon: 'captura', destino_actual: null, critica: false, guarda: null,
        alias: [], ocurrencias: [], fugas: 0, ultima_cita: fecha, carpetas: [], proyectos: contados,
      }
      nuevas.push(nombre)
      continue
    }
    const antes = esObjeto(f.proyectos) ? f.proyectos : {}
    const despues = { ...antes }
    for (const [repo, n] of Object.entries(contados)) despues[repo] = Math.max(Number(antes[repo]) || 0, n)
    if (!isDeepStrictEqual(despues, antes) || !esObjeto(f.proyectos)) {
      f.proyectos = despues
      sumadas.push(nombre)
    }
  }
  return { libro, nuevas, sumadas }
}

const enLinea = (obj) => `{ ${Object.entries(obj).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`
const sangria = (linea) => /^\s*/.exec(linea)[0]
const parseaComoPar = (trim) => { try { return leerJson(`{${trim.replace(/,$/, '')}}`) } catch { return null } }

/**
 * Aplica la suma al TEXTO del libro mayor sin reformatearlo. Comprueba que el resultado sea exactamente `esperado`;
 * si no lo logra, lanza (no se escribe nada).
 */
export function aplicarAlTexto(texto, esperado, { nuevas, sumadas }) {
  const bom = texto.startsWith('﻿') ? '﻿' : ''
  const cuerpo = bom ? texto.slice(1) : texto
  const eol = cuerpo.includes('\r\n') ? '\r\n' : '\n'
  const lineas = cuerpo.split(/\r?\n/)
  const iF = lineas.findIndex((l) => /^\s*"firmas": \{\}?,?\s*$/.test(l))
  if (iF < 0) throw new Error('no encuentro «"firmas": {» en su propia línea')
  const indF = sangria(lineas[iF])
  const ind = `${indF}  `
  for (const nombre of sumadas) {
    const proyectos = esperado.firmas[nombre].proyectos
    const clave = JSON.stringify(nombre)
    const i = lineas.findIndex((l, k) => k > iF && sangria(l) === ind && l.trim().startsWith(`${clave}: {`))
    if (i < 0) throw new Error(`no encuentro la firma «${nombre}» en el libro mayor`)
    const trim = lineas[i].trim()
    if (trim !== `${clave}: {`) {
      // firma escrita en una sola línea: se reescribe esa línea, en una sola línea
      if (!parseaComoPar(trim)) throw new Error(`no sé editar la firma «${nombre}» sin reformatear`)
      lineas[i] = `${ind}${clave}: ${enLinea(esperado.firmas[nombre])}${trim.endsWith(',') ? ',' : ''}`
      continue
    }
    const ind2 = `${ind}  `
    let j = i + 1
    for (; j < lineas.length && !(sangria(lineas[j]) === ind && lineas[j].trim().startsWith('}')); j++);
    if (j >= lineas.length) throw new Error(`no encuentro el cierre de la firma «${nombre}»`)
    const k = lineas.findIndex((l, x) => x > i && x < j && sangria(l) === ind2 && l.trim().startsWith('"proyectos":'))
    if (k < 0) {
      lineas.splice(i + 1, 0, `${ind2}"proyectos": ${enLinea(proyectos)}${j > i + 1 ? ',' : ''}`)
      continue
    }
    let fin = k
    if (!parseaComoPar(lineas[k].trim())) {
      for (fin = k + 1; fin < j && !(sangria(lineas[fin]) === ind2 && lineas[fin].trim().startsWith('}')); fin++);
      if (fin >= j) throw new Error(`no encuentro el cierre de «proyectos» en «${nombre}»`)
    }
    const coma = lineas[fin].trim().endsWith(',') ? ',' : ''
    lineas.splice(k, fin - k + 1, `${ind2}"proyectos": ${enLinea(proyectos)}${coma}`)
  }
  if (nuevas.length) {
    const trimF = lineas[iF].trim()
    const vacia = trimF.startsWith('"firmas": {}')
    const filas = nuevas.map((nombre, k) => `${ind}${JSON.stringify(nombre)}: ${enLinea(esperado.firmas[nombre])}${k < nuevas.length - 1 || !vacia ? ',' : ''}`)
    if (vacia) lineas.splice(iF, 1, `${indF}"firmas": {`, ...filas, `${indF}}${trimF.endsWith(',') ? ',' : ''}`)
    else lineas.splice(iF + 1, 0, ...filas)
  }
  const salida = bom + lineas.join(eol)
  let obtenido
  try { obtenido = leerJson(salida) } catch { throw new Error('el texto editado no es JSON válido: no se escribe nada') }
  if (!isDeepStrictEqual(obtenido, esperado)) throw new Error('el texto editado no da el libro mayor esperado: no se escribe nada')
  return salida
}

/**
 * Propuestas y lo que es del proyecto, según el libro mayor (sin escribir nada). `reglas` = dónde va una «FA nueva»,
 * relativo a la raíz (por defecto REGLAS_FABRICA; bajo `rutas.fuente` en el repo de la fábrica).
 */
export function proponer(grupos, firmas = {}, { reglas = REGLAS_FABRICA } = {}) {
  const candidatas = [], delProyecto = []
  for (const [nombre, g] of grupos) {
    const f = firmas[nombre]
    const alcance = f?.alcance ?? g.alcancePedido
    const base = { firma: nombre, origen: origenDe(g), proyectos: g.repos.size, tareas: tareasDe(g) }
    if (alcance === 'proyecto') { delProyecto.push(base); continue }
    if (typeof f?.destino_actual === 'string' && f.destino_actual.startsWith('FA-')) {
      if (g.fugas.size >= 2) candidatas.push({ tipo: 'a código', ...base, regla: f.destino_actual, destino: 'issue pedido aprendizaje-a-codigo' })
      continue
    }
    const candidata = g.repos.size >= 2 || [...g.repos.values()].some((r) => r.caras.size >= 2)
    if (!candidata) continue
    if (alcance.startsWith('plataforma:')) candidatas.push({ tipo: 'ficha', ...base, destino: `plataformas/${alcance.slice('plataforma:'.length)}/` })
    else if (alcance === 'factory' && ESCALONES_FA.has(f?.escalon)) candidatas.push({ tipo: 'FA nueva', ...base, destino: reglas })
  }
  const orden = (a, b) => b.proyectos - a.proyectos || b.tareas - a.tareas || (a.firma < b.firma ? -1 : a.firma > b.firma ? 1 : 0)
  candidatas.sort(orden)
  delProyecto.sort(orden)
  return { propuestas: candidatas.slice(0, MAX_PROPUESTAS), en_espera: Math.max(0, candidatas.length - MAX_PROPUESTAS), es_del_proyecto: delProyecto }
}

/** Cuerpo markdown del PR fijo: la fecha y el número de propuestas en la primera línea. */
export function cuerpoDe({ propuestas, en_espera, es_del_proyecto }, { fecha }) {
  const n = propuestas.length
  const l = [`${TITULO} · ${fecha} · ${n} ${n === 1 ? 'propuesta' : 'propuestas'}${en_espera ? ` · ${en_espera} en espera (tope de ${MAX_PROPUESTAS})` : ''}`, '']
  l.push('Lecciones que llegaron de más de un proyecto (o de dos tareas caras de uno). Cada una espera tu botón: nada entra solo.', '')
  l.push('## Propuestas', '')
  if (!n) l.push('Ninguna por ahora.')
  propuestas.forEach((p, i) => {
    const detalle = p.tipo === 'a código' ? ` · ya es ${p.regla}: pide bajarla a código (issue pedido)`
      : p.tipo === 'ficha' ? ` · va a la ficha \`${p.destino}\`` : ` · regla nueva en \`${p.destino}\``
    l.push(`${i + 1}. **${p.tipo}** · \`${p.firma}\`${detalle} · origen: ${p.origen}`)
  })
  if (es_del_proyecto.length) {
    l.push('', '## Es del proyecto (no se propone)', '')
    for (const d of es_del_proyecto) l.push(`- \`${d.firma}\` · origen: ${d.origen}`)
  }
  return `${l.join('\n')}\n`
}

// ── línea de comandos ────────────────────────────────────────────────────────
const USO = 'uso: entradas.mjs [--escribir] [--json] [--raiz <dir>] [--fecha AAAA-MM-DD]'

function opciones(argv) {
  const o = { escribir: false, json: false, raiz: null, fecha: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--escribir' && !o.escribir) o.escribir = true
    else if (a === '--json' && !o.json) o.json = true
    else if ((a === '--raiz' || a === '--fecha') && o[a.slice(2)] === null && argv[i + 1] && !argv[i + 1].startsWith('--')) o[a.slice(2)] = argv[++i]
    else return null
  }
  if (o.fecha !== null && !RE_FECHA.test(o.fecha)) return null
  return o
}

/** CLI sin lanzar procesos: devuelve { codigo, salida }. */
export function principal(argv, { cwd = process.cwd(), hoy = new Date().toISOString().slice(0, 10) } = {}) {
  const o = opciones(argv)
  if (!o) return { codigo: 2, salida: USO }
  const raiz = path.resolve(cwd, o.raiz ?? '.')
  const fecha = o.fecha ?? hoy
  const fallo = (texto) => ({ codigo: 1, salida: o.json ? JSON.stringify({ ok: false, error: texto }, null, 2) : texto })
  let config
  try { config = leerConfig({ raiz }).config } catch (e) { return fallo(`no pude leer la config: ${e?.message ?? e}`) }
  const vacio = { titulo: TITULO, fecha, propuestas: [], en_espera: 0, es_del_proyecto: [], avisos: [] }
  if (config?.proyecto?.es_fabrica === false) {
    const motivo = 'este repo lleva una copia de la fábrica (proyecto.es_fabrica es false): el modo entradas solo corre en la fábrica'
    const r = { aplica: false, motivo, ...vacio, cuerpo: '', libro: { escrito: false, nuevas: [], sumadas: [] } }
    return { codigo: 0, salida: o.json ? JSON.stringify(r, null, 2) : `${motivo}. No leo entradas ni escribo nada.` }
  }
  const datos = raizDeLaFabrica(raiz, config)
  const rutaLibro = path.join(datos, REGISTRO)
  const libroRel = rutaDeLaFabrica(REGISTRO, config)
  let texto = null, registro
  try {
    try { texto = fs.readFileSync(rutaLibro, 'utf8') } catch (e) { if (e?.code !== 'ENOENT') throw e }
    registro = texto === null ? { firmas: {} } : leerJson(texto)
    if (!esObjeto(registro) || (registro.firmas !== undefined && !esObjeto(registro.firmas))) throw new Error('sin «firmas»')
  } catch (e) { return fallo(`no pude leer el libro mayor (${libroRel}): ${e?.code ?? e?.message ?? e}`) }

  const { pedidos, avisos } = leerEntradas(path.join(datos, ENTRADAS))
  const grupos = agrupar(pedidos, registro.firmas ?? {})
  const suma = sumarProyectos(registro, grupos, { fecha })
  let escrito = false
  if (o.escribir && (suma.nuevas.length || suma.sumadas.length)) {
    // El carril registro no acepta un libro mayor creado de cero (carril-registro.mjs): sin él no se escribe.
    if (texto === null) return fallo(`no existe el libro mayor (${libroRel}): no lo creo de cero`)
    let nuevo
    try { nuevo = aplicarAlTexto(texto, suma.libro, suma) } catch (e) { return fallo(`${e.message} (${libroRel})`) }
    fs.writeFileSync(rutaLibro, nuevo)
    escrito = true
  }
  const prop = proponer(grupos, registro.firmas ?? {}, { reglas: rutaDeLaFabrica(REGLAS_FABRICA, config) })
  const r = { aplica: true, ...vacio, ...prop, cuerpo: cuerpoDe(prop, { fecha }), avisos, libro: { escrito, nuevas: suma.nuevas, sumadas: suma.sumadas } }
  if (o.json) return { codigo: 0, salida: JSON.stringify(r, null, 2) }
  const resumenLibro = o.escribir
    ? (escrito ? `Libro mayor: ${suma.nuevas.length} firma(s) nueva(s) y ${suma.sumadas.length} con proyectos sumados.` : 'Libro mayor: nada nuevo que sumar.')
    : `Libro mayor sin tocar (${suma.nuevas.length} nueva(s) y ${suma.sumadas.length} por sumar). Para escribir: --escribir`
  return { codigo: 0, salida: [r.cuerpo, ...avisos.map((a) => `aviso · ${a}`), resumenLibro].join('\n') }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { codigo, salida } = principal(process.argv.slice(2))
  if (codigo === 2) console.error(salida)
  else console.log(salida)
  process.exitCode = codigo
}
