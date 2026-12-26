// Pruebas de scripts/fabrica/frenos.mjs con el runner de Node (sin dependencias):
//   node --test scripts/fabrica/frenos.check.mjs
// Las de git arman un «origin» falso (repo desnudo) en una carpeta temporal: nunca tocan GitHub ni el repo.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import {
  archivosDeRama, archivosDeSpec, BLOQUES_POR_SESION, claseDePr, compararIds, contarCupo, esperaLiberada, ETIQUETA_CONFLICTO, HORAS_SIN_ENTRAR, MINUTOS_SIN_AUTO_MERGE, decidirBarrido, DIAS_COMPLETO_FORZADO, empezoAntes, esPrDeFabrica, ESPERA, esRelevo, ganador,
  ETIQUETA_REVISION, esperaRespuestas, marcarDuplicadas, MOTIVO_RELEVO, paraRetomar, principal, resumenTanda, revisarReservas, senalConstruir, SIGUE, siguienteBloque, sinEmpezar,
  sinPausaTrasSpecs, specsQueDetienen,
} from './frenos.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'
import { elegirGit } from './riesgo.mjs'
import { configFactory } from './config.mjs'

// FB-02 · C3 y C6: la rama de integración y los topes son los de la config del repo donde corre, no los del origen.
const INT = configFactory().repo.rama_integracion
const TOPE_CONFIG = configFactory().frenos.tope_pr

const SCRIPT = fileURLToPath(new URL('./frenos.mjs', import.meta.url))
const SPEC = (...rutas) => [
  '# Spec', '## 3. Alcance', '| `no/cuenta.ts` | x | x |', '## 4. Archivos a tocar', '| Ruta | Acción | Qué |', '|---|---|---|',
  ...rutas.map((r) => `| ${r} | modificar | algo |`), '', 'Nada más.', '## 5. Criterios', '| `tampoco.ts` | C1 |',
].join('\n')
const pr = (numero, rama, extra = {}) => ({ number: numero, state: 'open', base: { ref: INT }, head: { ref: rama }, labels: [], ...extra })
// estado.json de ejemplo con el contrato «tanda» de estado.mjs (T2): bloques con k, nombre, rfs, base, etapa,
// resultado (null | listo | parcial | bloqueado), vueltas, causa, commit y archivos.
const bloqueEj = (k, nombre, extra = {}) => ({ k, nombre, rfs: [`RF-${k}`], base: k === 1, etapa: 'recepcion', resultado: null,
  vueltas: 0, causa: null, commit: null, archivos: [], ...extra })
const tandaEj = (bloques, { fase = 'construccion', bloque_actual = 1 } = {}) => ({ fase, rfs: bloques.flatMap((b) => b.rfs), bloque_actual, bloques })

test('archivosDeSpec lee solo la tabla de la sección 4 (con o sin backticks, varias por celda)', () => {
  assert.deepEqual(archivosDeSpec(SPEC('`lib/fechas.ts`', 'lib/fechas.test.ts', '`a/b.tsx`, `c/d.ts`', 'components/…')),
    ['lib/fechas.ts', 'lib/fechas.test.ts', 'a/b.tsx', 'c/d.ts'])
  assert.deepEqual(archivosDeSpec('# sin sección 4\n| `x.ts` |'), [])
  assert.deepEqual(archivosDeSpec(null), [])
})

test('compararIds: número de issue más bajo primero; texto si no son números', () => {
  assert.ok(compararIds('9', '10') < 0)
  assert.ok(compararIds('37', '27') > 0)
  assert.ok(compararIds('abc', 'abd') < 0)
})

test('cupo con la lista de GitHub: cuenta PR abiertos de la factory hacia dev, sin bibliotecario ni la propia', () => {
  const prs = [
    pr(1, 'fabrica/1-a'), pr(2, 'fabrica/2-b'), pr(3, 'claude/sesion-x', { labels: [{ name: 'fabrica' }] }),
    pr(4, 'claude/otra-cosa'), // sesión ajena a la factory: no cuenta
    pr(5, 'fabrica/bitacora', { labels: [{ name: 'fabrica' }] }), pr(6, 'fabrica/aprendizajes'),
    pr(7, 'fabrica/7-c', { base: { ref: 'qa' } }), pr(8, 'fabrica/8-d', { state: 'closed' }),
    pr(9, 'fabrica/9-e'), pr(10, 'fabrica/10-f'),
  ]
  assert.equal(esPrDeFabrica(prs[4]), false)
  let c = contarCupo({ prs, tope: 5 })
  assert.deepEqual(c.abiertos.map((x) => x.numero), [1, 2, 3, 9, 10])
  assert.equal(c.hayCupo, false) // 5 de 5
  assert.equal(contarCupo({ prs }).hayCupo, 5 < TOPE_CONFIG, 'sin tope, el de la config')
  c = contarCupo({ prs, tope: 5, propia: 'fabrica/10-f' }) // la tarea que reanuda con su PR ya abierto no se cuenta a sí misma
  assert.equal(c.hayCupo, true)
  assert.equal(contarCupo({ prs, tope: 6 }).hayCupo, true)
})

test('DF-063 · cupo: revision-sergio y [BLOQUEADO] no ocupan el cupo de trabajo; cuentan aparte con su tope', () => {
  const rev = { labels: [{ name: ETIQUETA_REVISION }] }
  // el 6-nov-2026: 5 terminados de riesgo alto más el borrador bloqueado de #264 dejaron sin cupo a #263 y #283
  const seisNov = [305, 306, 307, 308, 309].map((n) => pr(n, `fabrica/${n}-x`, rev))
    .concat(pr(302, 'fabrica/264-zona', { ...rev, draft: true, title: '[BLOQUEADO] zona (#264)' }))
  let c = contarCupo({ prs: seisNov, tope: 5, topeRevision: 10 })
  assert.deepEqual([c.abiertos.length, c.esperanRevision.length, c.hayCupo], [0, 6, true])
  assert.equal(claseDePr(seisNov[5]), 'bloqueado')
  assert.equal(claseDePr(seisNov[0]), 'revision')
  assert.equal(claseDePr(pr(1, 'fabrica/1-a')), 'activo')
  // la protección original sigue: 5 activos llenan el cupo
  const activos = [1, 2, 3, 4, 5].map((n) => pr(n, `fabrica/${n}-a`))
  c = contarCupo({ prs: [...seisNov, ...activos], tope: 5, topeRevision: 10 })
  assert.deepEqual([c.abiertos.length, c.hayCupo], [5, false])
  // la cola de Sergio tiene su propio tope
  const diez = [...seisNov, ...[1, 2, 3, 4].map((n) => pr(n, `fabrica/${n}-r`, rev))]
  assert.equal(contarCupo({ prs: diez, tope: 5, topeRevision: 10 }).hayCupo, false)
  assert.equal(contarCupo({ prs: diez, tope: 5, topeRevision: 11 }).hayCupo, true)
  // una tanda: con la etiqueta espera a Sergio; cuando él la quita, vuelve a ser activa
  assert.equal(claseDePr(pr(40, 'fabrica/40-t', { ...rev, draft: true, title: '[TANDA] x (#40)' })), 'revision')
  assert.equal(claseDePr(pr(40, 'fabrica/40-t', { draft: true, title: '[TANDA] x (#40)' })), 'activo')
})

test('cupo solo con git: ramas que ya abrieron PR (cerrada/bloqueada) y no están en dev; la bloqueada va a la cola', () => {
  const tareas = [
    { id: '1', rama: 'fabrica/1-a', etapa: 'cerrada', mergeada: false },
    { id: '2', rama: 'fabrica/2-b', etapa: 'bloqueada', mergeada: false },
    { id: '3', rama: 'fabrica/3-c', etapa: 'cerrada', mergeada: true },
    { id: '4', rama: 'fabrica/4-d', etapa: 'construccion', mergeada: false },
  ]
  let c = contarCupo({ tareas, tope: 2 })
  assert.equal(c.fuente, 'git')
  assert.deepEqual(c.abiertos.map((x) => x.rama), ['fabrica/1-a'])
  assert.deepEqual(c.esperanRevision.map((x) => x.rama), ['fabrica/2-b'])
  assert.equal(c.hayCupo, true)
  c = contarCupo({ tareas, tope: 1 })
  assert.equal(c.hayCupo, false)
})

test('reservas: gana el issue más bajo; las terminadas sin PR abierto y las mergeadas no reservan', () => {
  const otras = [
    { id: '7', rama: 'fabrica/7-a', etapa: 'construccion', mergeada: false, archivos: ['lib/a.ts', 'lib/x.ts'] },
    { id: '9', rama: 'fabrica/9-b', etapa: 'cerrada', mergeada: false, archivos: ['lib/c.ts'] },
    { id: '5', rama: 'fabrica/5-c', etapa: 'cerrada', mergeada: true, archivos: ['lib/a.ts'] },
    { id: '6', rama: 'fabrica/6-d', etapa: 'cerrada', mergeada: false, archivos: ['lib/d.ts'] },
  ]
  let r = revisarReservas({ id: '8', propios: ['lib/a.ts', 'lib/c.ts', 'lib/d.ts'], otras })
  assert.equal(r.sigue, false)
  assert.deepEqual(r.esperaPor.map((c) => [c.id, c.comunes]), [['7', ['lib/a.ts']], ['6', ['lib/d.ts']]])
  assert.deepEqual(r.cedeA.map((c) => c.id), ['9'])
  // con la lista de PR: #6 terminó y su PR ya no está abierto → no reserva; #9 sigue con PR abierto
  r = revisarReservas({ id: '8', propios: ['lib/c.ts', 'lib/d.ts'], otras, prs: [pr(90, 'fabrica/9-b')] })
  assert.equal(r.sigue, true)
  assert.deepEqual(r.cedeA.map((c) => c.id), ['9'])
  // la más baja nunca espera a una más alta
  assert.equal(revisarReservas({ id: '2', propios: ['lib/a.ts'], otras }).sigue, true)
})

test('paraRetomar: vivas, quietas hace N horas y la de número más bajo primero (reanudador)', () => {
  const ahora = Date.parse('2026-10-31T12:00:00Z')
  const hace = (h) => new Date(ahora - h * 3600e3).toISOString()
  const tareas = [
    { id: '12', etapa: 'gate', mergeada: false, ultimoCommit: hace(5) },
    { id: '8', etapa: 'construccion', mergeada: false, ultimoCommit: hace(4) },
    { id: '3', etapa: 'spec', mergeada: false, ultimoCommit: hace(1) }, // otra sesión la puede estar trabajando
    { id: '5', etapa: 'cerrada', mergeada: false, ultimoCommit: hace(9) },
    { id: '6', etapa: 'bloqueada', mergeada: false, ultimoCommit: hace(9) },
    { id: '7', etapa: 'gate', mergeada: true, ultimoCommit: hace(9) },
    { id: '9', etapa: 'pruebas', mergeada: false, ultimoCommit: null, espera: { motivo: 'sin cupo' } },
  ]
  // #9 está en espera: su sesión ya terminó, se revisa primero y sin las horas (DF-051)
  assert.deepEqual(paraRetomar(tareas, { horas: 3, ahora }).map((t) => t.id), ['9', '8', '12'])
  assert.deepEqual(paraRetomar(tareas, { horas: 0, ahora }).map((t) => t.id), ['9', '3', '8', '12'])
})

test('DF-051 · paraRetomar: una tarea EN ESPERA (reserva o cupo) se revisa sin el candado de 3 h', () => {
  // Ensayo AD8: #200 quedó en espera a las 14:51 por la reserva de la tanda #189. Si la tanda hubiera entrado a dev a
  // las 15:30, la vuelta de las 16:17 no lo habría mirado (último commit hace 1,4 h): recién a las 18:17, ~3 h tarde.
  const ahora = Date.parse('2026-11-03T16:17:00Z')
  const hace = (h) => new Date(ahora - h * 3600e3).toISOString()
  const relevo = { motivo: `${MOTIVO_RELEVO}: sigue bloque 2/3 «x»`, desde: hace(0.1), ultima: hace(0.1) }
  const reserva = { motivo: 'archivos reservados por #189 (tanda): components/console/solicitud-detail.tsx', desde: hace(1.43), ultima: hace(1.43) }
  const tareas = [
    { id: '8', etapa: 'construccion', mergeada: false, ultimoCommit: hace(4) },
    { id: '150', etapa: 'gate', mergeada: false, ultimoCommit: hace(0.5) }, // la trabaja otra sesión: sigue con candado
    { id: '189', etapa: 'pruebas', mergeada: false, ultimoCommit: hace(1.27), tanda: { fase: 'specs' } }, // espera respuestas
    { id: '200', etapa: 'pruebas', mergeada: false, ultimoCommit: hace(1.43), espera: reserva },
    { id: '201', etapa: 'recepcion', mergeada: false, ultimoCommit: hace(0.2), espera: { motivo: 'sin cupo: 5 PR abiertos de la factory (tope 5)' } },
    { id: '202', etapa: 'pruebas', mergeada: false, ultimoCommit: hace(0.2), espera: reserva, tanda: null },
    { id: '203', etapa: 'construccion', mergeada: false, ultimoCommit: hace(0.1), espera: relevo, tanda: { fase: 'construccion' } },
    { id: '204', etapa: 'bloqueada', mergeada: false, ultimoCommit: hace(0.2), espera: reserva }, // bloqueada: nunca
    { id: '205', etapa: 'pruebas', mergeada: true, ultimoCommit: hace(0.2), espera: reserva }, // ya en dev: nunca
  ]
  // relevos, después las esperas (número más bajo primero), después la tanda que espera respuestas y al final las quietas
  assert.deepEqual(paraRetomar(tareas, { horas: 3, ahora }).map((t) => t.id), ['203', '200', '201', '202', '189', '8'])
})

test('sinEmpezar: issues «fabrica» abiertos sin rama de tarea, sin PR, el más bajo primero', () => {
  const et = (...n) => n.map((name) => ({ name }))
  const issues = [
    { number: 20, title: 'veinte', state: 'open', labels: et('fabrica') },
    { number: 7, title: 'siete', state: 'open', labels: et('fabrica', 'error') },
    { number: 9, title: 'nueve (ya tiene rama)', state: 'open', labels: et('fabrica') },
    { number: 11, title: 'sin etiqueta', state: 'open', labels: et('error') },
    { number: 12, title: 'cerrado', state: 'closed', labels: et('fabrica') },
    { number: 13, title: 'es un PR', state: 'open', labels: et('fabrica'), pull_request: {} },
  ]
  assert.deepEqual(sinEmpezar(issues, [{ id: '9' }]).map((n) => n.numero), ['7', '20'])
})

test('decidirBarrido: completo como máximo uno al día y solo si hay algo nuevo; ligero con tareas sin procesar', () => {
  const reg = (ultimo_completo, tareas_procesadas = ['27', '37']) => ({ tareas_procesadas, barrido: { ultimo: ultimo_completo, ultimo_completo } })
  const hoy = '2026-11-02'
  // nunca hubo uno → completo
  assert.equal(decidirBarrido({ conCapturas: ['27'], registro: reg(null), hoy }).tipo, 'completo')
  // tareas sin procesar y el último completo fue ayer → completo; si fue hoy → ligero
  let d = decidirBarrido({ conCapturas: ['27', '37', '74'], registro: reg('2026-11-01'), hoy })
  assert.deepEqual([d.tipo, d.pendientes], ['completo', ['74']])
  d = decidirBarrido({ conCapturas: ['74', '27', '9'], registro: reg(hoy), hoy })
  assert.deepEqual([d.tipo, d.pendientes], ['ligero', ['9', '74']])
  // nada nuevo y hoy ya hubo completo → nada (un día quieto no gasta un barrido con Opus)
  assert.equal(decidirBarrido({ conCapturas: ['27', '37'], registro: reg(hoy), hoy }).tipo, 'nada')
  // nada nuevo, último completo ayer, brain sin cambios después → nada
  assert.equal(decidirBarrido({ conCapturas: ['27'], registro: reg('2026-11-01'), hoy, cambioBrain: '2026-11-01' }).tipo, 'nada')
  // el brain cambió en dev después del último completo → completo
  d = decidirBarrido({ conCapturas: [], registro: reg('2026-11-01'), hoy, cambioBrain: '2026-11-02' })
  assert.equal(d.tipo, 'completo')
  assert.match(d.motivo, /brain cambió/)
  // una semana sin completo → completo aunque nada cambie
  assert.equal(DIAS_COMPLETO_FORZADO, 7)
  assert.equal(decidirBarrido({ conCapturas: [], registro: reg('2026-10-26'), hoy }).tipo, 'completo')
  assert.equal(decidirBarrido({ conCapturas: [], registro: reg('2026-10-27'), hoy }).tipo, 'nada')
  // los ids se comparan como texto aunque el registro los guarde como números
  assert.equal(decidirBarrido({ conCapturas: ['27'], registro: reg(hoy, [27]), hoy }).tipo, 'nada')
  // AA4: una sesión manual sin procesar también cuenta como algo nuevo; una ya procesada, no
  const ses = [{ nombre: '2026-11-01-x', ref: 'origin/claude/captura-2026-11-01-x' }, { nombre: '2026-10-31-y', ref: `origin/${INT}` }]
  const conSes = { ...reg(hoy, ['27']), sesiones_procesadas: ['2026-10-31-y'] }
  d = decidirBarrido({ conCapturas: ['27'], sesiones: ses, registro: conSes, hoy })
  assert.deepEqual([d.tipo, d.sesiones_pendientes.map((s) => s.nombre)], ['ligero', ['2026-11-01-x']])
  d = decidirBarrido({ conCapturas: ['27'], sesiones: ses, registro: { ...conSes, barrido: { ultimo_completo: '2026-11-01' } }, hoy })
  assert.equal(d.tipo, 'completo')
  assert.match(d.motivo, /2026-11-01-x/)
})

// ── tandas (T3 · T5 · DF-042) ────────────────────────────────────────────────
test('resumenTanda: junta los archivos de todos los bloques; sin «tanda», null', () => {
  const t = tandaEj([bloqueEj(1, 'acceso', { archivos: ['./app/panel/acceso.ts', 'lib/x.ts'] }), bloqueEj(2, 'lista', { archivos: ['lib/x.ts', '.fabrica/no.md'] }), bloqueEj(3, 'detalle')],
    { bloque_actual: 2 })
  assert.deepEqual(resumenTanda(t), { fase: 'construccion', bloque_actual: 2, total: 3, archivos: ['app/panel/acceso.ts', 'lib/x.ts'] })
  assert.equal(resumenTanda(undefined), null)
  assert.equal(resumenTanda(null), null)
  assert.deepEqual(resumenTanda({ fase: 'specs' }), { fase: 'specs', bloque_actual: null, total: 0, archivos: [] })
})

test('T5 · reservas con tanda: la tanda gana a las sueltas aunque sean más bajas; espera solo a una suelta terminada con PR', () => {
  const tanda = { id: '40', rama: 'fabrica/40-t', etapa: 'construccion', mergeada: false, tanda: { fase: 'construccion' }, archivos: ['app/panel/detalle.tsx', 'lib/x.ts'] }
  // una tarea nueva (aunque su número sea más bajo) que toca un archivo de cualquier bloque de la tanda espera
  let r = revisarReservas({ id: '8', propios: ['app/panel/detalle.tsx'], otras: [tanda] })
  assert.equal(r.sigue, false)
  assert.deepEqual(r.esperaPor.map((c) => [c.id, c.tanda, c.comunes]), [['40', true, ['app/panel/detalle.tsx']]])
  assert.equal(revisarReservas({ id: '50', propios: ['lib/x.ts'], otras: [tanda] }).sigue, false)
  // la tanda entró a dev: libera todo
  assert.equal(revisarReservas({ id: '8', propios: ['app/panel/detalle.tsx'], otras: [{ ...tanda, mergeada: true }] }).sigue, true)
  // la tanda mira sus choques: una suelta en curso (más baja) le cede; una suelta terminada con su PR abierto, no
  const sueltas = [
    { id: '7', rama: 'fabrica/7-a', etapa: 'construccion', mergeada: false, archivos: ['lib/x.ts'] },
    { id: '9', rama: 'fabrica/9-b', etapa: 'cerrada', mergeada: false, archivos: ['app/panel/detalle.tsx'] },
  ]
  r = revisarReservas({ id: '40', tanda: true, propios: ['lib/x.ts', 'app/panel/detalle.tsx'], otras: sueltas, prs: [pr(91, 'fabrica/9-b')] })
  assert.deepEqual([r.sigue, r.cedeA.map((c) => c.id), r.esperaPor.map((c) => c.id)], [false, ['7'], ['9']])
  // si el PR de #9 ya no está abierto (lo cerraron), no reserva nada: la tanda sigue
  r = revisarReservas({ id: '40', tanda: true, propios: ['lib/x.ts', 'app/panel/detalle.tsx'], otras: sueltas, prs: [] })
  assert.equal(r.sigue, true)
  // entre dos tandas, el issue más bajo (como entre sueltas)
  assert.equal(ganador({ id: '40', tanda: true }, { id: '30', tanda: {} }), '30')
  assert.equal(ganador({ id: '40', tanda: true }, { id: '45', tanda: {} }), '40')
  assert.equal(ganador({ id: '8' }, { id: '7' }), '7')
})

test('T3 · paraRetomar: una tanda en relevo va primero y no espera las 3 h', () => {
  const ahora = Date.parse('2026-11-02T12:00:00Z')
  const hace = (h) => new Date(ahora - h * 3600e3).toISOString()
  const relevo = { motivo: `${MOTIVO_RELEVO}: sigue bloque 4/6 «acciones»`, desde: hace(0.2), ultima: hace(0.2) }
  assert.equal(esRelevo(relevo), true)
  assert.equal(esRelevo({ motivo: 'sin cupo' }), false)
  assert.equal(esRelevo(null), false)
  const tareas = [
    { id: '8', etapa: 'construccion', mergeada: false, ultimoCommit: hace(4) },
    { id: '40', etapa: 'construccion', mergeada: false, ultimoCommit: hace(0.2), espera: relevo, tanda: { fase: 'construccion' } },
    { id: '41', etapa: 'construccion', mergeada: false, ultimoCommit: hace(0.5), tanda: { fase: 'construccion' } }, // otra sesión trabajándola
    { id: '42', etapa: 'cerrada', mergeada: false, ultimoCommit: hace(9), espera: relevo }, // terminada: nunca
  ]
  assert.deepEqual(paraRetomar(tareas, { horas: 3, ahora }).map((t) => t.id), ['40', '8'])
})

test('DF-049 · paraRetomar: una tanda detenida tras la fase «solo specs» se revisa sin el candado de 3 h (la señal tardaba ~5 h)', () => {
  // Ensayo T8: Sergio quitó la etiqueta a las ~13:17; el último commit era de las 13:01 y la vuelta de las 14:17 no la tomó.
  const ahora = Date.parse('2026-11-03T14:17:00Z')
  const hace = (h) => new Date(ahora - h * 3600e3).toISOString()
  const relevo = { motivo: `${MOTIVO_RELEVO}: sigue bloque 2/3 «x»`, desde: hace(0.1), ultima: hace(0.1) }
  const tareas = [
    { id: '8', etapa: 'construccion', mergeada: false, ultimoCommit: hace(4) },
    { id: '189', etapa: 'pruebas', mergeada: false, ultimoCommit: hace(1.27), tanda: { fase: 'specs' } }, // espera respuestas
    { id: '190', etapa: 'pruebas', mergeada: false, ultimoCommit: hace(0.5), tanda: { fase: 'construccion' } }, // la trabajan
    { id: '191', etapa: 'spec', mergeada: false, ultimoCommit: hace(0.5), tanda: { fase: 'specs' } }, // fase specs a medias: la trabajan
    { id: '192', etapa: 'pruebas', mergeada: false, ultimoCommit: hace(0.5), tanda: { fase: 'specs' }, espera: { motivo: 'sin cupo' } },
    { id: '200', etapa: 'construccion', mergeada: false, ultimoCommit: hace(0.1), espera: relevo, tanda: { fase: 'construccion' } },
  ]
  // primero el relevo, después la que espera por cupo (DF-051), la que espera respuestas y las quietas de siempre
  assert.deepEqual(paraRetomar(tareas, { horas: 3, ahora }).map((t) => t.id), ['200', '192', '189', '8'])
  assert.equal(esperaRespuestas(tareas[1]), true)
  assert.equal(esperaRespuestas(tareas[3]), false)
  assert.equal(esperaRespuestas(tareas[4]), false) // en espera por cupo: manda la espera
  assert.equal(esperaRespuestas({ id: '9', etapa: 'pruebas' }), false) // tarea suelta
})

test('T3 · siguienteBloque: tras un corte retoma el bloque correcto, en su etapa; relevo tras 3 bloques', () => {
  assert.equal(BLOQUES_POR_SESION, 3)
  const estado = (bloques, opts, extra = {}) => ({ id: '40', etapa: 'construccion', tanda: tandaEj(bloques, opts), ...extra })
  // corte a mitad del bloque 2: se rehace solo el 2, desde la etapa en que iba
  let s = siguienteBloque(estado([bloqueEj(1, 'acceso', { resultado: 'listo', commit: 'abc' }), bloqueEj(2, 'lista', { etapa: 'gate', vueltas: 1 }), bloqueEj(3, 'detalle')],
    { bloque_actual: 2 }))
  assert.deepEqual([s.accion, s.bloque.k, s.bloque.etapa, s.total], ['bloque', 2, 'gate', 3])
  // corte entre cerrar el bloque 2 y pasar al 3 (bloque_actual quedó en 2): sigue el 3, no repite el 2
  s = siguienteBloque(estado([bloqueEj(1, 'acceso', { resultado: 'listo' }), bloqueEj(2, 'lista', { resultado: 'parcial', causa: 'duda' }), bloqueEj(3, 'detalle')],
    { bloque_actual: 2 }))
  assert.deepEqual([s.accion, s.bloque.k], ['bloque', 3])
  // un bloque no base bloqueado no detiene; uno base sí (DT3)
  s = siguienteBloque(estado([bloqueEj(1, 'acceso', { resultado: 'listo' }), bloqueEj(2, 'lista', { resultado: 'bloqueado', causa: 'x' }), bloqueEj(3, 'detalle')], { bloque_actual: 3 }))
  assert.deepEqual([s.accion, s.bloque.k], ['bloque', 3])
  s = siguienteBloque(estado([bloqueEj(1, 'acceso', { resultado: 'bloqueado', causa: 'sin rol' }), bloqueEj(2, 'lista')], { bloque_actual: 2 }))
  assert.equal(s.accion, 'detenida')
  assert.match(s.motivo, /bloque base 1 «acceso» quedó bloqueado: sin rol/)
  // todos cerrados → integración; fase specs; cerrada; bloqueada; sin tanda
  s = siguienteBloque(estado([bloqueEj(1, 'acceso', { resultado: 'listo' }), bloqueEj(2, 'lista', { resultado: 'parcial' })], { bloque_actual: 2 }))
  assert.equal(s.accion, 'integracion')
  assert.equal(siguienteBloque(estado([bloqueEj(1, 'acceso')], { fase: 'integracion' })).accion, 'integracion')
  assert.equal(siguienteBloque(estado([], { fase: 'specs' })).accion, 'specs')
  // fase specs terminada: estado.mjs la deja detenida en «pruebas» esperando las respuestas (T1 → T2)
  assert.equal(siguienteBloque(estado([bloqueEj(1, 'a', { etapa: 'spec' })], { fase: 'specs' }, { etapa: 'pruebas' })).accion, 'respuestas')
  assert.equal(siguienteBloque(estado([bloqueEj(1, 'a', { etapa: 'spec' })], { fase: 'specs' }, { etapa: 'spec' })).accion, 'specs')
  assert.equal(siguienteBloque(estado([bloqueEj(1, 'a')], { fase: 'cerrada' })).accion, 'cerrada')
  assert.equal(siguienteBloque(estado([bloqueEj(1, 'a')], {}, { etapa: 'bloqueada', bloqueo: { motivo: 'm' } })).accion, 'detenida')
  assert.equal(siguienteBloque({ id: '8', etapa: 'spec' }).accion, 'sin-tanda')
  // relevo: la sesión empezó en el bloque 1 y ya cerró 1, 2 y 3 → relevo antes del 4; si empezó en el 2, todavía no
  const cuatro = estado([1, 2, 3].map((k) => bloqueEj(k, `b${k}`, { resultado: 'listo' })).concat(bloqueEj(4, 'pdf')), { bloque_actual: 4 })
  s = siguienteBloque(cuatro, { desde: 1 })
  assert.deepEqual([s.accion, s.bloque.k, s.hechos, s.relevo], ['bloque', 4, [1, 2, 3], true])
  assert.equal(siguienteBloque(cuatro, { desde: 2 }).relevo, false)
  assert.equal(siguienteBloque(cuatro).relevo, false)
})

test('DF-107 · llave de tanda: sin pausa tras «solo specs» solo si la llave lo da y ninguna spec falta ni quedó BLOQUEADA', () => {
  const raiz = tmpLimpio('fabrica-frenos-llave-')
  const dir = join(raiz, '.fabrica', 'tareas', '40')
  mkdirSync(dir, { recursive: true })
  const spec = (rf, texto) => writeFileSync(join(dir, `01-spec-${rf}.md`), texto)
  const e = { id: '40', etapa: 'pruebas', tanda: { fase: 'specs', rfs: ['FB-01', 'FB-02'], bloque_actual: 1, bloques: [bloqueEj(1, 'a', { etapa: 'spec' })] } }
  const conLlave = () => ({ ok: true, llave: { id: 'tanda-de-prueba' }, letra: 'A', motivo: 'tanda A de la llave «tanda-de-prueba»' })
  const pedidos = []
  const anota = (x) => { pedidos.push(x); return conLlave() }
  spec('FB-01', 'Estado: LISTA\n- C1 · algo\n')
  // falta la spec de FB-02: no sigue
  let r = sinPausaTrasSpecs(raiz, e, { permiso: anota })
  assert.equal(r.sinPausa, false)
  assert.match(r.motivo, /faltan o quedaron BLOQUEADAS: FB-02/)
  assert.deepEqual(pedidos, [{ raiz, id: '40', permiso: 'sin-pausa-specs' }])
  assert.deepEqual(specsQueDetienen(raiz, e), ['FB-02'])
  // una BLOQUEADA: no sigue (espera al responsable, como siempre)
  spec('FB-02', 'BLOQUEADO: la Spec no dice el plazo\n')
  assert.equal(sinPausaTrasSpecs(raiz, e, { permiso: conLlave }).sinPausa, false)
  // todas listas (con preguntas abiertas que no bloquean): sigue
  spec('FB-02', 'Estado: LISTA\n- C1 · algo\n\n## 7. Preguntas abiertas\n- ¿Horas o días? **Bloquea:** no\n')
  r = sinPausaTrasSpecs(raiz, e, { permiso: conLlave })
  assert.equal(r.sinPausa, true)
  assert.match(r.motivo, /ninguna spec quedó BLOQUEADA/)
  assert.equal(siguienteBloque(e, { sinPausa: r.sinPausa }).accion, 'construir')
  assert.equal(siguienteBloque(e).accion, 'respuestas', 'sin llave, la pausa de siempre')
  // sin llave, sin permiso o si leerla falla: la pausa de siempre
  assert.equal(sinPausaTrasSpecs(raiz, e, { permiso: () => ({ ok: false }) }).sinPausa, false)
  assert.equal(sinPausaTrasSpecs(raiz, e, { permiso: () => { throw new Error('sin git') } }).sinPausa, false)
  assert.equal(sinPausaTrasSpecs(raiz, e).sinPausa, false, 'una carpeta temporal no tiene llave en ningún remoto')
  // fuera de ese momento (otra fase o etapa) ni se pregunta
  const antes = pedidos.length
  assert.equal(sinPausaTrasSpecs(raiz, { ...e, etapa: 'spec' }, { permiso: anota }).sinPausa, false)
  assert.equal(sinPausaTrasSpecs(raiz, { ...e, tanda: { ...e.tanda, fase: 'construccion' } }, { permiso: anota }).sinPausa, false)
  assert.equal(pedidos.length, antes)
  // la línea de comandos, sin llave en el remoto: RESPUESTAS y sale 3, como hoy
  writeFileSync(join(dir, 'estado.json'), JSON.stringify(e))
  const { codigo, salida } = principal(['bloque', '40', '--raiz', raiz])
  assert.equal(codigo, 3)
  assert.match(salida, /^RESPUESTAS/)
})

test('DF-107 · sinEmpezar marca (solo como dato) el issue que trae la huella de una llave', () => {
  const issues = [
    { number: 30, title: 'Tanda: A', labels: [{ name: 'fabrica' }], body: 'x\n<!-- llave:tanda-de-prueba-20260101:A -->\n' },
    { number: 31, title: 'Normal', labels: [{ name: 'fabrica' }], body: 'sin huella' },
  ]
  assert.deepEqual(sinEmpezar(issues, []), [{ numero: '30', titulo: 'Tanda: A', llave: true }, { numero: '31', titulo: 'Normal' }])
})

// ── con git de verdad: un origin falso con ramas de tareas ───────────────────
const GIT = elegirGit()
const hayGit = !spawnSync(GIT, ['--version'], { stdio: 'ignore' }).error
const ID = ['-c', 'user.name=prueba', '-c', 'user.email=prueba@ejemplo.invalid', '-c', `init.defaultBranch=${INT}`, '-c', 'core.autocrlf=false']

function armarOrigen() {
  const base = tmpLimpio('fabrica-frenos-')
  const g = (cwd, ...a) => {
    const r = spawnSync(GIT, [...ID, ...a], { cwd, encoding: 'utf8' })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
    return r.stdout
  }
  const escribir = (raiz, ruta, contenido) => {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
    writeFileSync(join(raiz, ruta), typeof contenido === 'string' ? contenido : JSON.stringify(contenido))
  }
  const origen = join(base, 'origen.git')
  const trabajo = join(base, 'trabajo')
  g(base, 'init', '-q', '--bare', origen)
  g(base, 'init', '-q', trabajo)
  escribir(trabajo, 'README.md', 'hola\n')
  escribir(trabajo, 'lib/a.ts', 'a\n')
  g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'inicio')
  g(trabajo, 'remote', 'add', 'origin', origen)
  g(trabajo, 'push', '-q', 'origin', INT)
  const tarea = (rama, id, etapa, { spec = [], cambia = [], espera = null, tanda } = {}) => {
    g(trabajo, 'switch', '-q', '-c', rama, INT)
    escribir(trabajo, `.fabrica/tareas/${id}/estado.json`, { id, titulo: `tarea ${id}`, rama, etapa, vueltas: 1, espera, tanda })
    escribir(trabajo, `.fabrica/tareas/${id}/01-spec.md`, SPEC(...spec))
    for (const f of cambia) escribir(trabajo, f, `cambio de ${id}\n`)
    g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', `tarea ${id}`)
    g(trabajo, 'push', '-q', 'origin', rama)
    g(trabajo, 'switch', '-q', INT)
  }
  tarea('fabrica/7-uno', '7', 'construccion', { spec: ['`lib/a.ts`'], cambia: ['lib/b.ts'] })
  tarea('fabrica/9-dos', '9', 'cerrada', { spec: ['`lib/c.ts`'] })
  tarea('claude/sesion-x', '11', 'recepcion', { espera: { motivo: 'sin cupo', desde: 'x', ultima: 'x' } })
  tarea('fabrica/5-vieja', '5', 'cerrada', { spec: ['`lib/a.ts`'] })
  g(trabajo, 'merge', '-q', '--no-ff', '-m', 'merge 5', 'fabrica/5-vieja'); g(trabajo, 'push', '-q', 'origin', INT)
  // rama del bibliotecario con una carpeta de tarea copiada: no es una tarea
  g(trabajo, 'switch', '-q', '-c', 'fabrica/bitacora', INT)
  escribir(trabajo, '.fabrica/tareas/7/estado.json', { id: '7', rama: 'fabrica/7-uno', etapa: 'construccion' })
  g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'bitacora'); g(trabajo, 'push', '-q', 'origin', 'fabrica/bitacora')
  // la tarea propia, #8, en un clon nuevo
  const clon = join(base, 'clon')
  g(base, 'clone', '-q', '-b', INT, origen, clon)
  g(clon, 'switch', '-q', '-c', 'fabrica/8-tres')
  return { base, origen, trabajo, clon, escribir, g, tarea }
}

test('con git: lista tareas, mide cupo y detecta reservas sobre un origin falso', { skip: !hayGit && 'sin git' }, () => {
  const { base, clon, escribir } = armarOrigen()
  const corre = (...a) => principal([...a, '--raiz', clon, '--git', GIT])

  const tareas = JSON.parse(corre('tareas', '--json').salida)
  assert.deepEqual(tareas.map((t) => [t.id, t.rama, t.etapa, t.mergeada]), [
    ['5', 'fabrica/5-vieja', 'cerrada', true], ['7', 'fabrica/7-uno', 'construccion', false],
    ['9', 'fabrica/9-dos', 'cerrada', false], ['11', 'claude/sesion-x', 'recepcion', false]])
  assert.match(corre('tareas').salida, /#11 · recepcion · EN ESPERA: sin cupo · claude\/sesion-x/)
  assert.ok(tareas.every((t) => !Number.isNaN(Date.parse(t.ultimoCommit))))
  // recién subidas: con --quietas 3 solo la que espera (su sesión ya terminó, DF-051); con 0, las vivas no
  // mergeadas ni terminadas, la que espera primero
  assert.match(corre('tareas', '--quietas', '3').salida, /^#11 · recepcion · EN ESPERA: sin cupo · claude\/sesion-x · tarea 11 · sin lease \(último commit hace \d+ min\)$/)
  assert.deepEqual(JSON.parse(corre('tareas', '--quietas', '0', '--json').salida).map((t) => t.id), ['11', '7'])

  // cupo solo con git: #9 abrió PR y no está en dev (#5 sí está en dev)
  assert.equal(corre('cupo').codigo, SIGUE)
  let r = corre('cupo', '--tope', '1')
  assert.equal(r.codigo, ESPERA)
  assert.match(r.salida, /1 de 1 PR abiertos de la factory \(fuente: git\)/)
  assert.match(r.salida, /Motivo para «esperar»: sin cupo/)
  // con la lista de GitHub
  const prs = join(base, 'prs.json')
  writeFileSync(prs, JSON.stringify([pr(91, 'fabrica/9-dos'), pr(92, 'fabrica/bitacora'), pr(93, 'claude/sesion-x', { labels: [{ name: 'fabrica' }] })]))
  r = corre('cupo', '--prs', prs, '--tope', '2')
  assert.equal(r.codigo, ESPERA)
  assert.match(r.salida, /PR #91 · fabrica\/9-dos/)

  // nuevas: el issue #7 ya tiene rama; el #30 no
  const issues = join(base, 'issues.json')
  writeFileSync(issues, JSON.stringify([{ number: 7, labels: [{ name: 'fabrica' }] }, { number: 30, title: 'treinta', labels: [{ name: 'fabrica' }] }]))
  assert.equal(corre('nuevas', '--issues', issues).salida, '#30 · treinta')
  assert.throws(() => corre('nuevas'), /necesita --issues/)

  // reservas de #8: lib/a.ts lo tiene #7 (más bajo) → espera; lib/c.ts lo tiene #9 (más alto) → cede
  escribir(clon, '.fabrica/tareas/8/01-spec.md', SPEC('`lib/a.ts`', '`lib/c.ts`'))
  r = corre('reservas', '8')
  assert.equal(r.codigo, ESPERA, r.salida)
  assert.match(r.salida, /#7 \(fabrica\/7-uno\) tiene reservados: lib\/a\.ts/)
  assert.match(r.salida, /#9 \(más nuevo\) comparte lib\/c\.ts: esperará a #8/)
  assert.match(r.salida, /Motivo para «esperar»: archivos reservados por #7: lib\/a\.ts/)
  // también cuenta lo que #7 cambió de verdad (lib/b.ts), aunque su spec no lo nombre
  escribir(clon, '.fabrica/tareas/8/01-spec.md', SPEC('`lib/b.ts`'))
  assert.equal(corre('reservas', '8').codigo, ESPERA)
  // sin archivos en común, sigue
  escribir(clon, '.fabrica/tareas/8/01-spec.md', SPEC('`components/otro.tsx`'))
  r = corre('reservas', '8')
  assert.equal(r.codigo, SIGUE, r.salida)
  assert.match(r.salida, /Archivos de #8: components\/otro\.tsx/)
})

test('DF-060 · C8: dos ramas vivas del mismo issue → la más nueva es DUPLICADA y su reserva no sigue', () => {
  const t = (rama, iniciada, extra = {}) => ({ id: '41', rama, iniciada, etapa: 'construccion', mergeada: false, archivos: [], ...extra })
  const lista = marcarDuplicadas([t('fabrica/41-b', '2026-11-05T12:00:00Z'), t('fabrica/41-a', '2026-11-05T10:00:00Z'), t('fabrica/41-c', '2026-11-04T00:00:00Z', { mergeada: true })])
  assert.deepEqual(lista.map((x) => [x.rama, x.duplicada ?? false, x.original ?? null]),
    [['fabrica/41-b', true, 'fabrica/41-a'], ['fabrica/41-a', false, null], ['fabrica/41-c', false, null]])
  assert.equal(empezoAntes({ rama: 'x/a', iniciada: null }, { rama: 'x/b', iniciada: null }), true) // sin fechas, por nombre
  // la propia es la más nueva → no sigue, duplicada; la propia es la más vieja → sigue
  let r = revisarReservas({ id: '41', propios: [], otras: [t('fabrica/41-a', '2026-11-05T10:00:00Z')], rama: 'fabrica/41-b', iniciada: '2026-11-05T12:00:00Z' })
  assert.deepEqual([r.sigue, r.duplicada], [false, { rama: 'fabrica/41-a' }])
  r = revisarReservas({ id: '41', propios: [], otras: [t('fabrica/41-b', '2026-11-05T12:00:00Z')], rama: 'fabrica/41-a', iniciada: '2026-11-05T10:00:00Z' })
  assert.deepEqual([r.sigue, r.duplicada], [true, null])
  // una gemela ya en dev o terminada no cuenta; sin rama propia conocida, tampoco (como antes)
  assert.equal(revisarReservas({ id: '41', propios: [], otras: [t('fabrica/41-a', '2026-11-05T10:00:00Z', { mergeada: true })], rama: 'fabrica/41-b', iniciada: '2026-11-05T12:00:00Z' }).sigue, true)
  assert.equal(revisarReservas({ id: '41', propios: [], otras: [t('fabrica/41-a', '2026-11-05T10:00:00Z', { etapa: 'bloqueada' })], rama: 'fabrica/41-b', iniciada: '2026-11-05T12:00:00Z' }).sigue, true)
  assert.equal(revisarReservas({ id: '41', propios: [], otras: [t('fabrica/41-a', '2026-11-05T10:00:00Z')] }).sigue, true)
})

test('con git · DF-060 · C8: tareas marca la rama duplicada y reservas la frena con «bloquear»', { skip: !hayGit && 'sin git' }, () => {
  const { clon, trabajo, escribir, g } = armarOrigen()
  const corre = (...a) => principal([...a, '--raiz', clon, '--git', GIT])
  const rama = (nombre, fecha, motor) => {
    g(trabajo, 'switch', '-q', '-c', nombre, INT)
    escribir(trabajo, '.fabrica/tareas/41/estado.json', { id: '41', titulo: 'cuarenta y uno', rama: nombre, etapa: 'construccion', vueltas: 0,
      historial: [{ etapa: 'recepcion', resultado: 'iniciada', fecha }, { etapa: 'recepcion', resultado: 'ok', fecha, ...(motor ? { motor } : {}) }] })
    g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', nombre); g(trabajo, 'push', '-q', 'origin', nombre)
    g(trabajo, 'switch', '-q', INT)
  }
  rama('fabrica/41-a', '2026-11-05T10:00:00.000Z')
  rama('fabrica/41-b', '2026-11-05T12:00:00.000Z', 'respaldo')
  const tareas = JSON.parse(corre('tareas', '--json').salida).filter((t) => t.id === '41')
  assert.deepEqual(tareas.map((t) => [t.rama, t.duplicada ?? false, t.ultimoMotor, t.ultimaMarca]), [
    ['fabrica/41-a', false, 'principal', '2026-11-05T10:00:00.000Z'], ['fabrica/41-b', true, 'respaldo', '2026-11-05T12:00:00.000Z']])
  assert.match(corre('tareas').salida, /#41 · construccion · DUPLICADA \(la tarea es fabrica\/41-a\) · fabrica\/41-b/)
  // el clon trabaja la rama nueva (41-b): no sigue y dice «bloquear»
  g(clon, 'fetch', '-q', 'origin', 'fabrica/41-b'); g(clon, 'switch', '-q', '-c', 'fabrica/41-b', 'FETCH_HEAD')
  const r = corre('reservas', '41')
  assert.equal(r.codigo, ESPERA, r.salida)
  assert.match(r.salida, /^DUPLICADA · la tarea #41 ya tiene otra rama viva \(fabrica\/41-a\)/)
  assert.match(r.salida, /Motivo para «bloquear»: /)
})

test('con git: barrido lee el libro mayor de la rama del bibliotecario mientras no entra a dev', { skip: !hayGit && 'sin git' }, () => {
  const base = tmpLimpio('fabrica-barrido-')
  const g = (cwd, ...a) => {
    const r = spawnSync(GIT, [...ID, ...a], { cwd, encoding: 'utf8' })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
    return r.stdout
  }
  const escribir = (raiz, ruta, contenido) => {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
    writeFileSync(join(raiz, ruta), typeof contenido === 'string' ? contenido : JSON.stringify(contenido))
  }
  const registro = (tareas_procesadas, ultimo_completo) => ({ version: 1, tareas_procesadas, barrido: { ultimo: ultimo_completo, ultimo_completo }, firmas: {} })
  const origen = join(base, 'origen.git'), trabajo = join(base, 'trabajo'), clon = join(base, 'clon')
  g(base, 'init', '-q', '--bare', origen)
  g(base, 'init', '-q', trabajo)
  escribir(trabajo, '.fabrica/aprendizajes/registro.json', registro(['27'], '2026-11-01'))
  escribir(trabajo, '.fabrica/tareas/27/aprendizajes/01-recepcion.json', { ok: 1 })
  escribir(trabajo, '.fabrica/tareas/30/aprendizajes/01-recepcion.json', { ok: 1 })
  escribir(trabajo, '.fabrica/tareas/31/estado.json', { id: '31' }) // sin capturas: no cuenta
  g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'inicio')
  g(trabajo, 'remote', 'add', 'origin', origen)
  g(trabajo, 'push', '-q', 'origin', INT)
  g(base, 'clone', '-q', '-b', INT, origen, clon)
  const corre = (...a) => principal([...a, '--raiz', clon, '--git', GIT])

  // dev: #30 sin procesar; el último completo fue ayer → completo
  let d = JSON.parse(corre('barrido', '--json', '--hoy', '2026-11-02').salida)
  assert.deepEqual([d.tipo, d.pendientes, d.registro], ['completo', ['30'], `origin/${INT}`])
  // ya hubo completo hoy → ligero (código 0)
  let r = corre('barrido', '--hoy', '2026-11-01')
  assert.equal(r.codigo, SIGUE)
  assert.match(r.salida, /^BARRIDO ligero · tareas sin procesar: #30/)

  // el bibliotecario procesó #30 en su rama, aún sin entrar a dev → se lee esa rama: nada que barrer
  g(trabajo, 'switch', '-q', '-c', 'fabrica/bitacora', INT)
  escribir(trabajo, '.fabrica/aprendizajes/registro.json', registro(['27', '30'], '2026-11-02'))
  g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'barrido'); g(trabajo, 'push', '-q', 'origin', 'fabrica/bitacora')
  r = corre('barrido', '--hoy', '2026-11-02')
  assert.equal(r.codigo, ESPERA, r.salida)
  assert.match(r.salida, /^NADA · .*origin\/fabrica\/bitacora/)

  // su PR entró a dev (la rama queda viva pero ya es ancestro de dev) → se vuelve a leer dev
  g(trabajo, 'switch', '-q', INT); g(trabajo, 'merge', '-q', '--ff-only', 'fabrica/bitacora'); g(trabajo, 'push', '-q', 'origin', INT)
  d = JSON.parse(corre('barrido', '--json', '--hoy', '2026-11-02').salida)
  assert.deepEqual([d.tipo, d.registro], ['nada', `origin/${INT}`])

  // AA4: una sesión manual sin PR deja su captura en una rama claude/captura-*: el barrido la ve
  g(trabajo, 'switch', '-q', '-c', 'claude/captura-2026-11-02-prueba', INT)
  escribir(trabajo, '.fabrica/sesiones/2026-11-02-prueba.json', { version: 2, origen: 'sesion' })
  g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'captura'); g(trabajo, 'push', '-q', 'origin', 'claude/captura-2026-11-02-prueba')
  g(trabajo, 'switch', '-q', INT)
  d = JSON.parse(corre('barrido', '--json', '--hoy', '2026-11-02').salida)
  assert.deepEqual([d.tipo, d.sesiones_pendientes], ['ligero', [{ nombre: '2026-11-02-prueba', ref: 'origin/claude/captura-2026-11-02-prueba' }]])
  assert.match(corre('barrido', '--hoy', '2026-11-02').salida, /sesiones sin procesar: 2026-11-02-prueba/)
  // la rama de captura no es una tarea
  assert.ok(!JSON.parse(corre('tareas', '--json').salida).some((t) => t.rama.startsWith('claude/captura-')))

  // sin libro mayor legible: error (código 1 en la CLI), nunca «nada»
  g(trabajo, 'rm', '-q', '.fabrica/aprendizajes/registro.json'); g(trabajo, 'commit', '-q', '-m', 'sin registro'); g(trabajo, 'push', '-q', 'origin', INT)
  assert.throws(() => corre('barrido'), /no pude leer .*registro\.json/)
  assert.throws(() => corre('barrido', '--hoy', '2-11-2026'), /AAAA-MM-DD/)
})

test('línea de comandos: códigos de salida y uso incorrecto', { skip: !hayGit && 'sin git' }, () => {
  const { clon } = armarOrigen()
  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', clon, '--git', GIT], { encoding: 'utf8' })
  let r = corre('cupo', '--tope', '1')
  assert.equal(r.status, ESPERA, r.stderr)
  assert.match(r.stdout, /^ESPERA · sin cupo/)
  r = corre('cupo')
  assert.equal(r.status, SIGUE, r.stderr)
  assert.equal(corre('nada').status, 2)
  assert.equal(corre('reservas').status, 2)
  assert.equal(corre('cupo', '--tope', '0').status, 2)
  r = corre('cupo', '--prs', join(clon, 'no-existe.json'))
  assert.equal(r.status, 1)
  assert.match(r.stderr, /no pude leer la lista de PR/)
  assert.equal(corre('bloque').status, 2)
  assert.equal(corre('bloque', '8', '--desde', '0').status, 2)
  r = corre('bloque', '8') // #8 no tiene estado.json en el clon
  assert.equal(r.status, 1)
  assert.match(r.stderr, /no pude leer .*estado\.json/)
})

const RAMA_TANDA = 'fabrica/40-tanda-panel'
/** Sube a la rama de la tanda un estado.json nuevo (lo que haría el director tras cada etapa, DF-020). */
function subirEstadoTanda({ g, trabajo, escribir }, estado) {
  g(trabajo, 'switch', '-q', RAMA_TANDA)
  escribir(trabajo, '.fabrica/tareas/40/estado.json', { id: '40', titulo: 'tanda 40', rama: RAMA_TANDA, vueltas: 0, espera: null, ...estado })
  g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'estado tanda'); g(trabajo, 'push', '-q', 'origin', RAMA_TANDA)
  g(trabajo, 'switch', '-q', INT)
}

test('con git · T5 (listo cuando): una tarea que toca un archivo de la tanda espera hasta que la tanda entra a dev', { skip: !hayGit && 'sin git' }, () => {
  const o = armarOrigen()
  const { clon, escribir, g, trabajo, tarea } = o
  const bloques = [
    bloqueEj(1, 'acceso', { resultado: 'listo', commit: 'abc', archivos: ['app/panel/acceso.ts', 'lib/b.ts'] }),
    bloqueEj(2, 'lista', { etapa: 'construccion', vueltas: 1, archivos: ['app/panel/lista.tsx'] }),
    bloqueEj(3, 'detalle', { archivos: ['app/panel/detalle.tsx'] }), // aún sin construir: igual queda reservado
  ]
  tarea(RAMA_TANDA, '40', 'construccion', { cambia: ['app/panel/acceso.ts'], tanda: tandaEj(bloques, { bloque_actual: 2 }) })
  const corre = (...a) => principal([...a, '--raiz', clon, '--git', GIT])
  assert.match(corre('tareas').salida, /#40 · construccion · tanda construccion bloque 2\/3 · fabrica\/40-tanda-panel/)

  // la tanda revisa sus reservas al inicio: #7 (suelta, más baja, en curso) cambió lib/b.ts → cede a la tanda
  g(clon, 'fetch', '-q', 'origin'); g(clon, 'switch', '-q', '--detach', `origin/${RAMA_TANDA}`)
  let r = corre('reservas', '40')
  assert.equal(r.codigo, SIGUE, r.salida)
  assert.match(r.salida, /Archivos de la tanda #40: .*app\/panel\/detalle\.tsx/)
  assert.match(r.salida, /#7 comparte lib\/b\.ts: esperará a la tanda #40/)
  g(clon, 'switch', '-q', 'fabrica/8-tres')

  // #8 (número más bajo que la tanda) toca un archivo del bloque 3 → espera
  escribir(clon, '.fabrica/tareas/8/01-spec.md', SPEC('`app/panel/detalle.tsx`'))
  r = corre('reservas', '8')
  assert.equal(r.codigo, ESPERA, r.salida)
  assert.ok(r.salida.includes(`#40 (fabrica/40-tanda-panel) tiene reservados: app/panel/detalle.tsx (es una tanda: espera a que entre a ${INT})`), r.salida)
  assert.match(r.salida, /Motivo para «esperar»: archivos reservados por #40 \(tanda\): app\/panel\/detalle\.tsx/)
  // una spec por bloque (01-spec-<RF>.md) también reserva, aunque estado.json todavía no liste el archivo
  subirEstadoTanda(o, { etapa: 'construccion', tanda: tandaEj(bloques, { bloque_actual: 2 }) })
  g(trabajo, 'switch', '-q', RAMA_TANDA)
  escribir(trabajo, '.fabrica/tareas/40/01-spec-RF-3.md', SPEC('`app/panel/acciones.tsx`'))
  g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'spec bloque'); g(trabajo, 'push', '-q', 'origin', RAMA_TANDA)
  g(trabajo, 'switch', '-q', INT)
  escribir(clon, '.fabrica/tareas/8/01-spec.md', SPEC('`app/panel/acciones.tsx`'))
  assert.equal(corre('reservas', '8').codigo, ESPERA)

  // la tanda entra a dev → la reserva se libera y #8 sigue
  g(trabajo, 'merge', '-q', '--no-ff', '-m', 'tanda', RAMA_TANDA); g(trabajo, 'push', '-q', 'origin', INT)
  r = corre('reservas', '8')
  assert.equal(r.codigo, SIGUE, r.salida)
})

test('con git · DF-042: la tanda no reserva lo que su estado.json anotó por ponerse al día con la integración', { skip: !hayGit && 'sin git' }, () => {
  const o = armarOrigen()
  const { clon, g, trabajo, escribir, tarea } = o
  // Otra tarea ya entró a la integración con un archivo suyo: la tanda lo va a heredar al ponerse al día.
  g(trabajo, 'switch', '-q', INT) // armarOrigen deja la copia de trabajo en la rama del bibliotecario
  escribir(trabajo, 'lib/de-otra-tarea.ts', 'cambio de otra\n')
  g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'feat: archivo de otra tarea'); g(trabajo, 'push', '-q', 'origin', INT)
  // La tanda sale de esa integración (igual que después del merge) y su estado.json anota los dos archivos: el ajeno,
  // idéntico a la integración, y el suyo de verdad. Hasta 1.1.16 el cierre del bloque anotaba los dos.
  const bloques = [bloqueEj(1, 'acceso', { resultado: 'listo', commit: 'abc', archivos: ['lib/de-otra-tarea.ts', 'lib/suyo.ts'] })]
  tarea(RAMA_TANDA, '40', 'construccion', { cambia: ['lib/suyo.ts'], tanda: tandaEj(bloques) })

  g(clon, 'fetch', '-q', 'origin')
  const git = (a) => {
    const r = spawnSync(GIT, [...ID, ...a], { cwd: clon, encoding: 'utf8' })
    if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`)
    return r.stdout
  }
  const t = { id: '40', rama: RAMA_TANDA, ref: `origin/${RAMA_TANDA}`, tanda: resumenTanda(tandaEj(bloques)) }
  assert.deepEqual(archivosDeRama(git, t, `origin/${INT}`), ['lib/suyo.ts'])

  // Sin poder mirar la integración (ref que no está) no se descuenta nada: queda el comportamiento de antes.
  assert.deepEqual(archivosDeRama(git, t, 'origin/no-existe'), ['lib/de-otra-tarea.ts', 'lib/suyo.ts'])

  // Lo que la tanda declara en su spec se reserva aunque no difiera de la integración: es intención, no un merge.
  g(trabajo, 'switch', '-q', RAMA_TANDA)
  escribir(trabajo, '.fabrica/tareas/40/01-spec-RF-1.md', SPEC('`lib/de-otra-tarea.ts`'))
  g(trabajo, 'add', '-A'); g(trabajo, 'commit', '-q', '-m', 'spec bloque'); g(trabajo, 'push', '-q', 'origin', RAMA_TANDA)
  g(trabajo, 'switch', '-q', INT)
  g(clon, 'fetch', '-q', 'origin')
  assert.deepEqual(archivosDeRama(git, t, `origin/${INT}`), ['lib/de-otra-tarea.ts', 'lib/suyo.ts'])
})

test('con git · T3 (listo cuando): se corta la sesión a mitad de tanda y la siguiente retoma el bloque correcto', { skip: !hayGit && 'sin git' }, () => {
  const o = armarOrigen()
  const { base, origen, g, tarea } = o
  const b = (k, nombre, extra) => bloqueEj(k, nombre, extra)
  // la sesión 1 cerró el bloque 1 y se cortó a mitad del 2 (su última subida fue la etapa «gate» del bloque 2)
  tarea(RAMA_TANDA, '40', 'construccion', { tanda: tandaEj([b(1, 'acceso', { resultado: 'listo', commit: 'abc' }),
    b(2, 'lista', { etapa: 'gate', vueltas: 1 }), b(3, 'detalle'), b(4, 'pdf')], { bloque_actual: 2 }) })

  // la sesión 2 parte de cero: un clon nuevo de la rama de la tanda
  const nueva = join(base, 'nueva')
  g(base, 'clone', '-q', '-b', RAMA_TANDA, origen, nueva)
  const corre = (...a) => principal([...a, '--raiz', nueva, '--git', GIT])
  // recién subida: el candado de 3 h la protege (otra sesión podría estar en ella); solo sale #11, que espera (DF-051)
  assert.deepEqual(JSON.parse(corre('tareas', '--quietas', '3', '--json').salida).map((t) => t.id), ['11'])
  let r = corre('bloque', '40')
  assert.equal(r.codigo, SIGUE, r.salida)
  assert.match(r.salida, /^BLOQUE 2\/4 «lista» · RF: RF-2 · etapa: gate · vueltas: 1 · 1 de 4 bloques cerrados/)
  assert.match(r.salida, /se rehace solo este, desde su etapa/)

  // otro corte, justo después de cerrar el bloque 2 y antes de pasar al 3: retoma el 3 (no repite el 2)
  subirEstadoTanda(o, { etapa: 'construccion', tanda: tandaEj([b(1, 'acceso', { resultado: 'listo' }), b(2, 'lista', { resultado: 'parcial', causa: 'duda de producto' }),
    b(3, 'detalle'), b(4, 'pdf')], { bloque_actual: 2 }) })
  g(nueva, 'pull', '-q', 'origin', RAMA_TANDA)
  assert.match(corre('bloque', '40').salida, /^BLOQUE 3\/4 «detalle» · RF: RF-3 · etapa: recepcion/)

  // la sesión empezó en el bloque 1 y ya cerró 3: relevo (código 3) con el motivo para «esperar»
  subirEstadoTanda(o, { etapa: 'construccion', tanda: tandaEj([b(1, 'acceso', { resultado: 'listo' }), b(2, 'lista', { resultado: 'parcial' }),
    b(3, 'detalle', { resultado: 'listo' }), b(4, 'pdf')], { bloque_actual: 4 }) })
  g(nueva, 'pull', '-q', 'origin', RAMA_TANDA)
  const cli = spawnSync(process.execPath, [SCRIPT, 'bloque', '40', '--desde', '1', '--raiz', nueva, '--git', GIT], { encoding: 'utf8' })
  assert.equal(cli.status, ESPERA, cli.stderr)
  assert.match(cli.stdout, /^RELEVO · esta sesión ya cerró 3 bloques \(1, 2, 3; tope 3\)/)
  assert.match(cli.stdout, /Motivo para «esperar»: relevo de sesión: sigue bloque 4\/4 «pdf»/)
  assert.equal(corre('bloque', '40', '--desde', '3').codigo, SIGUE) // empezó en el 3: solo cerró uno

  // el director deja la tanda en relevo y sube: el reanudador la toma al tiro, antes que las de número más bajo
  subirEstadoTanda(o, { etapa: 'construccion', espera: { motivo: `${MOTIVO_RELEVO}: sigue bloque 4/4 «pdf»`, desde: 'x', ultima: 'x' },
    tanda: tandaEj([b(1, 'acceso', { resultado: 'listo' }), b(2, 'lista', { resultado: 'parcial' }), b(3, 'detalle', { resultado: 'listo' }), b(4, 'pdf')], { bloque_actual: 4 }) })
  const lista = JSON.parse(corre('tareas', '--quietas', '3', '--json').salida)
  assert.deepEqual(lista.map((t) => t.id), ['40', '11']) // el relevo primero; después la que espera por cupo (DF-051)
  assert.deepEqual(lista[0].tanda, { fase: 'construccion', bloque_actual: 4, total: 4, archivos: [] })
  assert.deepEqual(JSON.parse(corre('tareas', '--quietas', '0', '--json').salida).map((t) => t.id), ['40', '11', '7'])
})

// Eventos de `gh api repos/<repo>/issues/<PR>/events` (forma de la API REST de GitHub).
const evento = (event, minuto, { login = 'responsable', tipo = 'User', etiqueta = ETIQUETA_REVISION } = {}) =>
  ({ event, label: { name: etiqueta }, actor: { login, type: tipo }, created_at: `2026-11-03T10:${String(minuto).padStart(2, '0')}:00Z` })

test('T3 · senalConstruir: a construir solo si una persona quitó la etiqueta de revisión que se había puesto', () => {
  const puesta = evento('labeled', 0, { login: 'director-bot', tipo: 'Bot' }) // la pone la sesión al abrir el borrador
  assert.equal(senalConstruir([puesta]).construir, false) // sigue puesta: espera las respuestas
  let s = senalConstruir([puesta, evento('unlabeled', 30)])
  assert.deepEqual([s.construir, s.quien, s.fecha], [true, 'responsable', '2026-11-03T10:30:00Z'])
  // desordenados como vengan: manda la hora; se volvió a poner después → espera de nuevo
  assert.equal(senalConstruir([evento('labeled', 40), evento('unlabeled', 30), puesta]).construir, false)
  // otra etiqueta, un bot que la quita, o quitarla sin que nunca se pusiera → no es la señal
  assert.equal(senalConstruir([puesta, evento('unlabeled', 30, { etiqueta: 'otra' })]).construir, false)
  assert.match(senalConstruir([puesta, evento('unlabeled', 30, { login: 'github-actions[bot]', tipo: 'Bot' })]).motivo, /no una persona/)
  assert.match(senalConstruir([evento('unlabeled', 30)]).motivo, /sin haberse puesto/)
  assert.match(senalConstruir([]).motivo, /nunca tuvo la etiqueta/)
  assert.equal(senalConstruir(null).construir, false)
})

test('T3 · línea de comandos: una tanda detenida tras «solo specs» no se construye hasta la señal (sin red)', () => {
  const base = tmpLimpio('fabrica-respuestas-')
  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', base], { encoding: 'utf8' })
  mkdirSync(join(base, '.fabrica', 'tareas', '40'), { recursive: true })
  writeFileSync(join(base, '.fabrica', 'tareas', '40', 'estado.json'), JSON.stringify({ id: '40', titulo: 'Tanda: panel', rama: RAMA_TANDA,
    etapa: 'pruebas', vueltas: 0, espera: null, tanda: tandaEj([bloqueEj(1, 'acceso', { etapa: 'spec' }), bloqueEj(2, 'lista', { etapa: 'spec' })], { fase: 'specs' }) }))
  let r = corre('bloque', '40')
  assert.equal(r.status, ESPERA, r.stderr)
  assert.match(r.stdout, /^RESPUESTAS · la fase «solo specs» de la tanda #40 terminó/)

  const eventos = join(base, 'eventos.json')
  writeFileSync(eventos, JSON.stringify([evento('labeled', 0, { login: 'director-bot', tipo: 'Bot' })]))
  r = corre('respuestas', '--eventos', eventos)
  assert.equal(r.status, ESPERA, r.stderr)
  assert.match(r.stdout, /^ESPERA · la etiqueta .* sigue puesta/)
  writeFileSync(eventos, JSON.stringify([evento('labeled', 0, { login: 'director-bot', tipo: 'Bot' }), evento('unlabeled', 45)]))
  r = corre('respuestas', '--eventos', eventos)
  assert.equal(r.status, SIGUE, r.stderr)
  assert.match(r.stdout, /^CONSTRUIR · responsable quitó la etiqueta/)
  assert.equal(JSON.parse(corre('respuestas', '--eventos', eventos, '--json').stdout).construir, true)
  assert.equal(corre('respuestas').status, 2)
  writeFileSync(eventos, '{"message":"Not Found"}')
  r = corre('respuestas', '--eventos', eventos)
  assert.equal(r.status, 1) // no es una lista: error, nunca «construir»
  assert.match(r.stderr, /no es una lista de eventos/)
})

// ── DF-067 · F4 y F5 (7-nov-2026) ─────────────────────────────────────────────────────────────────
test('DF-067 · cupo: un PR con conflicto o listo sin auto-merge hace 1 h no ocupa el cupo de trabajo (va a la cola)', () => {
  const ahora = Date.parse('2026-11-07T12:00:00Z')
  const hace = (min) => new Date(ahora - min * 60e3).toISOString()
  const conflicto = pr(11, 'fabrica/11-a', { labels: [{ name: ETIQUETA_CONFLICTO }], auto_merge: { merge_method: 'merge' }, created_at: hace(300) })
  const detenido = pr(12, 'fabrica/12-b', { auto_merge: null, created_at: hace(MINUTOS_SIN_AUTO_MERGE) }) // auditoría vieja: no entra solo
  const recien = pr(13, 'fabrica/13-c', { auto_merge: null, created_at: hace(5) }) // auto-merge.yml todavía no corre
  const enCamino = pr(14, 'fabrica/14-d', { auto_merge: { merge_method: 'merge' }, created_at: hace(300) }) // GitHub lo mergea con el gate verde
  const borrador = pr(15, 'fabrica/15-t', { draft: true, auto_merge: null, created_at: hace(300), title: '[TANDA] x (#15)' }) // tanda en curso
  const aMano = pr(16, 'fabrica/16-e') // lista sin el campo auto_merge: no se adivina
  assert.deepEqual([conflicto, detenido, recien, enCamino, borrador, aMano].map((p) => claseDePr(p, { ahora })),
    ['conflicto', 'detenido', 'activo', 'activo', 'activo', 'activo'])
  // el 6-nov: 5 PR y la factory parada; ahora los que no avanzan solos van a la cola y hay cupo
  const prs = [conflicto, detenido, ...[1, 2, 3].map((n) => pr(n, `fabrica/${n}-x`, { auto_merge: null, created_at: hace(600) })), recien]
  const c = contarCupo({ prs, tope: 5, topeRevision: 10, ahora })
  assert.deepEqual([c.abiertos.map((x) => x.numero), c.esperanRevision.length, c.hayCupo], [[13], 5, true])
  // la protección sigue: 5 que sí van entrando solos llenan el cupo, y la cola tiene su tope
  const cinco = [1, 2, 3, 4, 5].map((n) => pr(n, `fabrica/${n}-y`, { auto_merge: { merge_method: 'merge' }, created_at: hace(90) }))
  assert.equal(contarCupo({ prs: cinco, tope: 5, ahora }).hayCupo, false)
  assert.equal(contarCupo({ prs: prs.slice(0, 5), tope: 5, topeRevision: 5, ahora }).hayCupo, false)
})

test('DF-067 · cupo solo con git: una tarea cerrada que no entra en 2 h espera a una persona y va a la cola', () => {
  const ahora = Date.parse('2026-11-07T12:00:00Z')
  const hace = (h) => new Date(ahora - h * 3600e3).toISOString()
  const tareas = [
    { id: '1', rama: 'fabrica/1-a', etapa: 'cerrada', mergeada: false, ultimoCommit: hace(0.5) }, // el auto-merge puede entrar
    { id: '2', rama: 'fabrica/2-b', etapa: 'cerrada', mergeada: false, ultimoCommit: hace(HORAS_SIN_ENTRAR) },
    { id: '3', rama: 'fabrica/3-c', etapa: 'cerrada', mergeada: false, ultimoCommit: null }, // sin fecha: no se adivina
  ]
  const c = contarCupo({ tareas, tope: 2, ahora })
  assert.deepEqual(c.abiertos.map((x) => x.rama), ['fabrica/1-a', 'fabrica/3-c'])
  assert.deepEqual(c.esperanRevision.map((x) => [x.rama, x.clase]), [['fabrica/2-b', 'detenido']])
  assert.equal(c.hayCupo, false) // 2 de 2 activos
})

test('DF-067 · F5: una tarea bloqueada no reserva archivos (con o sin la lista de PR)', () => {
  const bloqueada = { id: '172', rama: 'fabrica/172-x', etapa: 'bloqueada', mergeada: false, archivos: ['lib/a.ts'] }
  assert.equal(revisarReservas({ id: '300', propios: ['lib/a.ts'], otras: [bloqueada] }).sigue, true)
  assert.equal(revisarReservas({ id: '300', propios: ['lib/a.ts'], otras: [bloqueada], prs: [pr(341, 'fabrica/172-x', { draft: true, title: '[BLOQUEADO] x (#172)' })] }).sigue, true)
  // una cerrada con su PR abierto (espera a Sergio) sí sigue reservando: va a entrar
  const cerrada = { ...bloqueada, etapa: 'cerrada' }
  assert.equal(revisarReservas({ id: '300', propios: ['lib/a.ts'], otras: [cerrada], prs: [pr(341, 'fabrica/172-x')] }).sigue, false)
})

test('DF-067 · F5: una espera por reserva se marca liberada cuando lo que esperaba entró o se bloqueó, y se retoma primero', () => {
  const ahora = Date.parse('2026-11-06T10:00:00Z')
  const motivo = (m) => ({ motivo: m, desde: '2026-11-05T20:00:00Z' })
  const t280 = { id: '280', rama: 'fabrica/280-a', etapa: 'cerrada', mergeada: true }
  const t281 = { id: '281', rama: 'fabrica/281-b', etapa: 'cerrada', mergeada: false }
  const t282 = { id: '282', rama: 'fabrica/282-c', etapa: 'pruebas', mergeada: false, espera: motivo('archivos reservados por #280: lib/a.ts') }
  const t283 = { id: '283', rama: 'fabrica/283-d', etapa: 'pruebas', mergeada: false, espera: motivo('archivos reservados por #280, #281: lib/a.ts, lib/b.ts') }
  const t279 = { id: '279', rama: 'fabrica/279-e', etapa: 'pruebas', mergeada: false, espera: motivo('archivos reservados por #281 (tanda): lib/b.ts') }
  const t278 = { id: '278', rama: 'fabrica/278-f', etapa: 'recepcion', mergeada: false, espera: motivo('sin cupo: 5 PR abiertos de la factory (tope 5)') }
  const tareas = [t280, t281, t282, t283, t279, t278]
  assert.equal(esperaLiberada(t282, tareas), true) // #280 ya está en dev
  assert.equal(esperaLiberada(t283, tareas), false) // #281 sigue viva
  assert.equal(esperaLiberada(t279, [...tareas.filter((t) => t !== t281), { ...t281, etapa: 'bloqueada' }]), true)
  assert.equal(esperaLiberada(t278, tareas), false) // el cupo se revisa con la lista de PR, no aquí
  assert.equal(esperaLiberada({ espera: motivo('archivos reservados por #999: x') }, tareas), true) // sin rama: nada la frena
  // la liberada va primero entre las esperas, aunque su número sea más alto
  assert.deepEqual(paraRetomar(tareas, { horas: 3, ahora }).map((t) => t.id), ['282', '278', '279', '283'])
})

test('DF-109 · paraRetomar con latido: lease vivo no se toca; libre o vencido y sin commit en 20 min, sí; sin latido, 3 h', () => {
  const ahora = Date.parse('2026-12-07T12:00:00Z')
  const hace = (min) => new Date(ahora - min * 60e3).toISOString()
  const t = (id, extra) => ({ id, etapa: 'construccion', rama: `fabrica/${id}-x`, mergeada: false, espera: null, ultimoCommit: hace(30), ...extra })
  const tareas = [
    t('1', { ultimoLatido: { estado: 'vivo', hora: hace(5), sesion: 's1' } }), // alguien late: no
    t('2', { ultimoLatido: { estado: 'vivo', hora: hace(25), sesion: 's2' } }), // vencido y 30 min sin commit: sí
    t('3', { ultimoLatido: { estado: 'libre', hora: hace(25) }, ultimoCommit: hace(10) }), // libre pero commit reciente: aún no
    t('4', { ultimoLatido: null, ultimoCommit: hace(60) }), // rama vieja sin lease: 3 h
    t('5', { ultimoLatido: null, ultimoCommit: hace(200) }), // rama vieja quieta 3 h 20 min: sí
    t('6', { ultimoLatido: { estado: 'vivo', hora: hace(2) }, espera: { motivo: `${MOTIVO_RELEVO} · corte: límite de uso` } }), // relevo con lease vivo: no
    t('7', { ultimoLatido: { estado: 'libre', hora: hace(1) }, espera: { motivo: `${MOTIVO_RELEVO} · tras bloque 3/6` }, ultimoCommit: hace(1) }), // relevo libre: primero
  ]
  assert.deepEqual(paraRetomar(tareas, { horas: 3, venceMin: 20, ahora }).map((x) => x.id), ['7', '2', '5'])
})
