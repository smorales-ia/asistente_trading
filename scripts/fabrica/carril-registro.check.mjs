// Pruebas de scripts/fabrica/carril-registro.mjs. Runner de Node, sin dependencias:
//   node --test scripts/fabrica/carril-registro.check.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { evaluarRegistro, MAX_LINEAS_TEMA, principal, revisarRegistro, soloAgregaAlFinal } from './carril-registro.mjs'

const m = (ruta, agregadas = 1, borradas = 0) => ({ estado: 'M', ruta, agregadas, borradas })
const REG = '.fabrica/aprendizajes/registro.json'
const libro = (extra = {}) => ({
  version: 1, tareas_procesadas: [27, 37], sesiones_procesadas: ['2026-10-31-fase1'],
  firmas: {
    'entorno/git-fuera-del-path': { critica: false, alcance: 'factory', ro: 'RO-131', fugas: 2, ocurrencias: [{ issue: 27, fuga: true }, { issue: 37, fuga: true }] },
    'secretos/no-imprimir': { critica: true, fugas: 0, ocurrencias: [{ issue: 27, fuga: false }] },
  },
  lapidas: { 'RO-39': { fundida_en: 'RO-19' } },
  ...extra,
})
// textos() del libro mayor: antes = libro(), después = lo que se pase
const conLibro = (despues, antes = libro()) => ({ textos: () => ({ antes: JSON.stringify(antes), despues: JSON.stringify(despues) }) })

test('pasa: lo que dejó el bibliotecario en la tarea #27 (bitácora, registro y un dato fechado)', () => {
  const sumado = libro()
  sumado.firmas['entorno/git-fuera-del-path'].ocurrencias.push({ issue: 74, fuga: false })
  sumado.firmas['nube/nueva'] = { critica: false, fugas: 0, ocurrencias: [{ issue: 74, fuga: false }] }
  sumado.tareas_procesadas.push(74)
  const r = evaluarRegistro([m(REG, 131, 5), m('docs/aprendizajes.md', 7, 0), m('docs/brain/ambientes.md', 2, 2)], conLibro(sumado))
  assert.equal(r.ok, true, JSON.stringify(r.motivos))
  assert.deepEqual(r.motivos, [])
})

test('AA3: el libro mayor solo suma; quitar lo que protege va por el carril reglas', () => {
  const casos = [
    [(l) => { l.firmas['secretos/no-imprimir'].critica = false }, /quita la marca «crítica»/],
    [(l) => { delete l.firmas['secretos/no-imprimir'].critica }, /quita la marca «crítica»/],
    [(l) => { delete l.firmas['entorno/git-fuera-del-path'] }, /borra la firma/],
    [(l) => { l.firmas['entorno/git-fuera-del-path'].alcance = 'proyecto' }, /cambia el alcance/],
    [(l) => { l.firmas['entorno/git-fuera-del-path'].ro = 'RO-07' }, /cambia la regla/],
    [(l) => { delete l.firmas['entorno/git-fuera-del-path'].ro }, /cambia la regla/],
    [(l) => { l.firmas['entorno/git-fuera-del-path'].fugas = 1 }, /baja las fugas/],
    [(l) => { l.firmas['entorno/git-fuera-del-path'].ocurrencias.pop() }, /borra ocurrencias/],
    [(l) => { l.lapidas = {} }, /borra la lápida RO-39/],
    [(l) => { l.tareas_procesadas = [27] }, /saca la tarea #37/],
    [(l) => { l.sesiones_procesadas = [] }, /saca la sesión 2026-10-31-fase1/],
  ]
  for (const [cambia, patron] of casos) {
    const d = libro()
    cambia(d)
    const r = evaluarRegistro([m(REG)], conLibro(d))
    assert.equal(r.ok, false, String(patron))
    assert.match(r.motivos[0].regla, patron)
    assert.match(r.motivos[0].regla, /carril reglas/)
  }
  // sin poder leer el antes y el después, falla cerrado
  assert.equal(evaluarRegistro([m(REG)]).ok, false)
  assert.deepEqual(revisarRegistro('{x', '{}'), ['el libro mayor de la base no es JSON válido'])
  assert.deepEqual(revisarRegistro('{}', 'no'), ['el libro mayor del PR no es JSON válido'])
})

test('AA7: un issue pedido se agrega o se anota en el carril registro, pero no se borra ni cambia de tipo', () => {
  const pedido = { clave: 'factory/riesgo-tests', tipo: 'aprendizaje-a-codigo', titulo: 't', cuerpo: 'c', pedido: '2026-11-01' }
  const antes = libro({ issues_pedidos: [pedido] })
  // primer pedido (antes no había lista) y anotar la fecha en que bajó la lección: pasa
  assert.equal(evaluarRegistro([m(REG)], conLibro(libro({ issues_pedidos: [pedido] }))).ok, true)
  assert.equal(evaluarRegistro([m(REG)], conLibro(libro({ issues_pedidos: [{ ...pedido, bajada: '2026-11-05' }, { ...pedido, clave: 'otro/mas' }] }), antes)).ok, true)
  const borra = evaluarRegistro([m(REG)], conLibro(libro({ issues_pedidos: [] }), antes))
  assert.match(borra.motivos[0].regla, /borra el issue pedido «factory\/riesgo-tests».*carril reglas/)
  const tipo = evaluarRegistro([m(REG)], conLibro(libro({ issues_pedidos: [{ ...pedido, tipo: 'decision-de-producto' }] }), antes))
  assert.match(tipo.motivos[0].regla, /cambia el tipo del issue pedido/)
})

test('falla: la bitácora es de solo agregar', () => {
  const r = evaluarRegistro([m('docs/aprendizajes.md', 3, 1)])
  assert.equal(r.ok, false)
  assert.match(r.motivos[0].regla, /solo agregar/)
})

test('pasa: agregar al final cuando la última línea no tenía salto de línea (PR #76, 31-oct)', () => {
  const antes = '# Bitácora\nentrada vieja'
  const despues = '# Bitácora\nentrada vieja\n\n### 2026-10-31 — nueva\nqué pasó\n'
  assert.equal(soloAgregaAlFinal(antes, despues), true)
  const r = evaluarRegistro([m('docs/aprendizajes.md', 4, 1)], { textos: () => ({ antes, despues }) })
  assert.equal(r.ok, true, JSON.stringify(r.motivos))
  // pero si cambia el texto de una línea vieja, sigue siendo borrar
  const r2 = evaluarRegistro([m('docs/aprendizajes.md', 4, 1)], { textos: () => ({ antes, despues: '# Bitácora\nentrada CAMBIADA\nnueva\n' }) })
  assert.equal(r2.ok, false)
  // y si no se pueden leer los textos, se rechaza
  assert.equal(evaluarRegistro([m('docs/aprendizajes.md', 4, 1)], { textos: () => { throw new Error('x') } }).ok, false)
  assert.equal(soloAgregaAlFinal(null, 'x'), false)
  assert.equal(soloAgregaAlFinal('a\n', 'a\nb\n'), true)
  assert.equal(soloAgregaAlFinal('a\nb', 'a\nc'), false)
})

test('falla: reglas, decisiones, índice, batería, agentes, código y Spec van por el carril reglas', () => {
  for (const ruta of ['docs/brain/reglas/comandos.md', 'docs/brain/decisiones/ADR-016-dev-sin-autorizacion.md',
    'docs/brain/INDICE.md', 'docs/brain/spec-mapa.md', 'docs/brain/pruebas/bateria-ciega.json',
    '.claude/agents/bibliotecario.md', 'CLAUDE.md', 'lib/fechas.ts', 'docs/_md/VProperty_Especificacion_Proyecto_v1_9_49.md',
    '.github/workflows/auto-merge.yml', 'scripts/fabrica/carril-registro.mjs']) {
    const r = evaluarRegistro([m('docs/aprendizajes.md'), m(ruta)])
    assert.equal(r.ok, false, ruta)
    assert.equal(r.motivos[0].archivo, ruta)
  }
})

test('falla: un tema del brain con un cambio grande no es un dato fechado', () => {
  assert.equal(evaluarRegistro([m('docs/brain/make.md', MAX_LINEAS_TEMA, MAX_LINEAS_TEMA)]).ok, true)
  assert.equal(evaluarRegistro([m('docs/brain/make.md', MAX_LINEAS_TEMA + 1, 0)]).ok, false)
})

test('falla: borrar, renombrar o crear (tampoco el libro mayor de cero, AA3)', () => {
  assert.equal(evaluarRegistro([{ estado: 'D', ruta: 'docs/brain/make.md' }]).ok, false)
  assert.equal(evaluarRegistro([{ estado: 'R100', ruta: 'docs/brain/x.md', rutaAnterior: 'docs/brain/make.md' }]).ok, false)
  assert.equal(evaluarRegistro([{ estado: 'A', ruta: 'docs/brain/nuevo.md', agregadas: 3 }]).ok, false)
  assert.equal(evaluarRegistro([{ estado: 'A', ruta: REG, agregadas: 40 }]).ok, false)
})

test('el puntaje diario de la batería entra solo como archivo nuevo (AA1); otras métricas no', () => {
  const a = (ruta) => ({ estado: 'A', ruta, agregadas: 30 })
  assert.equal(evaluarRegistro([m(REG), a('.fabrica/metricas/bateria-2026-11-02.json')], conLibro(libro())).ok, true)
  for (const c of [m('.fabrica/metricas/bateria-2026-11-02.json'), { estado: 'D', ruta: '.fabrica/metricas/bateria-2026-11-02.json' },
    a('.fabrica/metricas/bateria-hoy.json'), a('.fabrica/metricas/senales-2026-11-02.json'), a('.fabrica/metricas/sub/bateria-2026-11-02.json')]) {
    assert.equal(evaluarRegistro([c]).ok, false, `${c.estado} ${c.ruta}`)
  }
})

test('falla: un PR vacío', () => {
  assert.equal(evaluarRegistro([]).ok, false)
})

test('CLI: base o head con caracteres raros se rechazan', () => {
  assert.throws(() => principal(['origin/dev', 'HEAD;rm']), /no válidos/)
  assert.throws(() => principal(['--x']), /uso/)
})
