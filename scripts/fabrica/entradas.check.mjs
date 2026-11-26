// Pruebas de scripts/fabrica/entradas.mjs (FB-11 · modo entradas del bibliotecario). Runner de Node, sin dependencias:
//   node --test scripts/fabrica/entradas.check.mjs
// Sin red, con carpetas temporales y datos inventados (proyectos «acme/uno» y «acme/dos»).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { revisarRegistro } from './carril-registro.mjs'
import { configFactory } from './config.mjs'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const RAIZ = path.resolve(AQUI, '..', '..')
const SCRIPT = path.join(AQUI, 'entradas.mjs')

// Este repo sin entradas recogidas es el del origen; en otro proyecto `entradas.mjs` no aplica.
const SOLO_ORIGEN = configFactory().proyecto.es_fabrica === true ? {} : { skip: 'fuera del origen de la factory: entradas.mjs solo aplica donde proyecto.es_fabrica es true' }

const pedido = (firma, tarea, extra = {}) => ({
  firma, alcance: 'factory', resumen: 'Resumen de ejemplo', sintoma: 'Síntoma de ejemplo', causa: 'Causa de ejemplo',
  prevencion: 'Prevención de ejemplo', evidencia: [{ ruta: 'scripts/fabrica/uno.mjs', linea: 3 }], tarea, version: '1.0.0', ...extra,
})
const firmaLibro = (extra = {}) => ({
  destino_actual: null, alias: [], escalon: 'captura', critica: false, guarda: null, ocurrencias: [], fugas: 0, ultima_cita: null, carpetas: [], ...extra,
})

/** Carpeta temporal con config, libro mayor y entradas recogidas. `entradas` = { 'acme-uno.json': objeto | texto }. */
function escenario({ firmas = {}, entradas = {}, esFabrica = true } = {}) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'entradas-'))
  fs.writeFileSync(path.join(raiz, 'factory.config.json'), JSON.stringify({ proyecto: { es_fabrica: esFabrica } }))
  const apr = path.join(raiz, '.fabrica', 'aprendizajes')
  fs.mkdirSync(path.join(apr, 'entradas'), { recursive: true })
  const registro = path.join(apr, 'registro.json')
  fs.writeFileSync(registro, JSON.stringify({ version: 1, tareas_procesadas: [], firmas }, null, 2) + '\n')
  for (const [nombre, c] of Object.entries(entradas))
    fs.writeFileSync(path.join(apr, 'entradas', nombre), typeof c === 'string' ? c : JSON.stringify(c))
  return { raiz, registro, leer: () => fs.readFileSync(registro, 'utf8') }
}
const entrada = (repo, ...pedidos) => ({ repo, pedidos })

function correr(raiz, ...flags) {
  const r = spawnSync(process.execPath, [SCRIPT, '--raiz', raiz, '--fecha', '2026-11-23', ...flags], { encoding: 'utf8' })
  let json = null
  try { json = JSON.parse(r.stdout) } catch { /* sin JSON */ }
  return { codigo: r.status, stdout: r.stdout, stderr: r.stderr, json }
}

test('FB-11 · C1 · el libro mayor suma proyectos por firma', () => {
  const otra = firmaLibro({ destino_actual: 'FA-1 (reglas)', ocurrencias: [{ issue: 1 }], proyectos: { 'acme/otro': 3 } })
  const e = escenario({
    firmas: { 'factory/otra': otra },
    entradas: {
      'acme-uno.json': entrada('acme/uno', pedido('factory/ejemplo-uno', 12), pedido('factory/ejemplo-uno', 12), pedido('factory/ejemplo-uno', 15)),
      'acme-dos.json': entrada('acme/dos', pedido('factory/ejemplo-uno', 7)),
    },
  })
  const r = correr(e.raiz, '--escribir')
  assert.equal(r.codigo, 0, r.stderr)
  const libro = JSON.parse(e.leer())
  const f = libro.firmas['factory/ejemplo-uno']
  assert.deepEqual(f.proyectos, { 'acme/uno': 2, 'acme/dos': 1 })
  assert.equal(f.escalon, 'captura')
  assert.equal(f.origen, 'entradas')
  assert.deepEqual(libro.firmas['factory/otra'], otra)
  assert.equal(Object.keys(libro.firmas).length, 2)
})

test('FB-11 · C2 · correrlo dos veces no cambia nada y solo suma', () => {
  const e = escenario({
    firmas: { 'factory/ejemplo-uno': firmaLibro({ proyectos: { 'acme/uno': 5 } }) },
    entradas: {
      'acme-uno.json': entrada('acme/uno', pedido('factory/ejemplo-uno', 12), pedido('factory/ejemplo-uno', 15)),
      'acme-dos.json': entrada('acme/dos', pedido('factory/ejemplo-uno', 7)),
    },
  })
  const antes = e.leer()
  assert.equal(correr(e.raiz, '--escribir').codigo, 0)
  const primera = e.leer()
  assert.notEqual(primera, antes, 'la primera pasada debe escribir (acme/dos 1)')
  assert.equal(JSON.parse(primera).firmas['factory/ejemplo-uno'].proyectos['acme/uno'], 5)
  assert.equal(JSON.parse(primera).firmas['factory/ejemplo-uno'].proyectos['acme/dos'], 1)
  assert.equal(correr(e.raiz, '--escribir').codigo, 0)
  assert.equal(e.leer(), primera)
  assert.deepEqual(revisarRegistro(antes, e.leer()), [])
})

test('FB-11 · C3 · dos proyectos proponen una FA', () => {
  const e = escenario({
    firmas: { 'factory/ejemplo-uno': firmaLibro({ alcance: 'factory' }), 'factory/ejemplo-dos': firmaLibro({ alcance: 'factory' }) },
    entradas: {
      'acme-uno.json': entrada('acme/uno', pedido('factory/ejemplo-uno', 12), pedido('factory/ejemplo-dos', 13)),
      'acme-dos.json': entrada('acme/dos', pedido('factory/ejemplo-uno', 7)),
    },
  })
  const r = correr(e.raiz, '--json')
  assert.equal(r.codigo, 0, r.stderr)
  assert.equal(r.json.propuestas.length, 1)
  const p = r.json.propuestas[0]
  assert.equal(p.tipo, 'FA nueva')
  assert.equal(p.firma, 'factory/ejemplo-uno')
  assert.match(JSON.stringify(p.origen), /acme\/uno/)
  assert.match(JSON.stringify(p.origen), /acme\/dos/)
  assert.ok(!JSON.stringify(r.json.propuestas).includes('factory/ejemplo-dos'))
})

test('FB-11 · C4 · dos tareas caras de un proyecto proponen una FA', () => {
  const e = escenario({
    entradas: {
      'acme-uno.json': entrada('acme/uno',
        pedido('factory/caro', 3, { severidad: 'critica' }),
        pedido('factory/caro', 4, { costo: { vueltas_aprobador: 2 } }),
        pedido('factory/barato', 5), pedido('factory/barato', 6),
        pedido('factory/una-vez', 8, { severidad: 'critica' })),
    },
  })
  const r = correr(e.raiz, '--json')
  assert.equal(r.codigo, 0, r.stderr)
  assert.deepEqual(r.json.propuestas.map((p) => [p.firma, p.tipo]), [['factory/caro', 'FA nueva']])
})

test('FB-11 · C5 · una lección de plataforma va a su ficha', () => {
  const e = escenario({
    firmas: { 'nube/ejemplo': firmaLibro({ alcance: 'plataforma:ejemplo' }) },
    entradas: {
      'acme-uno.json': entrada('acme/uno', pedido('nube/ejemplo', 12, { alcance: 'plataforma:ejemplo' })),
      'acme-dos.json': entrada('acme/dos', pedido('nube/ejemplo', 7, { alcance: 'plataforma:ejemplo' })),
    },
  })
  const r = correr(e.raiz, '--json')
  assert.equal(r.codigo, 0, r.stderr)
  assert.equal(r.json.propuestas.length, 1)
  assert.equal(r.json.propuestas[0].tipo, 'ficha')
  assert.equal(r.json.propuestas[0].destino, 'plataformas/ejemplo/')
  assert.equal(r.json.propuestas.filter((p) => p.tipo === 'FA nueva').length, 0)
})

test('FB-11 · C6 · una FA con fugas en dos proyectos pide bajar a código', () => {
  const e = escenario({
    firmas: {
      // El valor es el literal de la spec (C6); se arma con plantilla para que brain:check no lo lea como cita a una FA real.
      'factory/con-regla': firmaLibro({ destino_actual: `FA-${12} (reglas)`, escalon: 'regla' }),
      'factory/otra-regla': firmaLibro({ destino_actual: `FA-${13} (reglas)`, escalon: 'regla' }),
    },
    entradas: {
      'acme-uno.json': entrada('acme/uno', pedido('factory/con-regla', 12, { fuga: true }), pedido('factory/otra-regla', 13, { fuga: true })),
      'acme-dos.json': entrada('acme/dos', pedido('factory/con-regla', 7, { fuga: true })),
    },
  })
  const r = correr(e.raiz, '--json')
  assert.equal(r.codigo, 0, r.stderr)
  assert.deepEqual(r.json.propuestas.map((p) => [p.firma, p.tipo]), [['factory/con-regla', 'a código']])
})

test('FB-11 · C7 · PR fijo con máximo 10 propuestas y su origen', () => {
  const nombres = Array.from({ length: 12 }, (_, i) => `factory/ejemplo-${String(i + 1).padStart(2, '0')}`)
  const e = escenario({
    firmas: Object.fromEntries(nombres.map((n) => [n, firmaLibro({ alcance: 'factory' })])),
    entradas: {
      'acme-uno.json': entrada('acme/uno', ...nombres.map((n) => pedido(n, 12))),
      'acme-dos.json': entrada('acme/dos', ...nombres.map((n) => pedido(n, 7))),
    },
  })
  const r = correr(e.raiz, '--json')
  assert.equal(r.codigo, 0, r.stderr)
  assert.equal(r.json.titulo, 'Aprendizajes de la fábrica')
  assert.equal(r.json.propuestas.length, 10)
  assert.equal(r.json.en_espera, 2)
  const cuerpo = r.json.cuerpo
  assert.ok(!/^11\. /m.test(cuerpo))
  const trozos = cuerpo.split(/^(?=\d+\. )/m).filter((t) => /^\d+\. /.test(t))
  assert.equal(trozos.length, 10)
  for (let n = 1; n <= 10; n++) {
    const t = trozos.find((x) => x.startsWith(`${n}. `))
    assert.ok(t, `falta la línea ${n}.`)
    assert.match(t, /factory\/ejemplo-\d\d/)
    assert.ok(t.includes('acme/uno') && t.includes('acme/dos'), `la propuesta ${n} no trae su origen`)
  }
})

test('FB-11 · C8 · la fábrica puede decidir que es del proyecto', () => {
  const e = escenario({
    firmas: { 'factory/del-producto': firmaLibro({ alcance: 'proyecto' }) },
    entradas: {
      'acme-uno.json': entrada('acme/uno', pedido('factory/del-producto', 12, { alcance: 'factory' })),
      'acme-dos.json': entrada('acme/dos', pedido('factory/del-producto', 7, { alcance: 'factory' })),
    },
  })
  const r = correr(e.raiz, '--json')
  assert.equal(r.codigo, 0, r.stderr)
  assert.equal(r.json.propuestas.length, 0)
  assert.equal(r.json.es_del_proyecto.length, 1)
  assert.equal(r.json.es_del_proyecto[0].firma, 'factory/del-producto')
  assert.match(JSON.stringify(r.json.es_del_proyecto[0].origen), /acme\/uno/)
  assert.match(JSON.stringify(r.json.es_del_proyecto[0].origen), /acme\/dos/)
  assert.match(r.json.cuerpo, /factory\/del-producto/)
  const numeradas = r.json.cuerpo.split('\n').filter((l) => /^\d+\. /.test(l))
  assert.ok(!numeradas.some((l) => l.includes('factory/del-producto')), 'no debe estar en la lista numerada')
})

test('FB-11 · C9 · fuera de la fábrica el modo entradas no corre', () => {
  const e = escenario({
    esFabrica: false,
    firmas: { 'factory/ejemplo-uno': firmaLibro() },
    entradas: {
      'acme-uno.json': entrada('acme/uno', pedido('factory/ejemplo-uno', 12)),
      'acme-dos.json': entrada('acme/dos', pedido('factory/ejemplo-uno', 7)),
    },
  })
  const antes = e.leer()
  const r = correr(e.raiz, '--escribir', '--json')
  assert.equal(r.codigo, 0, r.stderr)
  assert.equal(r.json.aplica, false)
  assert.deepEqual(r.json.propuestas, [])
  assert.equal(e.leer(), antes)
})

test('FB-11 · C10 · una entrada mala se salta con aviso', () => {
  const e = escenario({
    entradas: {
      'malo.json': 'esto no es json {{{',
      'acme-uno.json': entrada('acme/uno', { ...pedido('factory/sin-firma', 5), firma: undefined }, pedido('factory/valida', 6)),
    },
  })
  const r = correr(e.raiz, '--json', '--escribir')
  assert.equal(r.codigo, 0, r.stderr)
  const avisos = JSON.stringify(r.json.avisos)
  assert.ok(avisos.includes('malo.json'), 'el aviso debe nombrar el archivo ilegible')
  assert.ok(avisos.includes('acme-uno.json'), 'el aviso debe nombrar el archivo del pedido sin firma')
  assert.deepEqual(JSON.parse(e.leer()).firmas['factory/valida']?.proyectos, { 'acme/uno': 1 })
})

test('FB-11 · C11 · este repo sin entradas recogidas no propone nada', SOLO_ORIGEN, () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--json'], { cwd: RAIZ, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  const j = JSON.parse(r.stdout)
  assert.equal(j.aplica, true)
  assert.deepEqual(j.propuestas, [])
})
