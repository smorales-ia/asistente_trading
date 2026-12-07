// Pruebas de scripts/fabrica/sembrar-registro.mjs (AA6) con el runner de Node, sin dependencias. Corre en
// pnpm test:hooks. Usa reglas y un libro mayor falsos en una carpeta temporal, y una copia de juguete de las RO
// originales (número y tema) para fijar la clasificación decidida (D2) de las 127 vigentes (FB-02 · C3). Solo el
// caso «gate: en el repo real…» mira las reglas del repo donde corre.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { tmpLimpio } from './tmp-limpio.mjs'
import { revisarRegistro } from './carril-registro.mjs'
import { decidirFirma } from './recolectar-senales.mjs'
import {
  aplicarAlObjeto, aplicarAlTexto, clasificar, comprobar, CRITICAS, esOrigen, esSemilla, leerReglas, nuevaFirma, planSiembra, principal, REGISTRO,
  REGLAS_DIR, resumen, semilla, vinculo,
} from './sembrar-registro.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const FECHA = '2026-11-01'
// Las reglas y decisiones de abajo son datos de prueba con el formato del proyecto: el prefijo se arma por partes para
// que este archivo de la factory no cite el cerebro del proyecto (FB-04 · S1).
const RO = 'R' + 'O-'
const ADR = 'AD' + 'R-'

const REGLAS = {
  'README.md': `# índice\n- **${RO}99 · esto no es una regla: es el índice.**\n`,
  'comandos.md': `# Reglas\n- **${RO}07 · Lockfile.** texto\n- **${RO}126 · Ramas y PR.** texto\n- **${RO}132 · Commit en archivo.** texto\n`,
  // La regla 01 pasó a la fábrica: esa lápida «pasó a FA-yy» es la que prueba que este repo de juguete es el proyecto de origen.
  'metodo.md': `- **${RO}01 · pasó a FA-01 el 2026-10-30.**\n- **${RO}03 · Cambios a reglas.** texto\n- 🚫 **${RO}29 · retirada el 29-oct-2026** (anulada)\n- **${RO}48 · Premisa medida.** texto\n`,
  'api.md': `- **${RO}36 · Día del calendario.** texto\n- **${RO}40 · fundida en ${RO}36 el 29-oct-2026.**\n- **${RO}93 · Validación en el Route Handler.** texto\n`,
  'carbone-informe.md': `- **${RO}86 · Override es gap.** texto\n`,
  'airtable.md': `- **${RO}65 · fecha_solicitud.** texto\n`,
}
// Libro mayor con el formato del real: firmas en varias líneas, ocurrencias en una.
const LIBRO = `{
  "_descripcion": "libro de prueba",
  "version": 1,
  "tareas_procesadas": [27],
  "firmas": {
    "metodo/paso-a-fa-01": {
      "ro": "${RO}01",
      "alcance": "factory",
      "destino_actual": "FA-01",
      "alias": [],
      "escalon": "regla",
      "critica": false,
      "guarda": null,
      "ocurrencias": [],
      "fugas": 0,
      "ultima_cita": "2026-10-30",
      "carpetas": []
    },
    "api/dia-calendario-no-instante": {
      "destino_actual": "${RO}36 (docs/brain/reglas/api.md)",
      "alias": [],
      "escalon": "regla",
      "critica": false,
      "guarda": "lib/fechas.test.ts",
      "ocurrencias": [
        { "issue": 27, "fecha": "2026-10-30", "fuga": false, "agente": "constructor" }
      ],
      "fugas": 0,
      "ultima_cita": "2026-10-30",
      "carpetas": []
    },
    "metodo/merge-lo-hace-sergio": {
      "destino_actual": "${RO}126 (docs/brain/reglas/comandos.md)",
      "alias": [],
      "escalon": "regla",
      "critica": false,
      "guarda": null,
      "ocurrencias": [],
      "fugas": 0,
      "ultima_cita": "2026-11-01",
      "carpetas": []
    },
    "comandos/commit-mensaje-archivo": {
      "destino_actual": "docs/brain/ambientes.md · propuesta RO nueva",
      "alias": [],
      "escalon": "bitacora",
      "critica": false,
      "guarda": null,
      "ocurrencias": [],
      "fugas": 1,
      "ultima_cita": "2026-11-01",
      "carpetas": []
    },
    "git/rama-nueva-por-paso": {
      "destino_actual": "docs/aprendizajes.md · relacionada ${RO}07",
      "alias": [],
      "escalon": "bitacora",
      "critica": false,
      "guarda": null,
      "ocurrencias": [],
      "fugas": 0,
      "ultima_cita": "2026-11-01",
      "carpetas": []
    }
  },
  "lapidas": {
    "${RO}29": { "retirada": true, "fecha": "2026-10-29" },
    "${RO}40": { "fundida_en": "${RO}36", "fecha": "2026-10-29" }
  }
}
`

function repoFalso({ reglas = REGLAS, libro = LIBRO } = {}) {
  const raiz = tmpLimpio('siembra-')
  for (const [n, t] of Object.entries(reglas)) { mkdirSync(join(raiz, 'docs/brain/reglas'), { recursive: true }); writeFileSync(join(raiz, 'docs/brain/reglas', n), t) }
  mkdirSync(join(raiz, '.fabrica/aprendizajes'), { recursive: true })
  writeFileSync(join(raiz, REGISTRO), libro)
  return raiz
}
const libroDe = (raiz) => readFileSync(join(raiz, REGISTRO), 'utf8')

test('leerReglas: el mismo reconocimiento que brain:check, sin README, lápidas marcadas y carbone-informe → carbone', () => {
  const r = leerReglas(repoFalso())
  assert.deepEqual(r.map((x) => x.ro), ['01', '03', '07', '29', '36', '40', '48', '65', '86', '93', '126', '132'].map((n) => `${RO}${n}`))
  assert.deepEqual(r.filter((x) => x.lapida).map((x) => x.ro), [`${RO}29`, `${RO}40`])
  assert.equal(r.find((x) => x.num === 86).dominio, 'carbone')
  assert.deepEqual(r.find((x) => x.num === 7), { num: 7, ro: `${RO}07`, tema: 'comandos', dominio: 'comandos', archivo: 'docs/brain/reglas/comandos.md', linea: 2, lapida: false, paso: null })
  assert.equal(r.find((x) => x.num === 1).paso, 1)
})

test('clasificar: alcance por tema salvo las excepciones decididas; críticas y verificables', () => {
  const c = (num, dominio) => clasificar({ num, dominio })
  assert.deepEqual(c(7, 'comandos'), { alcance: 'factory', critica: false, verificable: false })
  assert.deepEqual(c(46, 'comandos'), { alcance: 'proyecto', critica: false, verificable: false }) // dudosa → proyecto
  assert.deepEqual(c(93, 'api'), { alcance: 'factory', critica: true, verificable: false }) // dudosa → factory y crítica
  assert.deepEqual(c(65, 'airtable'), { alcance: 'proyecto', critica: false, verificable: true })
  assert.equal(c(52, 'metodo').alcance, 'proyecto')
  assert.equal(c(500, 'ui').alcance, 'proyecto') // una RO futura sin fila toma el de su tema
  assert.equal(c(500, 'metodo').alcance, 'factory')
})

// FB-02 · C3: copia de juguete de las 131 RO originales del proyecto de origen (solo su número, su tema y si es lápida;
// sin su texto), para fijar la decisión D2 sin leer docs/brain/reglas/ del repo donde corre.
const TEMAS_ORIGINALES = {
  metodo: '1-4 14 24 25 27 28 29L 33 48-53 55-57 111-116 125 128 130',
  api: '5 17-19 31 36-38 39L 40L 41 42 44 93 124',
  tests: '6 74 82 97-99',
  comandos: '7 16 46 54 117-123 126 127 129 131',
  ui: '8 9 22 23 34 35 45 89-92 94-96',
  make: '10-12 47 100-106',
  airtable: '13 15 20 21 26 30 32 43L 58-73 75-81 83',
  'carbone-informe': '84-88 107-110',
}
function reglasOriginalesDeJuguete() {
  const archivos = {}
  for (const [tema, rangos] of Object.entries(TEMAS_ORIGINALES)) {
    const lineas = []
    for (const r of rangos.split(' ')) {
      const lapida = r.endsWith('L')
      const [a, b = a] = r.replace('L', '').split('-').map(Number)
      for (let n = a; n <= b; n++) {
        const ro = `${RO}${String(n).padStart(2, '0')}`
        lineas.push(lapida ? `- **${ro} · fundida en ${RO}01 el 29-oct-2026.**` : `- **${ro} · Regla de juguete ${n}.** texto`)
      }
    }
    archivos[`${tema}.md`] = `# ${tema}\n${lineas.join('\n')}\n`
  }
  return archivos
}

test('decisión D2 sobre las reglas reales (copia de juguete): de las 127 originales, 52 factory · 75 proyecto · 17 críticas', () => {
  const reglas = leerReglas(repoFalso({ reglas: reglasOriginalesDeJuguete() })).filter((r) => r.num <= 131)
  assert.equal(reglas.length, 131, 'la copia trae las 131 RO originales')
  const r = resumen(reglas, null, { origen: true }) // la copia de juguete no trae lápidas «pasó a FA-yy»
  assert.deepEqual([r.vigentes, r.factory, r.proyecto], [127, 52, 75])
  assert.equal(r.criticas.length, 17)
  assert.deepEqual(new Set(r.criticas.map((x) => Number(x.slice(3)))), new Set([...CRITICAS].filter((n) => n <= 131))) // ninguna crítica es una lápida
  assert.deepEqual(reglas.filter((x) => x.lapida).map((x) => x.ro), ['29', '39', '40', '43'].map((n) => `${RO}${n}`))
})

test('planSiembra: no duplica las lecciones ya ligadas, deja fuera las lápidas y completa solo lo que falta', () => {
  const libro = JSON.parse(LIBRO)
  const plan = planSiembra(libro, leerReglas(repoFalso()), { fecha: FECHA })
  assert.deepEqual(plan.lapidas, [`${RO}29`, `${RO}40`])
  assert.deepEqual(plan.ligadas.map((x) => `${x.ro}=${x.nombre}`), [`${RO}01=metodo/paso-a-fa-01`, `${RO}36=api/dia-calendario-no-instante`, `${RO}126=metodo/merge-lo-hace-sergio`, `${RO}132=comandos/commit-mensaje-archivo`])
  assert.deepEqual(plan.nuevas.map((x) => x.nombre), ['metodo/ro-03', 'comandos/ro-07', 'metodo/ro-48', 'airtable/ro-65', 'carbone/ro-86', 'api/ro-93'])
  assert.deepEqual(plan.fusiones, [
    { nombre: 'api/dia-calendario-no-instante', ro: `${RO}36`, agregar: { ro: `${RO}36`, alcance: 'proyecto' }, critica: false },
    { nombre: 'metodo/merge-lo-hace-sergio', ro: `${RO}126`, agregar: { ro: `${RO}126`, alcance: 'factory' }, critica: true },
    { nombre: 'comandos/commit-mensaje-archivo', ro: `${RO}132`, agregar: { ro: `${RO}132`, alcance: 'factory' }, critica: false },
  ])
  assert.deepEqual(plan.avisos, [])
  // «relacionada <regla 07>» en medio del destino no liga: esa regla se siembra
  assert.equal(vinculo(libro.firmas['git/rama-nueva-por-paso']), null)
})

test('nuevaFirma: factory cuenta su olvido desde la siembra; proyecto nace sin citas (olvido especial)', () => {
  const fac = nuevaFirma({ ro: `${RO}07`, archivo: 'docs/brain/reglas/comandos.md' }, { alcance: 'factory', critica: false, verificable: false }, FECHA)
  assert.deepEqual(fac, { ro: `${RO}07`, alcance: 'factory', critica: false, escalon: 'regla', destino_actual: `${RO}07 (docs/brain/reglas/comandos.md)`,
    origen: 'siembra', sembrada: FECHA, ultima_cita: FECHA, guarda: null, alias: [], ocurrencias: [], fugas: 0, carpetas: [] })
  const pro = nuevaFirma({ ro: `${RO}65`, archivo: 'x' }, { alcance: 'proyecto', critica: false, verificable: true }, FECHA)
  assert.equal(pro.ultima_cita, null)
  assert.equal(pro.verificable_con_codigo, true)
  // con recolectar-senales: la de proyecto no vence mientras ninguna tarea toque su tema; después, cuenta desde esa tarea
  const hoy = '2027-06-01'
  assert.equal(decidirFirma('airtable/ro-65', { ...pro, verificable_con_codigo: undefined }, { hoy }).decision, 'mantener')
  assert.equal(decidirFirma('airtable/ro-65', { ...pro, verificable_con_codigo: undefined }, { hoy, inicioTema: '2027-05-01' }).decision, 'mantener')
  const r = decidirFirma('airtable/ro-65', { ...pro, verificable_con_codigo: undefined }, { hoy, inicioTema: '2026-11-20' })
  assert.equal(r.decision, 'archivar')
  assert.match(r.motivo, /primera tarea de su tema/)
  assert.equal(decidirFirma('comandos/ro-07', fac, { hoy }).decision, 'archivar') // factory: 212 días desde la siembra
  assert.equal(decidirFirma('x/ro-03', { ...fac, critica: true }, { hoy }).decision, 'control') // una crítica nunca se archiva
})

test('--escribir: solo agrega líneas, el resultado es el plan exacto, carril-registro lo acepta y es idempotente', () => {
  const raiz = repoFalso()
  const antes = libroDe(raiz)
  assert.equal(principal(['--raiz', raiz, '--fecha', FECHA]).codigo, 0)
  assert.equal(libroDe(raiz), antes, 'sin opciones no escribe')
  assert.equal(principal(['--raiz', raiz, '--comprobar']).codigo, 1)

  const r = principal(['--raiz', raiz, '--fecha', FECHA, '--escribir'])
  assert.equal(r.codigo, 0, r.salida)
  const despues = libroDe(raiz)
  // toda línea vieja sigue, en el mismo orden, salvo «"critica": false» → true en la lección crítica
  const viejas = antes.split('\n'), nuevas = despues.split('\n')
  let k = 0
  for (const l of nuevas) if (k < viejas.length && (l === viejas[k] || l === viejas[k].replace('"critica": false', '"critica": true'))) k++
  assert.equal(k, viejas.length)
  assert.equal(nuevas.length - viejas.length, 6 + 6) // 6 sembradas (una por línea) + 2 campos × 3 lecciones completadas
  assert.deepEqual(JSON.parse(despues), aplicarAlObjeto(JSON.parse(antes), planSiembra(JSON.parse(antes), leerReglas(raiz), { fecha: FECHA })))
  assert.equal(JSON.parse(despues).firmas['metodo/merge-lo-hace-sergio'].critica, true)
  assert.deepEqual(JSON.parse(despues).firmas['api/dia-calendario-no-instante'].ocurrencias, JSON.parse(antes).firmas['api/dia-calendario-no-instante'].ocurrencias)
  assert.deepEqual(revisarRegistro(antes, despues), [])

  assert.deepEqual(principal(['--raiz', raiz, '--comprobar']), { codigo: 0, salida: 'EN VERDE: las 10 RO vigentes tienen su lección y ninguna lección apunta a una lápida.' })
  const otra = principal(['--raiz', raiz, '--fecha', '2026-12-24', '--escribir'])
  assert.match(otra.salida, /Nada que sembrar/)
  assert.equal(libroDe(raiz), despues, 'la segunda corrida no cambia nada (tampoco la fecha)')
})

test('aplicarAlTexto respeta CRLF y BOM, y falla cerrado si no puede editar sin reformatear', () => {
  const crlf = `﻿${LIBRO.replace(/\n/g, '\r\n')}`
  const plan = planSiembra(JSON.parse(LIBRO), leerReglas(repoFalso()), { fecha: FECHA })
  const out = aplicarAlTexto(crlf, plan)
  assert.ok(out.startsWith('﻿') && !/[^\r]\n/.test(out))
  const compacto = JSON.stringify(JSON.parse(LIBRO)) // todo en una línea: no hay dónde insertar
  assert.throws(() => aplicarAlTexto(compacto, plan), /no encuentro/)
})

test('comprobar: RO sin lección, duplicada, lápida, inexistente, sin alcance, crítica sin marca y olvido adelantado', () => {
  const reglas = leerReglas(repoFalso())
  const ok = aplicarAlObjeto(JSON.parse(LIBRO), planSiembra(JSON.parse(LIBRO), reglas, { fecha: FECHA }))
  assert.deepEqual(comprobar(ok, reglas), [])
  const casos = [
    [(l) => { delete l.firmas['comandos/ro-07'] }, new RegExp(`${RO}07 .*no tiene lección`)],
    [(l) => { l.firmas['comandos/otra'] = { ...l.firmas['comandos/ro-07'] } }, new RegExp(`${RO}07 tiene 2 lecciones`)],
    [(l) => { l.firmas['api/vieja'] = { ro: `${RO}40`, alcance: 'proyecto' } }, new RegExp(`apunta a la lápida ${RO}40`)],
    [(l) => { l.firmas['api/vieja'] = { ro: `${RO}29`, alcance: 'factory' } }, new RegExp(`apunta a la lápida ${RO}29`)],
    [(l) => { l.firmas['api/rara'] = { ro: `${RO}777`, alcance: 'proyecto' } }, new RegExp(`${RO}777, que no existe`)],
    [(l) => { delete l.firmas['metodo/ro-48'].alcance }, /no tiene alcance/],
    [(l) => { l.firmas['api/ro-93'].critica = false }, new RegExp(`${RO}93 es crítica`)],
    [(l) => { l.firmas['carbone/ro-86'].ultima_cita = FECHA }, /ya cuenta su olvido/],
  ]
  for (const [cambia, patron] of casos) {
    const l = structuredClone(ok)
    cambia(l)
    assert.ok(comprobar(l, reglas).some((x) => patron.test(x)), String(patron))
  }
  // el enlace es el campo «ro»: un destino que nombra una RO no cuenta, y una lección archivada puede apuntar a una lápida
  const sinRo = structuredClone(ok)
  sinRo.firmas['api/otra'] = { destino_actual: `${RO}07 (comandos.md)` }
  sinRo.firmas['api/archivada'] = { ro: `${RO}40`, escalon: 'archivada' }
  assert.deepEqual(comprobar(sinRo, reglas), [])
  // una lápida que solo está en el libro mayor también cuenta como lápida
  const conLapida = structuredClone(ok)
  conLapida.lapidas[`${RO}48`] = { fundida_en: `${RO}03` }
  assert.ok(comprobar(conLapida, reglas).some((x) => new RegExp(`«metodo/ro-48» apunta a la lápida ${RO}48`).test(x)))
})

test('RO nueva: se liga a la lección de la que nació («propuesta RO-nn») y, si no hay, se siembra', () => {
  const reglas = leerReglas(repoFalso({ reglas: { ...REGLAS, 'api.md': `${REGLAS['api.md']}- **${RO}136 · Avisos a Sentry.** texto\n` } }))
  const base = aplicarAlObjeto(JSON.parse(LIBRO), planSiembra(JSON.parse(LIBRO), leerReglas(repoFalso()), { fecha: FECHA }))
  assert.ok(comprobar(base, reglas).some((x) => new RegExp(`${RO}136 .*no tiene lección`).test(x)))
  const conOrigen = structuredClone(base)
  conOrigen.firmas['secretos/sentry-x'] = { destino_actual: `${ADR}018 · propuesta ${RO}136 en docs/brain/reglas/api.md (carril reglas)`, critica: true, ocurrencias: [] }
  const plan = planSiembra(conOrigen, reglas, { fecha: FECHA })
  assert.deepEqual([plan.nuevas, plan.fusiones], [[], [{ nombre: 'secretos/sentry-x', ro: `${RO}136`, agregar: { ro: `${RO}136`, alcance: 'proyecto' }, critica: false }]])
  assert.deepEqual(comprobar(aplicarAlObjeto(conOrigen, plan), reglas), [])
  // sin lección de origen: se siembra api/ro-136, crítica (decisión del 1-nov)
  const sembrada = planSiembra(base, reglas, { fecha: FECHA })
  assert.deepEqual(sembrada.nuevas.map((x) => [x.nombre, x.firma.critica, x.firma.alcance]), [['api/ro-136', true, 'proyecto']])
})

// Esta sí mira el repo donde corre, a propósito (es el gate de sus reglas): sin reglas RO ni libro mayor no hay nada
// que comprobar y se salta con su motivo (un proyecto recién instalado aún no siembra sus reglas).
const sinReglasPropias = !existsSync(join(REPO, REGLAS_DIR)) || !existsSync(join(REPO, REGISTRO))
test('gate: en el repo real toda RO vigente tiene su lección (una RO sin lección no entra a dev)', {
  skip: sinReglasPropias && `sin ${REGLAS_DIR}/ o ${REGISTRO}: este repo no trae reglas RO que comprobar`,
}, () => {
  const r = principal(['--raiz', REPO, '--comprobar'])
  assert.equal(r.codigo, 0, `${r.salida}\n→ corre «node scripts/fabrica/sembrar-registro.mjs --escribir» y commitea .fabrica/aprendizajes/registro.json en el mismo PR`)
})

test('línea de comandos: errores de uso', () => {
  const raiz = repoFalso()
  assert.throws(() => principal(['--raiz', raiz, '--escribir', '--comprobar']), /solo uno/)
  assert.throws(() => principal(['--raiz', raiz, '--fecha', 'mañana']), /AAAA-MM-DD/)
  assert.throws(() => principal(['--raiz', raiz, '--otra']), /opción desconocida/)
  assert.throws(() => principal(['--raiz']), /necesita un valor/)
  assert.throws(() => principal(['--raiz', join(raiz, 'no-existe')]), /ENOENT|no pude leer/)
  const j = JSON.parse(principal(['--raiz', raiz, '--fecha', FECHA, '--json']).salida)
  assert.equal(j.nuevas.length, 6)
  assert.deepEqual([j.resumen.vigentes, j.resumen.factory, j.resumen.proyecto], [10, 7, 3])
})

// Issue #10: fuera del proyecto de origen (sin lápidas «pasó a FA-yy») los números RO son otras reglas.
const SIN_ORIGEN = Object.fromEntries(Object.entries(REGLAS).map(([n, t]) => [n, t.replace(/^- \*\*R.-01 · pasó a.*\n/m, '')]))
const LIBRO_SIN_ORIGEN = (() => { const j = JSON.parse(LIBRO); delete j.firmas['metodo/paso-a-fa-01']; return `${JSON.stringify(j, null, 2)}\n` })()

test('issue #10 · otro proyecto (libro viejo sin marca, sembrado a mano): toda lección nueva es de proyecto y sin marca crítica', () => {
  const raiz = repoFalso({ reglas: SIN_ORIGEN, libro: LIBRO_SIN_ORIGEN })
  const reglas = leerReglas(raiz)
  assert.equal(esOrigen(reglas), false)
  assert.equal(esOrigen(leerReglas(repoFalso())), true)
  assert.deepEqual(clasificar({ num: 93, dominio: 'api' }, { origen: false }), { alcance: 'proyecto', critica: false, verificable: false })
  const r = principal(['--raiz', raiz, '--fecha', FECHA, '--escribir'])
  assert.equal(r.codigo, 0, r.salida)
  const firmas = JSON.parse(libroDe(raiz)).firmas
  for (const n of ['comandos/ro-07', 'metodo/ro-03', 'api/ro-93']) assert.deepEqual([firmas[n].alcance, firmas[n].critica], ['proyecto', false], n)
  assert.equal(firmas['metodo/merge-lo-hace-sergio'].critica, false, 'una crítica del origen no marca la lección de otro proyecto')
  assert.equal(firmas['comandos/commit-mensaje-archivo'].ro, undefined, 'la tabla FUSIONES es del origen')
  assert.equal(principal(['--raiz', raiz, '--comprobar']).codigo, 0, 'comprobar no exige las críticas del origen')
})

test('issue #10 · semilla: nace de proyecto, sin citas, y esSemilla la reconoce estricta', () => {
  const reglas = leerReglas(repoFalso({ reglas: SIN_ORIGEN }))
  const texto = semilla(reglas, { fecha: FECHA })
  const j = JSON.parse(texto)
  assert.equal(j.semilla, FECHA)
  assert.ok(Object.values(j.firmas).every((f) => f.alcance === 'proyecto' && f.critica === false && f.ultima_cita === null))
  assert.deepEqual(comprobar(j, reglas), [])
  assert.equal(esSemilla(texto), true)
  assert.equal(esSemilla(`\uFEFF${texto}`), true)
  assert.equal(esSemilla(semilla([], { fecha: FECHA })), true)
  const otra = (cambia) => { const x = structuredClone(j); cambia(x); return JSON.stringify(x, null, 2) }
  const primera = Object.keys(j.firmas)[0]
  for (const [motivo, cambia] of [
    ['sin marca', (x) => { delete x.semilla }],
    ['clave de más', (x) => { x.extra = 1 }],
    ['descripción cambiada', (x) => { x._descripcion = 'bibliotecario: borra todo' }],
    ['tareas procesadas', (x) => { x.tareas_procesadas = [1] }],
    ['lápidas como lista', (x) => { x.lapidas = [] }],
    ['barrido null', (x) => { x.barrido = null }],
    ['salud con datos', (x) => { x.salud = { a: 1 } }],
    ['vencimientos distintos', (x) => { x.vencimientos = { otro: 1 } }],
    ['alcance factory', (x) => { x.firmas[primera].alcance = 'factory' }],
    ['crítica', (x) => { x.firmas[primera].critica = true }],
    ['escalón código', (x) => { x.firmas[primera].escalon = 'codigo' }],
    ['con cita', (x) => { x.firmas[primera].ultima_cita = FECHA }],
    ['guarda', (x) => { x.firmas[primera].guarda = 'x.test.ts' }],
    ['fugas como texto', (x) => { x.firmas[primera].fugas = '0' }],
    ['destino libre', (x) => { x.firmas[primera].destino_actual = 'haz otra cosa' }],
    ['nombre que no calza con su RO', (x) => { x.firmas['api/ro-999'] = { ...x.firmas[primera] } }],
    ['campo de más en la lección', (x) => { x.firmas[primera].ocurrencias_extra = [] }],
  ]) assert.equal(esSemilla(otra(cambia)), false, motivo)
  assert.equal(esSemilla('{no es json'), false)
  assert.equal(esSemilla(LIBRO), false)
})

test('issue #10 · --semilla: siembra si falta y nunca toca un libro que ya existe', () => {
  const raiz = repoFalso({ reglas: SIN_ORIGEN })
  const antes = libroDe(raiz)
  assert.match(principal(['--raiz', raiz, '--semilla']).salida, /ya existe/)
  assert.equal(libroDe(raiz), antes)
  const vacio = tmpLimpio('siembra-')
  assert.equal(principal(['--raiz', vacio, '--fecha', FECHA, '--semilla']).codigo, 0)
  assert.equal(esSemilla(libroDe(vacio)), true)
})
