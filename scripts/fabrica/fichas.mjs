#!/usr/bin/env node
// Fichas de plataforma (FB-14 · DF-107). Node puro, sin dependencias.
//
//   node scripts/fabrica/fichas.mjs revisar [--raiz <dir>] [--json]
//
// Una ficha es la carpeta `plataformas/<clave>/` de una herramienta (base de datos, orquestador, autenticación,
// secretos, errores u hosting), con cuatro archivos:
//   ficha.json     { version: 1, clave, nombre, tipo, skill, hosts_api, patron_produccion, dominios_nube, secretos, riesgo }
//                  clave        = el nombre de la carpeta (minúsculas, dígitos y guiones);
//                  tipo → skill  datos → plataforma-datos · automatizacion → plataforma-automatizacion ·
//                               autenticacion, secretos, errores y hosting → stack-app;
//                  hosts_api    hosts de su API (minúsculas, sin esquema ni ruta; puede ser []);
//                  patron_produccion  expresión regular (texto) de la forma del id de producción, o null;
//                  dominios_nube      lo que la red de la nube debe dejar pasar (host o «*.host»; puede ser []);
//                  secretos     NOMBRES de variables (mayúsculas, dígitos y «_»), nunca un valor;
//                  riesgo       reglas con la forma de `riesgo.reglas_proyecto` de la config
//                               ({ nivel: alto|medio, patron, motivo, excepto_tests });
//                  ninguna otra clave, salvo las notas que empiezan con «_».
//   skill.md       una sección para pegar en la skill de su tipo: su primera línea no vacía es «## <nombre>», sin frontmatter.
//   gitleaks.toml  un fragmento para sumar al de un proyecto: sin `title` ni `[extend]`; al menos un `[[rules]]` (con
//                  `id` y `regex`) o `[[allowlists]]`, o la línea «# sin regla propia: <motivo>». Un `id` no se repite
//                  entre fichas.
//   adaptador.yml  un modelo de workflow (DF-019) que no corre: primera línea «# Modelo de adaptador…», claves `name:`,
//                  `on:`, `permissions:` y `jobs:`; cada `secrets.<X>` está en `secretos`; nunca `pull_request_target`;
//                  ninguna línea `branches:` o `ref:` nombra una rama de la config (se escribe «<integración>»).
// Una ficha no nombra un proyecto: ninguno de sus archivos trae una palabra de la config de la raíz (nombre del
// proyecto, responsable, mención, repo y su dueño, scopes, interfaces, ids de las bases, los hosts que ninguna ficha
// declara y, si hay `herramientas[]`, sus ids de producción y de pruebas) ni cita una regla, una decisión o la Spec de
// un proyecto. El nombre de la herramienta sí vale: es de lo que trata la ficha.
// Además, cada respuesta `ficha:<nombre>` de `.fabrica/brain/respuestas.json` apunta a una ficha que existe.
//
// Salida: 0 = «OK · N fichas revisadas» (sin carpeta: «OK · sin fichas») · 1 = una línea por problema, con la ruta
// del archivo y el campo o la palabra · 2 = uso incorrecto. Con --json: { ok, fichas, problemas }.
// FB-15 (el instalador) importa leerFichas y revisarFichas.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ErrorConfig, esPalabraDeLaFabrica, leerConfig, RAIZ_FACTORY } from './config.mjs'
import { ARCHIVO as ARCHIVO_RESPUESTAS } from './respuestas-fabrica.mjs'

export const CARPETA = 'plataformas'
export const ARCHIVOS = Object.freeze(['ficha.json', 'skill.md', 'gitleaks.toml', 'adaptador.yml'])
/** Tipo de herramienta → skill de proyecto que recibe su skill.md. */
export const TIPOS = Object.freeze({
  datos: 'plataforma-datos',
  automatizacion: 'plataforma-automatizacion',
  autenticacion: 'stack-app',
  secretos: 'stack-app',
  errores: 'stack-app',
  hosting: 'stack-app',
})
export const CAMPOS = Object.freeze(['version', 'clave', 'nombre', 'tipo', 'skill', 'hosts_api', 'patron_produccion', 'dominios_nube', 'secretos', 'riesgo'])
const CAMPOS_REGLA = ['nivel', 'patron', 'motivo', 'excepto_tests']

const RE_CLAVE = /^[a-z0-9]+(-[a-z0-9]+)*$/
const RE_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/
const RE_DOMINIO = /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/
const RE_VARIABLE = /^[A-Z][A-Z0-9_]*$/
const RE_FICHA = /^ficha:([a-z0-9]+(-[a-z0-9]+)*)$/
// Citas a un cerebro de proyecto: reglas, decisiones y la Spec (el signo de sección va escapado).
const RE_CITAS = [/\b(?:RO|ADR)-\d+/, /\bSpec §/]

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const leerTexto = (ruta) => { try { return fs.readFileSync(ruta, 'utf8').replace(/^﻿/, '') } catch { return null } }
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const palabra = (s, flags = '') => new RegExp(`(?<![\\w-])${escapar(s)}(?![\\w-])`, flags)
const textos = (x) => (typeof x === 'string' ? [x] : Array.isArray(x) ? x.filter((y) => typeof y === 'string') : [])

/**
 * Fichas de una raíz: null si no hay carpeta `plataformas/`; si no, una por subcarpeta (en orden) con
 * { clave, rel, textos: { <archivo>: texto | null }, ficha: objeto | null, errorJson: texto | null }.
 */
export function leerFichas(raiz) {
  const dir = path.join(raiz, CARPETA)
  let entradas
  try { entradas = fs.readdirSync(dir, { withFileTypes: true }) } catch { return null }
  return entradas.filter((e) => e.isDirectory()).map((e) => e.name).sort().map((clave) => {
    const rel = `${CARPETA}/${clave}`
    const t = Object.fromEntries(ARCHIVOS.map((a) => [a, leerTexto(path.join(dir, clave, a))]))
    let ficha = null
    let errorJson = null
    if (t['ficha.json'] !== null) {
      try { ficha = JSON.parse(t['ficha.json']) } catch (e) { errorJson = e.message }
    }
    return { clave, rel, textos: t, ficha, errorJson }
  })
}

/** Problemas de un ficha.json ya leído (textos sin la ruta). */
export function problemasDeFicha(f, clave) {
  if (!esObjeto(f)) return ['debe ser un objeto JSON']
  const p = []
  for (const k of Object.keys(f)) if (!k.startsWith('_') && !CAMPOS.includes(k)) p.push(`«${k}» es una clave desconocida (solo van ${CAMPOS.join(', ')} y notas «_…»)`)
  for (const k of CAMPOS) if (!Object.hasOwn(f, k)) p.push(`«${k}» falta`)
  const tiene = (k) => Object.hasOwn(f, k)
  if (tiene('version') && f.version !== 1) p.push('«version» debe ser 1')
  if (tiene('clave') && f.clave !== clave) p.push(`«clave» debe ser el nombre de su carpeta, «${clave}» (vino ${JSON.stringify(f.clave)})`)
  if (tiene('nombre') && (typeof f.nombre !== 'string' || !f.nombre.trim() || /[\r\n]/.test(f.nombre))) p.push('«nombre» debe ser un texto no vacío, en una sola línea')
  const tipoValido = tiene('tipo') && Object.hasOwn(TIPOS, f.tipo)
  if (tiene('tipo') && !tipoValido) p.push(`«tipo» debe ser uno de ${Object.keys(TIPOS).join(', ')} (vino ${JSON.stringify(f.tipo)})`)
  if (tiene('skill') && tipoValido && f.skill !== TIPOS[f.tipo]) p.push(`«skill» de una ficha de tipo «${f.tipo}» es «${TIPOS[f.tipo]}» (vino ${JSON.stringify(f.skill)})`)
  if (tiene('skill') && !tipoValido && !Object.values(TIPOS).includes(f.skill)) p.push(`«skill» debe ser una de ${[...new Set(Object.values(TIPOS))].join(', ')}`)
  const lista = (k, re, que, { eco = true } = {}) => {
    if (!tiene(k)) return
    if (!Array.isArray(f[k])) { p.push(`«${k}» debe ser una lista`); return }
    f[k].forEach((x, i) => { if (typeof x !== 'string' || !re.test(x)) p.push(`«${k}»[${i}]: ${que}${eco && typeof x === 'string' ? ` (vino «${x}»)` : ''}`) })
  }
  lista('hosts_api', RE_HOST, 'un host en minúsculas, sin esquema ni ruta, como «api.ejemplo.com»')
  lista('dominios_nube', RE_DOMINIO, 'un host o «*.host», en minúsculas')
  // Sin eco: si alguien pegó un valor en vez del nombre, no sale por la consola.
  lista('secretos', RE_VARIABLE, 'el NOMBRE del secreto, en mayúsculas, dígitos y «_» (nunca su valor)', { eco: false })
  if (tiene('patron_produccion') && f.patron_produccion !== null) {
    if (typeof f.patron_produccion !== 'string' || !f.patron_produccion) p.push('«patron_produccion» debe ser una expresión regular (texto) o null')
    else { try { new RegExp(f.patron_produccion) } catch (e) { p.push(`«patron_produccion» no compila: ${e.message}`) } }
  }
  if (tiene('riesgo')) {
    if (!Array.isArray(f.riesgo)) p.push('«riesgo» debe ser una lista de reglas')
    else f.riesgo.forEach((r, i) => {
      const donde = `«riesgo»[${i}]`
      if (!esObjeto(r)) { p.push(`${donde}: debe ser un objeto { ${CAMPOS_REGLA.join(', ')} }`); return }
      for (const k of Object.keys(r)) if (!k.startsWith('_') && !CAMPOS_REGLA.includes(k)) p.push(`${donde}.${k}: clave desconocida`)
      for (const k of CAMPOS_REGLA) if (!Object.hasOwn(r, k)) p.push(`${donde}.${k}: falta`)
      if (Object.hasOwn(r, 'nivel') && !['alto', 'medio'].includes(r.nivel)) p.push(`${donde}.nivel: solo «alto» o «medio» (vino ${JSON.stringify(r.nivel)})`)
      if (Object.hasOwn(r, 'patron') && (typeof r.patron !== 'string' || !r.patron.trim() || /^\/|(^|\/)\.\.(\/|$)|\\/.test(r.patron)))
        p.push(`${donde}.patron: ruta relativa a la raíz, con «/» y sin «..»`)
      if (Object.hasOwn(r, 'motivo') && (typeof r.motivo !== 'string' || !r.motivo.trim())) p.push(`${donde}.motivo: un texto no vacío`)
      if (Object.hasOwn(r, 'excepto_tests') && typeof r.excepto_tests !== 'boolean') p.push(`${donde}.excepto_tests: true o false`)
    })
  }
  return p
}

/** Problemas de un skill.md: sección lista para pegar, que empieza con «## <nombre>». */
export function problemasDeSkill(texto, nombre) {
  const primera = String(texto).split(/\r?\n/).find((l) => l.trim()) ?? ''
  if (primera.trim().startsWith('---')) return ['empieza con un frontmatter («---»): es una sección para pegar, no una skill']
  const esperada = typeof nombre === 'string' && nombre.trim() ? `## ${nombre}` : null
  if (esperada ? primera.trim() !== esperada : !/^## \S/.test(primera)) return [`su primera línea no vacía debe ser «${esperada ?? '## <nombre>'}» (vino «${primera.trim().slice(0, 60)}»)`]
  return []
}

/** Lee un fragmento de gitleaks → { problemas, ids } (ids de sus `[[rules]]`). */
export function revisarGitleaks(texto) {
  const p = []
  const bloques = []
  let actual = null
  String(texto).split(/\r?\n/).forEach((l, i) => {
    const t = l.trim()
    if (/^title\s*=/.test(t)) p.push(`línea ${i + 1}: trae «title» (un fragmento no lo lleva: lo pone el gitleaks.toml del proyecto)`)
    if (/^\[extend\]$/.test(t)) p.push(`línea ${i + 1}: trae «[extend]» (un fragmento no lo lleva: lo pone el gitleaks.toml del proyecto)`)
    const m = /^\[\[([\w.]+)\]\]$/.exec(t)
    if (m) { actual = { tipo: m[1], linea: i + 1, claves: {} }; bloques.push(actual); return }
    const kv = /^([A-Za-z_]+)\s*=\s*(.*)$/.exec(t)
    if (actual && kv && !Object.hasOwn(actual.claves, kv[1])) actual.claves[kv[1]] = kv[2]
  })
  const sinRegla = String(texto).split(/\r?\n/).some((l) => /^# sin regla propia:\s*\S/.test(l))
  if (!bloques.some((b) => b.tipo === 'rules' || b.tipo === 'allowlists') && !sinRegla)
    p.push('no trae ningún «[[rules]]» ni «[[allowlists]]» ni la línea «# sin regla propia: <motivo>»')
  const ids = []
  for (const b of bloques.filter((x) => x.tipo === 'rules')) {
    for (const k of ['id', 'regex']) if (!Object.hasOwn(b.claves, k)) p.push(`el «[[rules]]» de la línea ${b.linea} no trae «${k}»`)
    const id = /^(["'])(.+)\1$/.exec(b.claves.id ?? '')
    if (id) ids.push(id[2])
    else if (Object.hasOwn(b.claves, 'id')) p.push(`el «id» del «[[rules]]» de la línea ${b.linea} debe ser un texto entre comillas`)
  }
  return { problemas: p, ids }
}

/** Problemas de un adaptador.yml (modelo): forma, secretos de su ficha y ramas sin nombrar. */
export function problemasDeAdaptador(texto, { secretos = [], ramas = [] } = {}) {
  const p = []
  const lineas = String(texto).split(/\r?\n/)
  if (!lineas[0]?.startsWith('# Modelo de adaptador')) p.push('su primera línea debe empezar con «# Modelo de adaptador»')
  for (const k of ['name', 'on', 'permissions', 'jobs'])
    if (!lineas.some((l) => new RegExp(`^(["']?)${k}\\1\\s*:`).test(l))) p.push(`falta la clave de primer nivel «${k}:»`)
  if (/pull_request_target/.test(texto)) p.push('usa «pull_request_target» (nunca en un adaptador)')
  const permitidos = new Set(secretos)
  const usados = new Set([...String(texto).matchAll(/\bsecrets\.([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]))
  for (const s of [...usados].sort()) if (!permitidos.has(s)) p.push(`usa «secrets.${s}», que no está en «secretos» de su ficha.json`)
  const nombradas = new Set(ramas.filter(Boolean))
  let enLista = false
  lineas.forEach((l, i) => {
    const clave = /^\s*-?\s*(branches|branches-ignore|ref)\s*:(.*)$/.exec(l)
    const item = enLista && /^\s*-\s*(.+)$/.exec(l)
    if (clave) enLista = !clave[2].trim()
    else if (!item) enLista = false
    const resto = clave ? clave[2] : item ? item[1] : null
    if (resto === null) return
    for (const tok of resto.split(/[^A-Za-z0-9._/-]+/))
      if (nombradas.has(tok)) p.push(`línea ${i + 1}: nombra la rama «${tok}» de la config; escribe «<integración>» o «<producción>»`)
  })
  return p
}

/** Palabras del proyecto según la config: [{ nombre, re }]. `declarados` = hosts que declara alguna ficha. */
export function palabrasDelProyecto(c, declarados = new Set()) {
  const v = []
  const vistos = new Set()
  const agregar = (s, flags = '') => {
    // 1.1.0: una palabra de la propia fábrica («fabrica», «Fábrica») no es del proyecto aunque el proyecto se llame así.
    if (typeof s !== 'string' || !s.trim() || vistos.has(s) || esPalabraDeLaFabrica(s)) return
    vistos.add(s)
    v.push({ nombre: s, re: palabra(s, flags) })
  }
  const esDeclarado = (h) => {
    const x = h.toLowerCase()
    // «*.host» declara el host y todo lo que cuelga de él.
    for (const d of declarados) if (x === d || (d.startsWith('*.') && (x === d.slice(2) || x.endsWith(d.slice(1))))) return true
    return false
  }
  const host = (h) => { if (typeof h === 'string' && !esDeclarado(h)) agregar(h, 'i') }
  const [dueno, repo] = String(c.repo?.github ?? '').split('/')
  for (const s of [c.proyecto?.nombre, c.proyecto?.responsable, c.proyecto?.mencion_github, c.repo?.github, dueno, repo]) agregar(s)
  for (const s of [c.commits?.scope_por_defecto, ...(c.interfaces ?? []).map((i) => i.scope)]) agregar(s)
  for (const i of c.interfaces ?? []) {
    agregar(i.id)
    for (const w of String(i.nombre ?? '').split(/\s+/).filter((x) => x.length >= 5)) agregar(w, 'i')
  }
  const p = c.plataformas ?? {}
  agregar(p.datos?.base_produccion)
  agregar(p.datos?.base_pruebas)
  for (const x of Object.values(p)) if (esObjeto(x)) for (const h of textos(x.hosts_api)) host(h)
  for (const h of c.herramientas ?? []) {
    for (const s of [...textos(h.produccion), ...textos(h.pruebas)]) agregar(s)
    for (const s of textos(h.hosts_api)) host(s)
  }
  return v
}

/**
 * Revisa las fichas de una raíz → { ok, fichas: [clave…], problemas: [texto…], sinCarpeta }.
 * `config` = la config efectiva de la raíz (si falta, se lee con leerConfig; inválida lanza ErrorConfig).
 */
export function revisarFichas(raiz, { config = leerConfig({ raiz }).config } = {}) {
  const fichas = leerFichas(raiz)
  const problemas = []
  if (fichas === null) {
    problemas.push(...problemasDeRespuestas(raiz))
    return { ok: !problemas.length, fichas: [], problemas, sinCarpeta: true }
  }
  const declarados = new Set()
  for (const f of fichas) if (esObjeto(f.ficha)) for (const k of ['hosts_api', 'dominios_nube']) for (const h of textos(f.ficha[k])) declarados.add(h.toLowerCase())
  const vocabulario = palabrasDelProyecto(config, declarados)
  const ramas = [config.repo?.rama_integracion, ...(config.repo?.ramas_promocion ?? []), config.repo?.rama_produccion]
  const reglas = new Map() // id → [ruta…]

  for (const f of fichas) {
    const ruta = (a) => `${f.rel}/${a}`
    const de = (a, lista) => { for (const x of lista) problemas.push(`${ruta(a)}: ${x}`) }
    if (!RE_CLAVE.test(f.clave)) problemas.push(`${f.rel}: nombre de carpeta inválido (minúsculas, dígitos y guiones)`)
    for (const a of ARCHIVOS) if (f.textos[a] === null) problemas.push(`${ruta(a)}: falta`)
    if (f.errorJson) problemas.push(`${ruta('ficha.json')}: no es JSON válido (${f.errorJson})`)
    else if (f.textos['ficha.json'] !== null) de('ficha.json', problemasDeFicha(f.ficha, f.clave))
    const ficha = esObjeto(f.ficha) ? f.ficha : {}
    if (f.textos['skill.md'] !== null) de('skill.md', problemasDeSkill(f.textos['skill.md'], ficha.nombre))
    if (f.textos['gitleaks.toml'] !== null) {
      const g = revisarGitleaks(f.textos['gitleaks.toml'])
      de('gitleaks.toml', g.problemas)
      for (const id of g.ids) reglas.set(id, [...(reglas.get(id) ?? []), ruta('gitleaks.toml')])
    }
    if (f.textos['adaptador.yml'] !== null)
      de('adaptador.yml', problemasDeAdaptador(f.textos['adaptador.yml'], { secretos: textos(ficha.secretos), ramas }))
    for (const a of ARCHIVOS) {
      const t = f.textos[a]
      if (t === null) continue
      t.split(/\r?\n/).forEach((l, i) => {
        for (const w of vocabulario) if (w.re.test(l)) problemas.push(`${ruta(a)}:${i + 1}: nombra «${w.nombre}», una palabra del proyecto (una ficha no nombra un proyecto)`)
        for (const re of RE_CITAS) { const m = re.exec(l); if (m) problemas.push(`${ruta(a)}:${i + 1}: cita «${m[0]}» de un proyecto (a lo sumo una FA o una DF)`) }
      })
    }
  }
  for (const [id, rutas] of reglas) if (rutas.length > 1) problemas.push(`${rutas.join(' y ')}: la regla de gitleaks «${id}» se repite (cada id va en una sola ficha)`)
  problemas.push(...problemasDeRespuestas(raiz))
  return { ok: !problemas.length, fichas: fichas.map((f) => f.clave), problemas, sinCarpeta: false }
}

/** Cada respuesta `ficha:<nombre>` del cerebro de la raíz apunta a `plataformas/<nombre>/ficha.json` (FB-14 · C3). */
export function problemasDeRespuestas(raiz) {
  const texto = leerTexto(path.join(raiz, ARCHIVO_RESPUESTAS))
  if (texto === null) return []
  let obj
  try { obj = JSON.parse(texto) } catch (e) { return [`${ARCHIVO_RESPUESTAS}: no es JSON válido (${e.message})`] }
  const p = []
  for (const [firma, r] of Object.entries(esObjeto(obj?.respuestas) ? obj.respuestas : {})) {
    const m = typeof r === 'string' ? RE_FICHA.exec(r) : null
    if (m && !fs.existsSync(path.join(raiz, CARPETA, m[1], 'ficha.json')))
      p.push(`${ARCHIVO_RESPUESTAS}: la respuesta de «${firma}» es «ficha:${m[1]}», pero no existe ${CARPETA}/${m[1]}/ficha.json`)
  }
  return p
}

// ── Línea de comandos ───────────────────────────────────────────────────────────────────────────
class ErrorUso extends Error {}
const USO = 'Uso: fichas.mjs revisar [--raiz <dir>] [--json]'

export function principal(argv, { escribir = (t) => process.stdout.write(t), error = (t) => process.stderr.write(t) } = {}) {
  try {
    const [orden, ...resto] = argv
    const o = { raiz: RAIZ_FACTORY, json: false }
    for (let i = 0; i < resto.length; i++) {
      if (resto[i] === '--raiz') { o.raiz = resto[++i]; if (o.raiz === undefined) throw new ErrorUso('falta el valor de --raiz') }
      else if (resto[i] === '--json') o.json = true
      else throw new ErrorUso(`opción desconocida «${resto[i]}»`)
    }
    if (orden !== 'revisar') throw new ErrorUso(`orden desconocida «${orden ?? ''}»`)
    const r = revisarFichas(o.raiz)
    if (o.json) escribir(`${JSON.stringify({ ok: r.ok, fichas: r.fichas, problemas: r.problemas }, null, 2)}\n`)
    else if (r.ok) escribir(r.sinCarpeta ? `OK · sin fichas (no hay carpeta ${CARPETA}/)\n` : `OK · ${r.fichas.length} fichas revisadas (${r.fichas.join(', ')})\n`)
    else escribir(`Fichas con problemas (${r.problemas.length}):\n${r.problemas.map((x) => `- ${x}`).join('\n')}\n`)
    return r.ok ? 0 : 1
  } catch (e) {
    if (e instanceof ErrorUso) { error(`${e.message}\n${USO}\n`); return 2 }
    if (e instanceof ErrorConfig) { error(`${e.message}\n`); return 1 }
    throw e
  }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) process.exitCode = principal(process.argv.slice(2))
