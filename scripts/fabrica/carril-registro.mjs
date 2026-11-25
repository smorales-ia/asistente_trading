// ¿El PR del carril «registro» del bibliotecario puede entrar solo a dev? (DF-012 · DF-016). Node puro.
//
//   node scripts/fabrica/carril-registro.mjs <base> <head> [--git <ruta-a-git>]
//
// El carril registro (rama `fabrica/bitacora`) solo AGREGA a la bitácora, actualiza el libro mayor del
// bibliotecario, corrige datos fechados de los temas del brain y, en un proyecto que no es la fábrica, agrega
// pedidos al buzón de salida (FB-08, sin incidentes · FB-09) y, en la fábrica, suma lo recogido de cada proyecto a
// sus entradas (FB-10, recoger.mjs; solo agrega): no cambia reglas (FA-03). Este script
// es el chequeo «solo agrega» que ese carril esperaba para el auto-merge. Salida JSON en stdout:
//   { ok, motivos: [{ archivo, regla }], archivos }
// ok = true solo si TODO archivo del diff cabe en lo permitido. Si no puede leer el diff, ok = false.
//
// Lo usa `.github/workflows/auto-merge.yml` desde la rama BASE (no desde el PR). Cambiar esta tabla es
// riesgo alto: la decide el responsable.
// El libro mayor y las entradas son estado de la fábrica: con `rutas.fuente` en la config (el repo de la fábrica) el
// carril los acepta solo bajo esa carpeta (`<fuente>/.fabrica/aprendizajes/…`); sin la clave, en la raíz, como siempre.
// La bitácora, los temas del brain, el puntaje de la batería y el buzón de salida son del repo: siguen en la raíz.
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { BUZON, RE_FIRMA, revisarBuzon, SIN_FIRMA } from './buzon.mjs'
import { filtrarPedidos } from './buzon-seguro.mjs'
import { carpetaDeLaFabrica, configFactory } from './config.mjs'
import { cambiosDesdeGit, elegirGit } from './riesgo.mjs' // elegirGit: en Windows sin git en el PATH, el de GitHub Desktop

// Archivos que el carril registro puede tocar y cómo.
export const BITACORA = 'docs/aprendizajes.md' // solo agregar (0 líneas borradas)
export const REGISTRO = '.fabrica/aprendizajes/registro.json' // libro mayor: solo lo escribe el bibliotecario
// Un tema del brain: `docs/brain/<tema>.md` sin subcarpeta (las reglas, las decisiones y las pruebas
// van por el carril reglas). El índice y el mapa generado de la Spec tampoco entran.
const TEMA_BRAIN = /^docs\/brain\/[^/]+\.md$/i
const NO_SON_TEMA = new Set(['docs/brain/indice.md', 'docs/brain/spec-mapa.md'])
// El puntaje de la batería ciega del barrido completo (AA1): un archivo NUEVO por día, nunca se edita ni borra.
export const METRICA_BATERIA = /^\.fabrica\/metricas\/bateria-\d{4}-\d{2}-\d{2}\.json$/
// Corregir un dato fechado es cambiar unas pocas líneas (valor + marca de verificado).
export const MAX_LINEAS_TEMA = 30
// Lo recogido del buzón de cada proyecto (FB-10, recoger.mjs): `entradas/<nombre>.json`, sin subcarpeta ni «..».
export const ENTRADAS = /^\.fabrica\/aprendizajes\/entradas\/(?!.*\.\.)[A-Za-z0-9_.-]+\.json$/

const escaparRe = (t) => t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
/**
 * Rutas del carril que son estado de la fábrica, bajo `carpeta` (la de `rutas.fuente`; '' = la raíz):
 * { registro: texto, entradas: RegExp }. Sin carpeta son REGISTRO y ENTRADAS tal cual.
 */
export function rutasDelCarril(carpeta = '') {
  if (!carpeta) return { registro: REGISTRO, entradas: ENTRADAS }
  return { registro: `${carpeta}/${REGISTRO}`, entradas: new RegExp(`^${escaparRe(`${carpeta}/`)}${ENTRADAS.source.slice(1)}`) }
}
/** La carpeta del estado de la fábrica según la config de este repo; si no se puede leer, la raíz (el resto falla cerrado). */
function carpetaPorDefecto() {
  try { return carpetaDeLaFabrica(configFactory()) } catch { return '' }
}

const normalizar = (ruta) => String(ruta || '').replace(/\\/g, '/').replace(/^\.\//, '')

/**
 * ¿`despues` es `antes` con texto agregado al final? Acepta que la última línea de `antes` no tuviera salto
 * de línea: git la cuenta como «borrada y vuelta a agregar» aunque su texto no cambie (31-oct-2026, PR #76).
 */
export function soloAgregaAlFinal(antes, despues) {
  if (antes == null || despues == null) return false
  if (despues.startsWith(antes)) return true
  return !antes.endsWith('\n') && despues.startsWith(`${antes}\n`)
}

/**
 * ¿El libro mayor nuevo solo SUMA? (AA3 · FA-03). El carril registro puede agregar firmas, ocurrencias,
 * alias, tareas procesadas y actualizar salud o barrido, pero no puede quitar lo que protege: una marca
 * «crítica», una firma, una lápida, ocurrencias o fugas, una tarea procesada, ni cambiar un alcance o la RO («ro»).
 * Eso va por el carril reglas (lo mergea el responsable). Devuelve la lista de problemas (vacía = ok).
 */
export function revisarRegistro(antesTexto, despuesTexto) {
  let antes, despues
  try { antes = JSON.parse(String(antesTexto).replace(/^﻿/, '')) } catch { return ['el libro mayor de la base no es JSON válido'] }
  try { despues = JSON.parse(String(despuesTexto).replace(/^﻿/, '')) } catch { return ['el libro mayor del PR no es JSON válido'] }
  const p = []
  const fA = antes?.firmas ?? {}, fD = despues?.firmas ?? {}
  for (const [nombre, a] of Object.entries(fA)) {
    const d = fD[nombre]
    if (!d) { p.push(`borra la firma «${nombre}»`); continue }
    if (a?.critica === true && d?.critica !== true) p.push(`quita la marca «crítica» de «${nombre}»`)
    if (a?.alcance !== undefined && d?.alcance !== a.alcance) p.push(`cambia el alcance de «${nombre}» (${a.alcance} → ${d?.alcance})`)
    if (a?.ro !== undefined && d?.ro !== a.ro) p.push(`cambia la regla de «${nombre}» (${a.ro} → ${d?.ro})`) // AA6: el enlace con su RO
    if ((d?.ocurrencias ?? []).length < (a?.ocurrencias ?? []).length) p.push(`borra ocurrencias de «${nombre}»`)
    if (Number(d?.fugas ?? 0) < Number(a?.fugas ?? 0)) p.push(`baja las fugas de «${nombre}» (${a.fugas} → ${d?.fugas ?? 0})`)
  }
  for (const ro of Object.keys(antes?.lapidas ?? {})) if (!(ro in (despues?.lapidas ?? {}))) p.push(`borra la lápida ${ro}`)
  const procD = new Set((despues?.tareas_procesadas ?? []).map(String))
  for (const t of antes?.tareas_procesadas ?? []) if (!procD.has(String(t))) p.push(`saca la tarea #${t} de tareas_procesadas (se volvería a procesar)`)
  const sesD = new Set(despues?.sesiones_procesadas ?? [])
  for (const s of antes?.sesiones_procesadas ?? []) if (!sesD.has(s)) p.push(`saca la sesión ${s} de sesiones_procesadas (se volvería a procesar)`)
  // AA7: un issue pedido es historia del circuito «lección a código»; se agrega o se anota, nunca se borra ni cambia de tipo.
  const pedD = new Map((Array.isArray(despues?.issues_pedidos) ? despues.issues_pedidos : []).map((x) => [x?.clave, x]))
  for (const a of Array.isArray(antes?.issues_pedidos) ? antes.issues_pedidos : []) {
    const d = pedD.get(a?.clave)
    if (!d) p.push(`borra el issue pedido «${a?.clave}»`)
    else if (d.tipo !== a.tipo) p.push(`cambia el tipo del issue pedido «${a.clave}» (${a.tipo} → ${d.tipo})`)
  }
  return p
}

/**
 * ¿La entrada recogida nueva solo agrega? (FB-10). `antesTexto` null = entrada nueva: basta que sea JSON con `repo`
 * (texto) y `pedidos` (lista de objetos, una firma por pedido). Con antes: `repo` no cambia y cada pedido de antes
 * sigue, con su firma y su mismo contenido. Devuelve la lista de problemas (vacía = ok); nunca cita un valor.
 */
export function revisarEntradas(antesTexto, despuesTexto) {
  const leer = (t) => JSON.parse(String(t).replace(/^﻿/, ''))
  const forma = (e) => e !== null && typeof e === 'object' && !Array.isArray(e) && typeof e.repo === 'string' && e.repo !== '' && Array.isArray(e.pedidos)
  const firmaCitable = (p) => (typeof p?.firma === 'string' && RE_FIRMA.test(p.firma) ? `«${p.firma}»` : SIN_FIRMA)
  let despues
  try { despues = leer(despuesTexto) } catch { return ['la entrada recogida no es JSON válido'] }
  if (!forma(despues)) return ['la entrada recogida no es un objeto { repo, pedidos } (repo texto, pedidos lista)']
  const p = []
  const vistas = new Set()
  despues.pedidos.forEach((x, i) => {
    if (x === null || typeof x !== 'object' || Array.isArray(x)) { p.push(`el pedido ${i + 1} no es un objeto`); return }
    if (vistas.has(x.firma)) p.push(`el pedido ${i + 1} ${firmaCitable(x)} repite una firma: un pedido por firma`)
    vistas.add(x.firma)
  })
  if (antesTexto == null) return p
  let antes
  try { antes = leer(antesTexto) } catch { return [...p, 'la entrada de la base no es JSON válido: no se puede comprobar que solo agrega'] }
  if (!forma(antes)) return [...p, 'la entrada de la base no trae { repo, pedidos }: no se puede comprobar que solo agrega']
  if (antes.repo !== despues.repo) p.push('cambia el repo de la entrada (una entrada es de un solo proyecto)')
  const porFirma = new Map(despues.pedidos.map((x) => [x?.firma, x]))
  antes.pedidos.forEach((a, i) => {
    const d = porFirma.get(a?.firma)
    if (!d) p.push(`quita el pedido ${i + 1} ${firmaCitable(a)} ya recogido`)
    else if (JSON.stringify(d) !== JSON.stringify(a)) p.push(`cambia el pedido ${i + 1} ${firmaCitable(a)} ya recogido (lo recogido no se edita)`)
  })
  return p
}

/**
 * Una entrada recogida: se crea (A) o se le agregan pedidos (M), nunca se borra ni se renombra; ningún pedido trae un
 * incidente (filtrarPedidos con la config de la raíz, igual que el buzón). Sin poder leerla, se rechaza (falla cerrado).
 */
function revisarEntradaDelCarril(ruta, estado, estadoOriginal, textos, no) {
  if (estado !== 'A' && estado !== 'M') {
    no(ruta, `estado «${estadoOriginal}»: una entrada recogida solo se crea o se le agregan pedidos (no se borra ni se renombra)`)
    return
  }
  let t = null
  try { t = textos ? textos(ruta) : null } catch { t = null }
  if (!t || t.despues == null) { no(ruta, 'no pude leer la entrada recogida: no se puede comprobar que solo agrega'); return }
  if (estado === 'M' && t.antes == null) { no(ruta, 'no pude leer la entrada recogida de la base: no se puede comprobar que solo agrega'); return }
  const problemas = revisarEntradas(estado === 'A' ? null : t.antes, t.despues)
  for (const problema of problemas) no(ruta, `${problema}: eso no entra por el carril registro`)
  if (problemas.length) return
  let config
  try { config = configFactory() } catch { no(ruta, 'no pude leer la config para revisar la entrada recogida'); return }
  const { pedidos } = JSON.parse(String(t.despues).replace(/^﻿/, ''))
  for (const i of filtrarPedidos(pedidos, { config }).incidentes)
    no(ruta, `incidente en la entrada recogida · ${i.tipo} · ${i.firma} · ${i.campo}: ese pedido no entra`)
}

/**
 * El buzón de salida (FB-08 · FB-09): se crea (A) o se le agregan pedidos (M), nunca se borra ni se renombra;
 * solo agrega al final, un pedido por firma (revisarBuzon) y ningún pedido trae un incidente (filtrarPedidos con la
 * config de la raíz). Sin poder leerlo antes y después, se rechaza (falla cerrado, igual que el libro mayor).
 */
function revisarBuzonDelCarril(ruta, estado, estadoOriginal, textos, no) {
  if (estado !== 'A' && estado !== 'M') {
    no(ruta, `estado «${estadoOriginal}»: el buzón de salida solo se crea o se le agregan pedidos (no se borra ni se renombra)`)
    return
  }
  let t = null
  try { t = textos ? textos(ruta) : null } catch { t = null }
  if (!t || t.despues == null) { no(ruta, 'no pude leer el buzón de salida: no se puede comprobar que solo agrega'); return }
  // En A solo cuenta el después; en M el de la base tiene que existir (si no, no hay con qué comparar).
  if (estado === 'M' && t.antes == null) { no(ruta, 'no pude leer el buzón de salida de la base: no se puede comprobar que solo agrega'); return }
  const problemas = revisarBuzon(estado === 'A' ? null : t.antes, t.despues)
  for (const problema of problemas) no(ruta, `${problema}: eso no entra por el carril registro`)
  let pedidos = []
  try {
    const d = JSON.parse(String(t.despues).replace(/^﻿/, ''))
    pedidos = Array.isArray(d?.pedidos) ? d.pedidos : []
  } catch { return } // revisarBuzon ya lo dejó como problema
  let config
  try { config = configFactory() } catch { no(ruta, 'no pude leer la config para revisar el buzón de salida'); return }
  // El incidente se nombra por tipo, firma y campo: nunca el valor encontrado.
  for (const i of filtrarPedidos(pedidos, { config }).incidentes)
    no(ruta, `incidente del buzón · ${i.tipo} · ${i.firma} · ${i.campo}: ese pedido se saca del buzón antes de enviarlo`)
}

/**
 * cambios: [{ estado, ruta, rutaAnterior?, agregadas?, borradas? }] (formato de riesgo.mjs).
 * opciones.textos(ruta) → { antes, despues } (contenido en la base y en el PR), para mirar la bitácora por
 * dentro cuando git cuenta líneas borradas y el libro mayor siempre. Sin ella, cualquier línea borrada en la
 * bitácora se rechaza, y todo cambio del libro mayor también (falla cerrado).
 * Devuelve { ok, motivos, archivos }.
 */
export function evaluarRegistro(cambios, { textos, carpeta = carpetaPorDefecto() } = {}) {
  const { registro: rutaRegistro, entradas: reEntradas } = rutasDelCarril(carpeta)
  const motivos = []
  const no = (archivo, regla) => motivos.push({ archivo, regla })
  if (!cambios.length) no('*', 'el PR no trae cambios')
  for (const c of cambios) {
    const ruta = normalizar(c.ruta)
    const estado = String(c.estado || 'M')[0].toUpperCase()
    const agregadas = Number(c.agregadas) || 0
    const borradas = Number(c.borradas) || 0
    if (METRICA_BATERIA.test(ruta)) {
      if (estado !== 'A') no(ruta, `estado «${c.estado}»: el puntaje de la batería solo se agrega como archivo nuevo`)
      continue
    }
    if (ruta === BUZON) {
      revisarBuzonDelCarril(ruta, estado, c.estado, textos, no)
      continue
    }
    if (reEntradas.test(ruta)) {
      revisarEntradaDelCarril(ruta, estado, c.estado, textos, no)
      continue
    }
    if (estado !== 'M') {
      // AA3: tampoco crea el libro mayor de cero (ya existe; uno nuevo no tendría con qué compararse)
      no(ruta, `estado «${c.estado}»: el carril registro solo modifica archivos (no borra, renombra ni crea)`)
      continue
    }
    if (ruta === BITACORA) {
      if (borradas > 0) {
        let t = null
        try { t = textos ? textos(ruta) : null } catch { t = null }
        if (!t || !soloAgregaAlFinal(t.antes, t.despues))
          no(ruta, `la bitácora es de solo agregar y el PR borra ${borradas} línea(s)`)
      }
    } else if (ruta === rutaRegistro) {
      // el libro mayor se reescribe entero por diseño (sin límite de líneas), pero solo puede SUMAR (AA3)
      let t = null
      try { t = textos ? textos(ruta) : null } catch { t = null }
      if (!t) no(ruta, 'no pude leer el libro mayor antes y después: no se puede comprobar que solo suma')
      else for (const problema of revisarRegistro(t.antes, t.despues)) no(ruta, `${problema}: eso va por el carril reglas`)
    } else if (TEMA_BRAIN.test(ruta) && !NO_SON_TEMA.has(ruta.toLowerCase())) {
      if (agregadas > MAX_LINEAS_TEMA || borradas > MAX_LINEAS_TEMA)
        no(ruta, `un dato fechado cambia pocas líneas; aquí +${agregadas}/−${borradas} (máx. ${MAX_LINEAS_TEMA})`)
    } else {
      no(ruta, `fuera del carril registro: va por el carril reglas (lo mergea ${configFactory().proyecto.responsable})`)
    }
  }
  return { ok: motivos.length === 0, motivos, archivos: cambios.length }
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────
export function principal(argv, { cwd = process.cwd(), carpeta = carpetaPorDefecto() } = {}) {
  const posicionales = []
  let git
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--git') git = argv[++i]
    else posicionales.push(argv[i])
  }
  if (posicionales.length !== 2) throw new Error('uso: carril-registro.mjs <base> <head> [--git <ruta>]')
  const [base, head] = posicionales
  if (!/^[\w./@^~-]+$/.test(base) || !/^[\w./@^~-]+$/.test(head) || base.startsWith('-') || head.startsWith('-'))
    throw new Error('base o head con caracteres no válidos')
  const gitBin = elegirGit({ explicito: git })
  const correr = (args) => execFileSync(gitBin, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  // Mismo punto de comparación que el diff de tres puntos (base...head): el ancestro común.
  const textos = (ruta) => {
    const comun = correr(['merge-base', base, head]).trim()
    // El buzón de salida (FB-08) y una entrada recogida (FB-10) pueden ser nuevos: si no existen en el ancestro común,
    // solo se leen desde head.
    if ((ruta === BUZON || rutasDelCarril(carpeta).entradas.test(ruta)) && !existeEn(comun, ruta)) return { antes: null, despues: correr(['show', `${head}:${ruta}`]) }
    return { antes: correr(['show', `${comun}:${ruta}`]), despues: correr(['show', `${head}:${ruta}`]) }
  }
  const existeEn = (commit, ruta) => {
    try { correr(['cat-file', '-e', `${commit}:${ruta}`]); return true } catch { return false }
  }
  return evaluarRegistro(cambiosDesdeGit(base, head, gitBin, cwd), { textos, carpeta })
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
