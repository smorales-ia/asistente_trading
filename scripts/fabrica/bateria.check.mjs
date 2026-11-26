// Pruebas de scripts/fabrica/bateria.mjs con el runner de Node (sin dependencias):
//   node --test scripts/fabrica/bateria.check.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { tmpLimpio } from './tmp-limpio.mjs'
import { BATERIA, calificar, calificarUna, leidos, normalizar, principal } from './bateria.mjs'

const P = (id, ambito, claves, fuente_esperada) => ({ id, ambito, claves, fuente_esperada, pregunta: `¿${id}?` })
const BAT = {
  version: 1, modelo_que_responde: 'haiku', umbral_aprobado: 0.5, umbral_por_ambito: { factory: 1, proyecto: 0.5 },
  preguntas: [
    P('BC-01', 'proyecto', ['airtable-client', 'A_Cambios'], ['app/api/CLAUDE.md']),
    P('BC-02', 'proyecto', ['no', 'carbone'], ['docs/brain/make.md']),
    P('BC-06', 'factory', ['Sergio', 'check.mjs'], ['.claude/hooks/CLAUDE.md']),
  ],
}

test('normalizar quita tildes y mayúsculas y unifica las barras de las rutas', () => {
  assert.equal(normalizar('Acción en DOCS\\brain\\Make.md'), 'accion en docs/brain/make.md')
})

test('leidos toma la última línea «LEÍDOS: n» (con o sin tilde)', () => {
  assert.equal(leidos('texto\nLEÍDOS: 3'), 3)
  assert.equal(leidos('LEIDOS: 2 … después LEÍDOS: 5'), 5)
  assert.equal(leidos('sin la línea'), null)
})

test('calificarUna: pasa solo con TODAS las claves y una fuente esperada citada', () => {
  const p = BAT.preguntas[0]
  assert.equal(calificarUna(p, 'Usa lib/AIRTABLE-CLIENT.ts y deja fila en A_Cambios (app\\api\\CLAUDE.md:12)\nLEÍDOS: 4').pasa, true)
  let r = calificarUna(p, 'Usa airtable-client (app/api/CLAUDE.md:12)')
  assert.deepEqual([r.pasa, r.claves_faltan], [false, ['A_Cambios']])
  r = calificarUna(p, 'airtable-client y A_Cambios, sin decir de dónde lo saqué')
  assert.deepEqual([r.pasa, r.fuente_ok], [false, false])
  assert.match(r.motivo, /no cita una fuente/)
  r = calificarUna(p, '   ')
  assert.deepEqual([r.pasa, r.motivo], [false, 'sin respuesta'])
  // sin ámbito válido cuenta como proyecto
  assert.equal(calificarUna({ ...p, ambito: undefined }, 'x').ambito, 'proyecto')
})

test('calificar: puntaje total y por ámbito; aprobada solo si cada ámbito llega a su umbral', () => {
  const respuestas = [
    { id: 'BC-01', respuesta: 'airtable-client y A_Cambios · app/api/CLAUDE.md:3\nLEÍDOS: 2' },
    { id: 'BC-02', respuesta: 'Carbone borra el render: no (docs/brain/make.md:40)\nLEÍDOS: 4' },
    { id: 'BC-06', respuesta: 'Pide OK a Sergio (.claude/hooks/CLAUDE.md:5) y agrega el caso.' }, // falta check.mjs
    { id: 'BC-99', respuesta: 'no existe' },
  ]
  let r = calificar(BAT, respuestas, { fecha: '2026-11-02' })
  assert.deepEqual([r.total, r.aprobadas, r.puntaje], [3, 2, 0.667])
  assert.deepEqual([r.por_ambito.proyecto.puntaje, r.por_ambito.proyecto.aprobado], [1, true])
  assert.deepEqual([r.por_ambito.factory.puntaje, r.por_ambito.factory.aprobado], [0, false])
  assert.equal(r.aprobado, false) // el total pasa su umbral, pero factory no
  assert.equal(r.leidos_promedio, 3)
  assert.deepEqual(r.ignoradas, ['BC-99'])
  assert.deepEqual(r.sin_respuesta, [])
  // sin respuesta para una pregunta: cuenta como no aprobada y se lista
  r = calificar(BAT, respuestas.slice(0, 2), { fecha: '2026-11-02' })
  assert.deepEqual(r.sin_respuesta, ['BC-06'])
  assert.equal(r.modelo, 'haiku')
})

/** Errores de forma de una batería: cada pregunta con ámbito válido y un umbral > 0 por ámbito. */
const erroresDeForma = (b) => [
  ...b.preguntas.filter((p) => !['factory', 'proyecto'].includes(p.ambito)).map((p) => `${p.id}: ámbito inválido`),
  ...['factory', 'proyecto'].filter((a) => !(b.umbral_por_ambito?.[a] > 0)).map((a) => `umbral de ${a}`),
]

test('una batería de juguete (en una carpeta temporal) se revisa: ámbito válido en cada pregunta y umbral por ámbito', () => {
  const dir = tmpLimpio('fabrica-bateria-forma-')
  const ruta = join(dir, 'bateria-ciega.json')
  writeFileSync(ruta, JSON.stringify(BAT))
  const b = JSON.parse(readFileSync(ruta, 'utf8'))
  assert.deepEqual(erroresDeForma(b), [])
  assert.deepEqual(b.preguntas.filter((p) => p.ambito === 'factory').map((p) => p.id), ['BC-06'])
  // gemelo: una pregunta sin ámbito y un umbral en cero se informan
  const mala = { ...b, umbral_por_ambito: { factory: 0, proyecto: 0.5 }, preguntas: [...b.preguntas, P('BC-77', undefined, ['x'], ['y'])] }
  assert.deepEqual(erroresDeForma(mala), ['BC-77: ámbito inválido', 'umbral de factory'])
})

// La batería ciega real vive en el brain del proyecto (no viaja en el manifiesto): sin ella, el caso se salta.
test('la batería real tiene ámbito válido en todas sus preguntas y umbral por ámbito',
  existsSync(BATERIA) ? {} : { skip: `sin docs/brain/pruebas/bateria-ciega.json: este proyecto no trae la batería ciega` },
  () => {
    const b = JSON.parse(readFileSync(BATERIA, 'utf8'))
    assert.ok(b.preguntas.length >= 16)
    assert.deepEqual(erroresDeForma(b), [])
    for (const p of b.preguntas) assert.ok(['factory', 'proyecto'].includes(p.ambito), p.id)
    assert.deepEqual(b.preguntas.filter((p) => p.ambito === 'factory').map((p) => p.id), ['BC-06', 'BC-11', 'BC-14', 'BC-15', 'BC-23'])
    assert.ok(b.umbral_por_ambito.factory > 0 && b.umbral_por_ambito.proyecto > 0)
  })

test('línea de comandos: preguntas (sin respuestas esperadas) y calificar a un archivo fuera del repo', () => {
  const dir = tmpLimpio('fabrica-bateria-')
  const bat = join(dir, 'bateria.json'), resp = join(dir, 'respuestas.json'), sal = join(dir, 'puntaje.json')
  writeFileSync(bat, JSON.stringify({ ...BAT, preguntas: BAT.preguntas.map((p) => ({ ...p, respuesta_esperada: 'SECRETO' })) }))
  const lista = JSON.parse(principal(['preguntas', '--bateria', bat]).salida)
  assert.deepEqual(Object.keys(lista[0]), ['id', 'pregunta']) // nunca la respuesta esperada ni las claves
  writeFileSync(resp, JSON.stringify([{ id: 'BC-01', respuesta: 'airtable-client A_Cambios app/api/CLAUDE.md' }]))
  const r = principal(['calificar', '--bateria', bat, '--respuestas', resp, '--salida', sal, '--fecha', '2026-11-02'])
  assert.match(r.salida, /^BAJO EL UMBRAL · 1\/3/)
  assert.equal(JSON.parse(readFileSync(sal, 'utf8')).fecha, '2026-11-02')
  assert.throws(() => principal(['calificar', '--bateria', bat]), /necesita --respuestas y --salida/)
  assert.throws(() => principal(['calificar', '--bateria', bat, '--respuestas', resp, '--salida', sal, '--fecha', 'hoy']), /AAAA-MM-DD/)
  assert.throws(() => principal(['otra', '--bateria', bat]), /subcomando desconocido/)
  assert.throws(() => principal(['calificar', '--bateria', bat, '--respuestas', join(dir, 'no.json'), '--salida', sal]), /no pude leer las respuestas/)
})
