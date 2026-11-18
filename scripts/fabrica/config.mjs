#!/usr/bin/env node
// Configuración de la Software Factory (AA10 · ADR-028). Node puro, sin dependencias.
//
//   node scripts/fabrica/config.mjs ver     [--raiz <dir>] [--clave <a.b.c>]   config efectiva (JSON) o un valor suelto
//   node scripts/fabrica/config.mjs validar [--raiz <dir>]                      0 = válida · 1 = con errores
//
// Lo propio del proyecto (repo, ramas, scope de commits, interfaces, plataformas, etiquetas, frenos) vive en
// `factory.config.json`, en la raíz del repo. Este lector lo combina con POR_DEFECTO, que son los valores que
// la factory usaba escritos a mano en scripts, hooks y workflows: si el archivo falta, nada cambia.
// Desde AA11 (ADR-031) los scripts, el candado, el cierre del director y los workflows lo leen
// (`configFactory()` o `config.mjs ver --clave …`); portabilidad.check.mjs vigila que no vuelva un literal.
//
// Un archivo ilegible, con una clave desconocida o con un valor inválido NO cae a los valores por defecto:
// falla (exit 1). El repo y las ramas protegidas deciden permisos; un error silencioso abriría una puerta.
// Las claves que empiezan con «_» son notas para personas y se ignoran.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ARCHIVO = 'factory.config.json'

/** Las 4 skills de proyecto (ADR-028). Nombre fijo: no se configuran; otro proyecto escribe las suyas con estos nombres. */
export const SKILLS_PROYECTO = Object.freeze(['reglas-proyecto', 'plataforma-datos', 'plataforma-automatizacion', 'stack-app'])

function congelar(v) {
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) congelar(v[k]); Object.freeze(v) }
  return v
}

// Valores de hoy (1-nov-2026). config.check.mjs prueba que son iguales a factory.config.json y a los
// literales de cada script, hook y workflow: cambiar uno sin el otro rompe test:hooks.
export const POR_DEFECTO = congelar({
  version: 1,
  proyecto: {
    nombre: 'VProperty',
    producto: 'Consolas de tasaciones: IF-02 Ejecutiva, IF-03 Tasador, IF-04 Visador',
    idioma: 'es',
    responsable: 'Sergio',
    mencion_github: 'smorales-ia',
  },
  repo: {
    github: 'smorales-ia/if-ejecutiva',
    rama_integracion: 'dev',
    ramas_promocion: ['qa', 'main'],
    rama_produccion: 'main',
    ramas_protegidas: ['main', 'master', 'qa', 'dev'],
    prefijos_tarea: ['fabrica', 'claude'],
    ramas_bibliotecario: { registro: 'fabrica/bitacora', reglas: 'fabrica/aprendizajes' },
  },
  commits: {
    tipos: ['feat', 'fix', 'refactor', 'docs', 'test', 'chore', 'perf', 'style'],
    scope_por_defecto: 'cu-002',
  },
  // capitulo_spec: capítulo de la Spec que es de esa interfaz (lo usa el mapa de la Spec, AA11).
  interfaces: [
    { id: 'IF-02', nombre: 'Ejecutiva Comercial', scope: 'cu-002', capitulo_spec: 1 },
    { id: 'IF-03', nombre: 'Tasador', scope: 'cu-002', capitulo_spec: 2 },
    { id: 'IF-04', nombre: 'Visador', scope: 'cu-004', capitulo_spec: 3 },
  ],
  plataformas: {
    datos: { nombre: 'Airtable', hosts_api: ['api.airtable.com'], base_produccion: 'app9G7lLkIV3CpeLa', base_pruebas: 'appNstEUHyPmmIof5' },
    automatizacion: { nombre: 'Make', hosts_api: ['make.com', 'n8n.valueproperty.cl'] },
    app: { nombre: 'Next.js', hosting: 'Railway', autenticacion: 'Clerk' },
    secretos: { nombre: 'Doppler' },
    errores: { nombre: 'Sentry', ambientes: ['qa', 'production'] },
  },
  etiquetas: {
    disparo: 'fabrica',
    pausa: 'fabrica-pausa',
    revision: 'revision-sergio',
    en_integracion: 'en-dev',
    riesgo: ['riesgo:bajo', 'riesgo:medio', 'riesgo:alto'],
    origen_sentry: 'origen:sentry',
    origen_bibliotecario: 'origen:bibliotecario',
    origen_pedido: 'origen:pedido', // issues hijos de un documento separado por punto (AD7 · ADR-040)
    parte_diario: 'parte-diario',
    // PR de la factory atrasados o con conflicto contra la rama de integración (fabrica-al-dia.yml · ADR-066).
    actualizar_rama: 'actualizar-rama',
    conflicto: 'conflicto-dev',
    // Cuenta de Claude que manda (ADR-092): si el repo tiene esta etiqueta, la factory trabaja con la cuenta Pro; si no, con la Max.
    // La pone o la borra el botón «fabrica-cuenta» (scripts/fabrica/cuenta.mjs); la lee el disparo.
    cuenta_pro: 'fabrica-cuenta-pro',
  },
  // tope_pr: PR activos de la factory (sin revision-sergio ni [BLOQUEADO]); tope_revision: los que esperan a Sergio (ADR-063).
  frenos: { tope_pr: 5, tope_revision: 10, max_vueltas: 3, max_retomas: 2, limite_lineas_riesgo: 400 },
  // Motor de respaldo entre cuentas (ADR-060): interruptor (etiqueta del repo), workflow del respaldo, umbrales del
  // vigía (horas) y la corrida del respaldo. Lo leen motor.mjs, disparo.mjs y los workflows fabrica-motor y fabrica-vigia.
  motores: {
    etiqueta_respaldo: 'fabrica-motor-respaldo',
    workflow_respaldo: 'fabrica-motor.yml',
    vigia: { issue_sin_rama_h: 2, relevo_sin_commit_h: 2, tarea_quieta_h: 5, mediciones_para_cambiar: 2, minimo_en_respaldo_h: 6, espera_maxima_h: 168 },
    respaldo: { modelo: 'claude-opus-5-5', minutos_por_corrida: 50, corridas_por_dia: 12, usd_por_corrida: 30, version_cli: '2.1.302' },
  },
  // Reglas de riesgo propias del proyecto (AA11): riesgo.mjs las suma DESPUÉS de las suyas. Solo suben el
  // riesgo (alto o medio); excepto_tests = los tests (*.test.*, *.spec.*, *.check.mjs) no caen en la regla.
  riesgo: {
    reglas_proyecto: [
      { nivel: 'alto', patron: 'scripts/adaptadores/**', motivo: 'adaptadores que escriben en Airtable y Make (F7)', excepto_tests: false },
      { nivel: 'alto', patron: 'airtable/esquema/**', motivo: 'tablas y campos que se crean en Airtable (F7)', excepto_tests: false },
      { nivel: 'alto', patron: 'airtable/motor/**', motivo: 'motor de reglas que corre en Airtable (F7)', excepto_tests: false },
      { nivel: 'alto', patron: 'docs/_artefactos/airtable/**', motivo: 'scripts que se pegan en Airtable (F7)', excepto_tests: false },
      { nivel: 'alto', patron: 'docs/_artefactos/make/**', motivo: 'blueprints y manifiesto de Make: al llegar a main se aplican en producción (F7 · AM2)', excepto_tests: false },
      { nivel: 'medio', patron: 'airtable/reglas/**', motivo: 'reglas del motor: al llegar a main se aplican en producción; las lee Sergio (AM2)', excepto_tests: true },
      { nivel: 'medio', patron: 'lib/airtable-client.ts', motivo: 'cliente de Airtable', excepto_tests: false },
      { nivel: 'medio', patron: 'lib/make-client.ts', motivo: 'cliente de Make', excepto_tests: false },
      { nivel: 'alto', patron: 'docs/_artefactos/n8n/prd/**', motivo: 'workflows y manifiesto de n8n-prd: al llegar a main se aplican en producción (ADR-069)', excepto_tests: false },
      { nivel: 'alto', patron: 'infra/n8n/prd/**', motivo: 'versión y configuración de n8n-prd (ADR-069)', excepto_tests: false },
      { nivel: 'alto', patron: 'infra/orquestador/**', motivo: 'interruptor Make/n8n de producción (ADR-069)', excepto_tests: false },
      { nivel: 'medio', patron: 'lib/orquestador-client.ts', motivo: 'cliente común Make/n8n (ADR-069)', excepto_tests: false },
      { nivel: 'medio', patron: 'lib/**/*airtable*', motivo: 'código que habla con Airtable', excepto_tests: true },
      { nivel: 'medio', patron: 'lib/tasador/auditoria.ts', motivo: 'auditoría del tasador', excepto_tests: false },
      { nivel: 'medio', patron: 'docs/_evidencia/**', motivo: 'scripts contra servicios reales (extra)', excepto_tests: false },
    ],
  },
  gate: {
    completo: ['typegen', 'typecheck', 'lint', 'test', 'test:hooks', 'brain:check', 'spec:check', 'build'],
    liviano: ['test:hooks', 'brain:check', 'spec:check'],
  },
  rutas: {
    spec: 'docs/_md/VProperty_Especificacion_Proyecto_v*.md',
    spec_mapa: 'docs/brain/spec-mapa.md',
    indice: 'docs/brain/INDICE.md',
    reglas_proyecto: 'docs/brain/reglas/',
    decisiones: 'docs/brain/decisiones/',
    // Copias en el repo de valores que viven en producción (plantillas de correo, etc.): una versión nueva parte de la
    // vigente en la rama de integración y no borra elementos fuera de alcance (base-vigente.mjs · CE4 · ADR-066).
    plantillas_produccion: ['docs/_artefactos/airtable/**'],
    // Otras fuentes canónicas de la carpeta de la Spec, citadas en prosa (brain:check revisa su versión):
    // patron = expresión regular (con un grupo: la versión) · raiz = nombre del archivo sin «_v<versión>.md».
    alias_fuentes: [
      { patron: '\\bArquitectura(?: Enterprise)?(?: VProperty)? v(\\d+(?:\\.\\d+)+)', raiz: 'Arquitectura_Enterprise_VProperty' },
      { patron: '\\bMotor(?: de)?(?: C[aá]lculo)?(?: AT01[–-]AT10)? v(\\d+(?:\\.\\d+)+)', raiz: 'VProperty_Motor_Calculo_AT01_AT10' },
      { patron: '\\bOrigen (?:de )?Datos(?: (?:del )?Informe)? v(\\d+(?:\\.\\d+)+)', raiz: 'VProperty_Origen_Datos_Informe' },
      { patron: '\\bSLA(?: de)? Negocio v(\\d+(?:\\.\\d+)+)', raiz: 'VProperty_SLA_Negocio' },
    ],
  },
})

export class ErrorConfig extends Error {}

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const esNota = (k) => k.startsWith('_')
const PROHIBIDAS = new Set(['__proto__', 'constructor', 'prototype'])
const tipo = (v) => (Array.isArray(v) ? 'lista' : v === null ? 'null' : typeof v === 'object' ? 'objeto' : typeof v)

/** Quita las notas («_…») a cualquier nivel. */
export function sinNotas(v) {
  if (Array.isArray(v)) return v.map(sinNotas)
  if (!esObjeto(v)) return v
  return Object.fromEntries(Object.entries(v).filter(([k]) => !esNota(k)).map(([k, x]) => [k, sinNotas(x)]))
}

/**
 * Errores de forma frente a POR_DEFECTO: claves desconocidas, tipos distintos, textos vacíos. Una lista
 * reemplaza entera a la de por defecto, pero sus elementos deben ser del mismo tipo (y, si son objetos,
 * con las mismas claves que el primero de por defecto).
 */
function erroresDeForma(valor, modelo, ruta, errores) {
  const t = tipo(valor)
  const esperado = tipo(modelo)
  if (t !== esperado) { errores.push(`${ruta}: se esperaba ${esperado} y vino ${t}`); return }
  if (t === 'string' && !valor.trim()) errores.push(`${ruta}: está vacío`)
  if (t === 'objeto') {
    for (const k of Object.keys(valor)) {
      if (PROHIBIDAS.has(k)) { errores.push(`${ruta}.${k}: clave no permitida`); continue }
      if (esNota(k)) continue
      if (!Object.hasOwn(modelo, k)) { errores.push(`${ruta ? `${ruta}.` : ''}${k}: clave desconocida`); continue }
      erroresDeForma(valor[k], modelo[k], ruta ? `${ruta}.${k}` : k, errores)
    }
  }
  if (t === 'lista') {
    if (!valor.length) { errores.push(`${ruta}: la lista está vacía`); return }
    const elemento = modelo[0]
    valor.forEach((x, i) => {
      if (esObjeto(elemento) && esObjeto(x)) {
        for (const k of Object.keys(elemento)) if (!Object.hasOwn(x, k)) errores.push(`${ruta}[${i}].${k}: falta`)
      }
      erroresDeForma(x, elemento, `${ruta}[${i}]`, errores)
    })
  }
}

/** Combina `encima` sobre `base`: los objetos clave a clave; listas y valores sueltos reemplazan. */
export function combinar(base, encima) {
  if (!esObjeto(base) || !esObjeto(encima)) return encima === undefined ? base : encima
  const r = { ...base }
  for (const [k, v] of Object.entries(encima)) {
    if (esNota(k) || PROHIBIDAS.has(k)) continue
    r[k] = Object.hasOwn(base, k) ? combinar(base[k], v) : v
  }
  return r
}

const RE_REPO = /^[\w.-]+\/[\w.-]+$/
const RE_RAMA = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/
const RE_SCOPE = /^[a-z0-9][a-z0-9-]*$/

/** Reglas de contenido sobre la config ya combinada. */
function erroresDeReglas(c) {
  const e = []
  if (c.version !== 1) e.push(`version: solo existe la 1 (vino ${JSON.stringify(c.version)})`)
  const r = c.repo
  if (!RE_REPO.test(r.github)) e.push(`repo.github: debe ser «dueño/repo» (vino «${r.github}»)`)
  const ramas = [['repo.rama_integracion', r.rama_integracion], ['repo.rama_produccion', r.rama_produccion],
    ...r.ramas_promocion.map((x, i) => [`repo.ramas_promocion[${i}]`, x]),
    ...r.ramas_protegidas.map((x, i) => [`repo.ramas_protegidas[${i}]`, x]),
    ...r.prefijos_tarea.map((x, i) => [`repo.prefijos_tarea[${i}]`, x]),
    ...Object.entries(r.ramas_bibliotecario).map(([k, x]) => [`repo.ramas_bibliotecario.${k}`, x])]
  for (const [donde, rama] of ramas) if (typeof rama === 'string' && !RE_RAMA.test(rama)) e.push(`${donde}: nombre de rama inválido «${rama}»`)
  const protegidas = new Set(r.ramas_protegidas)
  for (const [donde, rama] of [['repo.rama_integracion', r.rama_integracion], ['repo.rama_produccion', r.rama_produccion],
    ...r.ramas_promocion.map((x, i) => [`repo.ramas_promocion[${i}]`, x])])
    if (!protegidas.has(rama)) e.push(`${donde}: «${rama}» debe estar en repo.ramas_protegidas`)
  for (const p of r.prefijos_tarea) if (protegidas.has(p)) e.push(`repo.prefijos_tarea: «${p}» es una rama protegida`)
  for (const [k, rama] of Object.entries(r.ramas_bibliotecario))
    if (!r.prefijos_tarea.some((p) => rama.startsWith(`${p}/`))) e.push(`repo.ramas_bibliotecario.${k}: «${rama}» no empieza con un prefijo de tarea`)
  const scopes = [['commits.scope_por_defecto', c.commits.scope_por_defecto], ...c.interfaces.map((x, i) => [`interfaces[${i}].scope`, x.scope])]
  for (const [donde, s] of scopes) if (!RE_SCOPE.test(s)) e.push(`${donde}: scope inválido «${s}» (minúsculas, dígitos y guiones)`)
  const ids = c.interfaces.map((x) => x.id)
  if (new Set(ids).size !== ids.length) e.push('interfaces: hay un id repetido')
  for (const [k, n] of Object.entries(c.frenos)) if (!Number.isInteger(n) || n < 1) e.push(`frenos.${k}: debe ser un entero ≥ 1 (vino ${n})`)
  for (const grupo of ['vigia', 'respaldo'])
    for (const [k, n] of Object.entries(c.motores[grupo]))
      if (typeof n === 'number' && (!Number.isInteger(n) || n < 1)) e.push(`motores.${grupo}.${k}: debe ser un entero ≥ 1 (vino ${n})`)
  if (!/^[\w.-]+$/.test(c.motores.etiqueta_respaldo)) e.push(`motores.etiqueta_respaldo: nombre de etiqueta inválido «${c.motores.etiqueta_respaldo}»`)
  if (!/^[\w.-]+\.ya?ml$/.test(c.motores.workflow_respaldo)) e.push(`motores.workflow_respaldo: debe ser el nombre de un workflow «.yml» (vino «${c.motores.workflow_respaldo}»)`)
  if (!/^\d+\.\d+\.\d+$/.test(c.motores.respaldo.version_cli)) e.push(`motores.respaldo.version_cli: versión exacta «X.Y.Z» (vino «${c.motores.respaldo.version_cli}»)`)
  const capitulos = c.interfaces.map((x) => x.capitulo_spec)
  capitulos.forEach((n, i) => { if (!Number.isInteger(n) || n < 1) e.push(`interfaces[${i}].capitulo_spec: debe ser un entero ≥ 1 (vino ${n})`) })
  if (new Set(capitulos).size !== capitulos.length) e.push('interfaces: hay un capitulo_spec repetido')
  c.riesgo.reglas_proyecto.forEach((r, i) => {
    if (!['alto', 'medio'].includes(r.nivel)) e.push(`riesgo.reglas_proyecto[${i}].nivel: solo «alto» o «medio» (una regla del proyecto nunca baja el riesgo)`)
    if (/^\/|(^|\/)\.\.(\/|$)|\\/.test(r.patron)) e.push(`riesgo.reglas_proyecto[${i}].patron: ruta relativa a la raíz, con «/» y sin «..» (vino «${r.patron}»)`)
  })
  c.rutas.alias_fuentes.forEach((a, i) => {
    // «patron|» siempre calza con '' y exec devuelve 1 + nº de grupos: hace falta el grupo de la versión.
    let grupos = 0
    try { grupos = new RegExp(`${a.patron}|`).exec('').length - 1 } catch { grupos = -1 }
    if (grupos < 1) e.push(`rutas.alias_fuentes[${i}].patron: ${grupos < 0 ? 'expresión regular inválida' : 'falta el grupo de la versión'}`)
    if (!/^[\w.-]+$/.test(a.raiz)) e.push(`rutas.alias_fuentes[${i}].raiz: nombre de archivo inválido «${a.raiz}»`)
  })
  return e
}

/** Errores de una config cruda (lo que trae el archivo). [] = válida. */
export function validar(cruda) {
  if (!esObjeto(cruda)) return ['la raíz del archivo debe ser un objeto JSON']
  const errores = []
  erroresDeForma(cruda, POR_DEFECTO, '', errores)
  if (errores.length) return errores
  return erroresDeReglas(combinar(POR_DEFECTO, cruda))
}

/**
 * Config efectiva de un repo: { config, origen: 'archivo' | 'por-defecto', ruta }.
 * Sin archivo → POR_DEFECTO. Archivo ilegible o inválido → lanza ErrorConfig.
 */
export function leerConfig({ raiz = process.cwd() } = {}) {
  const ruta = path.join(raiz, ARCHIVO)
  if (!fs.existsSync(ruta)) return { config: POR_DEFECTO, origen: 'por-defecto', ruta }
  let cruda
  try { cruda = JSON.parse(fs.readFileSync(ruta, 'utf8').replace(/^﻿/, '')) } catch (err) {
    throw new ErrorConfig(`${ARCHIVO} ilegible: ${err.message}`)
  }
  const errores = validar(cruda)
  if (errores.length) throw new ErrorConfig(`${ARCHIVO} inválido: ${errores.join(' · ')}`)
  return { config: congelar(combinar(POR_DEFECTO, sinNotas(cruda))), origen: 'archivo', ruta }
}

/** Raíz del repo donde vive este script (la factory y su config viajan juntas). */
export const RAIZ_FACTORY = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
let enMemoria = null
/**
 * Config efectiva del repo de la factory, leída una vez (AA11). La usan los scripts, el candado y el cierre
 * del director para no escribir a mano lo propio del proyecto. Inválida → lanza ErrorConfig (nunca cae a
 * los valores por defecto). Siempre del repo del script, no de --raiz: la tarea no decide su config.
 */
export function configFactory() {
  if (!enMemoria) enMemoria = leerConfig({ raiz: RAIZ_FACTORY }).config
  return enMemoria
}

/** Valor por ruta con puntos («repo.rama_integracion»); undefined si no existe. */
export function valor(config, clave) {
  return String(clave).split('.').reduce((v, k) => (v != null && Object.hasOwn(Object(v), k) ? v[k] : undefined), config)
}

/** Scope de commit de una interfaz («IF-04» → «cu-004»); sin interfaz o desconocida → el de por defecto. */
export function scopeDe(config, interfaz) {
  return config.interfaces.find((x) => x.id === interfaz)?.scope ?? config.commits.scope_por_defecto
}

// ── Línea de comandos ───────────────────────────────────────────────────────────────────────────
class ErrorUso extends Error {}

export function principal(argv, { escribir = (t) => process.stdout.write(t), error = (t) => process.stderr.write(t) } = {}) {
  try {
    const [orden, ...resto] = argv
    const o = { raiz: process.cwd(), clave: null }
    for (let i = 0; i < resto.length; i++) {
      if (resto[i] === '--raiz') o.raiz = resto[++i]
      else if (resto[i] === '--clave') o.clave = resto[++i]
      else throw new ErrorUso(`opción desconocida «${resto[i]}»`)
      if (resto[i] === undefined) throw new ErrorUso('falta el valor de la opción')
    }
    if (orden === 'validar') {
      const { origen } = leerConfig({ raiz: o.raiz })
      escribir(origen === 'archivo' ? `OK · ${ARCHIVO} válido\n` : `OK · sin ${ARCHIVO}: rigen los valores por defecto\n`)
      return 0
    }
    if (orden === 'ver') {
      const { config } = leerConfig({ raiz: o.raiz })
      if (!o.clave) { escribir(`${JSON.stringify(config, null, 2)}\n`); return 0 }
      const v = valor(config, o.clave)
      if (v === undefined) { error(`no existe la clave «${o.clave}»\n`); return 1 }
      escribir(typeof v === 'string' ? `${v}\n` : `${JSON.stringify(v)}\n`)
      return 0
    }
    throw new ErrorUso(`orden desconocida «${orden ?? ''}»`)
  } catch (e) {
    if (e instanceof ErrorUso) { error(`${e.message}\nUso: config.mjs ver [--raiz <dir>] [--clave <a.b.c>] · config.mjs validar [--raiz <dir>]\n`); return 2 }
    if (e instanceof ErrorConfig) { error(`${e.message}\n`); return 1 }
    throw e
  }
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) process.exitCode = principal(process.argv.slice(2))
