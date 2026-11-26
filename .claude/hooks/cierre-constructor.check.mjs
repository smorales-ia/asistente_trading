// Pruebas de cierre-constructor.mjs (AM9): node --test (pnpm test:hooks). Sin dependencias ni git real:
// git se reemplaza por un doble que registra las llamadas.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpLimpio } from '../../scripts/fabrica/tmp-limpio.mjs'
import { cambiosDeGit, cerrar, clasificar, esConstructor, estadoInforme, tareasEnConstruccion } from './cierre-constructor.mjs'
import { llaveDe } from './candado.mjs'
import { HOY, LLAVE, RAMA_DE_PRUEBA, repoDePrueba, sinGit, tareaDeTanda } from './llave-pruebas.mjs'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SIN_LISTA = { todos: false, rutas: [], motivo: null }

/** Repo falso con tareas: { id: { etapa, espera?, informe?, pruebas? } }. */
function armar(tareas) {
  const raiz = tmpLimpio('cierre-c-')
  for (const [id, t] of Object.entries(tareas)) {
    const d = join(raiz, '.fabrica', 'tareas', id)
    mkdirSync(d, { recursive: true })
    writeFileSync(join(d, 'estado.json'), JSON.stringify({ id, etapa: t.etapa, espera: t.espera ?? null }))
    if (t.informe !== undefined) writeFileSync(join(d, '03-construccion.md'), t.informe)
    if (t.pruebas !== undefined) writeFileSync(join(d, '02-pruebas.md'), t.pruebas)
  }
  return raiz
}

/** Doble de git: `status` devuelve `porcelana`; registra el resto. */
function gitFalso(porcelana, { checkoutOk = true, statusOk = true } = {}) {
  const llamadas = []
  const git = (_raiz, args) => {
    llamadas.push(args)
    if (args[0] === 'status') return { ok: statusOk, salida: porcelana }
    if (args[0] === 'checkout') return { ok: checkoutOk, salida: '' }
    return { ok: false, salida: '' }
  }
  return { git, llamadas }
}

const z = (...entradas) => entradas.join('\0') + '\0'
const ENTRADA = { hook_event_name: 'SubagentStop', agent_type: 'constructor', stop_hook_active: false }
const LISTA = '# Construcción\nEstado: LISTA\n'

test('solo actúa con el constructor (también con prefijo de plugin)', () => {
  assert.equal(esConstructor({ agent_type: 'constructor' }), true)
  assert.equal(esConstructor({ agent_type: 'x:constructor' }), true)
  assert.equal(esConstructor({ agent_type: 'revisor-codigo' }), false)
  assert.equal(cerrar({ ...ENTRADA, agent_type: 'aprobador' }, { raiz: armar({ 9: { etapa: 'construccion' } }), git: gitFalso('').git }), null)
})

test('tareas en construcción: ignora otras etapas, las en espera y los estados rotos', () => {
  const raiz = armar({ 1: { etapa: 'construccion' }, 2: { etapa: 'gate' }, 3: { etapa: 'construccion', espera: { motivo: 'x' } } })
  mkdirSync(join(raiz, '.fabrica', 'tareas', '4'))
  writeFileSync(join(raiz, '.fabrica', 'tareas', '4', 'estado.json'), '{ roto')
  assert.deepEqual(tareasEnConstruccion(raiz), ['1'])
  assert.deepEqual(tareasEnConstruccion(tmpLimpio('vacio-')), [])
})

test('estado del informe', () => {
  assert.equal(estadoInforme(null), 'falta')
  assert.equal(estadoInforme('Estado: EN CURSO\n'), 'en-curso')
  assert.equal(estadoInforme('# C\nEstado: LISTA\n'), 'lista')
  assert.equal(estadoInforme('BLOQUEADO: falta un dato de producto\n'), 'bloqueado')
  assert.equal(estadoInforme('# sin línea de estado'), 'en-curso')
})

test('git status -z: modificados, nuevos y renombres (la ruta vieja cuenta como borrada)', () => {
  assert.deepEqual(cambiosDeGit(z(' M lib/a.ts', '?? .claude/x.mjs', 'R  lib/b.ts', 'lib/viejo.test.ts')), [
    { xy: ' M', ruta: 'lib/a.ts' }, { xy: '??', ruta: '.claude/x.mjs' }, { xy: 'R ', ruta: 'lib/b.ts' }, { xy: ' D', ruta: 'lib/viejo.test.ts' },
  ])
  assert.deepEqual(cambiosDeGit(''), [])
})

test('clasificar: restaura lo versionado bajo candado; nuevo o en .fabrica solo se informa; lo libre no se toca', () => {
  const info = { todos: false, rutas: ['lib/formato.test.ts'], motivo: null }
  const r = clasificar([
    { xy: ' M', ruta: 'lib/formato.ts' }, // código: libre
    { xy: ' M', ruta: 'lib/formato.test.ts' }, // test de la etapa 2
    { xy: ' D', ruta: '.github/workflows/gate.yml' },
    { xy: '??', ruta: '.claude/hooks/nuevo.mjs' },
    { xy: 'A ', ruta: 'docs/_md/otra.md' },
    { xy: ' M', ruta: '.fabrica/tareas/9/estado.json' },
    { xy: ' M', ruta: '.fabrica/tareas/9/03-construccion.md' }, // suyo
    { xy: '??', ruta: 'lib/extra.test.ts' }, // test propio nuevo: libre
  ], info)
  assert.deepEqual(r.restaurar, ['lib/formato.test.ts', '.github/workflows/gate.yml'])
  assert.deepEqual(r.sueltos, ['.claude/hooks/nuevo.mjs', 'docs/_md/otra.md', '.fabrica/tareas/9/estado.json'])
  assert.deepEqual(clasificar([{ xy: ' M', ruta: 'lib/x.test.ts' }], SIN_LISTA).restaurar, [])
})

test('ADR-107 · clasificar con llave: lo que la llave abre no se restaura; el núcleo y los tests de la etapa 2, sí', () => {
  const cambios = [
    { xy: ' M', ruta: 'scripts/fabrica/x.mjs' }, // la llave lo abre
    { xy: ' M', ruta: 'docs/brain/reglas/comandos.md' }, // la llave lo abre
    { xy: '??', ruta: 'scripts/fabrica/nuevo.mjs' }, // nuevo donde la llave abre: ni se informa
    { xy: ' M', ruta: 'scripts/fabrica/del-probador.check.mjs' }, // test de la etapa 2: cerrado igual
    { xy: ' M', ruta: '.claude/hooks/candado.mjs' }, // núcleo: nunca se abre
    { xy: ' M', ruta: 'scripts/fabrica/llave.mjs' }, // núcleo
  ]
  const info = { todos: false, rutas: ['scripts/fabrica/del-probador.check.mjs'], motivo: null }
  const con = clasificar(cambios, { ...info, llave: (permiso) => permiso === 'rutas-fabrica' })
  assert.deepEqual(con.restaurar, ['scripts/fabrica/del-probador.check.mjs', '.claude/hooks/candado.mjs', 'scripts/fabrica/llave.mjs'])
  assert.deepEqual(con.sueltos, [])
  // Sin llave, o con una llave que no da «rutas-fabrica», todo como antes.
  for (const llave of [undefined, null, () => false, (permiso) => permiso === 'pruebas-fabrica']) {
    const sin = clasificar(cambios, { ...info, llave })
    assert.deepEqual(sin.restaurar, ['scripts/fabrica/x.mjs', 'docs/brain/reglas/comandos.md', 'scripts/fabrica/del-probador.check.mjs', '.claude/hooks/candado.mjs', 'scripts/fabrica/llave.mjs'])
    assert.deepEqual(sin.sueltos, ['scripts/fabrica/nuevo.mjs'])
  }
})

test('ADR-107 · cerrar con git real en la rama de una tanda: con llave conserva el trabajo; sin llave lo restaura', { skip: sinGit }, () => {
  const versionados = {
    ...tareaDeTanda(900, RAMA_DE_PRUEBA, 'A'),
    '.fabrica/tareas/900/02-pruebas.md': '# Pruebas en rojo\n- scripts/fabrica/del-probador.check.mjs\n',
    'scripts/fabrica/x.mjs': 'antes', 'scripts/fabrica/del-probador.check.mjs': 'antes', '.claude/hooks/candado.mjs': 'antes',
  }
  const cambiados = { 'scripts/fabrica/x.mjs': 'despues', 'scripts/fabrica/del-probador.check.mjs': 'despues', '.claude/hooks/candado.mjs': 'despues' }
  const armarTanda = () => repoDePrueba({ remoto: versionados, arbol: { ...cambiados, '.fabrica/tareas/900/03-construccion.md': LISTA }, prefijo: 'cierre-llave-' })
  const contenido = (dir, rel) => readFileSync(join(dir, rel), 'utf8')

  const con = armarTanda()
  const s = cerrar(ENTRADA, { raiz: con.dir, llave: llaveDe(con.dir, { hoy: HOY }) })
  assert.equal(contenido(con.dir, 'scripts/fabrica/x.mjs'), 'despues', 'lo que la llave abre queda como lo dejó el constructor')
  assert.equal(contenido(con.dir, 'scripts/fabrica/del-probador.check.mjs'), 'antes', 'el test de la etapa 2 vuelve al último commit')
  assert.equal(contenido(con.dir, '.claude/hooks/candado.mjs'), 'antes', 'el núcleo vuelve al último commit')
  assert.equal(s.decision, 'block')
  assert.doesNotMatch(s.reason, /scripts\/fabrica\/x\.mjs/)

  // Sin llave (la que hay en el remoto no se consulta, o venció), el cierre restaura como siempre.
  for (const opciones of [{ llave: null }, {}, { llave: 'vencida' }]) {
    const sin = armarTanda()
    const llave = opciones.llave === 'vencida' ? llaveDe(sin.dir, { hoy: '2026-07-01' }) : opciones.llave
    cerrar(ENTRADA, { raiz: sin.dir, ...(opciones.llave === undefined ? {} : { llave }) })
    assert.equal(contenido(sin.dir, 'scripts/fabrica/x.mjs'), 'antes')
  }
  assert.ok(LLAVE.abre.includes('rutas-fabrica'))
})

test('candado sano e informe LISTA: deja terminar en silencio y no corre checkout', () => {
  const raiz = armar({ 9: { etapa: 'construccion', informe: LISTA, pruebas: '- lib/formato.test.ts' } })
  const { git, llamadas } = gitFalso(z(' M lib/formato.ts', ' M .fabrica/tareas/9/03-construccion.md'))
  assert.equal(cerrar(ENTRADA, { raiz, git }), null)
  assert.ok(!llamadas.some((a) => a[0] === 'checkout'))
})

test('test de la etapa 2 cambiado: lo restaura desde HEAD y bloquea una vez con el motivo', () => {
  const raiz = armar({ 9: { etapa: 'construccion', informe: LISTA, pruebas: 'Candado:\n- lib/formato.test.ts' } })
  const { git, llamadas } = gitFalso(z(' M lib/formato.test.ts', ' M lib/formato.ts'))
  const s = cerrar(ENTRADA, { raiz, git })
  assert.deepEqual(llamadas.find((a) => a[0] === 'checkout'), ['checkout', 'HEAD', '--', 'lib/formato.test.ts'])
  assert.equal(s.decision, 'block')
  assert.match(s.reason, /Restauré .*lib\/formato\.test\.ts/)
})

test('con stop_hook_active restaura igual pero ya no bloquea (sin bucles)', () => {
  const raiz = armar({ 9: { etapa: 'construccion', informe: 'Estado: EN CURSO', pruebas: '- lib/formato.test.ts' } })
  const { git, llamadas } = gitFalso(z(' M lib/formato.test.ts'))
  assert.equal(cerrar({ ...ENTRADA, stop_hook_active: true }, { raiz, git }), null)
  assert.ok(llamadas.some((a) => a[0] === 'checkout'))
})

test('checkout fallido: lo dice y deja la restauración al director', () => {
  const raiz = armar({ 9: { etapa: 'construccion', informe: LISTA, pruebas: '- lib/formato.test.ts' } })
  const s = cerrar(ENTRADA, { raiz, git: gitFalso(z(' M .claude/settings.json'), { checkoutOk: false }).git })
  assert.match(s.reason, /no pude restaurarlos: \.claude\/settings\.json/)
})

test('informe EN CURSO o faltante: pide terminarlo, aunque git no esté', () => {
  const enCurso = armar({ 9: { etapa: 'construccion', informe: 'Estado: EN CURSO\n', pruebas: '- lib/a.test.ts' } })
  const s = cerrar(ENTRADA, { raiz: enCurso, git: gitFalso('', { statusOk: false }).git })
  assert.match(s.reason, /03-construccion\.md sigue «EN CURSO»/)
  const falta = armar({ 9: { etapa: 'construccion', pruebas: '- lib/a.test.ts' } })
  assert.match(cerrar(ENTRADA, { raiz: falta, git: gitFalso('').git }).reason, /Falta \.fabrica\/tareas\/9\/03-construccion\.md/)
  const bloqueado = armar({ 9: { etapa: 'construccion', informe: 'BLOQUEADO: dato de producto', pruebas: '- lib/a.test.ts' } })
  assert.equal(cerrar(ENTRADA, { raiz: bloqueado, git: gitFalso('').git }), null)
})

test('sin tareas en construcción no mira git', () => {
  const raiz = armar({ 9: { etapa: 'gate', informe: 'Estado: EN CURSO' } })
  const { git, llamadas } = gitFalso(z(' M .claude/settings.json'))
  assert.equal(cerrar(ENTRADA, { raiz, git }), null)
  assert.equal(llamadas.length, 0)
})

test('settings.json: SubagentStop con matcher constructor, sin bloquear si el hook falla', () => {
  const settings = JSON.parse(readFileSync(join(RAIZ, '.claude', 'settings.json'), 'utf8'))
  const g = settings.hooks.SubagentStop.find((x) => x.hooks.some((h) => h.command.includes('cierre-constructor.mjs')))
  assert.equal(g.matcher, 'constructor')
  assert.equal(g.hooks[0].onFailure, undefined)
})
