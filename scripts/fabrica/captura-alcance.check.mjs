// Pruebas de FB-07 (la captura dice de quién es la lección) con el runner de Node, sin dependencias ni red:
//   node --test scripts/fabrica/captura-alcance.check.mjs
// Capturas inventadas en carpetas temporales; nunca lee las tareas ni el libro mayor reales.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { tmpLimpio } from './tmp-limpio.mjs'
import { senalesTarea, validarCaptura } from './recolectar-senales.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const leer = (r) => readFileSync(join(REPO, r), 'utf8')
const PATRON = '^(factory|proyecto|plataforma:[a-z0-9]+(-[a-z0-9]+)*)$'

const LINEA_1 = '**Alcance de cada ítem** (captura versión 3): `factory` si la lección cambia un archivo de la fábrica; `plataforma:<nombre>` si vale para cualquier proyecto con esa herramienta;'
const LINEA_2 = '`proyecto` si depende del producto. Sin `alcance`, una captura versión 3 es inválida y el bibliotecario la salta.'

const item = (extra = {}) => ({
  id: 'x-01', tipo: 'leccion', resumen: 'r', firma: 'tests/a-b', evidencia: [{ ruta: 'a' }], destino_sugerido: 'bitacora',
  verificable_con_codigo: false, severidad: 'baja', confianza: 'medida', ...extra,
})
const captura = (version, items, extra = {}) => ({
  version, issue: 900, agente: 'constructor', modelo: 'modelo-x', fecha: '2026-11-01T10:00:00Z', paso: 'x',
  lecturas: { archivos: [], no_encontrado: [] }, items, ...extra,
})
const sesion = (version, items) => {
  const s = captura(version, items, { origen: 'sesion', agente: 'sesion-local', nombre: '2026-11-01-prueba', titulo: 'Prueba' })
  delete s.issue
  return s
}

/** Tarea temporal con las capturas dadas ({ 'archivo.json': captura }). */
function tarea(capturas) {
  const raiz = tmpLimpio('captura-alcance-')
  const dir = join(raiz, '.fabrica', 'tareas', '900')
  mkdirSync(join(dir, 'aprendizajes'), { recursive: true })
  writeFileSync(join(dir, 'estado.json'), JSON.stringify({ id: '900', titulo: 't', rama: 'fabrica/900-x', etapa: 'cerrada', vueltas: 1, riesgo: 'bajo', bloqueo: null,
    historial: [{ etapa: 'recepcion', resultado: 'ok', fecha: '2026-11-01T10:00:00Z' }] }))
  for (const [n, c] of Object.entries(capturas)) writeFileSync(join(dir, 'aprendizajes', n), JSON.stringify(c))
  return dir
}

test('C1 · el esquema v3 exige alcance en cada ítem', () => {
  const s = JSON.parse(leer('.fabrica/aprendizajes.schema.json'))
  assert.deepEqual(s.properties.version.enum, [1, 2, 3])
  const cond = s.allOf.find((c) => c.if?.properties?.version?.const === 3)
  assert.ok(cond, 'falta la condición «si version es 3»')
  assert.deepEqual(cond.then.properties.items.items.required, ['alcance'])
  assert.equal(s.$defs.item.properties.alcance.pattern, PATRON)
  assert.equal(s.$defs.item.properties.candidata_fabrica.type, 'boolean')
  assert.equal(s.$defs.item.additionalProperties, false)
  const ses = s.allOf.find((c) => c.if?.properties?.origen?.const === 'sesion')
  assert.deepEqual(ses.then.properties.version.enum, [2, 3])
})

test('C2 · versión 3 sin alcance es inválida', () => {
  const c = captura(3, [item()])
  assert.deepEqual(validarCaptura(c), ['ítem 1: falta alcance'])
  const s = senalesTarea(tarea({ '03-constructor.json': c }))
  assert.equal(s.capturas.invalidas.length, 1)
  assert.equal(s.capturas.items, 0)
  assert.equal(s.capturas.validas, 0)
})

test('C3 · valores de alcance y candidata_fabrica', () => {
  for (const a of ['factory', 'proyecto', 'plataforma:datos', 'plataforma:hosting-web']) {
    assert.deepEqual(validarCaptura(captura(3, [item({ alcance: a })])), [], a)
  }
  for (const a of ['plataforma:', 'plataforma:Datos', 'global', '']) {
    const p = validarCaptura(captura(3, [item({ alcance: a })]))
    assert.ok(p.some((x) => x.includes(`alcance «${a}»`)), `«${a}»: ${JSON.stringify(p)}`)
  }
  for (const b of [true, false]) assert.deepEqual(validarCaptura(captura(3, [item({ alcance: 'factory', candidata_fabrica: b })])), [])
  const p = validarCaptura(captura(3, [item({ alcance: 'factory', candidata_fabrica: 'si' })]))
  assert.ok(p.some((x) => x.includes('candidata_fabrica')), JSON.stringify(p))
  // en una versión vieja, un alcance fuera del patrón también se rechaza
  assert.ok(validarCaptura(captura(2, [item({ alcance: 'global' })])).some((x) => x.includes('alcance «global»')))
})

test('C4 · las viejas se leen sin clasificar', () => {
  const s = senalesTarea(tarea({
    '01-a.json': captura(1, [item({ firma: 'tests/uno' })], { agente: 'recepcion' }),
    '02-b.json': captura(2, [item({ firma: 'tests/dos' })], { agente: 'redactor-spec' }),
    '03-c.json': captura(3, [item({ firma: 'tests/tres', alcance: 'plataforma:datos' })], { agente: 'constructor' }),
    '04-d.json': captura(2, [item({ firma: 'tests/cuatro', alcance: 'factory' })], { agente: 'probador-gate' }),
  }))
  assert.equal(s.capturas.validas, 4)
  const de = (f) => s.firmas.find((x) => x.firma === f)?.alcance
  assert.equal(de('tests/uno'), 'sin clasificar')
  assert.equal(de('tests/dos'), 'sin clasificar')
  assert.equal(de('tests/tres'), 'plataforma:datos')
  assert.equal(de('tests/cuatro'), 'factory')
})

test('C5 · sesión versión 3 y versión 4 rechazada', () => {
  assert.deepEqual(validarCaptura(sesion(3, [item({ alcance: 'proyecto' })])), [])
  assert.ok(validarCaptura(sesion(1, [item({ alcance: 'proyecto' })])).length > 0)
  assert.ok(validarCaptura(sesion(4, [item({ alcance: 'proyecto' })])).length > 0)
  assert.ok(validarCaptura(captura(4, [item({ alcance: 'proyecto' })])).some((x) => x.includes('version')))
})

test('C6 · las plantillas de captura son versión 3', () => {
  for (const f of ['.fabrica/plantillas/sesion.json', '.fabrica/plantillas/09-director.json']) {
    const p = JSON.parse(leer(f))
    assert.equal(p.version, 3, f)
    assert.ok(p.items.length > 0)
    for (const it of p.items) assert.match(it.alcance ?? '', new RegExp(PATRON), f)
    assert.deepEqual(validarCaptura(p), [], f)
  }
})

test('C7 · la regla en dos líneas en cada captura', () => {
  const agentes = ['recepcion', 'redactor-spec', 'probador-rojo', 'constructor', 'probador-gate', 'revisor-seguridad', 'revisor-codigo',
    'revisor-ux', 'revisor-ui', 'aprobador', 'revisor-riesgo', 'auditor-ciego']
  const archivos = [...agentes.map((a) => `.claude/agents/${a}.md`), '.claude/skills/fabrica/SKILL.md']
  assert.equal(archivos.length, 13)
  for (const f of archivos) {
    const lineas = leer(f).split(/\r?\n/)
    const i = lineas.findIndex((l) => l.trimStart() === LINEA_1)
    assert.ok(i >= 0, `${f}: falta la línea 1`)
    assert.equal(lineas[i + 1]?.trimStart(), LINEA_2, `${f}: la línea 2 no sigue a la 1`)
    let cierre = -1
    if (lineas[0] === '---') cierre = lineas.indexOf('---', 1)
    assert.ok(i > cierre, `${f}: la regla quedó dentro de la cabecera`)
  }
  const d = JSON.parse(leer('.fabrica/aprendizajes.schema.json')).$defs.item.properties.alcance.description
  for (const t of ['archivo de la fábrica', 'cualquier proyecto con esa herramienta', 'depende del producto', 'sin clasificar']) {
    assert.ok(d.includes(t), `la description de alcance no dice «${t}»`)
  }
})
