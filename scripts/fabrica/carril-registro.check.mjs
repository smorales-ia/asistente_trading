// Pruebas de scripts/fabrica/carril-registro.mjs. Runner de Node, sin dependencias:
//   node --test scripts/fabrica/carril-registro.check.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { BUZON } from './buzon.mjs'
import * as carril from './carril-registro.mjs'
import { evaluarRegistro as evaluarDelModulo, MAX_LINEAS_TEMA, principal, revisarRegistro, soloAgregaAlFinal } from './carril-registro.mjs'

// FB-10: lo nuevo del módulo se lee del espacio de nombres, para que su falta rompa solo C11 y C12.
const { ENTRADAS, revisarEntradas } = carril
// Estas pruebas son las de un repo sin `rutas.fuente` (el estado de la fábrica en la raíz), corran donde corran: en el
// repo de la fábrica la config sí la trae. Con la clave: estado-en-fuente.check.mjs.
const evaluarRegistro = (cambios, opciones = {}) => evaluarDelModulo(cambios, { carpeta: '', ...opciones })

const m = (ruta, agregadas = 1, borradas = 0) => ({ estado: 'M', ruta, agregadas, borradas })
const REG = '.fabrica/aprendizajes/registro.json'
// Los números de regla y de decisión de abajo son datos del libro mayor del proyecto: el prefijo se arma por partes
// para que este archivo de la factory no cite el cerebro del proyecto (FB-04 · S1).
const RO = 'R' + 'O-'
const ADR = 'AD' + 'R-'
const libro = (extra = {}) => ({
  version: 1, tareas_procesadas: [27, 37], sesiones_procesadas: ['2026-10-31-fase1'],
  firmas: {
    'entorno/git-fuera-del-path': { critica: false, alcance: 'factory', ro: `${RO}131`, fugas: 2, ocurrencias: [{ issue: 27, fuga: true }, { issue: 37, fuga: true }] },
    'secretos/no-imprimir': { critica: true, fugas: 0, ocurrencias: [{ issue: 27, fuga: false }] },
  },
  lapidas: { [`${RO}39`]: { fundida_en: `${RO}19` } },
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
    [(l) => { l.firmas['entorno/git-fuera-del-path'].ro = `${RO}07` }, /cambia la regla/],
    [(l) => { delete l.firmas['entorno/git-fuera-del-path'].ro }, /cambia la regla/],
    [(l) => { l.firmas['entorno/git-fuera-del-path'].fugas = 1 }, /baja las fugas/],
    [(l) => { l.firmas['entorno/git-fuera-del-path'].ocurrencias.pop() }, /borra ocurrencias/],
    [(l) => { l.lapidas = {} }, new RegExp(`borra la lápida ${RO}39`)],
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
  for (const ruta of ['docs/brain/reglas/comandos.md', `docs/brain/decisiones/${ADR}016-dev-sin-autorizacion.md`,
    'docs/brain/INDICE.md', 'docs/brain/spec-mapa.md', 'docs/brain/pruebas/bateria-ciega.json',
    '.claude/agents/bibliotecario.md', 'CLAUDE.md', 'lib/fechas.ts', 'docs/_md/VProperty_Especificacion_Proyecto_v1_9_55.md',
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

const pedidoBuzon = (extra = {}) => ({
  firma: 'factory/ejemplo-buzon', alcance: 'plataforma:cartero', resumen: 'Resumen de ejemplo', sintoma: 'Síntoma de ejemplo',
  causa_raiz: 'Causa de ejemplo', prevencion: 'Prevención de ejemplo', evidencia: [{ ruta: 'scripts/fabrica/uno.mjs', linea: 3 }],
  tarea: 4242, version_fabrica: '1.0.0', ...extra,
})
const buzonTxt = (...ps) => JSON.stringify({ version: 1, pedidos: ps })
const conBuzon = (despues, antes = buzonTxt(pedidoBuzon())) => ({ textos: () => ({ antes, despues }) })
const a = (ruta) => ({ estado: 'A', ruta, agregadas: 20, borradas: 0 })

test('FB-08 · C8 · el carril registro acepta un buzón nuevo', () => {
  const r = evaluarRegistro([m('docs/aprendizajes.md'), a(BUZON)], conBuzon(buzonTxt(pedidoBuzon()), null))
  assert.equal(r.ok, true, JSON.stringify(r.motivos))
})

test('FB-08 · C9 · el buzón entra solo si solo agrega', () => {
  const A = pedidoBuzon()
  const sinPrevencion = pedidoBuzon({ firma: 'factory/otro-buzon' })
  delete sinPrevencion.prevencion
  const ok = evaluarRegistro([m(BUZON)], conBuzon(buzonTxt(A, pedidoBuzon({ firma: 'factory/otro-buzon' }))))
  assert.equal(ok.ok, true, JSON.stringify(ok.motivos))
  const malos = [
    evaluarRegistro([m(BUZON)], conBuzon(buzonTxt({ ...A, resumen: 'Otro resumen' }))),
    evaluarRegistro([m(BUZON)], conBuzon(buzonTxt(A, sinPrevencion))),
    evaluarRegistro([m(BUZON)]),
    evaluarRegistro([{ estado: 'D', ruta: BUZON }]),
  ]
  for (const r of malos) {
    assert.equal(r.ok, false, JSON.stringify(r))
    assert.ok(r.motivos.some((x) => x.archivo === BUZON), JSON.stringify(r.motivos))
  }
})

test('FB-08 · C10 · un archivo de la fábrica apaga el carril aunque venga con el buzón', () => {
  const r = evaluarRegistro([a(BUZON), m('scripts/fabrica/uno.mjs')], conBuzon(buzonTxt(pedidoBuzon()), null))
  assert.equal(r.ok, false)
  assert.ok(r.motivos.some((x) => x.archivo === 'scripts/fabrica/uno.mjs'), JSON.stringify(r.motivos))
})

test('FB-09 · C11 · el carril registro rechaza un buzón con incidentes', () => {
  const token = 'gh' + 'p_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8'
  const antes = buzonTxt(pedidoBuzon())
  const sucio = buzonTxt(pedidoBuzon(), pedidoBuzon({ firma: 'factory/ejemplo-dos', sintoma: `falló con ${token}` }))
  const r = evaluarRegistro([m(BUZON)], conBuzon(sucio, antes))
  assert.equal(r.ok, false)
  const mot = r.motivos.find((x) => x.archivo === BUZON && x.regla.includes('incidente'))
  assert.ok(mot, JSON.stringify(r.motivos))
  assert.ok(mot.regla.includes('token de GitHub') && mot.regla.includes('factory/ejemplo-dos'), mot.regla)
  assert.ok(!JSON.stringify(r).includes(token))
  // gemelo: el mismo cambio con un pedido limpio no trae motivo de incidente
  const limpio = buzonTxt(pedidoBuzon(), pedidoBuzon({ firma: 'factory/ejemplo-dos' }))
  const r2 = evaluarRegistro([m(BUZON)], conBuzon(limpio, antes))
  assert.ok(!r2.motivos.some((x) => x.regla.includes('incidente')), JSON.stringify(r2.motivos))
})

test('CLI: base o head con caracteres raros se rechazan', () => {
  assert.throws(() => principal(['origin/dev', 'HEAD;rm']), /no válidos/)
  assert.throws(() => principal(['--x']), /uso/)
})

test('FB-09 · C12 · los motivos del carril no repiten una firma ni una clave con forma de token', () => {
  const token = 'gh' + 'p_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8'
  const antes = buzonTxt(pedidoBuzon())
  const casos = [
    buzonTxt(pedidoBuzon(), pedidoBuzon({ firma: token })),
    buzonTxt(pedidoBuzon(), pedidoBuzon({ firma: 'factory/ejemplo-dos', [token]: 'x' })),
    buzonTxt(pedidoBuzon(), pedidoBuzon({ firma: 'factory/ejemplo-dos', evidencia: [{ ruta: 'scripts/fabrica/uno.mjs', linea: 3, [token]: 'x' }] })),
  ]
  for (const despues of casos) {
    const r = evaluarRegistro([m(BUZON)], conBuzon(despues, antes))
    assert.equal(r.ok, false)
    assert.ok(r.motivos.some((x) => x.archivo === BUZON), JSON.stringify(r.motivos))
    assert.ok(!JSON.stringify(r).includes(token), 'un motivo repite el token')
  }
  // un antes con firma sucia que cambió también se rechaza sin repetirla
  const r2 = evaluarRegistro([m(BUZON)], conBuzon(buzonTxt(pedidoBuzon()), buzonTxt(pedidoBuzon({ firma: token }))))
  assert.equal(r2.ok, false)
  assert.ok(!JSON.stringify(r2).includes(token))
})

// ── FB-10 · las entradas recogidas de otros proyectos ────────────────────────────────────────────
const ENTRADA = '.fabrica/aprendizajes/entradas/demo.json'
const pedidoRec = (extra = {}) => ({ ...pedidoBuzon({ alcance: 'factory' }), recogido: '2026-11-01', ...extra })
const entradaTxt = (repo, ...ps) => JSON.stringify({ repo, pedidos: ps })
const conEntrada = (despues, antes = null) => ({ textos: () => ({ antes, despues }) })

test('C11 · el carril registro acepta las entradas que solo agregan', () => {
  const uno = pedidoRec()
  const r = evaluarRegistro([a(ENTRADA)], conEntrada(entradaTxt('acme/demo', uno)))
  assert.equal(r.ok, true, JSON.stringify(r.motivos))
  assert.deepEqual(r.motivos, [])
  const antes = entradaTxt('acme/demo', uno)
  const dos = pedidoRec({ firma: 'factory/otro-buzon', recogido: '2026-11-23' })
  const r2 = evaluarRegistro([m(ENTRADA)], conEntrada(entradaTxt('acme/demo', uno, dos), antes))
  assert.equal(r2.ok, true, JSON.stringify(r2.motivos))
  assert.deepEqual(r2.motivos, [])
  assert.deepEqual(revisarEntradas(null, entradaTxt('acme/demo', uno)), [])
  assert.deepEqual(revisarEntradas(antes, entradaTxt('acme/demo', uno, dos)), [])
  assert.ok(ENTRADAS.test(ENTRADA))
})

test('C12 · el carril registro rechaza lo que cambia o borra una entrada', () => {
  const uno = pedidoRec()
  const dos = pedidoRec({ firma: 'factory/otro-buzon' })
  const antes = entradaTxt('acme/demo', uno, dos)
  // gemelo de presencia: la misma entrada, bien formada, sí entra
  assert.equal(evaluarRegistro([a(ENTRADA)], conEntrada(entradaTxt('acme/demo', uno))).ok, true)
  const rutaDos = '.fabrica/aprendizajes/entradas/a..b.json'
  const cambios = [
    ['cambia el resumen de uno ya recogido', [m(ENTRADA)], conEntrada(entradaTxt('acme/demo', { ...uno, resumen: 'Otro resumen' }, dos), antes), ENTRADA],
    ['quita un pedido', [m(ENTRADA)], conEntrada(entradaTxt('acme/demo', uno), antes), ENTRADA],
    ['cambia el repo', [m(ENTRADA)], conEntrada(entradaTxt('acme/otro', uno, dos), antes), ENTRADA],
    ['borra el archivo', [{ estado: 'D', ruta: ENTRADA }], conEntrada(null, antes), ENTRADA],
    ['crea uno que no es JSON', [a(ENTRADA)], conEntrada('esto no es json'), ENTRADA],
    ['crea uno sin la lista de pedidos', [a(ENTRADA)], conEntrada(JSON.stringify({ repo: 'acme/demo' })), ENTRADA],
    ['crea un hermano con ..', [a(rutaDos)], conEntrada(entradaTxt('acme/demo', uno)), rutaDos],
    ['crea uno en una subcarpeta', [a('.fabrica/aprendizajes/entradas/sub/demo.json')], conEntrada(entradaTxt('acme/demo', uno)), '.fabrica/aprendizajes/entradas/sub/demo.json'],
    ['crea uno que no es .json', [a('.fabrica/aprendizajes/entradas/demo.txt')], conEntrada(entradaTxt('acme/demo', uno)), '.fabrica/aprendizajes/entradas/demo.txt'],
    ['crea un archivo junto al libro mayor', [a('.fabrica/aprendizajes/otro.json')], conEntrada(entradaTxt('acme/demo', uno)), '.fabrica/aprendizajes/otro.json'],
  ]
  for (const [que, lista, opciones, archivo] of cambios) {
    const r = evaluarRegistro(lista, opciones)
    assert.equal(r.ok, false, que)
    assert.ok(r.motivos.some((x) => x.archivo === archivo), `${que}: ${JSON.stringify(r.motivos)}`)
  }
  assert.ok(revisarEntradas(antes, entradaTxt('acme/demo', uno)).length > 0)
  assert.ok(revisarEntradas(null, 'no json').length > 0)
  // sin poder leer los textos, falla cerrado
  assert.equal(evaluarRegistro([a(ENTRADA)]).ok, false)
})
