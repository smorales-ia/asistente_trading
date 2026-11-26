// Pruebas del núcleo de la llave de tanda (.claude/hooks/llave.mjs · ADR-107). Runner de Node, sin dependencias.
// Corre en test:hooks. Las que usan git de verdad arman un repo en una carpeta temporal y se saltan si no hay git.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'

import { POR_DEFECTO } from '../../scripts/fabrica/config.mjs'
import { AUTOR, HOY, INTEGRACION, LLAVE, RAMA_DE_PRUEBA, issueMd, repoDePrueba, sinGit, tareaDeTanda } from './llave-pruebas.mjs'
import {
  ARCHIVO_LLAVE, NUCLEO, RUTAS_ABIERTAS, erroresDeLlave, esNucleo, huella, huellasDe, juzgarTexto, leerLlaveRemota,
  letraDeTanda, lineaDeLlave, llaveDeIssueMd, permisoDeRama, rutaAbierta, tandaDeLaRama, vencida,
} from './llave.mjs'

const blobLlave = `cat-file blob refs/remotes/origin/${INTEGRACION}:${ARCHIVO_LLAVE}`
const blobConfig = (rama) => `cat-file blob refs/remotes/origin/${rama}:factory.config.json`

/** Un git de mentira: responde según una tabla { 'arg1 arg2': salida } y anota las llamadas. */
function gitFalso(tabla) {
  const llamadas = []
  const git = (args) => {
    const k = args.join(' ')
    llamadas.push(k)
    if (tabla[k] === undefined) throw new Error(`sin respuesta para ${k}`)
    return tabla[k]
  }
  return { git, llamadas }
}
const conConfig = (extra = {}) => ({ [blobConfig('HEAD')]: JSON.stringify(POR_DEFECTO), [blobConfig(INTEGRACION)]: JSON.stringify(POR_DEFECTO), ...extra })

test('forma: una llave completa es válida; sin valores por defecto ni claves de más', () => {
  assert.deepEqual(erroresDeLlave(LLAVE), [])
  assert.deepEqual(erroresDeLlave({ ...LLAVE, _nota: 'las notas se ignoran' }), [])
  const con = (cambio) => erroresDeLlave({ ...LLAVE, ...cambio }).join(' | ')
  assert.match(con({ extra: 1 }), /extra: clave desconocida/)
  assert.match(con({ id: 'Con Mayúsculas' }), /id:/)
  assert.match(con({ autorizo: '  ' }), /autorizo/)
  assert.match(con({ vence: '19-12-2026' }), /vence/)
  assert.match(con({ vence: '2026-13-45' }), /vence/)
  assert.match(con({ requisitos: '../fuera.md' }), /requisitos/)
  assert.match(con({ requisitos: 'docs/x.txt' }), /requisitos/)
  assert.match(con({ tandas: [] }), /tandas/)
  assert.match(con({ tandas: ['sin letra'] }), /letra/)
  assert.match(con({ tandas: ['A · uno', 'A · otro'] }), /repetida/)
  assert.match(con({ abre: [] }), /abre/)
  assert.match(con({ abre: ['rutas-fabrica', 'todo'] }), /«todo» no es un permiso conocido/)
  assert.deepEqual(erroresDeLlave(null), ['la raíz debe ser un objeto'])
  assert.deepEqual(erroresDeLlave([]), ['la raíz debe ser un objeto'])
  assert.equal(letraDeTanda('B · aprendizaje que vuelve'), 'B')
  assert.equal(letraDeTanda('aprendizaje'), null)
})

test('vence: vale hasta el día de la fecha inclusive; después está vencida y no abre nada', () => {
  const texto = JSON.stringify(LLAVE)
  assert.equal(juzgarTexto(texto, { hoy: '2026-06-30' }).estado, 'vigente')
  const v = juzgarTexto(texto, { hoy: '2026-07-01' })
  assert.equal(v.estado, 'vencida')
  assert.match(v.motivo, /venció el 2026-06-30/)
  assert.equal(vencida(v.llave, '2026-07-01'), true)
  assert.equal(juzgarTexto('{ roto', { hoy: HOY }).estado, 'invalida')
  assert.equal(juzgarTexto(JSON.stringify({ ...LLAVE, abre: ['nada'] }), { hoy: HOY }).estado, 'invalida')
  assert.equal(juzgarTexto(`\uFEFF${texto}`, { hoy: HOY }).estado, 'vigente')
})

test('rutas: la llave abre lo de la factory, nunca el núcleo, las skills de proyecto ni un CLAUDE.md', () => {
  for (const r of ['scripts/fabrica/x.mjs', 'scripts/fabrica/x.check.mjs', 'scripts/brain/verificar-brain.mjs', '.claude/agents/constructor.md',
    '.claude/skills/fabrica/SKILL.md', '.fabrica/plantillas/01-spec.md', '.fabrica/brain/reglas.md', '.fabrica/brain/decisiones/DF-039-x.md',
    '.fabrica/aprendizajes.schema.json', '.fabrica/README.md', '.fabrica/manifiesto.json', '.fabrica/desvios.json', '.fabrica/proyectos.json', 'plataformas/datos/ficha.json',
    '.github/workflows/fabrica-recoger.yml', '.github/workflows/recolector.yml', '.github/actions/actualizar/action.yml',
    'docs/brain/reglas/comandos.md', 'docs/brain/decisiones/ADR-039-manifiesto-y-guardia-con-config-remota.md'])
    assert.equal(rutaAbierta(r), true, r)
  // El núcleo, con y sin mayúsculas o barras de Windows.
  for (const r of ['.claude/hooks/candado.mjs', '.claude/hooks/llave.mjs', '.claude/hooks/CLAUDE.md', '.CLAUDE/Hooks/guardia-comandos.mjs',
    '.claude\\hooks\\candado.mjs', '.claude/settings.json', '.claude/settings.local.json', ARCHIVO_LLAVE,
    '.github/workflows/gate.yml', '.github/workflows/auto-merge.yml', 'scripts/fabrica/llave.mjs', 'scripts/fabrica/llave.check.mjs']) {
    assert.equal(esNucleo(r), true, r)
    assert.equal(rutaAbierta(r), false, r)
  }
  // Lo que el plan deja cerrado siempre o no nombra.
  for (const r of ['factory.config.json', 'docs/_md/Especificacion_v1.md', 'app/page.tsx', 'lib/x.ts', 'package.json',
    '.fabrica/aprendizajes/registro.json', '.fabrica/tareas/12/estado.json', '.fabrica/tareas/12/issue.md', '.fabrica/VERSION',
    '.fabrica/otro.json', '.fabrica/sub/desvios.json', '.fabrica/desvios.json.bak', '.fabrica/aprendizajes/para-la-fabrica.json',
    '.claude/skills/reglas-proyecto/SKILL.md', '.claude/skills/stack-app/SKILL.md', '.claude/skills/fabrica/CLAUDE.md',
    'scripts/fabrica/CLAUDE.md', '.github/workflows/adaptadores.yml', '.github/workflows/capturas.yml', '.github/gitleaks.toml',
    'docs/brain/INDICE.md', 'docs/brain/operacion.md', '.mcp.json', '../fuera/scripts/fabrica/x.mjs', 'scripts/fabrica/../../.claude/hooks/candado.mjs',
    '/abs/scripts/fabrica/x.mjs', 'C:/abs/scripts/fabrica/x.mjs', ''])
    assert.equal(rutaAbierta(r), false, r)
  assert.ok(NUCLEO.includes('.claude/hooks/**') && RUTAS_ABIERTAS.includes('scripts/fabrica/**'))
})

test('leerLlaveRemota: solo refs completas del remoto, en dos saltos; nunca lanza', () => {
  const { git, llamadas } = gitFalso(conConfig({ [blobLlave]: JSON.stringify(LLAVE) }))
  const r = leerLlaveRemota(git, { hoy: HOY })
  assert.equal(r.estado, 'vigente')
  assert.equal(r.llave.id, LLAVE.id)
  assert.equal(r.integracion, INTEGRACION)
  assert.deepEqual(r.llave.tandas.map((t) => t.letra), ['A', 'B', 'C'])
  assert.deepEqual(llamadas, [blobConfig('HEAD'), blobConfig(INTEGRACION), blobLlave], 'ninguna lectura del árbol de trabajo')
  assert.ok(Object.isFrozen(r.llave) && Object.isFrozen(r.llave.abre))

  assert.equal(leerLlaveRemota(gitFalso(conConfig()).git, { hoy: HOY }).estado, 'sin-llave')
  assert.equal(leerLlaveRemota(gitFalso({}).git, { hoy: HOY }).estado, 'sin-llave', 'sin config del remoto no hay llave')
  assert.equal(leerLlaveRemota(gitFalso(conConfig({ [blobLlave]: '{ roto' })).git, { hoy: HOY }).estado, 'invalida')
  assert.equal(leerLlaveRemota(gitFalso(conConfig({ [blobLlave]: JSON.stringify(LLAVE) })).git, { hoy: '2027-01-01' }).estado, 'vencida')
  // Con la rama dada (workflows): un solo salto, y un nombre raro no se usa.
  const directo = gitFalso({ [blobLlave]: JSON.stringify(LLAVE) })
  assert.equal(leerLlaveRemota(directo.git, { integracion: INTEGRACION, hoy: HOY }).estado, 'vigente')
  assert.deepEqual(directo.llamadas, [blobLlave])
  assert.equal(leerLlaveRemota(directo.git, { integracion: 'x; rm -rf', hoy: HOY }).estado, 'sin-llave')
})

test('huella y línea de la llave: la cabecera de issue.md manda, el cuerpo no cuenta', () => {
  assert.equal(huella('abc-123', 'B'), '<!-- llave:abc-123:B -->')
  assert.deepEqual(huellasDe(`texto\n${huella(LLAVE.id, 'A')}\n`), [{ id: LLAVE.id, letra: 'A' }])
  assert.deepEqual(huellasDe('<!-- llave: -->  <!-- huella: pedido:x -->'), [])
  const cabecera = ['# Issue #900 · Tanda: prueba', '', '- **Etiquetas:** x', lineaDeLlave(LLAVE.id, 'B'), '- **Recibido:** hoy', '']
  const md = (lineas, cuerpo = 'cuerpo') => [...lineas, '## Cuerpo (literal)', '', '```text', cuerpo, '```', ''].join('\n')
  assert.deepEqual(llaveDeIssueMd(md(cabecera)), { id: LLAVE.id, letra: 'B' })
  assert.deepEqual(llaveDeIssueMd(md(cabecera).replace(/\n/g, '\r\n')), { id: LLAVE.id, letra: 'B' })
  // Quien escribe el issue controla el cuerpo y el título, no la cabecera.
  const sinLinea = cabecera.filter((l) => !l.includes('Llave de tanda'))
  assert.equal(llaveDeIssueMd(md(sinLinea, lineaDeLlave(LLAVE.id, 'B'))), null, 'la línea dentro del cuerpo no vale')
  assert.equal(llaveDeIssueMd(md([`# Issue #900 · ${lineaDeLlave(LLAVE.id, 'B')}`, ''])), null, 'ni dentro del título')
  assert.equal(llaveDeIssueMd(md([...cabecera, lineaDeLlave(LLAVE.id, 'C')])), null, 'dos líneas = ninguna')
  assert.equal(llaveDeIssueMd(cabecera.join('\n')), null, 'sin «## Cuerpo» no es un issue.md de issue.mjs')
  assert.equal(llaveDeIssueMd(null), null)
})

// ── con git de verdad ───────────────────────────────────────────────────────
test('git real · una llave que solo está en el árbol de trabajo no existe', { skip: sinGit }, () => {
  const rama = RAMA_DE_PRUEBA
  const { dir, git } = repoDePrueba({ llaveRemota: null, rama, arbol: { [ARCHIVO_LLAVE]: JSON.stringify(LLAVE), ...tareaDeTanda(900, rama, 'A') } })
  assert.equal(leerLlaveRemota(git, { hoy: HOY }).estado, 'sin-llave')
  const p = permisoDeRama({ raiz: dir, hoy: HOY })
  assert.equal(p.abierta, false)
  // Aunque la sesión la commitee en su rama: sigue sin estar en la rama de integración del remoto.
  git(['add', '-A'])
  git([...AUTOR, 'commit', '-q', '-m', 'llave en la rama de la tarea'])
  assert.equal(permisoDeRama({ raiz: dir, hoy: HOY }).abierta, false)
  // Y una etiqueta o una rama local con el nombre de la de integración tampoco la reemplaza.
  git(['tag', `origin/${INTEGRACION}`])
  assert.equal(permisoDeRama({ raiz: dir, hoy: HOY }).abierta, false)
})

test('git real · permisoDeRama: llave del remoto + rama de una tanda suya; todo lo demás, cerrado', { skip: sinGit }, () => {
  const rama = RAMA_DE_PRUEBA
  const { dir } = repoDePrueba({ rama, arbol: tareaDeTanda(900, rama, 'A') })
  const p = permisoDeRama({ raiz: dir, hoy: HOY })
  assert.equal(p.abierta, true, p.motivo)
  assert.deepEqual(p.tarea, { id: '900', letra: 'A' })
  assert.equal(permisoDeRama({ raiz: dir, hoy: '2026-07-01' }).abierta, false, 'vencida')

  const casos = [
    ['la tarea es de otra rama', tareaDeTanda(900, 'fabrica/901-otra', 'A')],
    ['la tarea no es una tanda', { ...tareaDeTanda(900, rama, 'A'), '.fabrica/tareas/900/estado.json': JSON.stringify({ id: '900', rama, etapa: 'construccion' }) }],
    ['el issue.md no trae la línea de la llave', { ...tareaDeTanda(900, rama, 'A'), '.fabrica/tareas/900/issue.md': issueMd(900, null) }],
    ['la línea es de otra llave', { ...tareaDeTanda(900, rama, 'A'), '.fabrica/tareas/900/issue.md': issueMd(900, 'A', 'otra-llave-999') }],
    ['la llave no tiene esa tanda', tareaDeTanda(900, rama, 'Z')],
    ['la tanda ya cerró', tareaDeTanda(900, rama, 'A', { etapa: 'cerrada' })],
    ['la tanda está bloqueada', tareaDeTanda(900, rama, 'A', { etapa: 'bloqueada' })],
    ['sin carpeta de tareas', {}],
  ]
  for (const [caso, arbol] of casos) {
    const r = repoDePrueba({ rama, arbol })
    assert.equal(permisoDeRama({ raiz: r.dir, hoy: HOY }).abierta, false, caso)
  }
  assert.equal(permisoDeRama({ raiz: join(dir, 'no-existe'), hoy: HOY }).abierta, false)
  assert.equal(tandaDeLaRama(dir, null, LLAVE), null)
})

test('git real · llave inválida o vencida en el remoto: cerrado', { skip: sinGit }, () => {
  const rama = RAMA_DE_PRUEBA
  const rota = repoDePrueba({ llaveRemota: '{ "id": "x"', rama, arbol: tareaDeTanda(900, rama, 'A') })
  assert.equal(permisoDeRama({ raiz: rota.dir, hoy: HOY }).abierta, false)
  const sinPermiso = repoDePrueba({ llaveRemota: { ...LLAVE, abre: ['no-existe'] }, rama, arbol: tareaDeTanda(900, rama, 'A') })
  assert.equal(permisoDeRama({ raiz: sinPermiso.dir, hoy: HOY }).abierta, false)
})
