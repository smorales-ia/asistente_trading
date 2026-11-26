// Pruebas de scripts/fabrica/llave.mjs (llave de tanda · ADR-107). Runner de Node, sin dependencias; corre en
// test:hooks, o sea en el gate.
//
// La primera prueba es uno de los seguros de cierre de la llave: mira la llave que hay en ESTE árbol (el del PR o el
// de la rama) y falla si está vencida, es inválida o ya cerró todas sus tandas. Mientras siga ahí en ese estado, el
// gate de cualquier PR queda en rojo; el PR que la borra pasa, porque en su árbol ya no está.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { HOY, LLAVE, PREFIJO, RAMA_DE_PRUEBA, commitear, escribir, issueMd, repoDePrueba, sinGit, tareaDeTanda } from '../../.claude/hooks/llave-pruebas.mjs'
import { ARCHIVO_LLAVE, NUCLEO, SKILLS_DE_PROYECTO, huella, normalizarLlave } from '../../.claude/hooks/llave.mjs'
import { SKILLS_PROYECTO } from './config.mjs'
import {
  BOT_DE_ACTIONS, INTEGRACION_PASA, VEREDICTO_PASA, admiteIssue, cabeceraDeAgente, crearGit, estadoDeTandas, idsDeRequisitos, issueDeTanda, juzgar,
  permisoDeTarea, principal, requisitosDeLlave, resumenRemoto, revisarArbol, tareasDeLlave, textosDeIssues,
} from './llave.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const llave = normalizarLlave(LLAVE)

// ── el seguro del gate ──────────────────────────────────────────────────────
test('GATE · la llave de este árbol, si existe, está en regla: ni inválida, ni vencida, ni con todas sus tandas cerradas', () => {
  const r = revisarArbol(RAIZ)
  assert.deepEqual(r.problemas, [], `Hay que borrar ${ARCHIVO_LLAVE} con un PR (la llave ya no debe estar):\n- ${r.problemas.join('\n- ')}`)
})

test('la llave de este árbol, si existe: su documento trae los requisitos y el texto del issue de cada tanda', () => {
  const r = revisarArbol(RAIZ)
  if (!r.hay) return // ya se borró: nada que revisar
  const doc = readFileSync(join(RAIZ, r.llave.requisitos), 'utf8')
  const ids = idsDeRequisitos(doc)
  assert.ok(ids.size >= r.llave.tandas.length, 'el documento no trae requisitos en sus tablas')
  for (const t of r.llave.tandas) {
    const issue = issueDeTanda(r.llave, t.letra, doc)
    assert.ok(issue, `el documento no trae el texto del issue de la tanda ${t.letra}`)
    assert.match(issue.title, /^Tanda: /)
    assert.ok(issue.body.includes(huella(r.llave.id, t.letra)), 'el issue lleva la huella de la llave')
    // Cada requisito que el issue pide está en las tablas del documento (si no, la recepción lo rechazaría).
    const pedidos = (/^Requisitos:\s*(.+)$/m.exec(issue.body)?.[1] ?? '').split(/[,\s]+/).filter(Boolean)
    assert.ok(pedidos.length > 0, `el issue de la tanda ${t.letra} no dice sus requisitos`)
    for (const id of pedidos) assert.ok(ids.has(id), `${id} (tanda ${t.letra}) no está en las tablas de ${r.llave.requisitos}`)
  }
})

test('revisarArbol: sin llave está bien; vencida, inválida, sin documento o agotada es un problema', () => {
  const con = (archivos, hoy = HOY) => {
    const dir = tmpLimpio('llave-arbol-')
    for (const [rel, t] of Object.entries(archivos)) escribir(dir, rel, t)
    return revisarArbol(dir, { hoy })
  }
  const doc = { [LLAVE.requisitos]: '| **FB-01** | x |' }
  assert.deepEqual(con({}), { hay: false, llave: null, problemas: [] })
  const bien = con({ [ARCHIVO_LLAVE]: JSON.stringify(LLAVE), ...doc })
  assert.deepEqual(bien.problemas, [])
  assert.equal(bien.toca, 'A')
  assert.match(con({ [ARCHIVO_LLAVE]: JSON.stringify(LLAVE), ...doc }, '2026-07-01').problemas.join(), /venció el 2026-06-30.*bórrala/)
  assert.match(con({ [ARCHIVO_LLAVE]: '{ roto' }).problemas.join(), /ilegible/)
  assert.match(con({ [ARCHIVO_LLAVE]: JSON.stringify({ ...LLAVE, abre: ['todo'] }), ...doc }).problemas.join(), /inválida/)
  assert.match(con({ [ARCHIVO_LLAVE]: JSON.stringify(LLAVE) }).problemas.join(), /documento de requisitos de la llave no existe/)
  const cerrada = (n, letra) => tareaDeTanda(n, `${PREFIJO}/${n}-x`, letra, { etapa: 'cerrada' })
  const dos = con({ [ARCHIVO_LLAVE]: JSON.stringify(LLAVE), ...doc, ...cerrada(901, 'A'), ...cerrada(902, 'B') })
  assert.deepEqual(dos.problemas, [], 'falta la tercera: todavía en regla')
  assert.equal(dos.toca, 'C')
  const tres = con({ [ARCHIVO_LLAVE]: JSON.stringify(LLAVE), ...doc, ...cerrada(901, 'A'), ...cerrada(902, 'B'), ...cerrada(903, 'C') })
  assert.match(tres.problemas.join(), /las 3 tandas de la llave .* ya cerraron: bórrala/)
})

// ── forma y dependencias del núcleo ─────────────────────────────────────────
test('núcleo: lo que decide permisos no importa nada que la llave abra', () => {
  const importes = (rel) => [...readFileSync(join(RAIZ, rel), 'utf8').matchAll(/^\s*(?:import|export)\b[^'"\n]*from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1])
  for (const rel of ['.claude/hooks/llave.mjs', '.claude/hooks/candado.mjs', '.claude/hooks/guardia-comandos.mjs', '.claude/hooks/sin-humano.mjs'])
    for (const i of importes(rel)) assert.ok(/^node:/.test(i) || /^\.\/[\w-]+\.mjs$/.test(i), `${rel} importa «${i}»: solo node: y archivos de su carpeta`)
  for (const i of importes('scripts/fabrica/llave.mjs'))
    assert.ok(/^node:/.test(i) || /^\.\.\/\.\.\/\.claude\/hooks\/[\w-]+\.mjs$/.test(i), `scripts/fabrica/llave.mjs importa «${i}»: solo node: y el núcleo`)
  assert.deepEqual([...SKILLS_DE_PROYECTO], [...SKILLS_PROYECTO], 'las 4 skills de proyecto: la misma lista en el núcleo y en config.mjs')
  for (const r of NUCLEO.filter((x) => !x.includes('*') && !x.includes('.local.') && x !== ARCHIVO_LLAVE)) assert.ok(existsSync(join(RAIZ, r)), `falta ${r}`)
})

// ── tandas ──────────────────────────────────────────────────────────────────
test('estadoDeTandas: toca la primera que no entró; una tanda entra cuando su tarea está cerrada en la rama de integración', () => {
  const t0 = estadoDeTandas(llave, [])
  assert.equal(t0.toca, 'A')
  assert.equal(t0.agotada, false)
  assert.equal(estadoDeTandas(llave, [{ id: '901', letra: 'A', etapa: 'pr' }]).toca, 'A', 'con el PR abierto todavía no entró')
  const t1 = estadoDeTandas(llave, [{ id: '901', letra: 'A', etapa: 'cerrada' }])
  assert.equal(t1.toca, 'B')
  assert.deepEqual(t1.tandas.map((t) => [t.letra, t.tarea, t.entro]), [['A', '901', true], ['B', null, false], ['C', null, false]])
  assert.equal(estadoDeTandas(llave, [{ id: '902', letra: 'B', etapa: 'cerrada' }]).toca, 'A', 'una posterior cerrada no salta a la anterior')
  const fin = estadoDeTandas(llave, ['A', 'B', 'C'].map((letra, k) => ({ id: String(901 + k), letra, etapa: 'cerrada' })))
  assert.equal(fin.toca, null)
  assert.equal(fin.agotada, true)
})

test('admiteIssue: solo el issue que creó y etiquetó el workflow, con la huella de la tanda que toca de una llave vigente', () => {
  const bot = { login: BOT_DE_ACTIONS, type: 'Bot' }
  const resumen = { estado: 'vigente', llave, motivo: 'vigente', sabe: true, ...estadoDeTandas(llave, []) }
  const issue = (extra = {}) => ({ number: 900, title: 'Tanda: prueba A · primera', user: bot, body: `Requisitos: FB-01\n\n${huella(llave.id, 'A')}\n`, ...extra })
  const a = admiteIssue({ issue: issue(), etiqueto: bot, resumen })
  assert.deepEqual([a.ok, a.letra], [true, 'A'])
  assert.match(a.motivo, /la nombra la llave de tanda/)
  const no = (args, re) => { const r = admiteIssue({ issue: issue(), etiqueto: bot, resumen, ...args }); assert.equal(r.ok, false); assert.match(r.motivo, re) }
  no({ resumen: null }, /sin llave/)
  no({ resumen: { estado: 'sin-llave', llave: null, motivo: 'no hay .fabrica/llave.json' } }, /no hay/)
  no({ resumen: { ...resumen, estado: 'vencida', motivo: 'la llave venció' } }, /venció/)
  no({ resumen: { ...resumen, llave: { ...llave, abre: ['rutas-fabrica'] } } }, /no abre el arranque/)
  no({ etiqueto: { login: 'ana', type: 'User' } }, /la etiqueta no la puso el workflow/)
  no({ etiqueto: { login: 'otro[bot]', type: 'Bot' } }, /la etiqueta no la puso el workflow/)
  no({ issue: issue({ user: { login: 'ana', type: 'User' } }) }, /no lo creó el workflow/)
  no({ issue: issue({ title: 'Mejora suelta' }) }, /debe ser una tanda/)
  no({ issue: issue({ body: 'sin huella' }) }, /no trae la huella/)
  no({ issue: issue({ body: huella('otra-llave-999', 'A') }) }, /no trae la huella/)
  no({ issue: issue({ body: `${huella(llave.id, 'A')}\n${huella(llave.id, 'B')}` }) }, /no trae la huella/)
  no({ issue: issue({ body: huella(llave.id, 'Z') }) }, /no tiene la tanda Z/)
  no({ issue: issue({ body: huella(llave.id, 'B') }) }, /la tanda B no es la que toca \(toca la A\)/)
  no({ resumen: { ...resumen, sabe: false } }, /no pude leer qué tandas/)
  no({ resumen: { ...resumen, toca: null, agotada: true } }, /ya cerró todas sus tandas/)
})

test('idsDeRequisitos y textosDeIssues leen el documento de la tanda', () => {
  const doc = [
    '| ID | Requisito | Criterios |', '|---|---|---|', '| **FB-01** | uno | C1 |', '| FB-02 | dos | C1 |', '| INT-1 | Integración | x |', '| # | Candado |', '| 1 | algo |',
    '', '```json', '{ "id": "x" }', '```', '', '```', 'Tanda: prueba A · primera', 'Requisitos: FB-01', 'Notas: una', 'línea más', '```', '```', 'Tanda: prueba B · segunda',
    'Requisitos: FB-02', '```', '', '```text', 'Tanda: prueba C · tercera', 'Requisitos: FB-02', '```', '',
  ].join('\n')
  assert.deepEqual([...idsDeRequisitos(doc)], ['FB-01', 'FB-02', 'INT-1'])
  assert.deepEqual(textosDeIssues(doc).map((t) => t.titulo), ['Tanda: prueba A · primera', 'Tanda: prueba B · segunda', 'Tanda: prueba C · tercera'])
  const a = issueDeTanda(llave, 'A', doc)
  assert.equal(a.title, 'Tanda: prueba A · primera')
  assert.equal(a.body, `Requisitos: FB-01\nNotas: una\nlínea más\n\n${huella(llave.id, 'A')}\n`)
  assert.equal(issueDeTanda(llave, 'Z', doc), null)
  assert.equal(issueDeTanda(llave, 'A', doc.replace('Tanda: prueba C · tercera', 'Otra cosa')), null, 'si no vienen los tres textos, ninguno')
  assert.equal(issueDeTanda(llave, 'A', doc.replace('prueba A · primera', 'prueba X · primera')), null, 'el texto debe nombrar su tanda')
})

// ── con git de verdad ───────────────────────────────────────────────────────
const DOC = ['| **FB-01** | uno | C1 |', '| **FB-02** | dos | C1 |', '| INT-1 | Integración | x |'].join('\n')
const cerradaEnRemoto = (n, letra) => tareaDeTanda(n, `${PREFIJO}/${n}-anterior`, letra, { etapa: 'cerrada', tanda: { fase: 'cerrada', bloques: [] } })

test('git real · resumenRemoto, tareasDeLlave, permisoDeTarea y requisitosDeLlave leen del remoto', { skip: sinGit }, () => {
  const r = repoDePrueba({ remoto: { [LLAVE.requisitos]: DOC, ...cerradaEnRemoto(901, 'A') }, arbol: tareaDeTanda(900, RAMA_DE_PRUEBA, 'B') })
  const res = resumenRemoto({ git: r.git, hoy: HOY })
  assert.equal(res.estado, 'vigente')
  assert.equal(res.sabe, true)
  assert.equal(res.toca, 'B')
  assert.deepEqual(tareasDeLlave(r.git, r.base, llave), [{ id: '901', letra: 'A', etapa: 'cerrada', fase: 'cerrada' }])
  assert.equal(tareasDeLlave(r.git, 'refs/remotes/origin/no-existe', llave), null, 'una ref que no existe = no se sabe')
  const p = permisoDeTarea({ raiz: r.dir, id: '900', permiso: 'sin-pausa-specs', hoy: HOY })
  assert.deepEqual([p.ok, p.letra], [true, 'B'])
  assert.equal(permisoDeTarea({ raiz: r.dir, id: '900', permiso: 'sin-pausa-specs', hoy: '2026-07-01' }).ok, false, 'vencida')
  assert.equal(permisoDeTarea({ raiz: r.dir, id: '777', permiso: 'sin-pausa-specs', hoy: HOY }).ok, false, 'otra tarea')
  assert.deepEqual([...requisitosDeLlave({ raiz: r.dir, id: '900', hoy: HOY })], ['FB-01', 'FB-02', 'INT-1'])
  // El documento se lee del remoto: editarlo en el árbol de trabajo no suma requisitos.
  escribir(r.dir, LLAVE.requisitos, `${DOC}\n| **FB-99** | inventado | C1 |`)
  assert.equal(requisitosDeLlave({ raiz: r.dir, id: '900', hoy: HOY }).has('FB-99'), false)
  // Sin llave en el remoto, o sin el permiso, no suma nada.
  const sin = repoDePrueba({ llaveRemota: null, arbol: { [ARCHIVO_LLAVE]: JSON.stringify(LLAVE), [LLAVE.requisitos]: DOC, ...tareaDeTanda(900, RAMA_DE_PRUEBA, 'A') } })
  assert.equal(requisitosDeLlave({ raiz: sin.dir, id: '900', hoy: HOY }).size, 0)
  const sinPermiso = repoDePrueba({ llaveRemota: { ...LLAVE, abre: ['rutas-fabrica'] }, remoto: { [LLAVE.requisitos]: DOC }, arbol: tareaDeTanda(900, RAMA_DE_PRUEBA, 'A') })
  assert.equal(requisitosDeLlave({ raiz: sinPermiso.dir, id: '900', hoy: HOY }).size, 0)
  // La línea de comandos dice lo mismo.
  const salidas = []
  assert.equal(principal(['ver', '--raiz', r.dir], { log: (t) => salidas.push(t), hoy: HOY }), 0)
  assert.match(salidas[0], /LLAVE VIGENTE · «tanda-de-prueba-20260101»[\s\S]*entró\s+A · primera \(tarea 901\)[\s\S]*TOCA\s+B · segunda/)
  assert.equal(principal(['ver', '--raiz', sin.dir], { log: (t) => salidas.push(t), hoy: HOY }), 0)
  assert.match(salidas[1], /^SIN LLAVE/)
})

// Un «PR» de tanda completo sobre un repo de prueba. `cambio(c)` ajusta lo que trae antes del commit.
const AUDITORIA = [VEREDICTO_PASA, '', INTEGRACION_PASA, '', '| RF | Cn | OK |'].join('\n')
/** Un agente de mentira, con la cabecera de los de verdad (hook del candado incluido). */
const AGENTE = ['---', 'name: constructor', 'description: Etapa 3.', 'tools: Read, Edit', 'model: sonnet', 'skills: [stack-app]', 'hooks:', '  PreToolUse:',
  '    - matcher: "Edit|Write"', '      hooks:', '        - type: command', '          command: node candado.mjs --siempre', '          onFailure: block',
  '---', '', 'Eres el constructor.', 'Cuerpo de siempre.', ''].join('\n')
const BLOQUES = [{ k: 1, nombre: 'base', resultado: 'listo' }, { k: 2, nombre: 'integración', resultado: 'listo' }]
function prDeTanda({ letra = 'A', remoto = {}, llaveRemota = LLAVE, estado = {}, archivos = { 'scripts/fabrica/x.mjs': 'export const x = 1\n' }, auditoria = AUDITORIA, borrar = [], conLinea = true } = {}) {
  const r = repoDePrueba({ llaveRemota, remoto: { [LLAVE.requisitos]: DOC, ...remoto }, prefijo: 'llave-pr-' })
  const tarea = tareaDeTanda(900, RAMA_DE_PRUEBA, letra, { etapa: 'cerrada', tanda: { fase: 'cerrada', bloques: BLOQUES }, ...estado })
  if (!conLinea) tarea['.fabrica/tareas/900/issue.md'] = issueMd(900, null)
  for (const [rel, t] of Object.entries({ ...tarea, ...(auditoria ? { '.fabrica/tareas/900/08-auditoria.md': auditoria } : {}), ...archivos })) escribir(r.dir, rel, t)
  for (const rel of borrar) r.git(['rm', '-q', '--', rel])
  commitear(r.git, 'la tanda')
  return r
}
const issueDeGithub = (letra = 'A', extra = {}) => ({ number: 900, title: 'Tanda: prueba', user: { login: BOT_DE_ACTIONS, type: 'Bot' }, body: `x\n${huella(LLAVE.id, letra)}\n`, ...extra })
const juicio = (r, { letra = 'A', issue = issueDeGithub(letra), auditoria = 'pasa', hoy = HOY, rama = RAMA_DE_PRUEBA } = {}) =>
  juzgar({ git: crearGit(r.dir), base: r.base, head: 'HEAD', rama, issue, auditoria, hoy })

test('git real · juzgar: la tanda que toca, con todo en regla, entra sola', { skip: sinGit }, () => {
  const j = juicio(prDeTanda())
  assert.deepEqual(j, { aplica: true, entra: true, en_curso: false, llave: LLAVE.id, tanda: 'A', tarea: '900', borra_llave: false, motivos: [] })
  // La B, cuando la A ya entró a la base.
  const b = juicio(prDeTanda({ letra: 'B', remoto: cerradaEnRemoto(901, 'A') }), { letra: 'B' })
  assert.deepEqual([b.aplica, b.entra, b.tanda, b.motivos], [true, true, 'B', []])
  // Lo que la llave abre, y la carpeta de la propia tarea. De un agente, solo el cuerpo (su cabecera queda igual).
  const varios = juicio(prDeTanda({ remoto: { '.claude/agents/constructor.md': AGENTE }, archivos: { 'scripts/fabrica/x.mjs': 'x', 'scripts/fabrica/x.check.mjs': 'x',
    '.claude/agents/constructor.md': AGENTE.replace('Cuerpo de siempre.', 'Cuerpo nuevo, con la regla FA-12.'),
    '.fabrica/brain/reglas.md': 'x', 'plataformas/datos/ficha.json': '{}', '.fabrica/manifiesto.json': '{}', '.github/workflows/fabrica-recoger.yml': 'x',
    '.fabrica/desvios.json': '{}', '.fabrica/proyectos.json': '[]',
    '.fabrica/tareas/900/bloques/1/02-pruebas.md': 'x', '.fabrica/tareas/900/aprendizajes/09-director.json': '{}' } }))
  assert.deepEqual(varios.motivos, [])
  assert.equal(varios.entra, true)
})

test('git real · juzgar: cambiar la cabecera de un agente (hooks, tools, model, skills) no entra solo; cambiar su cuerpo, sí', { skip: sinGit }, () => {
  const remoto = { '.claude/agents/constructor.md': AGENTE, '.claude/agents/sub/otro.md': AGENTE }
  const con = (archivos, borrar = []) => juicio(prDeTanda({ remoto, archivos: { 'scripts/fabrica/x.mjs': 'x', ...archivos }, borrar }))
  const noEntra = (j, re, caso) => { assert.deepEqual([j.aplica, j.entra], [true, false], caso); assert.match(j.motivos.join(' | '), re, caso) }
  // el cuerpo, también con otros fines de línea: entra
  assert.deepEqual(con({ '.claude/agents/constructor.md': `${AGENTE}\n## Sección nueva\n` }).motivos, [])
  assert.deepEqual(con({ '.claude/agents/constructor.md': AGENTE.replace(/\n/g, '\r\n') }).motivos, [], 'solo cambian los fines de línea')
  // la cabecera: cualquiera de sus claves
  const cabecera = /cambia la cabecera \(frontmatter\) de 1 agente\(s\): \.claude\/agents\/constructor\.md/
  noEntra(con({ '.claude/agents/constructor.md': AGENTE.replace(/hooks:[\s\S]*?onFailure: block\n/, '') }), cabecera, 'le quita el hook del candado')
  noEntra(con({ '.claude/agents/constructor.md': AGENTE.replace('onFailure: block', 'onFailure: allow') }), cabecera, 'afloja el hook')
  noEntra(con({ '.claude/agents/constructor.md': AGENTE.replace('tools: Read, Edit', 'tools: Read, Edit, Agent') }), cabecera, 'le da otra herramienta')
  noEntra(con({ '.claude/agents/constructor.md': AGENTE.replace('model: sonnet', 'model: opus') }), cabecera, 'cambia el modelo')
  noEntra(con({ '.claude/agents/constructor.md': AGENTE.replace('skills: [stack-app]', 'skills: []') }), cabecera, 'cambia las skills')
  noEntra(con({ '.claude/agents/constructor.md': 'Sin cabecera.\n' }), cabecera, 'le quita la cabecera entera')
  // un agente nuevo, uno borrado y uno en una subcarpeta
  noEntra(con({ '.claude/agents/nuevo.md': AGENTE }), /cabecera \(frontmatter\) de 1 agente\(s\): \.claude\/agents\/nuevo\.md/, 'agente nuevo')
  noEntra(con({}, ['.claude/agents/constructor.md']), cabecera, 'agente borrado')
  noEntra(con({ '.claude/agents/sub/otro.md': AGENTE.replace('model: sonnet', 'model: haiku') }), /agents\/sub\/otro\.md/, 'subcarpeta')
  // la función sola
  assert.equal(cabeceraDeAgente(AGENTE), cabeceraDeAgente(AGENTE.replace('Cuerpo de siempre.', 'Otro cuerpo, con --- en medio.\n---\n')))
  assert.equal(cabeceraDeAgente('Sin cabecera'), '')
  assert.equal(cabeceraDeAgente(null), null)
  assert.notEqual(cabeceraDeAgente(AGENTE), cabeceraDeAgente(AGENTE.replace('name: constructor', 'name: otro')))
})

test('git real · juzgar: una sola cosa que no calza y no entra (queda para el responsable)', { skip: sinGit }, () => {
  const noEntra = (j, re, caso) => {
    assert.equal(j.aplica, true, caso)
    assert.equal(j.entra, false, caso)
    assert.match(j.motivos.join(' | '), re, caso)
  }
  noEntra(juicio(prDeTanda({ archivos: { '.claude/hooks/candado.mjs': 'x' } })), /\.claude\/hooks\/candado\.mjs \(núcleo\)/, 'toca el candado')
  noEntra(juicio(prDeTanda({ archivos: { '.github/workflows/auto-merge.yml': 'x' } })), /auto-merge\.yml \(núcleo\)/, 'toca el auto-merge')
  noEntra(juicio(prDeTanda({ archivos: { 'scripts/fabrica/llave.mjs': 'x' } })), /llave\.mjs \(núcleo\)/, 'toca al juez')
  noEntra(juicio(prDeTanda({ archivos: { 'factory.config.json': '{}' } })), /factory\.config\.json \(fuera de lo que la llave abre\)/, 'toca la config')
  noEntra(juicio(prDeTanda({ archivos: { 'app/page.tsx': 'x', 'scripts/fabrica/x.mjs': 'x' } })), /app\/page\.tsx \(fuera/, 'toca la app')
  noEntra(juicio(prDeTanda({ archivos: { '.fabrica/tareas/777/estado.json': '{}' } })), /tareas\/777\/estado\.json \(fuera/, 'toca la carpeta de otra tarea')
  noEntra(juicio(prDeTanda({ borrar: [ARCHIVO_LLAVE] })), /la llave: solo la borra el PR de la última tanda/, 'la A borra la llave')
  noEntra(juicio(prDeTanda({ estado: { etapa: 'cerrada', tanda: { fase: 'cerrada', bloques: [BLOQUES[0], { k: 2, nombre: 'buzón', resultado: 'parcial' }] } } })), /bloques que no quedaron listos: 2 «buzón» \(parcial\)/, 'bloque parcial')
  noEntra(juicio(prDeTanda({ auditoria: 'VEREDICTO: FALLA\n\nINTEGRACIÓN: PASA\n' })), /no dice «VEREDICTO: PASA»/, 'auditoría falla')
  noEntra(juicio(prDeTanda({ auditoria: 'VEREDICTO: PASA\n\nINTEGRACIÓN: FALLA\n' })), /no dice «INTEGRACIÓN: PASA»/, 'integración falla')
  noEntra(juicio(prDeTanda({ auditoria: 'VEREDICTO: PASA\n' })), /INTEGRACIÓN: PASA/, 'auditoría sin la línea de integración')
  noEntra(juicio(prDeTanda({ auditoria: null })), /no trae la auditoría/, 'sin auditoría')
  noEntra(juicio(prDeTanda(), { auditoria: 'vieja' }), /auditoría no está vigente \(vieja\)/, 'auditoría vieja')
  noEntra(juicio(prDeTanda(), { issue: null }), /no pude comprobar en GitHub el issue #900/, 'sin el issue de la API')
  noEntra(juicio(prDeTanda(), { issue: issueDeGithub('A', { user: { login: 'ana', type: 'User' } }) }), /no lo creó el workflow/, 'issue de una persona')
  noEntra(juicio(prDeTanda(), { issue: issueDeGithub('B') }), /no trae la huella de la tanda A/, 'huella de otra tanda')
  noEntra(juicio(prDeTanda(), { issue: issueDeGithub('A', { number: 123 }) }), /no es el #900/, 'otro issue')
  noEntra(juicio(prDeTanda({ letra: 'B' }), { letra: 'B' }), /la tanda B no es la que toca \(toca la A\)/, 'la B antes de la A')
  noEntra(juicio(prDeTanda(), { hoy: '2026-07-01' }), /venció el 2026-06-30/, 'llave vencida')
  noEntra(juicio(prDeTanda({ llaveRemota: { ...LLAVE, abre: ['rutas-fabrica'] } })), /no abre el auto-merge/, 'llave sin ese permiso')
  noEntra(juicio(prDeTanda({ estado: { etapa: 'bloqueada', bloqueo: { motivo: 'gate: rojo' }, tanda: { fase: 'construccion', bloques: BLOQUES } } })), /la tanda está bloqueada: gate: rojo/, 'bloqueada')
})

test('git real · juzgar: la última tanda entra solo si su PR borra la llave', { skip: sinGit }, () => {
  const previas = { ...cerradaEnRemoto(901, 'A'), ...cerradaEnRemoto(902, 'B') }
  const sinBorrar = juicio(prDeTanda({ letra: 'C', remoto: previas }), { letra: 'C' })
  assert.equal(sinBorrar.entra, false)
  assert.match(sinBorrar.motivos.join(), /es la última tanda y el PR no borra \.fabrica\/llave\.json/)
  const borra = juicio(prDeTanda({ letra: 'C', remoto: previas, borrar: [ARCHIVO_LLAVE] }), { letra: 'C' })
  assert.deepEqual([borra.aplica, borra.entra, borra.borra_llave, borra.motivos], [true, true, true, []])
  // Cambiarla en vez de borrarla (p. ej. alargar el plazo) nunca vale.
  const alarga = juicio(prDeTanda({ letra: 'C', remoto: previas, archivos: { [ARCHIVO_LLAVE]: JSON.stringify({ ...LLAVE, vence: '2030-01-01' }) } }), { letra: 'C' })
  assert.equal(alarga.entra, false)
  assert.match(alarga.motivos.join(), /la llave: solo la borra el PR de la última tanda/)
})

test('git real · juzgar: en curso mientras el director no cierra; y sin llave o sin tanda de la llave no aplica', { skip: sinGit }, () => {
  const enCurso = juicio(prDeTanda({ estado: { etapa: 'pr', tanda: { fase: 'integracion', bloques: BLOQUES } } }))
  assert.deepEqual([enCurso.aplica, enCurso.entra, enCurso.en_curso], [true, false, true])
  assert.match(enCurso.motivos.join(), /todavía no cierra la tanda/)
  // En curso y además algo mal: no es «en curso», es para revisión.
  const mal = juicio(prDeTanda({ estado: { etapa: 'pr', tanda: { fase: 'integracion', bloques: BLOQUES } }, archivos: { 'app/x.ts': 'x' } }))
  assert.deepEqual([mal.entra, mal.en_curso], [false, false])

  const fuera = (j, re, caso) => { assert.deepEqual([j.aplica, j.entra], [false, false], caso); assert.match(j.motivos.join(), re, caso) }
  fuera(juicio(prDeTanda({ llaveRemota: null })), /la base no tiene llave/, 'sin llave en la base')
  fuera(juicio(prDeTanda({ llaveRemota: null, archivos: { [ARCHIVO_LLAVE]: JSON.stringify(LLAVE), 'scripts/fabrica/x.mjs': 'x' } })), /la base no tiene llave/, 'la llave la trae el propio PR')
  fuera(juicio(prDeTanda({ conLinea: false })), /no trae una tanda de la llave/, 'tanda sin la línea de la llave')
  fuera(juicio(prDeTanda(), { rama: `${PREFIJO}/901-otra` }), /no trae una tanda de la llave/, 'la carpeta es de otra rama')
  fuera(juicio(prDeTanda({ estado: { tanda: undefined } })), /no trae una tanda de la llave/, 'tarea suelta')
  fuera(juicio(prDeTanda({ llaveRemota: '{ roto' })), /ilegible/, 'llave ilegible en la base')
})

test('git real · línea de comandos de juzgar: siempre JSON; ante un error, no aplica', { skip: sinGit }, () => {
  const r = prDeTanda()
  const archivo = join(tmpLimpio('llave-issue-'), 'issue.json')
  escribir(dirname(archivo), 'issue.json', JSON.stringify(issueDeGithub()))
  const correr = (argv) => { const out = []; const c = principal(argv, { log: (t) => out.push(t), error: (t) => out.push(t), hoy: HOY }); return { c, j: JSON.parse(out.join('\n')) } }
  const bien = correr(['juzgar', r.base, 'HEAD', '--rama', RAMA_DE_PRUEBA, '--issue', archivo, '--auditoria', 'pasa', '--raiz', r.dir])
  assert.deepEqual([bien.c, bien.j.aplica, bien.j.entra], [0, true, true])
  const sinIssue = correr(['juzgar', r.base, 'HEAD', '--rama', RAMA_DE_PRUEBA, '--issue', join(dirname(archivo), 'no-existe.json'), '--auditoria', 'pasa', '--raiz', r.dir])
  assert.deepEqual([sinIssue.c, sinIssue.j.entra], [0, false])
  assert.deepEqual([correr(['juzgar', r.base, 'HEAD', '--raiz', r.dir]).j.aplica, correr(['juzgar', r.base, 'HEAD', '--raiz', r.dir]).c], [false, 1], 'sin --rama')
  assert.deepEqual([correr(['juzgar', 'no-existe-0000', 'HEAD', '--rama', RAMA_DE_PRUEBA, '--raiz', r.dir]).j.aplica], [false])
  assert.equal(correr(['juzgar', '-x', 'HEAD', '--rama', RAMA_DE_PRUEBA, '--raiz', r.dir]).c, 1, 'una base que parece opción no llega a git')
  const uso = []
  assert.equal(principal(['juzgar', '--upload-pack=x', 'HEAD', '--rama', RAMA_DE_PRUEBA], { log: () => {}, error: (t) => uso.push(t) }), 2)
  assert.equal(principal(['otra'], { log: () => {}, error: (t) => uso.push(t) }), 2)
  assert.equal(principal(['ver', '--integracion', 'x y'], { log: () => {}, error: (t) => uso.push(t) }), 2)
  // `arbol`: 0 sin llave o en regla, 1 con problemas.
  assert.equal(principal(['arbol', '--raiz', tmpLimpio('llave-vacia-')], { log: () => {}, hoy: HOY }), 0)
  assert.equal(principal(['arbol', '--raiz', r.dir], { log: () => {}, hoy: HOY }), 0)
  assert.equal(principal(['arbol', '--raiz', r.dir], { log: () => {}, hoy: '2026-07-01' }), 1)
})
