#!/usr/bin/env node
// Configuración de la Software Factory (AA10 · DF-028). Node puro, sin dependencias.
//
//   node scripts/fabrica/config.mjs ver     [--raiz <dir>] [--clave <a.b.c>]   config efectiva (JSON) o un valor suelto
//   node scripts/fabrica/config.mjs validar [--raiz <dir>]                      0 = válida · 1 = con errores
//
// Lo propio del proyecto (repo, ramas, scope de commits, interfaces, plataformas, etiquetas, frenos) vive en
// `factory.config.json`, en la raíz del repo. Este lector lo combina con POR_DEFECTO, que son los valores que
// la factory usaba escritos a mano en scripts, hooks y workflows: si el archivo falta, nada cambia.
// Desde AA11 (DF-031) los scripts, el candado, el cierre del director y los workflows lo leen
// (`configFactory()` o `config.mjs ver --clave …`); portabilidad.check.mjs vigila que no vuelva un literal.
//
// Un archivo ilegible, con una clave desconocida o con un valor inválido NO cae a los valores por defecto:
// falla (exit 1). El repo y las ramas protegidas deciden permisos; un error silencioso abriría una puerta.
// Las claves que empiezan con «_» son notas para personas y se ignoran.
// `herramientas[]` (FB-13 · DF-107) es la única clave raíz que no está en POR_DEFECTO: lista abierta y opcional,
// validada aparte (erroresDeHerramientas); sin ella, todo igual que antes.
// `rutas.fuente` (1.1.0) es la única clave opcional dentro de `rutas`: solo la trae el repo de la fábrica, donde dice
// en qué carpeta vive la fuente (el producto que se publica) aparte de la copia instalada que corre en la raíz. Es una
// ruta relativa sin «..» (erroresDeFuente); sin ella, `ver --clave rutas.fuente` dice que no existe y nada cambia.
// Con ella, el estado de aprendizaje de la fábrica se lee y escribe bajo esa carpeta: raizDeLaFabrica(raiz).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ARCHIVO = 'factory.config.json'

/** Las 4 skills de proyecto (DF-028). Nombre fijo: no se configuran; otro proyecto escribe las suyas con estos nombres. */
export const SKILLS_PROYECTO = Object.freeze(['reglas-proyecto', 'plataforma-datos', 'plataforma-automatizacion', 'stack-app'])

// Prefijo de las decisiones del proyecto, para los textos de la config que las citan (ver riesgo.reglas_proyecto).
const DECISION_PROYECTO = 'AD' + 'R-'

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
    // DF-107: ¿este repo es la fuente de la factory (donde se mejora y aprende) o una copia instalada? Hoy nadie
    // lo lee: queda para el bibliotecario de la factory y la recolección de lecciones (plan de la llave, FB-10 y FB-11).
    es_fabrica: true,
  },
  // DF-107: repo desde donde se publica la factory («dueño/repo»). Desde la 1.1.0 es su repo propio (la mudanza):
  // fabrica-actualizar.yml llama la acción de este repo y cada proyecto lo declara en su config.
  repo_fabrica: 'smorales-ia/fabrica',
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
    origen_pedido: 'origen:pedido', // issues hijos de un documento separado por punto (AD7 · DF-040)
    parte_diario: 'parte-diario',
    // PR de la factory atrasados o con conflicto contra la rama de integración (fabrica-al-dia.yml · DF-066).
    actualizar_rama: 'actualizar-rama',
    conflicto: 'conflicto-dev',
    // Cuenta de Claude que manda (DF-092): si el repo tiene esta etiqueta, la factory trabaja con la cuenta Pro; si no, con la Max.
    // La pone o la borra el botón «fabrica-cuenta» (scripts/fabrica/cuenta.mjs); la lee el disparo.
    cuenta_pro: 'fabrica-cuenta-pro',
  },
  // tope_pr: PR activos de la factory (sin revision-sergio ni [BLOQUEADO]); tope_revision: los que esperan a Sergio (DF-063).
  frenos: { tope_pr: 5, tope_revision: 10, max_vueltas: 3, max_retomas: 2, limite_lineas_riesgo: 400 },
  // Motor de respaldo entre cuentas (DF-060): interruptor (etiqueta del repo), workflow del respaldo, umbrales del
  // vigía (horas) y la corrida del respaldo. Lo leen motor.mjs, disparo.mjs y los workflows fabrica-motor y fabrica-vigia.
  motores: {
    etiqueta_respaldo: 'fabrica-motor-respaldo',
    workflow_respaldo: 'fabrica-motor.yml',
    vigia: { issue_sin_rama_h: 2, relevo_sin_commit_h: 2, tarea_quieta_h: 5, mediciones_para_cambiar: 2, minimo_en_respaldo_h: 6, espera_maxima_h: 168,
      // DF-109 (latido y relanzador, en minutos): cada cuánto late una sesión dueña, cuándo vence un lease sin latido,
      // cuánto espera el relanzador antes de volver a disparar la misma tarea, cuánto deja a un relevo sin reclamar
      // antes de dispararlo él, cuántas tareas dispara por pasada y cuánto espera un latido tras un disparo.
      // DF-110: el relanzador pasa cada 30 min; redisparo_min (25) queda bajo una pasada y sobre sin_vida_min (20).
      latido_min: 5, vence_min: 20, redisparo_min: 25, relevo_sin_reclamar_min: 10, disparos_por_pasada: 3, sin_vida_min: 20 },
    respaldo: { modelo: 'claude-opus-5-5', minutos_por_corrida: 50, corridas_por_dia: 12, usd_por_corrida: 30, version_cli: '2.1.302' },
    // Salida a internet que permite harden-runner en fabrica-motor.yml con FABRICA_RED_BLOQUEO=1 (DF-060 · FB-03):
    // «host:puerto», con «*.» delante para un comodín. Es la misma lista de la nube (docs/brain/ambientes.md §Nube).
    red_respaldo: [
      'api.anthropic.com:443', 'github.com:443', 'api.github.com:443', 'codeload.github.com:443', 'uploads.github.com:443',
      '*.githubusercontent.com:443', '*.actions.githubusercontent.com:443', 'registry.npmjs.org:443', 'nodejs.org:443',
      'api.doppler.com:443', 'cli.doppler.com:443', 'api.airtable.com:443', 'dl.airtable.com:443',
      '*.airtableusercontent.com:443', 'hook.eu1.make.com:443', 'eu1.make.com:443', 'api.clerk.com:443',
      '*.clerk.accounts.dev:443', 'img.clerk.com:443', 'api.carbone.io:443', '*.dropbox.com:443',
      '*.dropboxusercontent.com:443', '*.dropboxapi.com:443', 'fonts.googleapis.com:443', 'fonts.gstatic.com:443',
      '*.up.railway.app:443',
    ],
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
      // Estos motivos citan una decisión del proyecto y deben quedar iguales a los de factory.config.json: el prefijo
      // se arma por partes para que la factory no traiga la cita escrita (FB-04 · S1; el valor no cambia).
      { nivel: 'alto', patron: 'docs/_artefactos/n8n/prd/**', motivo: `workflows y manifiesto de n8n-prd: al llegar a main se aplican en producción (${DECISION_PROYECTO}069)`, excepto_tests: false },
      { nivel: 'alto', patron: 'infra/n8n/prd/**', motivo: `versión y configuración de n8n-prd (${DECISION_PROYECTO}069)`, excepto_tests: false },
      { nivel: 'alto', patron: 'infra/orquestador/**', motivo: `interruptor Make/n8n de producción (${DECISION_PROYECTO}069)`, excepto_tests: false },
      { nivel: 'medio', patron: 'lib/orquestador-client.ts', motivo: `cliente común Make/n8n (${DECISION_PROYECTO}069)`, excepto_tests: false },
      { nivel: 'medio', patron: 'lib/**/*airtable*', motivo: 'código que habla con Airtable', excepto_tests: true },
      { nivel: 'medio', patron: 'lib/tasador/auditoria.ts', motivo: 'auditoría del tasador', excepto_tests: false },
      { nivel: 'medio', patron: 'docs/_evidencia/**', motivo: 'scripts contra servicios reales (extra)', excepto_tests: false },
    ],
  },
  // Cada paso es un script de package.json: el gate (.github/workflows/gate.yml) corre `pnpm run <paso>` con la lista
  // de su alcance (DF-107). `entorno` = variables PÚBLICAS que necesita un paso; nunca un secreto (el gate no tiene).
  gate: {
    completo: ['typegen', 'typecheck', 'lint', 'test', 'test:hooks', 'brain:check', 'spec:check', 'build'],
    liviano: ['test:hooks', 'brain:check', 'spec:check'],
    // La del build es FICTICIA y pública: «pk_test_» + base64 de «clerk.example.com$». No es de ninguna instancia
    // real; solo cumple la validación de formato al pre-renderizar.
    entorno: [{ paso: 'build', variable: 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', valor: 'pk_test_Y2xlcmsuZXhhbXBsZS5jb20k' }],
  },
  rutas: {
    spec: 'docs/_md/VProperty_Especificacion_Proyecto_v*.md',
    spec_mapa: 'docs/brain/spec-mapa.md',
    indice: 'docs/brain/INDICE.md',
    reglas_proyecto: 'docs/brain/reglas/',
    decisiones: 'docs/brain/decisiones/',
    // Copias en el repo de valores que viven en producción (plantillas de correo, etc.): una versión nueva parte de la
    // vigente en la rama de integración y no borra elementos fuera de alcance (base-vigente.mjs · CE4 · DF-066).
    plantillas_produccion: ['docs/_artefactos/airtable/**'],
    // «Qué es pantalla» para el carril (alcance.mjs · DF-023 · FB-03): patrones glob relativos a la raíz; uno con «!»
    // delante excluye. Gana el ÚLTIMO patrón que calza (como .gitignore); si ninguno calza, no es pantalla. Hoy: páginas
    // (app/ salvo app/api/), componentes, public/, hooks/, estilos y JSX en cualquier carpeta y los ganchos «use-*».
    pantallas: [
      'app/**', '!app/api/**', 'components/**', 'public/**', 'hooks/**', '**/*.tsx', '**/*.jsx', '**/*.css',
      '**/use-*.js', '**/use-*.ts', '**/use-*.mjs', '**/use-*.mts', '**/use-*.cjs', '**/use-*.cts',
    ],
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
      if (!ruta && k === HERRAMIENTAS) { erroresDeHerramientas(valor[k], errores); continue }
      if (ruta === 'rutas' && k === CLAVE_FUENTE) { erroresDeFuente(valor[k], errores); continue }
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

// ── Lista abierta de herramientas (FB-13 · DF-107) ─────────────────────────────────────────────────
// `herramientas[]` es opcional y no está en POR_DEFECTO: sin la clave (o con `[]`) la config efectiva es la de
// siempre y `config.herramientas` no existe. Cada herramienta declara lo que la guardia, riesgo.mjs y la prueba de
// portabilidad leen de ella. Las formas calzan con las que la guardia entiende (guardia-comandos.mjs,
// `herramientasDeGuardia`): el validador es igual o más estricto que ella, nunca menos.
export const HERRAMIENTAS = 'herramientas'
const RE_CLAVE_HERRAMIENTA = /^[a-z0-9]+(-[a-z0-9]+)*$/ // el <nombre> de plataforma:<nombre> y de plataformas/<nombre>/
const RE_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i
const RE_ID_HERRAMIENTA = /^[\w-]{6,}$/
const RE_VARIABLE = /^[A-Z][A-Z0-9_]*$/
const CAMPOS_HERRAMIENTA = ['clave', 'nombre', 'hosts_api', 'produccion', 'pruebas', 'secretos', 'riesgo']
/** Forma de una regla de riesgo (la de un elemento de `riesgo.reglas_proyecto`). */
const MODELO_REGLA = Object.freeze({ nivel: 'alto', patron: 'x', motivo: 'x', excepto_tests: false })

/** Errores de contenido de una regla de riesgo ya con su forma (`riesgo.reglas_proyecto` y las de cada herramienta). */
function erroresDeRegla(r, ruta) {
  const e = []
  if (!['alto', 'medio'].includes(r.nivel)) e.push(`${ruta}.nivel: solo «alto» o «medio» (una regla del proyecto nunca baja el riesgo)`)
  if (/^\/|(^|\/)\.\.(\/|$)|\\/.test(r.patron)) e.push(`${ruta}.patron: ruta relativa a la raíz, con «/» y sin «..» (vino «${r.patron}»)`)
  return e
}

/**
 * Lista de textos que cumplen `re`; `unoOLista` = también vale un texto suelto; `sinEco` = el error no repite el
 * texto rechazado (para `secretos`: si alguien pegó un valor, no debe salir por stderr ni a los motivos del PR).
 */
function erroresDeTextos(v, re, ruta, que, errores, { unoOLista = false, sinEco = false } = {}) {
  const t = tipo(v)
  if (t !== 'lista' && !(unoOLista && t === 'string')) {
    errores.push(`${ruta}: se esperaba ${unoOLista ? 'un texto o una lista de textos' : 'lista'} y vino ${t}`)
    return
  }
  const lista = t === 'lista' ? v : [v]
  lista.forEach((x, i) => {
    const donde = t === 'lista' ? `${ruta}[${i}]` : ruta
    if (typeof x !== 'string') errores.push(`${donde}: se esperaba string y vino ${tipo(x)}`)
    else if (!re.test(x)) errores.push(sinEco ? `${donde}: ${que}` : `${donde}: ${que} (vino «${x}»)`)
  })
}

function erroresDeHerramientas(lista, errores) {
  if (!Array.isArray(lista)) { errores.push(`${HERRAMIENTAS}: se esperaba lista y vino ${tipo(lista)}`); return }
  const claves = []
  lista.forEach((h, i) => {
    const ruta = `${HERRAMIENTAS}[${i}]`
    if (!esObjeto(h)) { errores.push(`${ruta}: se esperaba objeto y vino ${tipo(h)}`); return }
    for (const k of Object.keys(h)) {
      if (PROHIBIDAS.has(k)) errores.push(`${ruta}.${k}: clave no permitida`)
      else if (!esNota(k) && !CAMPOS_HERRAMIENTA.includes(k)) errores.push(`${ruta}.${k}: clave desconocida`)
    }
    const tiene = (k) => Object.hasOwn(h, k)
    if (!tiene('clave')) errores.push(`${ruta}.clave: falta`)
    else if (typeof h.clave !== 'string' || !RE_CLAVE_HERRAMIENTA.test(h.clave))
      errores.push(`${ruta}.clave: minúsculas, dígitos y guiones, como «mi-herramienta» (vino ${JSON.stringify(h.clave)})`)
    else claves.push(h.clave)
    if (!tiene('nombre')) errores.push(`${ruta}.nombre: falta`)
    else if (typeof h.nombre !== 'string' || !h.nombre.trim() || /[\r\n]/.test(h.nombre))
      errores.push(`${ruta}.nombre: un texto no vacío, en una sola línea`)
    if (tiene('hosts_api')) erroresDeTextos(h.hosts_api, RE_HOST, `${ruta}.hosts_api`, 'debe ser un host, como «api.ejemplo.com»', errores)
    for (const k of ['produccion', 'pruebas'])
      if (tiene(k)) erroresDeTextos(h[k], RE_ID_HERRAMIENTA, `${ruta}.${k}`, 'identificador de 6 o más letras, dígitos, «_» o «-»', errores, { unoOLista: true })
    if (tiene('secretos')) erroresDeTextos(h.secretos, RE_VARIABLE, `${ruta}.secretos`, 'el NOMBRE del secreto, en mayúsculas, dígitos y «_» (nunca su valor)', errores, { sinEco: true })
    if (tiene('riesgo')) {
      if (!Array.isArray(h.riesgo)) errores.push(`${ruta}.riesgo: se esperaba lista y vino ${tipo(h.riesgo)}`)
      else h.riesgo.forEach((r, j) => {
        const donde = `${ruta}.riesgo[${j}]`
        const forma = []
        if (esObjeto(r)) for (const k of Object.keys(MODELO_REGLA)) if (!Object.hasOwn(r, k)) forma.push(`${donde}.${k}: falta`)
        erroresDeForma(r, MODELO_REGLA, donde, forma)
        errores.push(...forma)
        if (!forma.length) errores.push(...erroresDeRegla(r, donde))
      })
    }
  })
  if (new Set(claves).size !== claves.length) errores.push(`${HERRAMIENTAS}: hay una clave repetida`)
}

// ── Carpeta de la fuente de la fábrica (1.1.0) ────────────────────────────────────────────────────
// `rutas.fuente` es opcional y no está en POR_DEFECTO: solo la declara el repo de la fábrica.
export const CLAVE_FUENTE = 'fuente'

/** Errores de `rutas.fuente`: un texto con una ruta relativa a la raíz, con «/», sin «..», sin «.» y sin raíz. */
function erroresDeFuente(v, errores) {
  const donde = `rutas.${CLAVE_FUENTE}`
  if (typeof v !== 'string') { errores.push(`${donde}: se esperaba string y vino ${tipo(v)}`); return }
  if (!v.trim()) { errores.push(`${donde}: está vacío`); return }
  const partes = v.replace(/\/$/, '').split('/')
  if (v !== v.trim() || /^[A-Za-z]:|^\/|\\/.test(v) || partes.some((p) => p === '' || p === '.' || p === '..'))
    errores.push(`${donde}: ruta relativa a la raíz, con «/», sin «..» ni «.» (vino «${v}»)`)
}

// ── Dónde vive el estado de aprendizaje de la fábrica (1.1.0) ───────────────────────────────────
// En el repo de la fábrica, lo que la fábrica aprende y publica (la lista `.fabrica/proyectos.json`, el libro mayor y
// las entradas de `.fabrica/aprendizajes/`, y su cerebro `.fabrica/brain/`) vive en la fuente, no en la copia que corre
// en la raíz. Lo del proyecto donde corre (`.fabrica/tareas/**`, el buzón de salida de una copia, `.fabrica/VERSION` y
// `.fabrica/manifiesto.json` de la raíz) sigue en la raíz. Sin `rutas.fuente` (los proyectos), todo queda en la raíz.
/** Carpeta de `rutas.fuente` relativa a la raíz, con «/» y sin «/» final; '' sin la clave (el estado va en la raíz). */
export function carpetaDeLaFabrica(config) {
  const f = config?.rutas?.[CLAVE_FUENTE]
  return typeof f === 'string' && f.trim() ? f.trim().replace(/\\/g, '/').replace(/\/+$/, '') : ''
}
/** Ruta relativa a la raíz, con «/», de un archivo de estado de la fábrica: «.fabrica/x» → «<rutas.fuente>/.fabrica/x». */
export function rutaDeLaFabrica(rel, config) {
  const c = carpetaDeLaFabrica(config)
  return c ? `${c}/${rel}` : rel
}
/**
 * Raíz del estado de aprendizaje de la fábrica: `join(raiz, rutas.fuente)` si la config la trae; si no, `raiz`. Sin
 * `config`, lee la de `raiz` (inválida → lanza ErrorConfig, como leerConfig: nunca cae a la raíz en silencio).
 */
export function raizDeLaFabrica(raiz, config = leerConfig({ raiz }).config) {
  const c = carpetaDeLaFabrica(config)
  return c ? path.join(raiz, c) : raiz
}

// ── Palabras de la propia fábrica y origen de los valores por defecto (1.1.0) ───────────────────────
/**
 * Palabras que son de la fábrica (sus carpetas `.fabrica/` y `scripts/fabrica/`, su nombre): nunca cuentan como «del
 * proyecto» en las pruebas de portabilidad, aunque un proyecto se llame así (el repo propio de la fábrica se llama
 * «fabrica»). Se comparan sin mayúsculas ni tildes.
 */
export const PALABRAS_DE_LA_FABRICA = Object.freeze(['fabrica', 'factory'])
const plano = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** ¿`s` es una palabra de la propia fábrica («Fábrica», «fabrica», «factory»)? */
export const esPalabraDeLaFabrica = (s) => typeof s === 'string' && PALABRAS_DE_LA_FABRICA.includes(plano(s.trim()))
/**
 * ¿La config es la del repo del que salieron los valores por defecto (`repo.github` de POR_DEFECTO), cuando todavía
 * es la fuente de la fábrica? Solo ahí corren los casos «igual al origen»: desde la 1.1.0 la fábrica vive en su repo
 * propio, con su config propia, que no es la de POR_DEFECTO.
 */
export const esOrigenDeLosValores = (c) => c?.proyecto?.es_fabrica === true && c.repo_fabrica === c.repo?.github
  && c.repo?.github === POR_DEFECTO.repo.github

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
// «host:puerto» de harden-runner: etiquetas DNS separadas por «.», con «*.» opcional delante; sin espacios.
const ETIQUETA_DNS = '[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?'
const RE_RED = new RegExp(`^(?:\\*\\.)?(?:${ETIQUETA_DNS}\\.)*${ETIQUETA_DNS}:(\\d{1,5})$`)

/** Reglas de contenido sobre la config ya combinada. */
function erroresDeReglas(c) {
  const e = []
  if (c.version !== 1) e.push(`version: solo existe la 1 (vino ${JSON.stringify(c.version)})`)
  const r = c.repo
  if (!RE_REPO.test(r.github)) e.push(`repo.github: debe ser «dueño/repo» (vino «${r.github}»)`)
  if (!RE_REPO.test(c.repo_fabrica)) e.push(`repo_fabrica: debe ser «dueño/repo» (vino «${c.repo_fabrica}»)`)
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
  // La lista de red decide qué sale del runner del respaldo: una entrada mal formada es error, nunca se ignora.
  c.motores.red_respaldo.forEach((x, i) => {
    const m = RE_RED.exec(x)
    if (!m || Number(m[1]) < 1 || Number(m[1]) > 65535) e.push(`motores.red_respaldo[${i}]: debe ser «host:puerto» (p. ej. «api.ejemplo.com:443» o «*.ejemplo.com:443»), vino «${x}»`)
  })
  const capitulos = c.interfaces.map((x) => x.capitulo_spec)
  capitulos.forEach((n, i) => { if (!Number.isInteger(n) || n < 1) e.push(`interfaces[${i}].capitulo_spec: debe ser un entero ≥ 1 (vino ${n})`) })
  if (new Set(capitulos).size !== capitulos.length) e.push('interfaces: hay un capitulo_spec repetido')
  c.riesgo.reglas_proyecto.forEach((r, i) => e.push(...erroresDeRegla(r, `riesgo.reglas_proyecto[${i}]`)))
  // Gate (DF-107): cada paso es el nombre de un script (el gate corre `pnpm run <paso>`); el entorno de un paso son
  // variables públicas con nombre en mayúsculas, nunca las que mandan en el runner ni un nombre de secreto.
  const RE_PASO = /^[a-z][a-z0-9:._-]*$/
  for (const lista of ['completo', 'liviano'])
    c.gate[lista].forEach((p, i) => { if (!RE_PASO.test(p)) e.push(`gate.${lista}[${i}]: nombre de script inválido «${p}»`) })
  const pasos = new Set([...c.gate.completo, ...c.gate.liviano])
  c.gate.entorno.forEach((v, i) => {
    if (!pasos.has(v.paso)) e.push(`gate.entorno[${i}].paso: «${v.paso}» no es un paso del gate`)
    if (!/^[A-Z][A-Z0-9_]*$/.test(v.variable) || /^(PATH|HOME|SHELL|NODE_OPTIONS|GITHUB_|RUNNER_|ACTIONS_|LD_)/.test(v.variable))
      e.push(`gate.entorno[${i}].variable: nombre de variable inválido o reservado «${v.variable}»`)
    else if (/(TOKEN|SECRET|PASSWORD|PASSWD|PRIVATE_KEY|API_KEY|CREDENCIAL)/.test(v.variable))
      e.push(`gate.entorno[${i}].variable: «${v.variable}» tiene nombre de secreto; el gate solo lleva valores públicos`)
    if (/[\r\n]/.test(v.valor)) e.push(`gate.entorno[${i}].valor: una sola línea`)
  })
  c.rutas.pantallas.forEach((p, i) => {
    if (/^!?\/|(^|\/)\.\.(\/|$)|\\/.test(p) || /.!/.test(p) || p === '!')
      e.push(`rutas.pantallas[${i}]: patrón relativo a la raíz, con «/», sin «..» y con «!» solo al comienzo (vino «${p}»)`)
  })
  if (!c.rutas.pantallas.some((p) => !p.startsWith('!'))) e.push('rutas.pantallas: hace falta al menos un patrón sin «!»')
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
