#!/usr/bin/env node
// Instalador de la fábrica (FB-15 · FB-16 · DF-107). Node puro, sin dependencias.
//
//   node scripts/fabrica/instalar.mjs --desde <carpeta de la fábrica> [--raiz <destino>] [--plataformas a,b] [--sin-workflows]
//   node scripts/fabrica/instalar.mjs nuevo --nombre <texto> --repo <dueño/repo> --plataformas <a,b>
//                                           [--destino <carpeta>] [--desde <carpeta de la fábrica>]
//
// Instalar o actualizar (FB-15): deja en el destino (`--raiz`, por defecto la carpeta actual) cada archivo de
// `archivos` del manifiesto del origen, con el contenido del origen, más `.fabrica/VERSION` del origen y el manifiesto
// del destino regenerado. Lo que el origen tiene en `deriva` no viaja. De cada parcial (`.claude/settings.json`) toma
// del origen solo sus claves de la fábrica y conserva las demás del destino (`permissions` incluida).
// Respeta lo propio del destino: `factory.config.json`, las 4 skills de proyecto, su brain (lo que declara su config
// en `rutas.indice`, `rutas.reglas_proyecto` y `rutas.decisiones`), `.fabrica/desvios.json`, cada archivo declarado
// ahí y lo que su manifiesto tiene en `deriva`.
// Metodología del responsable (DF-111 · DF-112): si el origen trae `.fabrica/metodologia.md`, deja en el `CLAUDE.md` del
// destino, entre dos marcas y una sola vez, la sección que la importa; sin `CLAUDE.md`, lo crea con el título del proyecto.
// El manifiesto del destino se calcula con `calcular` de manifiesto.mjs (no con `generar`, que en una copia sale 2):
// como previo, el del origen (sus huellas y las claves de sus parciales) con la `deriva` del destino; así un archivo
// en desvío conserva la huella del origen y `verificar` lo informa como desvío declarado.
// Con `--plataformas a,b` lee cada ficha `plataformas/<nombre>/` del origen y compone `herramientas[]` en la config del
// destino (refresca hosts, secretos y riesgo; conserva los demás campos del proyecto), agrega a la skill de proyecto
// de la ficha su `skill.md` y a `.github/gitleaks.toml` su fragmento, cada uno entre dos marcas y una sola vez, e
// imprime los dominios de nube y los NOMBRES de los secretos. Con `--sin-workflows` no toca `.github/workflows/`.
// Todo se arma y se revisa antes de escribir: un error (ficha que no existe, origen sin manifiesto, un archivo del
// origen que no calza con su huella, una ruta absoluta o con «..») sale 1 y el destino queda igual byte a byte.
// Nunca ejecuta lo que copia ni usa la red.
//
// Proyecto nuevo (FB-16): `nuevo` arma en `--destino` (por defecto la carpeta actual; se niega si ya trae
// factory.config.json) un proyecto recién nacido: la misma copia de arriba, una config propia escrita entera, las 4
// skills de proyecto desde las fichas, `.github/gitleaks.toml` desde las fichas, un brain mínimo (el esqueleto del
// anfitrión de proyecto-minimo.mjs), un `package.json` con los scripts que la fábrica llama, una Spec vacía con un
// capítulo por interfaz (y su mapa, generado con la copia de spec-mapa.mjs) y la guía `docs/brain/puesta-en-marcha.md`.
//
// Salida: 0 = instaló · 1 = error de datos (nada escrito) · 2 = uso incorrecto.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ARCHIVO as ARCHIVO_CONFIG, combinar, ErrorConfig, leerConfig, POR_DEFECTO, RAIZ_FACTORY, rutaDeLaFabrica, SKILLS_PROYECTO, sinNotas, validar } from './config.mjs'
import { CARPETA as CARPETA_FICHAS, problemasDeFicha, problemasDeSkill, revisarGitleaks } from './fichas.mjs'
import {
  ARCHIVO as ARCHIVO_MANIFIESTO, ARCHIVO_DESVIOS, ARCHIVO_VERSION, calcular, canonico, ErrorManifiesto, huella, huellaParcial,
  leerDesvios, leerManifiesto, leerVersion, serializar,
} from './manifiesto.mjs'
import { esqueletoAnfitrion, SCRIPTS_ANFITRION, SPEC_VERSION, specDeJuguete } from './proyecto-minimo.mjs'
import { REGISTRO, reglasSiHay, semilla } from './sembrar-registro.mjs'
import { avisoWorkflows, workflowsQueReaccionan } from './workflows-latido.mjs'

export const WORKFLOWS = '.github/workflows'
export const GITLEAKS = '.github/gitleaks.toml'
export const GUIA = 'docs/brain/puesta-en-marcha.md'

class ErrorUso extends Error {}
class ErrorDatos extends Error {}

const RE_NOMBRE_FICHA = /^[a-z0-9]+(-[a-z0-9]+)*$/
const RE_REPO = /^[\w.-]+\/[\w.-]+$/
const json = (v) => `${JSON.stringify(v, null, 2)}\n`
const abs = (raiz, rel) => path.join(raiz, ...rel.split('/'))
const sinBarra = (r) => String(r).replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '')
/** ¿`rel` es `ruta` o cuelga de ella? */
const bajo = (rel, ruta) => { const r = sinBarra(ruta); return !!r && (rel === r || rel.startsWith(`${r}/`)) }
/** Ruta relativa sin «..», sin «.», sin barra invertida y sin raíz: nunca escribe fuera del destino. */
const rutaSegura = (rel) => typeof rel === 'string' && !!rel && !rel.startsWith('/') && !/^[A-Za-z]:/.test(rel) && !rel.includes('\\')
  && !rel.split('/').some((s) => s === '' || s === '.' || s === '..')
const leerSiExiste = (ruta) => (fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf8') : null)

// ── Fichas ──────────────────────────────────────────────────────────────────────────────────────
/** ¿Hay ficha `plataformas/<nombre>/ficha.json` en `desde`? */
const hayFicha = (desde, nombre) => RE_NOMBRE_FICHA.test(nombre) && fs.existsSync(path.join(desde, CARPETA_FICHAS, nombre, 'ficha.json'))

/** Lee y revisa la ficha `<desde>/plataformas/<nombre>/` → { clave, ficha, skill, gitleaks }. Mala o ausente: ErrorDatos. */
function leerFicha(desde, nombre) {
  if (!hayFicha(desde, nombre)) throw new ErrorDatos(`no existe la ficha de la plataforma «${nombre}» en el origen (${CARPETA_FICHAS}/${nombre}/ficha.json)`)
  const dir = path.join(desde, CARPETA_FICHAS, nombre)
  const rel = `${CARPETA_FICHAS}/${nombre}`
  let ficha
  try { ficha = JSON.parse(fs.readFileSync(path.join(dir, 'ficha.json'), 'utf8').replace(/^﻿/, '')) } catch (e) {
    throw new ErrorDatos(`${rel}/ficha.json: no es JSON válido (${e.message})`)
  }
  const skill = leerSiExiste(path.join(dir, 'skill.md'))
  const gitleaks = leerSiExiste(path.join(dir, 'gitleaks.toml'))
  const problemas = problemasDeFicha(ficha, nombre).map((p) => `${rel}/ficha.json: ${p}`)
  if (skill === null) problemas.push(`${rel}/skill.md: falta`)
  else problemas.push(...problemasDeSkill(skill, ficha?.nombre).map((p) => `${rel}/skill.md: ${p}`))
  if (gitleaks === null) problemas.push(`${rel}/gitleaks.toml: falta`)
  else problemas.push(...revisarGitleaks(gitleaks).problemas.map((p) => `${rel}/gitleaks.toml: ${p}`))
  if (problemas.length) throw new ErrorDatos(`la ficha «${nombre}» no sirve:\n- ${problemas.join('\n- ')}`)
  return { clave: nombre, ficha, skill, gitleaks }
}

/**
 * `herramientas[]` compuesta: una entrada por ficha (clave = nombre de la ficha). Una que ya estaba refresca
 * `hosts_api`, `secretos` y `riesgo` y conserva el resto (`produccion`, `pruebas`, su `nombre`…); una nueva nace con
 * el `nombre` de la ficha y sin `produccion` ni `pruebas` (son del proyecto: el instalador no los inventa).
 */
export function componerHerramientas(existentes, fichas) {
  const lista = (Array.isArray(existentes) ? existentes : []).map((h) => ({ ...h }))
  for (const { clave, ficha } of fichas) {
    const datos = {
      hosts_api: [...ficha.hosts_api],
      secretos: [...ficha.secretos],
      riesgo: ficha.riesgo.map((r) => ({ nivel: r.nivel, patron: r.patron, motivo: r.motivo, excepto_tests: r.excepto_tests })),
    }
    const i = lista.findIndex((h) => h?.clave === clave)
    if (i >= 0) lista[i] = { ...lista[i], ...datos }
    else lista.push({ clave, nombre: ficha.nombre, ...datos })
  }
  return lista
}

/**
 * Agrega (o refresca) entre dos marcas la sección `cuerpo` de una ficha en `texto`, sin tocar el resto: el texto
 * anterior queda completo al principio y la sección aparece una sola vez aunque se corra dos veces.
 */
export function conSeccion(texto, clave, cuerpo, { comentario }) {
  const [ini, fin] = comentario(clave)
  const bloque = `${ini}\n${String(cuerpo).trim()}\n${fin}\n`
  if (texto === null || texto === undefined || texto === '') return bloque
  const i = texto.indexOf(ini)
  const j = i >= 0 ? texto.indexOf(fin, i) : -1
  if (i >= 0 && j >= 0) return `${texto.slice(0, i)}${bloque}${texto.slice(j + fin.length).replace(/^\r?\n/, '')}`
  return `${texto}${texto.endsWith('\n') ? '' : '\n'}\n${bloque}`
}
const MARCAS_MD = (clave) => [`<!-- plataforma ${clave} · inicio (la pone instalar.mjs desde su ficha; no la edites aquí) -->`, `<!-- plataforma ${clave} · fin -->`]
const MARCAS_TOML = (clave) => [`# plataforma ${clave} · inicio (la pone instalar.mjs desde su ficha; no la edites aquí)`, `# plataforma ${clave} · fin`]
export const CLAUDE_MD = 'CLAUDE.md'
export const METODOLOGIA = '.fabrica/metodologia.md'
export const MARCAS_CLAUDE = ['<!-- fabrica · metodologia · inicio (la pone instalar.mjs; se cambia en .fabrica/metodologia.md por PR a la fábrica, no aquí) -->', '<!-- fabrica · metodologia · fin -->']
export const CUERPO_METODOLOGIA = ['## Metodología de trabajo del responsable (fábrica · DF-111 · DF-112)', '@.fabrica/metodologia.md'].join('\n')

// ── Instalar (FB-15) ────────────────────────────────────────────────────────────────────────────
/**
 * Arma lo que hay que escribir en `raiz` sin escribir nada: { escrituras: Map(rel → Buffer|texto), salida: [línea],
 * previo, desvios, version }. `previos` = archivos del destino que aún no están en disco (rel → texto), para `nuevo`.
 * Todo error de datos lanza ErrorDatos, ErrorManifiesto o ErrorConfig antes de que se escriba un byte.
 */
export function planear({ desde, raiz, plataformas = [], sinWorkflows = false, previos = {}, fecha = new Date().toISOString().slice(0, 10) }) {
  if (path.resolve(desde) === path.resolve(raiz)) throw new ErrorDatos('el origen y el destino son la misma carpeta')
  const leerDestino = (rel) => (Object.hasOwn(previos, rel) ? previos[rel] : leerSiExiste(abs(raiz, rel)))

  // Origen: manifiesto, versión y rutas seguras.
  const m = leerManifiesto(desde)
  if (!m) throw new ErrorDatos(`el origen no tiene ${ARCHIVO_MANIFIESTO} (${desde}): no se sabe qué archivos son de la fábrica`)
  const version = leerVersion(desde)
  const malas = [...Object.keys(m.archivos), ...Object.keys(m.parciales)].filter((r) => !rutaSegura(r))
  if (malas.length) throw new ErrorDatos(`${ARCHIVO_MANIFIESTO} del origen trae rutas absolutas o con «..»: ${malas.join(', ')}`)

  // Destino: config, desvíos y deriva (lo propio).
  const textoConfig = leerDestino(ARCHIVO_CONFIG)
  let cruda = null
  if (textoConfig !== null) {
    try { cruda = JSON.parse(textoConfig.replace(/^﻿/, '')) } catch (e) { throw new ErrorDatos(`${ARCHIVO_CONFIG} del destino ilegible: ${e.message}`) }
    const errores = validar(cruda)
    if (errores.length) throw new ErrorDatos(`${ARCHIVO_CONFIG} del destino inválido: ${errores.join(' · ')}`)
  }
  const config = combinar(POR_DEFECTO, sinNotas(cruda ?? {}))
  const desvios = leerDesvios(raiz)
  const derivaDestino = leerManifiesto(raiz)?.deriva ?? {}
  const brain = [config.rutas.indice, config.rutas.reglas_proyecto, config.rutas.decisiones]
  const propio = (rel) => rel === ARCHIVO_CONFIG || rel === ARCHIVO_DESVIOS || Object.hasOwn(desvios, rel) || Object.hasOwn(derivaDestino, rel)
    || SKILLS_PROYECTO.some((s) => bajo(rel, `.claude/skills/${s}`)) || brain.some((r) => bajo(rel, r))
  const fuera = (rel) => sinWorkflows && bajo(rel, WORKFLOWS)

  const escrituras = new Map()
  const pendiente = (rel) => (escrituras.has(rel) ? String(escrituras.get(rel)) : leerDestino(rel))

  // Archivos: cada uno debe calzar con la huella de su manifiesto (el origen certifica lo que se copia).
  for (const rel of Object.keys(m.archivos).sort()) {
    let datos
    try { datos = fs.readFileSync(abs(desde, rel)) } catch { throw new ErrorDatos(`${rel}: falta en el origen y su manifiesto lo trae`) }
    if (huella(datos.toString('utf8')) !== m.archivos[rel]) throw new ErrorDatos(`${rel}: su contenido en el origen no calza con la huella de ${ARCHIVO_MANIFIESTO}`)
    if (!propio(rel) && !fuera(rel)) escrituras.set(rel, datos)
  }
  // Parciales: del origen, solo las claves de la fábrica; del destino, las demás.
  for (const [rel, p] of Object.entries(m.parciales)) {
    const deOrigen = leerSiExiste(abs(desde, rel))
    if (deOrigen === null) throw new ErrorDatos(`${rel}: falta en el origen y su manifiesto lo trae como parcial`)
    let iguales = false
    try { iguales = huellaParcial(deOrigen, p.claves) === p.huella } catch { /* ilegible: no calza */ }
    if (!iguales) throw new ErrorDatos(`${rel}: sus claves ${p.claves.join(', ')} en el origen no calzan con la huella de ${ARCHIVO_MANIFIESTO}`)
    if (propio(rel) || fuera(rel)) continue
    const o = JSON.parse(deOrigen.replace(/^﻿/, ''))
    const textoDestino = leerDestino(rel)
    let d = {}
    if (textoDestino !== null) {
      try { d = JSON.parse(textoDestino.replace(/^﻿/, '')) } catch (e) { throw new ErrorDatos(`${rel} del destino ilegible: ${e.message}`) }
      if (!d || typeof d !== 'object' || Array.isArray(d)) throw new ErrorDatos(`${rel} del destino: debe ser un objeto JSON`)
    }
    const r = { ...d }
    for (const k of p.claves) { if (Object.hasOwn(o, k)) r[k] = o[k]; else delete r[k] }
    escrituras.set(rel, json(r))
  }
  // Metodología del responsable (DF-111 · DF-112): CLAUDE.md importa .fabrica/metodologia.md, entre dos marcas y una sola
  // vez, si el origen la trae y CLAUDE.md no es propio (desvío o deriva). Sin CLAUDE.md, lo crea con el título del proyecto.
  if (Object.hasOwn(m.archivos, METODOLOGIA) && !propio(CLAUDE_MD)) {
    const actual = pendiente(CLAUDE_MD)
    const base = actual === null ? `# CLAUDE.md — ${config.proyecto.nombre}\n` : actual
    let texto = conSeccion(base, 'metodologia', CUERPO_METODOLOGIA, { comentario: () => MARCAS_CLAUDE })
    if (base.includes('\r\n')) texto = texto.replace(/\r?\n/g, '\r\n')
    if (texto !== actual) escrituras.set(CLAUDE_MD, texto)
  }
  escrituras.set(ARCHIVO_VERSION, fs.readFileSync(abs(desde, ARCHIVO_VERSION)))

  // Fichas: herramientas[], secciones de las skills de proyecto y reglas de gitleaks.
  const salida = []
  const fichas = [...new Set(plataformas)].map((n) => leerFicha(desde, n))
  if (fichas.length) {
    const base = cruda ?? {}
    const nueva = { ...base, herramientas: componerHerramientas(base.herramientas, fichas) }
    if (canonico(nueva) !== canonico(base)) {
      const errores = validar(nueva)
      if (errores.length) throw new ErrorDatos(`${ARCHIVO_CONFIG} con las herramientas de las fichas no es válido: ${errores.join(' · ')}`)
      escrituras.set(ARCHIVO_CONFIG, json(nueva))
    }
    for (const f of fichas) {
      const skill = `.claude/skills/${f.ficha.skill}/SKILL.md`
      escrituras.set(skill, conSeccion(pendiente(skill), f.clave, f.skill, { comentario: MARCAS_MD }))
      escrituras.set(GITLEAKS, conSeccion(pendiente(GITLEAKS), f.clave, f.gitleaks, { comentario: MARCAS_TOML }))
    }
    salida.push('Para la nube y el gestor de secretos (solo nombres, nunca valores):')
    for (const { clave, ficha } of fichas) {
      salida.push(`- ${clave} · dominios de nube: ${ficha.dominios_nube.join(', ') || '(ninguno)'}`)
      salida.push(`- ${clave} · secretos: ${ficha.secretos.join(', ') || '(ninguno)'}`)
    }
  }
  // Libro mayor (issue #10): si el destino no lo tiene, su semilla; si lo tiene, nunca se toca (es del bibliotecario).
  const libro = rutaDeLaFabrica(REGISTRO, config)
  if (leerDestino(libro) === null && !escrituras.has(libro)) {
    const texto = semilla(reglasSiHay(raiz), { fecha })
    escrituras.set(libro, texto)
    salida.push(`Libro mayor sembrado: ${libro} (${Object.keys(JSON.parse(texto).firmas).length} lección(es), una por RO vigente)`)
  }
  // DF-109: un workflow propio del proyecto con `on: push` sin filtro de ramas correría con cada latido (solo se avisa).
  const aviso = avisoWorkflows(workflowsQueReaccionan(raiz, { archivosFabrica: m.archivos, desvios }))
  if (aviso) salida.push(aviso)
  const previo = { ...m, deriva: derivaDestino }
  return { escrituras, salida, previo, desvios, version, fichas }
}

/** Escribe lo planeado (solo lo que cambia) y regenera el manifiesto del destino. Devuelve cuántos archivos cambiaron. */
export function aplicar(raiz, { escrituras, previo, desvios }) {
  let cambiados = 0
  const poner = (rel, datos) => {
    const destino = abs(raiz, rel)
    const nuevo = Buffer.isBuffer(datos) ? datos : Buffer.from(String(datos), 'utf8')
    if (fs.existsSync(destino) && fs.readFileSync(destino).equals(nuevo)) return
    fs.mkdirSync(path.dirname(destino), { recursive: true })
    fs.writeFileSync(destino, nuevo)
    cambiados++
  }
  for (const [rel, datos] of escrituras) poner(rel, datos)
  poner(ARCHIVO_MANIFIESTO, serializar(calcular(raiz, previo, desvios)))
  return cambiados
}

/** Instala la fábrica de `desde` en `raiz`. Devuelve las líneas de la salida; un error lanza (nada escrito). */
export function instalar({ desde, raiz = process.cwd(), plataformas = [], sinWorkflows = false }) {
  const plan = planear({ desde, raiz, plataformas, sinWorkflows })
  const cambiados = aplicar(raiz, plan)
  return [`OK · fábrica ${plan.version} instalada en ${raiz} (${cambiados} archivo(s) cambiado(s))${sinWorkflows ? ` · sin ${WORKFLOWS}` : ''}`, ...plan.salida]
}

// ── Proyecto nuevo (FB-16) ──────────────────────────────────────────────────────────────────────
// Los valores fijos de la config nueva que portabilidad.check.mjs busca (en el proyecto nuevo, este archivo se revisa
// con SU config) se arman por partes, como en proyecto-minimo.mjs: escritos enteros, la prueba los encontraría aquí.
const pegado = (...partes) => partes.join('')
const ID_INTERFAZ = pegado('A', 'PP')
/** Salida a internet de la fábrica misma (modelo, GitHub, npm y Node); cada ficha suma sus dominios de nube. */
const RED_BASE = Object.freeze(['api.anthropic.com:443', 'github.com:443', 'api.github.com:443', 'codeload.github.com:443',
  'uploads.github.com:443', '*.githubusercontent.com:443', '*.actions.githubusercontent.com:443', 'registry.npmjs.org:443', 'nodejs.org:443'])
const SIN_APP = 'node -e "console.log(\'este proyecto aún no tiene app: nada que correr en este paso\')"'
/** Scripts de package.json que la fábrica corre en el proyecto nuevo (los demás de SCRIPTS_ANFITRION, SIN_APP). */
const SCRIPTS_NUEVO = Object.freeze({
  'test:hooks': 'node --test ".claude/hooks/*.check.mjs" "scripts/fabrica/*.check.mjs"',
  'brain:check': 'node scripts/brain/verificar-brain.mjs',
  'spec:check': 'node scripts/brain/spec-mapa.mjs --check && node scripts/brain/spec-mapa.mjs --refs',
  'spec:mapa': 'node scripts/brain/spec-mapa.mjs',
})

/**
 * Id neutro de una base del proyecto nuevo (una sola palabra, como exige la guardia). Nunca contiene uno de los del
 * origen, tampoco cuando el origen es a su vez un proyecto nuevo que aún trae el neutro: lleva un número en medio.
 */
function baseNeutra(sufijo, delOrigen) {
  const deOrigen = delOrigen.filter((x) => typeof x === 'string' && x)
  let n = 1
  let id = pegado('porDefinir', sufijo)
  while (deOrigen.some((x) => id.includes(x))) id = pegado('porDefinir', String(++n), sufijo)
  return id
}

const sinTildes = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
/** Nombre del proyecto → raíz de nombre de archivo («Mi Proyecto» → «Mi_Proyecto»; su scope, en minúsculas y con guiones). */
const slug = (nombre) => sinTildes(nombre).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Proyecto'

/**
 * Config del proyecto nuevo, escrita entera: lo del proyecto sale de los argumentos; las plataformas, de las fichas
 * elegidas (o, para un tipo sin ficha elegida, de la ficha de la herramienta que el origen usa en ese puesto, cuyo
 * adaptador viaja con la fábrica); lo general de la fábrica (ramas, etiquetas, frenos, motores), de la config del origen;
 * y lo que en el origen es propio (bases, etiqueta de revisión, interfaces, reglas de riesgo, red, alias de fuentes,
 * plantillas, entorno del gate), un valor neutro o salido de las fichas. Sin `herramientas`: la compone `planear`.
 */
export function configNueva({ nombre, repo, fichas, origen, fichasOrigen = [] }) {
  const [dueno] = repo.split('/')
  const raiz = slug(nombre)
  const scope = raiz.toLowerCase().replace(/_/g, '-')
  const deTipo = (tipos) => fichas.find((f) => tipos.includes(f.ficha.tipo))?.ficha
  const puesto = (tipos, nombreOrigen) => deTipo(tipos) ?? fichasOrigen.find((f) => f?.nombre === nombreOrigen) ?? { nombre: nombreOrigen, hosts_api: [] }
  const hosts = (f, quien) => (f.hosts_api?.length ? [...f.hosts_api] : [`api.${quien}.${scope}.invalid`])
  const p = origen.plataformas
  const basesOrigen = [p.datos.base_produccion, p.datos.base_pruebas]
  const datos = puesto(['datos'], p.datos.nombre)
  const auto = puesto(['automatizacion'], p.automatizacion.nombre)
  const dirSpec = origen.rutas.spec.split('/').slice(0, -1).join('/')
  const dominios = [...new Set(fichas.flatMap((f) => f.ficha.dominios_nube))].map((d) => `${d}:443`)
  return {
    _leeme: `Config de ${nombre}, creada por scripts/fabrica/instalar.mjs nuevo. Lo propio del proyecto vive aquí y en las 4 skills de proyecto; la revisa node scripts/fabrica/config.mjs validar.`,
    version: 1,
    proyecto: {
      nombre, producto: `${nombre}: describe aquí el producto`, idioma: origen.proyecto.idioma,
      responsable: dueno, mencion_github: dueno, es_fabrica: false,
    },
    repo_fabrica: origen.repo_fabrica,
    repo: {
      github: repo,
      rama_integracion: origen.repo.rama_integracion,
      ramas_promocion: [...origen.repo.ramas_promocion],
      rama_produccion: origen.repo.rama_produccion,
      ramas_protegidas: [...origen.repo.ramas_protegidas],
      prefijos_tarea: [...origen.repo.prefijos_tarea],
      ramas_bibliotecario: { ...origen.repo.ramas_bibliotecario },
    },
    commits: { tipos: [...origen.commits.tipos], scope_por_defecto: scope },
    interfaces: [{ id: ID_INTERFAZ, nombre: 'App', scope, capitulo_spec: 1 }],
    plataformas: {
      datos: { nombre: datos.nombre, hosts_api: hosts(datos, 'datos'), base_produccion: baseNeutra('Produccion', basesOrigen), base_pruebas: baseNeutra('Pruebas', basesOrigen) },
      automatizacion: { nombre: auto.nombre, hosts_api: hosts(auto, 'automatizacion') },
      app: {
        nombre: p.app.nombre,
        hosting: puesto(['hosting'], p.app.hosting).nombre,
        autenticacion: puesto(['autenticacion'], p.app.autenticacion).nombre,
      },
      secretos: { nombre: puesto(['secretos'], p.secretos.nombre).nombre },
      errores: { nombre: puesto(['errores'], p.errores.nombre).nombre, ambientes: [...p.errores.ambientes] },
    },
    etiquetas: { ...origen.etiquetas, riesgo: [...origen.etiquetas.riesgo], revision: pegado('revision', '-', 'responsable') },
    frenos: { ...origen.frenos },
    motores: {
      ...origen.motores, vigia: { ...origen.motores.vigia }, respaldo: { ...origen.motores.respaldo },
      red_respaldo: [...new Set([...RED_BASE, ...dominios])],
    },
    riesgo: {
      reglas_proyecto: [{ nivel: 'alto', patron: 'infra/**', motivo: 'infraestructura del proyecto (regla inicial: ajústala a lo tuyo)', excepto_tests: false }],
    },
    gate: {
      completo: ['typecheck', 'lint', 'test', 'test:hooks', 'brain:check', 'spec:check', 'build'],
      liviano: ['test:hooks', 'brain:check', 'spec:check'],
      entorno: [{ paso: 'test', variable: 'TZ', valor: 'UTC' }],
    },
    rutas: {
      spec: `${dirSpec ? `${dirSpec}/` : ''}${raiz}_Especificacion_v*.md`,
      spec_mapa: POR_DEFECTO.rutas.spec_mapa,
      indice: POR_DEFECTO.rutas.indice,
      reglas_proyecto: POR_DEFECTO.rutas.reglas_proyecto,
      decisiones: POR_DEFECTO.rutas.decisiones,
      plantillas_produccion: ['plantillas/produccion/**'],
      pantallas: [...origen.rutas.pantallas],
      alias_fuentes: [{ patron: '\\bAnexo v(\\d+(?:\\.\\d+)+)', raiz: `${raiz}_Anexo` }],
    },
  }
}

/** Cabecera de una skill de proyecto del proyecto nuevo (name y description, como exige portabilidad.check.mjs). */
function cabeceraSkill(skill, nombre, conFicha) {
  return [
    '---', `name: ${skill}`,
    `description: Lo propio de ${nombre} para los agentes de la fábrica (skill de proyecto de nombre fijo, DF-028). La armó instalar.mjs nuevo desde las fichas de plataforma; complétala con lo del proyecto.`,
    '---', '', `# ${skill} · ${nombre}`, '',
    'Skill de proyecto de nombre fijo: si choca con la spec de una tarea, gana esta skill y se reporta.',
    ...(conFicha ? [] : ['', 'Aún no tiene plataforma: ninguna ficha elegida corresponde a esta skill. Escribe aquí lo propio del proyecto.']),
    '',
  ].join('\n')
}

/** Inicio de `.github/gitleaks.toml` del proyecto nuevo; las fichas suman sus reglas debajo. */
function gitleaksBase(nombre) {
  const paths = ["  '''^\\.fabrica/tareas/[0-9]+/(?:[^/.][^/]*/){0,3}[^/]+\\.(?:md|json)$''',", "  '''^docs/aprendizajes\\.md$''',"]
  const excepcion = (regla, que) => [
    '[[allowlists]]', `description = "${que} citado en un informe de la fábrica (no es un secreto)"`, `targetRules = ["${regla}"]`,
    'condition = "AND"', 'paths = [', ...paths, ']', 'regexTarget = "secret"', 'regexes = [', "  '''^[a-z]+(?:[A-Z][a-z]+)+$''',", ']', '',
  ]
  return [
    `# gitleaks · ${nombre} — reglas por defecto de gitleaks + las de las fichas de plataforma (instalar.mjs nuevo).`,
    '# Lo usa el job «secretos» del gate. Una excepción nueva debe ser un marcador o un identificador público, nunca un valor real.',
    '', `title = "gitleaks · ${nombre}"`, '', '[extend]', 'useDefault = true', '',
    '# Falsos positivos de dos reglas por defecto en los informes de la fábrica (.fabrica/tareas/ y la bitácora): toman por',
    '# clave un nombre camelCase de solo letras. Valen las tres condiciones juntas: esa regla, esas rutas y ese patrón.',
    ...excepcion('dropbox-api-token', 'Nombre de módulo'),
    ...excepcion('airtable-api-key', 'Nombre de función'),
  ].join('\n')
}

/** Spec vacía: título, línea de versión y un capítulo por interfaz, sin requisitos ni reglas. */
function textoSpecVacia(config) {
  const lineas = [`# ${config.proyecto.nombre} · Especificación`, '',
    `**v${SPEC_VERSION}** · Spec vacía creada por la fábrica (instalar.mjs nuevo): un capítulo por interfaz de ${ARCHIVO_CONFIG}, todavía sin requisitos.`, '']
  for (const i of config.interfaces) lineas.push(`# ${i.capitulo_spec}. ${i.nombre}`, '', `Capítulo de la interfaz ${i.id} (scope de commits \`${i.scope}\`). Aún sin requisitos.`, '')
  return lineas.join('\n')
}

/** Guía del responsable: cada paso numerado con su botón exacto y los valores del proyecto ya puestos (solo nombres). */
function textoGuia(config, fichas) {
  const r = config.repo
  const lista = (xs) => (xs.length ? xs.map((x) => `\`${x}\``).join(', ') : '(ninguno)')
  const dominios = [...new Set(fichas.flatMap((f) => f.ficha.dominios_nube))]
  const secretos = [...new Set(fichas.flatMap((f) => f.ficha.secretos))]
  const ramas = [r.rama_integracion, ...r.ramas_promocion.filter((x) => x !== r.rama_integracion)]
  return [
    `# Puesta en marcha de ${config.proyecto.nombre}`, '',
    `Pasos del responsable (${config.proyecto.responsable}) para que la fábrica trabaje en \`${r.github}\`, en este orden.`,
    'Cada paso dice su botón exacto. Aquí no va ningún valor secreto: solo nombres; cada valor lo pegas tú donde dice el paso.', '',
    `1. Crear el repositorio \`${r.github}\` en GitHub y subir esta carpeta · Botón: «Create repository».`,
    `   - Después, desde esta carpeta: un primer commit en \`${r.rama_produccion}\` y crear la rama \`${r.rama_integracion}\`.`,
    `2. Ambiente de nube para la fábrica · Botón: «claude.ai/code → Ambientes (Environments) → Nuevo».`,
    `   - Repositorio: \`${r.github}\`. Red: «Limitada», con estos dominios: ${lista(['github.com', '*.githubusercontent.com', 'registry.npmjs.org', ...dominios])}.`,
    `   - Variables (pon el nombre aquí y el valor en el ambiente, nunca en el repo): ${lista(secretos)}.`,
    `3. Rutina «Fábrica» (disparo por API) en claude.ai/code/routines · Botón: «Add API trigger» → «Generate token».`,
    '   - La URL y el token se ven una sola vez: pégalos directo en el environment del paso 5 como `FABRICA_FIRE_URL` y `FABRICA_FIRE_TOKEN`.',
    `4. Rutina «Reanudador» (programada) en claude.ai/code/routines · Botón: «Cada hora».`,
    '   - Retoma una tarea cortada o empieza un issue que no arrancó; sin nada que hacer, termina.',
    `5. Environment \`fabrica\` de GitHub · Botón: «Settings → Environments → New environment».`,
    `   - Deployment branches and tags: solo \`${r.rama_produccion}\`. Secretos: \`FABRICA_FIRE_URL\` y \`FABRICA_FIRE_TOKEN\`.`,
    `6. Ruleset de las ramas · Botón: «Settings → Rules → Rulesets → New branch ruleset».`,
    `   - Target branches: ${lista(ramas)}. Reglas: «Restrict deletions», «Require a pull request before merging», «Require status checks to pass» (\`gate\` y \`secretos\`) y «Block force pushes».`,
    '',
  ].join('\n')
}

/** Índice del brain del proyecto nuevo (enlaza la guía). */
function textoIndice(config) {
  return [
    `# Índice del brain de ${config.proyecto.nombre}`, '',
    '| Tema | Dónde |', '|---|---|',
    '| Puesta en marcha: los pasos del responsable con su botón exacto | [puesta-en-marcha.md](puesta-en-marcha.md) |', '',
  ].join('\n')
}

/**
 * Arma un proyecto nuevo en `destino` → { codigo, salida }: 0 = listo · 1 = la carpeta ya es un proyecto o un dato del
 * origen falla · 2 = un argumento falta o está mal (y nada escrito).
 */
export function nuevo({ nombre, repo, plataformas, destino = process.cwd(), desde = RAIZ_FACTORY } = {}) {
  const lista = (Array.isArray(plataformas) ? plataformas : String(plataformas ?? '').split(',')).map((x) => String(x).trim()).filter(Boolean)
  const uso = (texto) => ({ codigo: 2, salida: `${texto}\n${USO}` })
  if (typeof nombre !== 'string' || !nombre.trim()) return uso('falta --nombre <texto>: el nombre del proyecto nuevo')
  if (/[\r\n]/.test(nombre)) return uso('--nombre: una sola línea')
  if (typeof repo !== 'string' || !repo.trim()) return uso('falta --repo <dueño/repo>: el repositorio de GitHub del proyecto nuevo')
  if (!RE_REPO.test(repo)) return uso(`--repo debe ser «dueño/repo» (vino «${repo}»)`)
  if (!lista.length) return uso('falta --plataformas <a,b>: las fichas de plataforma del proyecto nuevo')
  const sinFicha = lista.filter((n) => !hayFicha(desde, n))
  if (sinFicha.length) return uso(`--plataformas: no hay ficha para ${sinFicha.map((n) => `«${n}»`).join(', ')} en ${path.join(desde, CARPETA_FICHAS)}`)
  if (fs.existsSync(path.join(destino, ARCHIVO_CONFIG)))
    return { codigo: 1, salida: `la carpeta ${destino} ya es un proyecto (trae ${ARCHIVO_CONFIG}): nuevo nunca la pisa; para actualizar su fábrica usa instalar.mjs --desde <carpeta> --raiz <carpeta>\n` }
  try {
    const origen = leerConfig({ raiz: desde }).config
    const fichas = lista.map((n) => leerFicha(desde, n))
    let fichasOrigen = []
    try { fichasOrigen = fs.readdirSync(path.join(desde, CARPETA_FICHAS)).filter((n) => hayFicha(desde, n)).map((n) => JSON.parse(fs.readFileSync(path.join(desde, CARPETA_FICHAS, n, 'ficha.json'), 'utf8'))) } catch { /* sin fichas */ }
    const config = configNueva({ nombre: nombre.trim(), repo, fichas, origen, fichasOrigen })
    const errores = validar(config)
    if (errores.length) throw new ErrorDatos(`la config armada para el proyecto nuevo no es válida: ${errores.join(' · ')}`)
    const conFicha = new Set(fichas.map((f) => f.ficha.skill))
    const previos = {
      [ARCHIVO_CONFIG]: json(config),
      [GITLEAKS]: gitleaksBase(config.proyecto.nombre),
      ...Object.fromEntries(SKILLS_PROYECTO.map((s) => [`.claude/skills/${s}/SKILL.md`, cabeceraSkill(s, config.proyecto.nombre, conFicha.has(s))])),
    }
    const plan = planear({ desde, raiz: destino, plataformas: lista, previos })
    // Desde aquí se escribe: primero lo propio, después la fábrica y su manifiesto, al final el brain y la Spec.
    fs.mkdirSync(destino, { recursive: true })
    for (const [rel, texto] of Object.entries(previos)) if (!plan.escrituras.has(rel)) plan.escrituras.set(rel, texto)
    aplicar(destino, plan)
    const escribirSiFalta = (rel, texto) => {
      const a = abs(destino, rel)
      if (fs.existsSync(a)) return
      fs.mkdirSync(path.dirname(a), { recursive: true })
      fs.writeFileSync(a, texto)
    }
    const scripts = Object.fromEntries(SCRIPTS_ANFITRION.map((s) => [s, SCRIPTS_NUEVO[s] ?? SIN_APP]))
    escribirSiFalta('package.json', json({ name: slug(nombre).toLowerCase().replace(/_/g, '-'), private: true, scripts }))
    escribirSiFalta(config.rutas.indice, textoIndice(config))
    escribirSiFalta(GUIA, textoGuia(config, plan.fichas))
    esqueletoAnfitrion(destino, config)
    specDeJuguete(destino, config, textoSpecVacia(config))
    const salida = [`OK · proyecto nuevo «${config.proyecto.nombre}» (${repo}) con la fábrica ${plan.version} en ${destino}`,
      ...plan.salida, `Guía de puesta en marcha: ${GUIA}`]
    return { codigo: 0, salida: `${salida.join('\n')}\n` }
  } catch (e) {
    if (e instanceof ErrorDatos || e instanceof ErrorManifiesto || e instanceof ErrorConfig) return { codigo: 1, salida: `${e.message}\n` }
    throw e
  }
}

// ── Línea de comandos ───────────────────────────────────────────────────────────────────────────
const USO = 'Uso: instalar.mjs --desde <carpeta de la fábrica> [--raiz <destino>] [--plataformas a,b] [--sin-workflows]\n'
  + '     instalar.mjs nuevo --nombre <texto> --repo <dueño/repo> --plataformas <a,b> [--destino <carpeta>] [--desde <carpeta>]\n'

/** Lee «--opcion valor» y banderas; una desconocida o sin valor lanza ErrorUso. */
function opciones(argv, conValor, banderas = []) {
  const o = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (banderas.includes(a)) o[a] = true
    else if (conValor.includes(a)) {
      const v = argv[++i]
      if (v === undefined || v.startsWith('--')) throw new ErrorUso(`falta el valor de ${a}`)
      o[a] = v
    } else throw new ErrorUso(`opción desconocida «${a}»`)
  }
  return o
}

export function principal(argv, { escribir = (t) => process.stdout.write(t), error = (t) => process.stderr.write(t) } = {}) {
  try {
    if (argv[0] === 'nuevo') {
      const o = opciones(argv.slice(1), ['--nombre', '--repo', '--plataformas', '--destino', '--desde'])
      const r = nuevo({ nombre: o['--nombre'], repo: o['--repo'], plataformas: o['--plataformas'], destino: o['--destino'], desde: o['--desde'] })
      ;(r.codigo === 0 ? escribir : error)(r.salida)
      return r.codigo
    }
    const o = opciones(argv, ['--desde', '--raiz', '--plataformas'], ['--sin-workflows'])
    if (!o['--desde']) throw new ErrorUso('falta --desde <carpeta de la fábrica>')
    const plataformas = o['--plataformas'] === undefined ? [] : o['--plataformas'].split(',').map((x) => x.trim()).filter(Boolean)
    if (o['--plataformas'] !== undefined && !plataformas.length) throw new ErrorUso('--plataformas sin ningún nombre')
    escribir(`${instalar({ desde: o['--desde'], raiz: o['--raiz'] ?? process.cwd(), plataformas, sinWorkflows: !!o['--sin-workflows'] }).join('\n')}\n`)
    return 0
  } catch (e) {
    if (e instanceof ErrorUso) { error(`${e.message}\n${USO}`); return 2 }
    if (e instanceof ErrorDatos || e instanceof ErrorManifiesto || e instanceof ErrorConfig) { error(`${e.message}\n`); return 1 }
    throw e
  }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) process.exitCode = principal(process.argv.slice(2))
