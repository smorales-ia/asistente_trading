// Pruebas de los formularios de issue (.github/ISSUE_TEMPLATE · AD1). Runner de Node, sin dependencias ni red;
// corre en test:hooks. Vigila lo que la factory y el plan esperan encontrar en el cuerpo del issue: el campo
// de subida «Archivos adjuntos», «¿Qué parte del documento?» con sus 4 opciones y la casilla de cuidado.
// Lee el YAML con un lector mínimo (solo la forma de estos formularios): no es un validador de GitHub.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { PARTES as PARTES_AD7 } from './issues-pedidos.mjs'

const CARPETA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '.github', 'ISSUE_TEMPLATE')
const leer = (archivo) => readFileSync(join(CARPETA, archivo), 'utf8').replace(/\r\n/g, '\n')
const sinComillas = (s) => s.trim().replace(/^'(.*)'$/s, '$1').replace(/^"(.*)"$/s, '$1')

/** Elementos del `body`: [{ type, id, label, accept, required, options, opcionesObligatorias, texto }]. */
export function elementos(yml) {
  const cuerpo = yml.split(/^body:\n/m)[1] ?? ''
  return cuerpo.split(/^ {2}- type: /m).slice(1).map((bloque) => {
    const [type, ...resto] = bloque.split('\n')
    const texto = resto.join('\n')
    const valor = (clave) => { const m = texto.match(new RegExp(`^ {6}${clave}: (.+)$`, 'm')); return m ? sinComillas(m[1]) : null }
    const options = [...texto.matchAll(/^ {8}- (?!label: )(.+)$/gm)].map((m) => sinComillas(m[1]))
    const casillas = [...texto.matchAll(/^ {8}- label: (.+)\n(?: {10}required: (true|false))?/gm)].map((m) => ({ label: sinComillas(m[1]), required: m[2] === 'true' }))
    return { type: type.trim(), id: valor('id') ?? (texto.match(/^ {4}id: (.+)$/m)?.[1].trim() ?? null), label: valor('label'), accept: valor('accept'), required: valor('required'), options, casillas, texto }
  })
}

const ACEPTA = '.docx,.xlsx,.txt,.pdf,.pptx,.png,.jpg,.jpeg,.gif'
// Las opciones salen de issues-pedidos.mjs, que las lee del cuerpo del issue (AD7 · ADR-040): si alguien cambia una
// en el formulario o en el script, esta prueba se pone roja en vez de dejar a la recepción leyendo otra cosa.
const PARTES = Object.values(PARTES_AD7)
const CASILLA = /^Mis archivos no tienen claves ni datos reales de clientes .*las imágenes van pegadas como PNG\/JPG/
const porId = (els, id) => els.find((e) => e.id === id)

for (const archivo of ['pedido.yml', 'mejora.yml', 'error.yml']) {
  test(`${archivo}: campo de subida «Archivos adjuntos» con los tipos del plan`, () => {
    const els = elementos(leer(archivo))
    const a = porId(els, 'archivos')
    assert.ok(a, 'falta el elemento id: archivos')
    assert.equal(a.type, 'upload')
    assert.equal(a.label, 'Archivos adjuntos')
    assert.equal(a.accept, ACEPTA)
    assert.equal(a.required, 'false', 'adjuntar es opcional')
    assert.match(a.texto, /Hasta 5 archivos de 25 MB/)
    assert.match(a.texto, /navegador \(github\.com\)/, 'en el celular se adjunta desde el navegador (DD7)')
  })

  test(`${archivo}: casilla de cuidado con los datos, obligatoria`, () => {
    const c = porId(elementos(leer(archivo)), 'cuidado-datos')
    assert.ok(c, 'falta el elemento id: cuidado-datos')
    assert.equal(c.type, 'checkboxes')
    assert.equal(c.casillas.length, 1)
    assert.match(c.casillas[0].label, CASILLA)
    assert.equal(c.casillas[0].required, true)
  })

  test(`${archivo}: ids únicos y con caracteres válidos para GitHub`, () => {
    const ids = elementos(leer(archivo)).filter((e) => e.type !== 'markdown').map((e) => e.id)
    assert.ok(ids.every((id) => /^[A-Za-z0-9_-]+$/.test(id ?? '')), `id inválido en ${ids}`)
    assert.equal(new Set(ids).size, ids.length, 'ids repetidos')
  })
}

for (const archivo of ['pedido.yml', 'mejora.yml']) {
  test(`${archivo}: «¿Qué quieres que haga…?» y «¿Qué parte del documento?» con sus 4 opciones`, () => {
    const els = elementos(leer(archivo))
    const q = porId(els, 'que-hacer-documento')
    assert.equal(q?.type, 'textarea')
    assert.equal(q.label, '¿Qué quieres que haga la factory con el documento?')
    const p = porId(els, 'parte-documento')
    assert.equal(p?.type, 'dropdown')
    assert.equal(p.label, '¿Qué parte del documento?')
    assert.deepEqual(p.options, PARTES)
    assert.equal(p.required, 'true')
    const orden = els.map((e) => e.id)
    assert.ok(orden.indexOf('archivos') < orden.indexOf('que-hacer-documento') && orden.indexOf('que-hacer-documento') < orden.indexOf('parte-documento'),
      'el orden es archivos → qué hacer → qué parte (la opción «Solo el punto que escribo arriba» apunta al campo de arriba)')
  })
}

test('error.yml no pregunta «¿Qué parte del documento?» (un error no viene de un documento de requisitos)', () => {
  assert.equal(porId(elementos(leer('error.yml')), 'parte-documento'), undefined)
})

test('config.yml sigue sin issues en blanco', () => {
  assert.match(leer('config.yml'), /^blank_issues_enabled: false$/m)
})

test('elementos: el lector mínimo entiende un formulario de ejemplo', () => {
  const yml = "name: x\nbody:\n  - type: markdown\n    attributes:\n      value: hola\n  - type: dropdown\n    id: d\n    attributes:\n      label: '¿Cuál?'\n      options:\n        - Uno\n        - 'Dos: tres'\n    validations:\n      required: true\n"
  const [m, d] = elementos(yml)
  assert.equal(m.type, 'markdown')
  assert.equal(m.id, null)
  assert.deepEqual({ type: d.type, id: d.id, label: d.label, options: d.options, required: d.required },
    { type: 'dropdown', id: 'd', label: '¿Cuál?', options: ['Uno', 'Dos: tres'], required: 'true' })
})
