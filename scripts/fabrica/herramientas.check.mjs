// Pruebas de la lista abierta `herramientas[]` de la config (FB-13 · DF-107). Runner de Node, sin dependencias, sin
// red, con datos inventados (hosts «*.example», nombres de juguete) y carpetas temporales de tmpLimpio.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { herramientasDeGuardia } from '../../.claude/hooks/guardia-comandos.mjs'
import { configFactory, ErrorConfig, leerConfig, principal, validar } from './config.mjs'
import { evaluar, reglaDeRuta, REGLAS } from './riesgo.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const cola = () => ({
  clave: 'cola', nombre: 'Cola de prueba', hosts_api: ['api.cola.example'], produccion: 'colaprod-0001',
  pruebas: ['colatest-0001'], secretos: ['COLA_CLAVE'],
  riesgo: [{ nivel: 'medio', patron: 'zona-cola/**', motivo: 'zona de juguete', excepto_tests: true }],
})
const cartero = () => ({
  clave: 'correo-web', nombre: 'Cartero', hosts_api: ['cartero.example', 'api.cartero.example'],
  produccion: ['buzonprod01', 'buzonprod02'],
})
const otra = () => ({
  clave: 'otra', nombre: 'Otra',
  riesgo: [{ nivel: 'alto', patron: 'zona-otra/**', motivo: 'otra zona de juguete', excepto_tests: false }],
})

/** Carpeta temporal con un factory.config.json (texto crudo o un objeto). */
function carpetaCon(config) {
  const raiz = tmpLimpio('herramientas-')
  mkdirSync(raiz, { recursive: true })
  writeFileSync(join(raiz, 'factory.config.json'), typeof config === 'string' ? config : JSON.stringify(config))
  return raiz
}

test('C1 · una lista válida se acepta y se lee tal cual', () => {
  const lista = [cola(), cartero()]
  assert.deepEqual(validar({ herramientas: lista }), [])
  const raiz = carpetaCon({ herramientas: lista })
  const { config, origen } = leerConfig({ raiz })
  assert.equal(origen, 'archivo')
  assert.deepEqual(config.herramientas, lista)
  let salida = ''
  const codigo = principal(['validar', '--raiz', raiz], { escribir: (t) => { salida += t }, error: (t) => { salida += t } })
  assert.equal(codigo, 0, salida)
  assert.ok(salida.includes('OK · factory.config.json válido'), salida)
})

test('C2 · sigue rechazando claves desconocidas', () => {
  const conColor = { herramientas: [{ ...cola(), color: 'azul' }] }
  assert.ok(validar(conColor).some((e) => e.includes('herramientas[0].color: clave desconocida')), JSON.stringify(validar(conColor)))
  const conProto = JSON.parse(`{"herramientas":[{"clave":"cola","nombre":"Cola de prueba","__proto__":1}]}`)
  assert.ok(validar(conProto).some((e) => e.includes('no permitida')), JSON.stringify(validar(conProto)))
  const conRaiz = { herramientas: [cola()], repositorio: 'x' }
  assert.ok(validar(conRaiz).some((e) => e.includes('repositorio: clave desconocida')), JSON.stringify(validar(conRaiz)))
  for (const texto of [JSON.stringify(conColor), `{"herramientas":[{"clave":"cola","nombre":"Cola de prueba","__proto__":1}]}`, JSON.stringify(conRaiz)])
    assert.throws(() => leerConfig({ raiz: carpetaCon(texto) }), ErrorConfig)
})

test('C3 · cada campo con su forma', () => {
  const sin = (campo) => { const h = cola(); delete h[campo]; return h }
  const casos = [
    ['a', sin('clave'), 'herramientas[0].clave'],
    ['b', sin('nombre'), 'herramientas[0].nombre'],
    ['c', { ...cola(), clave: 'Cola X' }, 'herramientas[0].clave'],
    ['d', { ...cola(), nombre: '' }, 'herramientas[0].nombre'],
    ['e', { ...cola(), hosts_api: ['con espacio.example'] }, 'herramientas[0].hosts_api'],
    ['f', { ...cola(), hosts_api: ['.*'] }, 'herramientas[0].hosts_api'],
    ['g', { ...cola(), hosts_api: 'api.cola.example' }, 'herramientas[0].hosts_api'],
    ['h', { ...cola(), produccion: 'prd' }, 'herramientas[0].produccion'],
    ['i', { ...cola(), produccion: { base: 'colaprod-0001' } }, 'herramientas[0].produccion'],
    ['j', { ...cola(), produccion: ['colaprod-0001', 'x'] }, 'herramientas[0].produccion'],
    ['k', { ...cola(), pruebas: 'qa' }, 'herramientas[0].pruebas'],
    ['l', { ...cola(), secretos: ['clave secreta'] }, 'herramientas[0].secretos'],
    ['m', { ...cola(), secretos: 'COLA_CLAVE' }, 'herramientas[0].secretos'],
  ]
  for (const [id, h, esperado] of casos) {
    const e = validar({ herramientas: [h] })
    assert.ok(e.some((x) => x.includes(esperado)), `(${id}) esperaba «${esperado}»: ${JSON.stringify(e)}`)
  }
  const n = validar({ herramientas: 'no es lista' })
  assert.ok(n.length >= 1 && n.some((x) => x.includes('herramientas')), `(n) ${JSON.stringify(n)}`)
  // gemelo de presencia: la herramienta sana no da errores
  assert.deepEqual(validar({ herramientas: [cola()] }), [])
})

test('C4 · reglas de riesgo y claves repetidas', () => {
  const conRegla = (r) => ({ herramientas: [{ ...cola(), riesgo: [r] }] })
  const base = cola().riesgo[0]
  const a = validar(conRegla({ ...base, nivel: 'bajo' }))
  assert.ok(a.some((x) => x.includes('herramientas[0].riesgo[0].nivel')) && a.some((x) => x.includes('nunca baja el riesgo')), JSON.stringify(a))
  const b = validar(conRegla({ ...base, patron: '../x' }))
  assert.ok(b.some((x) => x.includes('herramientas[0].riesgo[0].patron')), JSON.stringify(b))
  const sinExcepto = { ...base }
  delete sinExcepto.excepto_tests
  const c = validar(conRegla(sinExcepto))
  assert.ok(c.some((x) => x.includes('herramientas[0].riesgo[0].excepto_tests: falta')), JSON.stringify(c))
  const d = validar({ herramientas: [cola(), cola()] })
  assert.ok(d.some((x) => x.includes('herramientas: hay una clave repetida')), JSON.stringify(d))
})

test('C5 · lo que el validador acepta, la guardia lo entiende entero', () => {
  const lista = [cola(), cartero()]
  assert.deepEqual(validar({ herramientas: lista }), [])
  const g = herramientasDeGuardia({ herramientas: lista })
  assert.equal(g.length, 2)
  assert.deepEqual(g[0].hosts, ['api.cola.example'])
  assert.deepEqual(g[0].produccion, ['colaprod-0001'])
  assert.deepEqual(g[1].hosts, ['cartero.example', 'api.cartero.example'])
  assert.deepEqual(g[1].produccion, ['buzonprod01', 'buzonprod02'])
})

test('C6 · riesgo.mjs lee las reglas de todas las herramientas', () => {
  const herramientas = [cola(), cartero(), otra()]
  const o = { reglasProyecto: [], herramientas }
  assert.equal(reglaDeRuta('zona-cola/a.txt', o)?.nivel, 'medio')
  assert.equal(reglaDeRuta('zona-otra/b.txt', o)?.nivel, 'alto')
  assert.equal(reglaDeRuta('zona-cola/a.check.mjs', o), null)
  assert.equal(reglaDeRuta('scripts/fabrica/x.mjs', o)?.nivel, 'alto')
  assert.equal(reglaDeRuta('components/x.tsx', o), null)
  assert.equal(reglaDeRuta('zona-otra/b.txt', { reglasProyecto: [] }), null)
  const r = evaluar([{ estado: 'M', ruta: 'zona-cola/a.txt' }, { estado: 'M', ruta: 'zona-otra/b.txt' }], o)
  assert.equal(r.nivel, 'alto')
  assert.ok(r.motivos.some((m) => m.archivo === 'zona-cola/a.txt'), JSON.stringify(r.motivos))
  assert.ok(r.motivos.some((m) => m.archivo === 'zona-otra/b.txt'), JSON.stringify(r.motivos))
})

test('C7 · las reglas de las herramientas van al final de la tabla', () => {
  const c = configFactory()
  const filas = [...c.riesgo.reglas_proyecto, ...(c.herramientas ?? []).flatMap((h) => h.riesgo ?? [])]
  const cola7 = REGLAS.slice(REGLAS.length - filas.length)
  assert.deepEqual(cola7.map(([nivel, patron, motivo]) => ({ nivel, patron, motivo })),
    filas.map((r) => ({ nivel: r.nivel, patron: r.patron, motivo: r.motivo })))
})

test('C10 · sin la lista todo se comporta como hoy', () => {
  const sinArchivo = leerConfig({ raiz: tmpLimpio('herramientas-vacia-') })
  assert.equal(sinArchivo.origen, 'por-defecto')
  const configs = [sinArchivo.config, leerConfig({ raiz: carpetaCon({ frenos: { tope_pr: 3 } }) }).config,
    leerConfig({ raiz: carpetaCon({ herramientas: [] }) }).config]
  assert.deepEqual(validar({ frenos: { tope_pr: 3 } }), [])
  assert.deepEqual(validar({ herramientas: [] }), [])
  for (const c of configs) {
    assert.deepEqual(c.herramientas ?? [], [])
    assert.deepEqual(herramientasDeGuardia(c), [])
  }
  const cambios = [{ estado: 'M', ruta: 'scripts/fabrica/x.mjs' }, { estado: 'M', ruta: 'components/x.tsx' }]
  assert.deepEqual(evaluar(cambios, { herramientas: [] }), evaluar(cambios))
})
