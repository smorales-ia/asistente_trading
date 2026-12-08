// Portabilidad de la factory (AA11 · DF-031; agentes y skills desde AA12 · DF-032). Runner de Node, sin
// dependencias; corre en test:hooks (el gate). Busca las palabras propias del proyecto en el código de la factory
// (scripts, workflows y hooks) y en sus textos (agentes, skills y plantillas) y espera cero, salvo las
// excepciones de abajo, cada una con su motivo. Las palabras NO se escriben aquí: salen de factory.config.json
// (lo que sea del proyecto vive solo ahí y en las 4 skills de proyecto), así que esta prueba también viaja.
//
// Dos clases de palabras:
//   - fuertes (en todo el archivo, comentarios incluidos): nombre del proyecto, responsable, repo y su dueño,
//     scopes de commit, interfaces (id y nombre), plataformas (base de datos, orquestador, hosting,
//     autenticación, secretos, errores), ids de las bases y hosts de sus API;
//   - de código (fuera de las líneas de comentario): etiquetas y ramas tal como las usa el código
//     ('dev', origin/dev, refs/heads/dev, base=dev, ref: dev, dev...HEAD, fabrica/…). En prosa, «dev» es el
//     nombre del concepto (la rama de integración) y no cambia lo que hace el código.
// En los textos (agentes, skills y plantillas: .md y .json) no hay comentarios: las dos clases cuentan en todas
// las líneas, más `origin <rama>` (un comando escrito en prosa). Las 4 skills de proyecto (SKILLS_PROYECTO de
// config.mjs) son justo el lugar de lo propio del proyecto: no se revisan; sí se exige que existan (si la raíz trae
// alguna: no viajan en el manifiesto) y que cada agente las cargue con la línea fija (salvo respondedor-ciego, que
// mide a ciegas). Una excepción cuyo archivo no está en la raíz no cuenta como «sin uso» (FB-02 · C3).
// Fuera de alcance: *.check.mjs (sus fixtures usan los valores de hoy a propósito) y config.mjs (sus valores por
// defecto SON la config). Las ramas de `on: push` de los workflows quedan literales (YAML no lee archivos): no
// son forma de código que esta prueba busque.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { esOrigenDeLosValores, esPalabraDeLaFabrica, leerConfig, POR_DEFECTO, SKILLS_PROYECTO } from './config.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'
// Autoimportación solo para leer las funciones exportadas de más abajo desde el caso FB-02 C3.
import * as esteArchivo from './portabilidad.check.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Archivos de la factory que se revisan (rutas relativas, con «/»). */
export function archivosDeLaFactory(raiz = RAIZ) {
  const de = (carpeta, re) => {
    let nombres = []
    try { nombres = readdirSync(join(raiz, carpeta)) } catch { return [] }
    return nombres.filter((n) => re.test(n) && !/\.check\.mjs$/.test(n)).map((n) => `${carpeta}/${n}`)
  }
  return [
    ...de('scripts/fabrica', /\.mjs$/).filter((r) => r !== 'scripts/fabrica/config.mjs'),
    ...de('scripts/brain', /\.mjs$/),
    ...de('.github/workflows', /\.ya?ml$/),
    ...de('.claude/hooks', /\.mjs$/),
  ].sort()
}

/** Textos de la factory (AA12): agentes, skills (menos las 4 de proyecto) y plantillas. Rutas relativas, con «/». */
export function textosDeLaFactory(raiz = RAIZ) {
  const out = []
  const recorrer = (carpeta) => {
    let nombres = []
    try { nombres = readdirSync(join(raiz, carpeta)) } catch { return }
    for (const n of nombres) {
      const r = `${carpeta}/${n}`
      if (statSync(join(raiz, r)).isDirectory()) recorrer(r)
      else if (/\.(md|json)$/.test(n)) out.push(r)
    }
  }
  recorrer('.claude/agents')
  recorrer('.fabrica/plantillas')
  recorrer('.fabrica/brain')
  let skills = []
  try { skills = readdirSync(join(raiz, '.claude/skills')) } catch { /* sin skills */ }
  for (const s of skills) if (!SKILLS_PROYECTO.includes(s)) recorrer(`.claude/skills/${s}`)
  return out.sort()
}

/** Línea fija con la que cada agente carga las skills de proyecto (DF-032). */
export const LINEA_FIJA = 'Si chocan con la spec de la tarea, gana la skill y lo reportas.'
/** Agentes que a propósito no cargan las skills de proyecto, con su motivo. */
export const AGENTES_SIN_SKILLS = Object.assign(Object.create(null), { 'respondedor-ciego': 'la batería ciega mide lo que encuentra quien parte solo de CLAUDE.md (DF-011 · DF-032)' })

/** Las skills que un agente declara en su frontmatter (`skills: [a, b]` o en lista). */
export function skillsDelAgente(texto) {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(texto))
  if (!fm) return []
  const enLinea = /^skills:\s*\[([^\]]*)\]/m.exec(fm[1])
  if (enLinea) return enLinea[1].split(',').map((x) => x.trim()).filter(Boolean)
  const bloque = /^skills:\s*\r?\n((?:\s+-\s*.+\r?\n?)+)/m.exec(fm[1])
  return bloque ? bloque[1].split(/\r?\n/).map((x) => x.replace(/^\s*-\s*/, '').trim()).filter(Boolean) : []
}

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const palabra = (s, flags = '') => new RegExp(`(?<![\\w-])${escapar(s)}(?![\\w-])`, flags)

/** Vocabulario del proyecto: [{ nombre, re, clase: 'fuerte'|'codigo' }] a partir de la config. */
export function vocabulario(c) {
  const v = []
  // 1.1.0: una palabra de la propia fábrica («fabrica», «Fábrica», «factory») no es del proyecto, aunque el proyecto
  // se llame así (el repo propio de la fábrica): está en sus carpetas y en sus textos por diseño.
  const fuerte = (s, flags) => { if (s && !esPalabraDeLaFabrica(s)) v.push({ nombre: s, re: palabra(s, flags), clase: 'fuerte' }) }
  const codigo = (nombre, re) => v.push({ nombre, re, clase: 'codigo' })
  const [dueno, nombreRepo] = c.repo.github.split('/')
  for (const s of [c.proyecto.nombre, c.proyecto.responsable, c.proyecto.mencion_github, c.repo.github, dueno, nombreRepo]) fuerte(s)
  for (const s of new Set([c.commits.scope_por_defecto, ...c.interfaces.map((i) => i.scope)])) fuerte(s)
  for (const i of c.interfaces) {
    fuerte(i.id)
    for (const w of i.nombre.split(/\s+/).filter((x) => x.length >= 5)) fuerte(w, 'i')
  }
  const p = c.plataformas
  for (const s of [p.datos.nombre, p.automatizacion.nombre, p.app.hosting, p.app.autenticacion, p.secretos.nombre, p.errores.nombre,
    p.datos.base_produccion, p.datos.base_pruebas, ...p.datos.hosts_api, ...p.automatizacion.hosts_api]) fuerte(s)
  // FB-13 · DF-107: de cada herramienta de la lista abierta, lo mismo que de `plataformas` (nombre, hosts e ids de
  // producción y de pruebas); no `clave` ni `secretos`, que darían falsos hallazgos (S3).
  const textos = (x) => (typeof x === 'string' ? [x] : Array.isArray(x) ? x : [])
  for (const h of c.herramientas ?? []) for (const s of [h.nombre, ...textos(h.hosts_api), ...textos(h.produccion), ...textos(h.pruebas)]) fuerte(s)

  const e = c.etiquetas
  // Una etiqueta que es también el nombre de un archivo («parte-diario.mjs») no cuenta en esa forma.
  for (const s of [e.pausa, e.revision, e.en_integracion, ...e.riesgo, e.origen_sentry, e.origen_bibliotecario, e.origen_pedido, e.parte_diario])
    codigo(s, new RegExp(`(?<![\\w/.-])${escapar(s)}(?![\\w-]|\\.\\w)`))
  codigo(`'${e.disparo}'`, new RegExp(`(['"])${escapar(e.disparo)}\\1|labels=${escapar(e.disparo)}(?![\\w-])`))
  const ramas = new Set([c.repo.rama_integracion, ...c.repo.ramas_promocion, c.repo.rama_produccion, ...c.repo.ramas_protegidas])
  for (const r of ramas) {
    const x = escapar(r)
    codigo(`rama ${r}`, new RegExp(`(['"\`])${x}\\1|\`${x}\\\\\`|origin/${x}(?![\\w/-])|refs/heads/${x}(?![\\w/-])|base=${x}(?![\\w-])|\\bref: ${x}\\b|(?<![\\w.-])${x}\\.\\.\\.|branches/${x}(?![\\w-])|\\borigin ${x}(?![\\w/.-])`))
  }
  for (const pre of c.repo.prefijos_tarea) {
    const x = escapar(pre)
    codigo(`prefijo ${pre}/`, new RegExp(`(?<![\\w./-])${x}\\\\?/|(?:heads|origin)/${x}/|[(|]${x}[|)]|(['"])${x}\\1`))
  }
  for (const r of Object.values(c.repo.ramas_bibliotecario)) codigo(r, new RegExp(`(?<![\\w.-])${escapar(r)}(?![\\w-])`))
  return v
}

const esComentario = (l) => /^\s*(\/\/|\/\*|\*|#)/.test(l)

/** Apariciones del vocabulario en un texto: [{ linea, nombre, clase, texto }]. `prosa`: sin comentarios (md, json). */
export function buscar(texto, voc, { prosa = false } = {}) {
  const out = []
  String(texto).split(/\r?\n/).forEach((l, i) => {
    for (const w of voc) {
      if (w.clase === 'codigo' && !prosa && esComentario(l)) continue
      if (w.re.test(l)) out.push({ linea: i + 1, nombre: w.nombre, clase: w.clase, texto: l.trim().slice(0, 140) })
    }
  })
  return out
}

// ── Excepciones justificadas ────────────────────────────────────────────────────────────────────
// { archivo, nombre?, texto?, motivo }: perdona las apariciones de ese archivo (de esa palabra, si se dice; en
// las líneas que contienen `texto`, si se dice). Una excepción que ya no perdona nada hace fallar la prueba:
// la lista se achica sola cuando AA12/AA13 terminan lo suyo.
export const EXCEPCIONES = [
  { archivo: '.claude/hooks/doppler-env.mjs', nombre: POR_DEFECTO.plataformas.secretos.nombre,
    motivo: 'adaptador de la plataforma de secretos: es para esa plataforma; otro proyecto trae el suyo' },
  { archivo: 'scripts/fabrica/recolector-sentry.mjs', nombre: POR_DEFECTO.plataformas.errores.nombre,
    motivo: 'adaptador de la plataforma de errores: es para esa plataforma; otro proyecto trae el suyo' },
  { archivo: '.github/workflows/recolector.yml', nombre: POR_DEFECTO.plataformas.errores.nombre,
    motivo: 'workflow del adaptador de la plataforma de errores (recolector-sentry.mjs)' },
  { archivo: 'scripts/fabrica/entrada-clerk.mjs', nombre: POR_DEFECTO.plataformas.app.autenticacion,
    motivo: 'adaptador de entrada del robot de capturas para la plataforma de autenticación (DF-038): otro proyecto trae el suyo' },
  { archivo: '.github/workflows/adaptadores.yml',
    motivo: 'adaptadores de la base de datos y del orquestador del proyecto (F7 · DF-019): no son de la factory y no viajan' },
  { archivo: '.github/workflows/medidor-corte.yml',
    motivo: 'medidor del corte de los flujos del proyecto a escritura directa (#513 · DF-069 A4): no es de la factory y no viaja' },
  ...['n8n-version.yml', 'n8n-actualizar.yml', 'n8n-prd.yml'].map((f) => ({
    archivo: `.github/workflows/${f}`,
    motivo: 'workflows del orquestador del proyecto en producción (plan n8n §F5 · DF-069 D4·D5): no son de la factory y no viajan',
  })),
  ...['auto-merge.yml', 'fabrica-adjuntos.yml', 'fabrica-al-dia.yml', 'fabrica-cierre.yml', 'fabrica-disparo.yml'].map((f) => ({
    archivo: `.github/workflows/${f}`, texto: 'github.event.',
    motivo: 'el `if:` del job lo evalúa GitHub antes del checkout (como `on: branches`): no puede leer el archivo; config.check.mjs lo compara con la config',
  })),
  { archivo: 'scripts/brain/spec-mapa.mjs', texto: 'RF-09',
    motivo: 'nota fija del mapa sobre los D-xx y el RF-09 de ESTA Spec: los agentes ya la leen en la skill reglas-proyecto (AA12); sacarla del generador cambia el mapa (tarea aparte)' },
  { archivo: '.github/workflows/fabrica-actualizar.yml', texto: 'uses: ',
    motivo: '`uses:` no admite expresiones: nombra el repo de la fábrica, `repo_fabrica`; `actualizar.check.mjs` lo compara con la config' },
  { archivo: 'scripts/fabrica/alcance.mjs', texto: "', /",
    motivo: 'patrones de secretos de cada plataforma (CE2): detectar más formatos de secreto nunca daña a otro proyecto' },
]

/**
 * Un adaptador de una herramienta de `herramientas[]` (su archivo lleva la `clave` en el nombre) nombra por fuerza lo
 * que su propia ficha declara: su nombre y sus hosts. Eso no es un rastro del proyecto de origen.
 */
const SU_FICHA = -2
function esDeSuFicha(archivo, h) {
  const base = archivo.split('/').pop()
  return (leerConfig({ raiz: RAIZ }).config.herramientas ?? []).some((t) => base.includes(t.clave) && [t.nombre, ...(t.hosts_api ?? [])].includes(h.nombre))
}

function perdonada(archivo, h) {
  const i = EXCEPCIONES.findIndex((x) => x.archivo === archivo && (!x.nombre || x.nombre === h.nombre) && (!x.texto || h.texto.includes(x.texto)))
  if (i >= 0) return i
  return esDeSuFicha(archivo, h) ? SU_FICHA : -1
}

/**
 * Excepciones que ya no perdonan nada (FB-02 · C3), como texto «archivo (palabra)». `usadas` = índices de
 * `excepciones` que perdonaron algo. Una excepción cuyo archivo no existe en `raiz` no se informa: es de un archivo
 * del origen que este proyecto no trae (un workflow del proyecto, un adaptador), no una excepción vieja.
 */
export function excepcionesSinUso({ raiz = RAIZ, excepciones = EXCEPCIONES, usadas = new Set() } = {}) {
  return excepciones
    .filter((x, i) => !usadas.has(i) && existsSync(join(raiz, ...x.archivo.split('/'))))
    .map((x) => `${x.archivo}${x.nombre ? ` (${x.nombre})` : ''}`)
}

// ── Pruebas ─────────────────────────────────────────────────────────────────────────────────────
test('el buscador encuentra las palabras del proyecto y respeta los comentarios en las de código', () => {
  const voc = vocabulario(POR_DEFECTO)
  const D = POR_DEFECTO
  const hits = (t) => buscar(t, voc).map((h) => h.nombre)
  assert.deepEqual(hits(`// ${D.proyecto.nombre}`), [D.proyecto.nombre])
  assert.ok(hits(`const R = '${D.repo.github}'`).includes(D.repo.github))
  assert.ok(hits(`git fetch origin ${D.repo.rama_integracion}:x && git diff origin/${D.repo.rama_integracion}...HEAD`).includes(`rama ${D.repo.rama_integracion}`))
  assert.ok(hits(`if (x === '${D.repo.rama_integracion}') y()`).includes(`rama ${D.repo.rama_integracion}`))
  assert.deepEqual(hits(`// entró a ${D.repo.rama_integracion}: origin/${D.repo.rama_integracion}`), [], 'una rama en un comentario no cuenta')
  assert.ok(hits(`const RE = /^(${D.repo.prefijos_tarea.join('|')})\\//`).length >= 1, 'prefijos en una regex')
  assert.ok(hits(`r.startsWith('${D.repo.prefijos_tarea[0]}/')`).includes(`prefijo ${D.repo.prefijos_tarea[0]}/`))
  assert.ok(hits(`l.name === '${D.etiquetas.disparo}'`).includes(`'${D.etiquetas.disparo}'`))
  assert.deepEqual(hits("import x from './scripts/fabrica/estado.mjs' // .fabrica/tareas y .claude/hooks"), [], 'las carpetas de la factory no son ramas')
  assert.deepEqual(hits('const a = "development" // devuelve'), [])
  assert.ok(hits(`lib/${D.interfaces[1].nombre.toLowerCase()}/x.ts`).length === 1, 'interfaces sin importar mayúsculas')
})

test('con otro proyecto en la config, el vocabulario cambia (la prueba viaja)', () => {
  const otro = leerConfig({ raiz: RAIZ }).config
  const voc = vocabulario({ ...otro, proyecto: { ...otro.proyecto, nombre: 'Tienda' } })
  assert.ok(buscar('// Tienda', voc).length === 1)
})

test('código de la factory sin palabras del proyecto (salvo las excepciones justificadas)', () => {
  const { config } = leerConfig({ raiz: RAIZ })
  const voc = vocabulario(config)
  const usadas = new Set()
  const sobran = []
  const archivos = archivosDeLaFactory()
  assert.ok(archivos.length >= 30, `muy pocos archivos: ${archivos.length}`)
  for (const archivo of archivos) {
    for (const h of buscar(readFileSync(join(RAIZ, archivo), 'utf8'), voc)) {
      const i = perdonada(archivo, h)
      if (i >= 0) usadas.add(i)
      else if (i !== SU_FICHA) sobran.push(`${archivo}:${h.linea} «${h.nombre}» · ${h.texto}`)
    }
  }
  assert.deepEqual(sobran, [], `palabras del proyecto en la factory (léelas de factory.config.json con configFactory() o «config.mjs ver --clave …»):\n${sobran.join('\n')}`)
  // Las excepciones las escribió el repo del que salieron los valores por defecto, con su vocabulario (1.1.0).
  if (esOrigenDeLosValores(leerConfig({ raiz: RAIZ }).config)) {
    assert.deepEqual(excepcionesSinUso({ raiz: RAIZ, excepciones: EXCEPCIONES, usadas }), [], 'excepciones que ya no perdonan nada: quítalas')
  } else {
    console.log('# fuera del origen de la factory: las excepciones las escribe el origen con su vocabulario')
  }
})

// ── AA12 · agentes, skills y plantillas ─────────────────────────────────────────────────────────
test('en prosa (md, json) las palabras de código cuentan en toda línea, también «origin <rama>»', () => {
  const voc = vocabulario(POR_DEFECTO)
  const D = POR_DEFECTO
  const hits = (t) => buscar(t, voc, { prosa: true }).map((h) => h.nombre)
  assert.ok(hits(`# Rama \`${D.repo.rama_integracion}\``).includes(`rama ${D.repo.rama_integracion}`), 'un título md no es comentario')
  assert.ok(hits(`1. \`git fetch origin ${D.repo.rama_integracion}\``).includes(`rama ${D.repo.rama_integracion}`))
  assert.deepEqual(hits('`git fetch origin <integración>` y `git diff origin/<integración>...HEAD`'), [])
  assert.deepEqual(hits('skill `fabrica` · `.claude/skills/fabrica/referencia.md` · `.fabrica/tareas/<id>/`'), [], 'nombres de la factory')
  assert.ok(hits(`rama \`${D.repo.prefijos_tarea[0]}/<id>-<slug>\``).includes(`prefijo ${D.repo.prefijos_tarea[0]}/`))
  assert.ok(hits(`la etiqueta ${D.etiquetas.revision}`).includes(D.etiquetas.revision))
})

test('skillsDelAgente lee el frontmatter en línea y en lista', () => {
  assert.deepEqual(skillsDelAgente('---\nname: x\nskills: [a, b]\n---\ncuerpo'), ['a', 'b'])
  assert.deepEqual(skillsDelAgente('---\nname: x\nskills:\n  - a\n  - b\ntools: Read\n---\n'), ['a', 'b'])
  assert.deepEqual(skillsDelAgente('sin frontmatter\nskills: [a]'), [])
})

test('agentes, skills y plantillas sin palabras del proyecto (van en las 4 skills de proyecto)', () => {
  const { config } = leerConfig({ raiz: RAIZ })
  const voc = vocabulario(config)
  const textos = textosDeLaFactory()
  assert.ok(textos.filter((r) => r.startsWith('.claude/agents/')).length >= 12, 'faltan agentes')
  assert.ok(textos.includes('.claude/skills/fabrica/SKILL.md') && textos.includes('.fabrica/plantillas/01-spec.md'))
  assert.ok(!textos.some((r) => SKILLS_PROYECTO.some((s) => r.startsWith(`.claude/skills/${s}/`))), 'las skills de proyecto no se revisan')
  const sobran = []
  for (const archivo of textos)
    for (const h of buscar(readFileSync(join(RAIZ, archivo), 'utf8'), voc, { prosa: true }))
      sobran.push(`${archivo}:${h.linea} «${h.nombre}» · ${h.texto}`)
  assert.deepEqual(sobran, [], `palabras del proyecto en agentes, skills o plantillas (llévalas a una skill de proyecto, o escribe «<integración>», «<responsable>»… y léelas de factory.config.json):\n${sobran.join('\n')}`)
})

// Las 4 skills de proyecto son lo propio de cada proyecto y no viajan en el manifiesto: una raíz que no trae
// ninguna (el proyecto mínimo, una copia recién instalada) salta este caso con su motivo. Con alguna, se exigen las 4.
const skillProyecto = (s) => join(RAIZ, '.claude/skills', s, 'SKILL.md')
const SIN_SKILLS_PROYECTO = SKILLS_PROYECTO.every((s) => !existsSync(skillProyecto(s)))
test('las 4 skills de proyecto existen con su name y description',
  SIN_SKILLS_PROYECTO ? { skip: `sin las 4 skills de proyecto (.claude/skills/{${SKILLS_PROYECTO.join(',')}}/SKILL.md): no viajan en el manifiesto` } : {},
  () => {
    for (const s of SKILLS_PROYECTO) {
      let t = ''
      try { t = readFileSync(skillProyecto(s), 'utf8') } catch { /* falta */ }
      assert.match(t, new RegExp(`^---\\r?\\nname: ${escapar(s)}\\r?\\ndescription: .+`, 'm'), `falta .claude/skills/${s}/SKILL.md con su name y description`)
    }
  })

test('cada agente carga las 4 skills de proyecto con la línea fija', () => {
  const agentes = readdirSync(join(RAIZ, '.claude/agents')).filter((n) => n.endsWith('.md'))
  const mal = []
  for (const n of agentes) {
    const nombre = n.replace(/\.md$/, '')
    const t = readFileSync(join(RAIZ, '.claude/agents', n), 'utf8')
    const skills = skillsDelAgente(t)
    if (AGENTES_SIN_SKILLS[nombre]) {
      if (SKILLS_PROYECTO.some((s) => skills.includes(s))) mal.push(`${nombre}: no debe cargar skills de proyecto (${AGENTES_SIN_SKILLS[nombre]})`)
      continue
    }
    const faltan = SKILLS_PROYECTO.filter((s) => !skills.includes(s))
    if (faltan.length) mal.push(`${nombre}: le faltan en skills: ${faltan.join(', ')}`)
    if (!t.includes(LINEA_FIJA)) mal.push(`${nombre}: falta la línea fija «${LINEA_FIJA}»`)
  }
  assert.deepEqual(mal, [])
})

// ── FB-02 · C3 ──────────────────────────────────────────────────────────────────────────────────
// Contrato que espera este caso (lo exporta este mismo archivo): `excepcionesSinUso({ raiz, excepciones, usadas })`
// recibe la raíz donde buscar los archivos, la lista de excepciones y el conjunto de índices que perdonaron algo, y
// devuelve los textos de las que «ya no perdonan nada». Una excepción cuyo archivo no existe en la raíz no se informa.
test('FB-02 C3 · una excepción cuyo archivo no existe no hace fallar; una sin uso con archivo, sí', () => {
  assert.equal(typeof esteArchivo.excepcionesSinUso, 'function', 'este archivo exporta excepcionesSinUso')
  const raiz = tmpLimpio('portabilidad-c3-')
  mkdirSync(join(raiz, 'scripts', 'fabrica'), { recursive: true })
  writeFileSync(join(raiz, 'scripts', 'fabrica', 'existe.mjs'), 'export const x = 1\n')
  const excepciones = [
    { archivo: 'scripts/fabrica/no-existe.mjs', motivo: 'archivo que este proyecto no trae' },
    { archivo: 'scripts/fabrica/existe.mjs', motivo: 'archivo que está pero ya no tiene nada que perdonar' },
  ]
  const sinUso = esteArchivo.excepcionesSinUso({ raiz, excepciones, usadas: new Set() })
  assert.equal(sinUso.length, 1, `solo se informa una: ${JSON.stringify(sinUso)}`)
  assert.ok(sinUso[0].includes('scripts/fabrica/existe.mjs'), 'se informa la del archivo que existe')
  assert.ok(!sinUso.some((t) => t.includes('no-existe.mjs')), 'la del archivo inexistente no se informa')
  // gemelo de presencia: si la del archivo existente sí perdonó algo, no se informa nada
  assert.deepEqual(esteArchivo.excepcionesSinUso({ raiz, excepciones, usadas: new Set([1]) }), [])
})

// ── FB-13 · C8 y C9 ─────────────────────────────────────────────────────────────────────────────
const colaDeJuguete = { clave: 'cola', nombre: 'Cola de prueba', hosts_api: ['api.cola.example'], produccion: 'colaprod-0001', pruebas: ['colatest-0001'], secretos: ['COLA_CLAVE'], riesgo: [] }
const carteroDeJuguete = { clave: 'correo-web', nombre: 'Cartero', hosts_api: ['cartero.example', 'api.cartero.example'], produccion: ['buzonprod01', 'buzonprod02'] }

test('C8 · el vocabulario lee la lista entera de herramientas', () => {
  const base = leerConfig({ raiz: RAIZ }).config
  const voc = vocabulario({ ...base, herramientas: [colaDeJuguete, carteroDeJuguete] })
  for (const t of ['// Cartero', 'curl https://api.cartero.example/x', '--base buzonprod02', '--base colatest-0001', '// Cola de prueba'])
    assert.ok(buscar(t, voc).some((h) => h.clase === 'fuerte'), `«${t}» debía dar un hallazgo fuerte`)
  for (const t of ['COLA_CLAVE', 'cola', 'correo-web'])
    assert.deepEqual(buscar(t, voc), [], `«${t}» no debía dar hallazgos`)
})

test('C9 · sin herramientas el vocabulario es el de hoy', () => {
  const base = leerConfig({ raiz: RAIZ }).config
  const { herramientas: _quitada, ...sinClave } = base
  const a = vocabulario(sinClave).map((w) => w.nombre)
  const b = vocabulario({ ...sinClave, herramientas: [] }).map((w) => w.nombre)
  assert.deepEqual(a, b)
  for (const x of ['Cartero', 'Cola de prueba', 'api.cola.example', 'colaprod-0001', 'buzonprod01']) assert.ok(!a.includes(x), x)
  // gemelo de presencia: con las herramientas sí aparecen
  const c = vocabulario({ ...sinClave, herramientas: [colaDeJuguete, carteroDeJuguete] }).map((w) => w.nombre)
  for (const x of ['Cartero', 'Cola de prueba', 'api.cola.example', 'colaprod-0001', 'buzonprod01']) assert.ok(c.includes(x), x)
})

// ── FB-04 · C4 ──────────────────────────────────────────────────────────────────────────────────
// El cerebro propio de la fábrica (.fabrica/brain/) viaja con ella: sus textos no nombran el proyecto. El nombre de
// la decisión se arma por partes para que este archivo no traiga una cita escrita entera (FB-04 · S1).
test('FB-04 · C4 · los textos del cerebro de la fábrica se revisan', () => {
  const { config } = leerConfig({ raiz: RAIZ })
  const voc = vocabulario(config)
  const decision = 'D' + 'F-950-prueba.md'

  // Raíz de mentira: un cerebro con el nombre del proyecto en una línea de reglas.md.
  const raiz = tmpLimpio('portabilidad-c4-')
  const escribir = (rel, texto) => { mkdirSync(dirname(join(raiz, rel)), { recursive: true }); writeFileSync(join(raiz, rel), texto) }
  escribir('.fabrica/brain/README.md', '# Cerebro de la fábrica\n\nTexto general.\n')
  // El nombre del proyecto, o la primera palabra fuerte del vocabulario si el nombre es de la propia fábrica (1.1.0).
  const nombre = voc.some((w) => w.nombre === config.proyecto.nombre) ? config.proyecto.nombre : voc.find((w) => w.clase === 'fuerte').nombre
  escribir('.fabrica/brain/reglas.md', `# Reglas\n\n## comandos\nesta línea nombra a ${nombre} sin querer\n`)
  escribir(`.fabrica/brain/decisiones/${decision}`, '# Decisión\n\nTexto general.\n')
  const textos = textosDeLaFactory(raiz)
  for (const r of ['.fabrica/brain/README.md', '.fabrica/brain/reglas.md', `.fabrica/brain/decisiones/${decision}`])
    assert.ok(textos.includes(r), `textosDeLaFactory incluye ${r}`)
  const sobran = []
  for (const archivo of textos)
    for (const h of buscar(readFileSync(join(raiz, archivo), 'utf8'), voc, { prosa: true })) sobran.push(`${archivo}:${h.linea} «${h.nombre}»`)
  assert.equal(sobran.length, 1, `solo la línea de reglas.md nombra al proyecto: ${JSON.stringify(sobran)}`)
  assert.ok(sobran[0].startsWith('.fabrica/brain/reglas.md:'), 'el hallazgo nombra .fabrica/brain/reglas.md')

  // La factory real: sus tres clases de archivo del cerebro entran a la revisión y no nombran al proyecto.
  const reales = textosDeLaFactory()
  assert.ok(reales.includes('.fabrica/brain/README.md'), 'incluye .fabrica/brain/README.md')
  assert.ok(reales.includes('.fabrica/brain/reglas.md'), 'incluye .fabrica/brain/reglas.md')
  const decisiones = readdirSync(join(RAIZ, '.fabrica/brain/decisiones')).filter((n) => /^DF-\d{3}-.+\.md$/.test(n))
  assert.ok(decisiones.length >= 1, 'hay al menos una decisión en .fabrica/brain/decisiones')
  for (const n of decisiones) assert.ok(reales.includes(`.fabrica/brain/decisiones/${n}`), `incluye ${n}`)
  const delCerebro = []
  for (const archivo of reales.filter((r) => r.startsWith('.fabrica/brain/')))
    for (const h of buscar(readFileSync(join(RAIZ, archivo), 'utf8'), voc, { prosa: true })) delCerebro.push(`${archivo}:${h.linea} «${h.nombre}»`)
  assert.deepEqual(delCerebro, [], 'el cerebro de la fábrica no nombra al proyecto')
})

// ── Proyectos registrados ───────────────────────────────────────────────────────────────────────
// El vocabulario de arriba sale de la config del proyecto donde corre: en la fábrica no incluye los nombres de los
// otros proyectos, y un texto que nombra a uno de ellos pasaba aquí y fallaba recién en ese proyecto al actualizarse
// (DF-109 en 1.1.3). Por eso los textos de la factory tampoco nombran el repo de ningún proyecto de .fabrica/proyectos.json.
test('los textos de la factory no nombran a ningún proyecto registrado (.fabrica/proyectos.json)', () => {
  // En una copia está en .fabrica/; en la fábrica, solo en fuente/.fabrica/ (la lista viaja con la fuente).
  const ruta = ['.fabrica/proyectos.json', 'fuente/.fabrica/proyectos.json'].map((r) => join(RAIZ, r)).find((r) => existsSync(r))
  if (!ruta) return
  const nombres = [...new Set(JSON.parse(readFileSync(ruta, 'utf8')).map((p) => String(p.repo ?? '').split('/')[1]).filter(Boolean))]
    .filter((n) => !esPalabraDeLaFabrica(n))
  const sobran = []
  for (const archivo of textosDeLaFactory())
    readFileSync(join(RAIZ, archivo), 'utf8').split('\n').forEach((l, i) => {
      for (const n of nombres) if (new RegExp(`(^|[^\\w-])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\w-])`).test(l)) sobran.push(`${archivo}:${i + 1} «${n}»`)
    })
  assert.deepEqual(sobran, [], 'nombra un proyecto registrado: escribe «un proyecto» o léelo de la config')
})
