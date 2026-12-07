#!/usr/bin/env node
// Comprobador del cerebro de la fábrica (`.fabrica/brain/`, FB-04 · #894). Node puro, sin dependencias.
//
//   node scripts/fabrica/cerebro.mjs comprobar [--raiz <dir>] [--base <ref>] [--json]
//     0 = bien · 1 = problemas · 2 = uso incorrecto o base ilegible
//     con --json imprime { ok, problemas: [{ clase, ruta, detalle }] }
//
// El cerebro de la fábrica son sus reglas (FA-nn, en `reglas.md`, por tema), sus decisiones (DF-nnn, un archivo por
// decisión en `decisiones/`, con el mismo número que la decisión del proyecto de la que sale) y un README con la
// tabla de equivalencias (`## Reglas`: `| nº | FA-yy | sí/no |` · `## Decisiones`: `| nº | DF-nnn |`, los números sin
// el prefijo del proyecto). Qué mide, por clase de problema:
//   formato       la forma de reglas.md, de cada DF y de las tablas del README
//   sin-fa        una regla del proyecto de alcance factory (libro mayor) o citada por la fábrica en la base sin su FA
//   sin-lapida    la regla de alcance factory que pasó no dejó su lápida exacta en su archivo de tema
//   movida-de-proyecto  una regla de alcance proyecto convertida en lápida «pasó a»
//   sin-df        una decisión del proyecto citada por la fábrica en la base sin su DF o sin su fila en el README
//   sin-flecha    la decisión del proyecto que tiene DF no apunta a ella con una línea «→ DF-nnn»
//   cita-vieja    un archivo del manifiesto (fuera de EXCEPCIONES_CITAS) cita una regla o decisión del proyecto
//   cita-rota     una FA o DF citada (manifiesto, lápida o flecha) que el cerebro no define
//   tabla-agentes la tabla corta «## FA que todo agente cumple» de la referencia de la skill de la fábrica
// Sin `docs/brain/` ni libro mayor (una copia de la fábrica en otro proyecto) solo quedan formato, cita-vieja,
// cita-rota y tabla-agentes. Con --base se mide además lo que la fábrica citaba en esa ref (antes de reescribir).
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { NUCLEO, esNucleo } from '../../.claude/hooks/llave.mjs'

export const CEREBRO = '.fabrica/brain'
export const README = `${CEREBRO}/README.md`
export const REGLAS = `${CEREBRO}/reglas.md`
export const DECISIONES = `${CEREBRO}/decisiones`
export const REFERENCIA = '.claude/skills/fabrica/referencia.md'
export const SECCION_AGENTES = 'FA que todo agente cumple'
export const MAX_LINEAS_TABLA = 25
const MANIFIESTO = '.fabrica/manifiesto.json'
const REGISTRO = '.fabrica/aprendizajes/registro.json'
const REGLAS_PROYECTO = 'docs/brain/reglas'
const DECISIONES_PROYECTO = 'docs/brain/decisiones'

const MOTIVO_NUCLEO = 'núcleo de la llave de tanda (NUCLEO de .claude/hooks/llave.mjs): la llave no lo abre; sus citas las reescribe la sesión de cierre'
/** Archivos del manifiesto que pueden seguir citando reglas y decisiones del proyecto: ruta (o patrón) → motivo. */
export const EXCEPCIONES_CITAS = Object.freeze({
  ...Object.fromEntries(NUCLEO.map((r) => [r, MOTIVO_NUCLEO])),
  '.github/workflows/capturas.yml': 'la llave de tanda no lo abre (no está en RUTAS_ABIERTAS ni en el núcleo): sus citas quedan para el responsable o la sesión de cierre',
})

const norm = (p) => String(p).replace(/\\/g, '/').replace(/^\.\//, '')
/** ¿La ruta está exceptuada de la revisión de citas? (el núcleo, por su patrón, y las rutas exactas de arriba) */
export function esExcepcionCita(ruta) {
  const r = norm(ruta)
  return esNucleo(r) || Object.hasOwn(EXCEPCIONES_CITAS, r)
}

/**
 * Líneas de un archivo que cuentan para las citas: [{ n, txt }]. De un agente (`.claude/agents/*.md`) no cuenta su
 * cabecera entre los dos `---`: la llave no la abre (una tanda que la cambia no entra sola).
 */
export function lineasCitables(ruta, texto) {
  const lineas = String(texto).split(/\r?\n/)
  let desde = 0
  if (/^\.claude\/agents\/[^/]+\.md$/.test(norm(ruta)) && lineas[0]?.trim() === '---') {
    const fin = lineas.findIndex((l, i) => i > 0 && l.trim() === '---')
    if (fin > 0) desde = fin + 1
  }
  return lineas.map((txt, i) => ({ n: i + 1, txt })).slice(desde)
}

// Una cita del proyecto: el prefijo de regla o de decisión seguido de dígitos (una marca como «xx» no es cita).
export const RE_CITA_PROYECTO = /\b(?:RO|ADR)-\d+/g
// Las mismas formas de cita que `brain:check` (scripts/brain/verificar-brain.mjs): una DF lleva tres dígitos.
const RE_CITA_FA = /\bFA-(\d+)\b/g
const RE_CITA_DF = /\bDF-(\d{3})\b/g
const RE_DEF_FA = /^\s*-\s+\*\*FA-(\d+)\b/
const RE_DEF_RO = /^\s*-\s+(?:\S+\s+)?\*\*RO-(\d+)\b(.*)/
const RE_PASO = /^[\s·*]*pas[oó] a \**FA-(\d+)/i
const RE_LAPIDA = /^- \*\*RO-(\d+) · pasó a FA-(\d+) el \d{4}-\d{2}-\d{2}\.\*\*$/
const RE_LAPIDA_VIEJA = /^[\s·*]*(fundida en|retirad|anulad)/i
const RE_ARCHIVO_DF = /^DF-(\d{3})-[a-z0-9][a-z0-9-]*\.md$/
const RE_ARCHIVO_ADR = /^ADR-(\d{3})-.+\.md$/
const esPrueba = (r) => /\.(check|test)\.[cm]?[jt]sx?$/.test(r)

const leer = (raiz, rel) => { try { return fs.readFileSync(path.join(raiz, rel), 'utf8') } catch { return null } }
const existe = (raiz, rel) => fs.existsSync(path.join(raiz, rel))
const listar = (raiz, rel) => { try { return fs.readdirSync(path.join(raiz, rel)).sort() } catch { return null } }

class ErrorUso extends Error {}

// ── Lectura de la base (git) ────────────────────────────────────────────────────────────────────
function git(raiz, args, entrada) {
  const r = spawnSync('git', args, { cwd: raiz, input: entrada, maxBuffer: 1 << 28 })
  return r
}

/** Contenidos de `rutas` en la ref `base`: Map ruta → texto (las que no existen no aparecen). */
function leerDeBase(raiz, base, rutas) {
  const out = new Map()
  if (!rutas.length) return out
  const r = git(raiz, ['cat-file', '--batch'], rutas.map((p) => `${base}:${p}`).join('\n') + '\n')
  if (r.status !== 0) throw new ErrorUso(`no pude leer la base «${base}» con git`)
  const buf = r.stdout
  let i = 0
  for (const ruta of rutas) {
    const fin = buf.indexOf(0x0a, i)
    if (fin < 0) break
    const cabecera = buf.subarray(i, fin).toString('utf8')
    i = fin + 1
    const m = /^\S+ (\S+) (\d+)$/.exec(cabecera)
    if (!m) continue // «<ref> missing»
    const largo = Number(m[2])
    if (m[1] === 'blob') out.set(ruta, buf.subarray(i, i + largo).toString('utf8'))
    i += largo + 1
  }
  return out
}

function listarBase(raiz, base, carpeta) {
  const r = git(raiz, ['ls-tree', '-r', '--name-only', base, '--', carpeta])
  if (r.status !== 0) return []
  return r.stdout.toString('utf8').split('\n').filter(Boolean)
}

/** Lo que la base citaba: { reglas: Set(nº vigentes citadas por archivos que no son prueba), decisiones: Set(nº con archivo) }. */
function citasDeLaBase(raiz, base) {
  const verificada = git(raiz, ['rev-parse', '--verify', '--quiet', `${base}^{commit}`])
  if (verificada.status !== 0) throw new ErrorUso(`no puedo leer la base «${base}»: git no la encuentra en ${raiz}`)
  const man = leerDeBase(raiz, base, [MANIFIESTO]).get(MANIFIESTO)
  let rutas = []
  if (man) {
    try {
      const m = JSON.parse(man)
      rutas = [...Object.keys(m.archivos ?? {}), ...Object.keys(m.parciales ?? {})]
    } catch { throw new ErrorUso(`el manifiesto de la base «${base}» está ilegible`) }
  }
  const textos = leerDeBase(raiz, base, rutas)
  const citadasRo = new Set()
  const citadasAdr = new Set()
  for (const [ruta, texto] of textos) {
    for (const m of texto.matchAll(/\b(RO|ADR)-(\d+)/g)) {
      if (m[1] === 'ADR') citadasAdr.add(Number(m[2]))
      else if (!esPrueba(ruta)) citadasRo.add(Number(m[2]))
    }
  }
  const temas = listarBase(raiz, base, REGLAS_PROYECTO).filter((r) => r.endsWith('.md') && !/\/readme\.md$/i.test(r))
  const vigentes = new Set()
  for (const texto of leerDeBase(raiz, base, temas).values())
    for (const l of texto.split(/\r?\n/)) {
      const m = RE_DEF_RO.exec(l)
      if (m && !RE_LAPIDA_VIEJA.test(m[2]) && !RE_PASO.test(m[2])) vigentes.add(Number(m[1]))
    }
  const conArchivo = new Set()
  for (const r of listarBase(raiz, base, DECISIONES_PROYECTO)) {
    const m = RE_ARCHIVO_ADR.exec(path.posix.basename(r))
    if (m) conArchivo.add(Number(m[1]))
  }
  return {
    reglas: new Set([...citadasRo].filter((n) => vigentes.has(n))),
    decisiones: new Set([...citadasAdr].filter((n) => conArchivo.has(n))),
  }
}

// ── El cerebro de la fábrica ────────────────────────────────────────────────────────────────────
/** Tabla de una sección `## <titulo>` de un markdown: líneas que empiezan con «|», con su número. */
function seccion(texto, titulo) {
  const lineas = String(texto ?? '').split(/\r?\n/)
  const i = lineas.findIndex((l) => l.trim() === `## ${titulo}`)
  if (i < 0) return null
  const out = []
  for (let j = i + 1; j < lineas.length && !/^##\s/.test(lineas[j]); j++) out.push({ n: j + 1, txt: lineas[j] })
  return out
}

function leerCerebro(raiz, problemas) {
  const p = (clase, ruta, detalle) => problemas.push({ clase, ruta, detalle })
  const fa = new Map() // nº → { tema, n }
  const reglas = leer(raiz, REGLAS)
  if (reglas === null) p('formato', REGLAS, 'falta el archivo de reglas de la fábrica')
  else {
    let tema = null
    reglas.split(/\r?\n/).forEach((l, i) => {
      if (/^##\s+\S/.test(l)) { tema = l.replace(/^##\s+/, '').trim(); return }
      const m = RE_DEF_FA.exec(l)
      if (!m) return
      const num = Number(m[1])
      if (m[1].length < 2) p('formato', REGLAS, `línea ${i + 1}: FA-${m[1]} debe llevar dos o más dígitos`)
      if (tema === null) p('formato', REGLAS, `línea ${i + 1}: FA-${m[1]} está antes de cualquier tema («## <tema>»)`)
      if (fa.has(num)) p('formato', REGLAS, `línea ${i + 1}: FA-${m[1]} se repite (antes en la línea ${fa.get(num).n})`)
      else fa.set(num, { tema, n: i + 1 })
    })
  }
  const df = new Map() // nº → archivo
  for (const nombre of listar(raiz, DECISIONES) ?? []) {
    const ruta = `${DECISIONES}/${nombre}`
    const m = RE_ARCHIVO_DF.exec(nombre)
    if (!m) { p('formato', ruta, 'el nombre de una decisión es DF-nnn-<slug>.md (tres dígitos, minúsculas y guiones)'); continue }
    const primera = (leer(raiz, ruta) ?? '').split(/\r?\n/)[0]
    if (!new RegExp(`^# DF-${m[1]} · \\S`).test(primera)) p('formato', ruta, `la primera línea debe ser «# DF-${m[1]} · <título>»`)
    if (df.has(Number(m[1]))) p('formato', ruta, `DF-${m[1]} se repite (también ${df.get(Number(m[1]))})`)
    else df.set(Number(m[1]), ruta)
  }
  const filasReglas = new Map() // nº → { fa, paso, n }
  const filasDecisiones = new Map() // nº → { df, n }
  const readme = leer(raiz, README)
  if (readme === null) p('formato', README, 'falta el README del cerebro (qué es, cómo se cita y la tabla de equivalencias)')
  else {
    const tReglas = seccion(readme, 'Reglas')
    const tDecisiones = seccion(readme, 'Decisiones')
    if (!tReglas) p('formato', README, 'falta la sección «## Reglas» con la tabla de equivalencias')
    if (!tDecisiones) p('formato', README, 'falta la sección «## Decisiones» con la tabla de equivalencias')
    for (const { n, txt } of tReglas ?? []) {
      if (!/^\|\s*\d/.test(txt)) continue
      const m = /^\|\s*(\d+)\s*\|\s*FA-(\d+)\s*\|\s*(sí|no)\s*\|\s*$/.exec(txt)
      if (!m) { p('formato', README, `línea ${n}: una fila de «## Reglas» es «| nº | FA-yy | sí |» o «| nº | FA-yy | no |»`); continue }
      if (filasReglas.has(Number(m[1]))) p('formato', README, `línea ${n}: la regla ${m[1]} tiene dos filas`)
      else filasReglas.set(Number(m[1]), { fa: Number(m[2]), faTexto: `FA-${m[2]}`, paso: m[3] === 'sí', n })
    }
    for (const { n, txt } of tDecisiones ?? []) {
      if (!/^\|\s*\d/.test(txt)) continue
      const m = /^\|\s*(\d+)\s*\|\s*DF-(\d{3})\s*\|\s*$/.exec(txt)
      if (!m) { p('formato', README, `línea ${n}: una fila de «## Decisiones» es «| nº | DF-nnn |»`); continue }
      if (Number(m[1]) !== Number(m[2])) p('formato', README, `línea ${n}: la decisión ${m[1]} va con el mismo número (DF-${m[1].padStart(3, '0')})`)
      if (filasDecisiones.has(Number(m[1]))) p('formato', README, `línea ${n}: la decisión ${m[1]} tiene dos filas`)
      else filasDecisiones.set(Number(m[1]), { df: Number(m[2]), n })
    }
  }
  return { fa, df, filasReglas, filasDecisiones }
}

// ── El cerebro del proyecto (si está) ───────────────────────────────────────────────────────────
function leerRegistro(raiz, p) {
  const t = leer(raiz, REGISTRO)
  if (t === null) return null
  let j
  try { j = JSON.parse(t.replace(/^\uFEFF/, '')) } catch {
    p('formato', REGISTRO, 'el libro mayor no es JSON válido: no se puede saber si este es el proyecto de origen')
    return null
  }
  const factory = new Set()
  const proyecto = new Set()
  for (const f of Object.values(j?.firmas ?? {})) {
    const m = /^RO-(\d+)$/.exec(String(f?.ro ?? ''))
    if (m) (f.alcance === 'factory' ? factory : proyecto).add(Number(m[1]))
  }
  return { factory, proyecto }
}

/** Definiciones de reglas del proyecto en los archivos de tema: nº → [{ ruta, n, txt, siguiente, paso }]. */
function leerReglasProyecto(raiz) {
  const nombres = listar(raiz, REGLAS_PROYECTO)
  if (nombres === null) return null
  const defs = new Map()
  for (const nombre of nombres.filter((x) => x.endsWith('.md') && x.toLowerCase() !== 'readme.md')) {
    const ruta = `${REGLAS_PROYECTO}/${nombre}`
    const lineas = (leer(raiz, ruta) ?? '').split(/\r?\n/)
    lineas.forEach((txt, i) => {
      const m = RE_DEF_RO.exec(txt)
      if (!m) return
      const paso = RE_PASO.exec(m[2])
      const num = Number(m[1])
      defs.set(num, [...(defs.get(num) ?? []), { ruta, n: i + 1, txt, siguiente: lineas[i + 1] ?? '', paso: paso ? Number(paso[1]) : null }])
    })
  }
  return defs
}

function archivosDelManifiesto(raiz) {
  const t = leer(raiz, MANIFIESTO)
  if (t === null) return []
  try { return Object.keys(JSON.parse(t).archivos ?? {}).sort() } catch { return [] }
}

// ── Comprobar ───────────────────────────────────────────────────────────────────────────────────
export function comprobar({ raiz, base = null }) {
  const problemas = []
  const p = (clase, ruta, detalle) => problemas.push({ clase, ruta, detalle })
  const deBase = base ? citasDeLaBase(raiz, base) : null
  const { fa, df, filasReglas, filasDecisiones } = leerCerebro(raiz, problemas)

  // sin-fa: las filas apuntan a una FA definida; toda regla de la fábrica y toda regla citada tiene su fila.
  for (const [num, f] of filasReglas)
    if (!fa.has(f.fa)) p('sin-fa', README, `línea ${f.n}: la regla ${num} apunta a ${f.faTexto}, que reglas.md no define`)
  const registro = leerRegistro(raiz, p)
  const defs = registro ? leerReglasProyecto(raiz) : null
  // La tabla de equivalencias numera las reglas y decisiones del proyecto de origen de la fábrica. Solo se mide contra
  // el proyecto donde corre si este es ese origen (issue #10), y eso lo prueba el propio proyecto: una regla de alcance
  // factory en su libro mayor, con fila «sí» en la tabla Y su lápida «pasó a FA-yy» (la misma FA) en un archivo de tema.
  // Ningún otro proyecto escribe esas lápidas. Que solo calce el número no basta: un libro viejo sembrado a mano en otro
  // proyecto (sin la marca «semilla») puede traer de alcance factory una RO con el mismo número que una fila «sí».
  const origen = !!defs && [...registro.factory].some((n) => {
    const fila = filasReglas.get(n)
    return fila?.paso && (defs.get(n) ?? []).some((d) => d.paso === fila.fa)
  })
  const pedidas = new Map() // nº → por qué
  for (const n of origen ? registro.factory : []) pedidas.set(n, 'es de alcance factory en el libro mayor')
  for (const n of deBase?.reglas ?? []) if (!pedidas.has(n)) pedidas.set(n, `la cita la fábrica en la base ${base}`)
  for (const [n, porque] of [...pedidas].sort((a, b) => a[0] - b[0]))
    if (!filasReglas.has(n)) p('sin-fa', README, `la regla ${n} ${porque} y no tiene fila en «## Reglas»`)

  // sin-lapida y movida-de-proyecto: solo en el proyecto de origen, con su libro mayor y sus archivos de tema.
  if (origen) {
    for (const n of [...registro.factory].sort((a, b) => a - b)) {
      const fila = filasReglas.get(n)
      if (fila && !fila.paso) p('sin-lapida', README, `línea ${fila.n}: la regla ${n} es de alcance factory: pasa a la fábrica («sí»)`)
      const d = defs.get(n)
      if (!d?.length) { p('sin-lapida', REGLAS_PROYECTO, `la regla ${n} no aparece en ningún archivo de tema: le falta su lápida`); continue }
      for (const { ruta, n: linea, txt, siguiente } of d) {
        const m = RE_LAPIDA.exec(txt)
        if (!m) p('sin-lapida', ruta, `línea ${linea}: la regla ${n} debe quedar como «- **RO-${String(n).padStart(2, '0')} · pasó a FA-yy el AAAA-MM-DD.**»`)
        else if (fila && Number(m[2]) !== fila.fa) p('sin-lapida', ruta, `línea ${linea}: la lápida de la regla ${n} apunta a FA-${m[2]}, pero el README dice ${fila.faTexto}`)
        else if (/^\s+\S/.test(siguiente)) p('sin-lapida', ruta, `línea ${linea + 1}: debajo de la lápida de la regla ${n} quedó texto de la regla`)
      }
    }
    for (const [n, d] of defs)
      for (const { ruta, n: linea, paso } of d)
        if (paso !== null && !registro.factory.has(n)) p('movida-de-proyecto', ruta, `línea ${linea}: la regla ${n} es del proyecto: conserva su texto (su FA es la versión general)`)
    for (const [n, f] of filasReglas)
      if (f.paso && !registro.factory.has(n)) p('movida-de-proyecto', README, `línea ${f.n}: la regla ${n} es del proyecto: su fila va con «no»`)
  }

  // sin-df: toda decisión citada en la base tiene su DF y su fila.
  for (const n of [...(deBase?.decisiones ?? [])].sort((a, b) => a - b)) {
    if (!df.has(n)) p('sin-df', DECISIONES, `la decisión ${n} la cita la fábrica en la base ${base} y no tiene su DF-${String(n).padStart(3, '0')}`)
    if (!filasDecisiones.has(n)) p('sin-df', README, `la decisión ${n} no tiene fila en «## Decisiones»`)
  }

  // sin-flecha: la decisión del proyecto apunta a su DF (las citadas en la base y las de la tabla).
  const adrs = listar(raiz, DECISIONES_PROYECTO)
  if (adrs !== null) {
    const porNumero = new Map()
    for (const nombre of adrs) { const m = RE_ARCHIVO_ADR.exec(nombre); if (m) porNumero.set(Number(m[1]), `${DECISIONES_PROYECTO}/${nombre}`) }
    const conFlecha = new Set([...(deBase?.decisiones ?? []), ...(origen ? filasDecisiones.keys() : [])])
    for (const n of [...conFlecha].sort((a, b) => a - b)) {
      const ruta = porNumero.get(n)
      if (!ruta) continue
      const nnn = String(n).padStart(3, '0')
      if (!(leer(raiz, ruta) ?? '').split(/\r?\n/).some((l) => l.startsWith(`→ DF-${nnn}`)))
        p('sin-flecha', ruta, `falta la línea «→ DF-${nnn}» que apunta a su decisión en el cerebro de la fábrica`)
    }
  }

  // cita-vieja y cita-rota en los archivos del manifiesto.
  const rota = (ruta, n, txt) => {
    for (const m of txt.matchAll(RE_CITA_FA)) if (!fa.has(Number(m[1]))) p('cita-rota', ruta, `línea ${n}: cita ${m[0]}, que reglas.md no define`)
    for (const m of txt.matchAll(RE_CITA_DF)) if (!df.has(Number(m[1]))) p('cita-rota', ruta, `línea ${n}: cita ${m[0]}, que no está en ${DECISIONES}`)
  }
  for (const ruta of archivosDelManifiesto(raiz)) {
    if (esExcepcionCita(ruta)) continue
    const texto = leer(raiz, ruta)
    if (texto === null) continue
    for (const { n, txt } of lineasCitables(ruta, texto)) {
      for (const m of txt.matchAll(RE_CITA_PROYECTO)) p('cita-vieja', ruta, `línea ${n}: cita ${m[0]} del proyecto; en la fábrica se cita su FA o su DF`)
      rota(ruta, n, txt)
    }
  }
  // cita-rota en las lápidas y en las flechas del proyecto.
  for (const d of defs?.values() ?? []) for (const { ruta, n, txt, paso } of d) if (paso !== null) rota(ruta, n, txt)
  for (const nombre of adrs ?? []) {
    const ruta = `${DECISIONES_PROYECTO}/${nombre}`
    ;(leer(raiz, ruta) ?? '').split(/\r?\n/).forEach((txt, i) => { if (txt.startsWith('→ DF-')) rota(ruta, i + 1, txt) })
  }

  // tabla-agentes: la tabla corta de la referencia.
  const tabla = seccion(leer(raiz, REFERENCIA), SECCION_AGENTES)
  if (!tabla) p('tabla-agentes', REFERENCIA, `falta la sección «## ${SECCION_AGENTES}»`)
  else {
    const filas = tabla.filter((l) => l.txt.startsWith('|'))
    if (filas.length > MAX_LINEAS_TABLA) p('tabla-agentes', REFERENCIA, `la tabla tiene ${filas.length} líneas: el tope es ${MAX_LINEAS_TABLA}`)
    const conFa = filas.filter((l) => /\bFA-\d+/.test(l.txt))
    if (!conFa.length) p('tabla-agentes', REFERENCIA, 'la tabla no trae ninguna fila con una FA')
    for (const { n, txt } of conFa)
      for (const m of txt.matchAll(RE_CITA_FA)) if (!fa.has(Number(m[1]))) p('tabla-agentes', REFERENCIA, `línea ${n}: ${m[0]} no está definida en reglas.md`)
  }
  return problemas
}

// ── Línea de comandos ───────────────────────────────────────────────────────────────────────────
const RAIZ_FACTORY = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const USO = 'Uso: node scripts/fabrica/cerebro.mjs comprobar [--raiz <dir>] [--base <ref>] [--json]'

export function principal(argv, { escribir = (t) => process.stdout.write(t), error = (t) => process.stderr.write(t) } = {}) {
  try {
    const [orden, ...resto] = argv
    if (orden === undefined) throw new ErrorUso('falta el subcomando (comprobar)')
    if (orden !== 'comprobar') throw new ErrorUso(`subcomando desconocido «${orden}»`)
    const o = { raiz: RAIZ_FACTORY, base: null, json: false }
    for (let i = 0; i < resto.length; i++) {
      const a = resto[i]
      if (a === '--raiz' || a === '--base') {
        const v = resto[++i]
        if (v === undefined || v.startsWith('--')) throw new ErrorUso(`falta el valor de ${a}`)
        o[a.slice(2)] = v
      } else if (a === '--json') o.json = true
      else throw new ErrorUso(`opción desconocida «${a}»`)
    }
    if (!fs.existsSync(o.raiz)) throw new ErrorUso(`la raíz «${o.raiz}» no existe`)
    const problemas = comprobar({ raiz: path.resolve(o.raiz), base: o.base })
    const ok = problemas.length === 0
    if (o.json) escribir(`${JSON.stringify({ ok, problemas }, null, 2)}\n`)
    else if (ok) escribir('OK · el cerebro de la fábrica está completo y la fábrica cita solo FA y DF\n')
    else escribir(`El cerebro de la fábrica tiene ${problemas.length} problema(s):\n${problemas.map((x) => `- [${x.clase}] ${x.ruta}: ${x.detalle}`).join('\n')}\n`)
    return ok ? 0 : 1
  } catch (e) {
    if (e instanceof ErrorUso) { error(`${e.message}\n${USO}\n`); return 2 }
    throw e
  }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) process.exitCode = principal(process.argv.slice(2))
