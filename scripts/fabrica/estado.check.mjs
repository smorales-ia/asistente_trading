// Pruebas de scripts/fabrica/estado.mjs con el runner de Node (sin dependencias):
//   node --test scripts/fabrica/estado.check.mjs
// Cada prueba trabaja en una carpeta temporal propia: nunca toca .fabrica/ del repo.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { tmpLimpio } from './tmp-limpio.mjs'
import { PASOS_COMPLETOS, PASOS_LIVIANOS } from './alcance.mjs'
import {
  ARCHIVO_RESUMEN, avanzar, bloquear, bloquearBloque, candadoTanda, carpetaBloque, carpetaTarea, construir, esperar, huellaIssue, idsDelMapa, idsDeTanda, iniciar,
  leer, leerBloques, marca, MAX_VUELTAS, mezcla, motorActual, pedido, reanudar, requisitosDeTanda, respuestas, retomar, sesionActual, texto, vuelta,
  desbloquear, MAX_DESBLOQUEOS, reabrir, reparar, reparacionesPendientes,
} from './estado.mjs'
import { paraRetomar } from './frenos.mjs'
import { declaraBloqueo, lineaBloqueo } from './bloqueo.mjs'
import { configFactory } from './config.mjs'
import { elegirGit } from './riesgo.mjs'

const SCRIPT = fileURLToPath(new URL('./estado.mjs', import.meta.url))
const ID = '42'
const RAMA = 'fabrica/42-boton-guardar'
const nuevaRaiz = () => tmpLimpio('fabrica-estado-')
const escribe = (raiz, nombre, contenido) =>
  writeFileSync(join(carpetaTarea(raiz, ID), nombre), typeof contenido === 'string' ? contenido : JSON.stringify(contenido))
const rechaza = (fn, patron) => assert.throws(fn, (e) => e.name === 'Error' && patron.test(e.message))

// Informes mínimos válidos de cada etapa (el formato completo está en .fabrica/plantillas/).
const INFORMES = {
  recepcion: (r) => { escribe(r, '00-recepcion.md', '# Recepción\nEstado: LISTA\n'); escribe(r, 'contexto.md', '# Contexto\n') },
  spec: (r) => escribe(r, '01-spec.md', '# Spec\nEstado: LISTA\n- **C1** · Dado x · Cuando y · Entonces z\n'),
  pruebas: (r) => escribe(r, '02-pruebas.md', '# Pruebas\nfallan antes de construir\n'),
  construccion: (r) => escribe(r, '03-construccion.md', '# Construcción\n'),
  gate: (r, ok = true, nombres = PASOS_COMPLETOS) =>
    escribe(r, '04-gate.json', { ok, pasos: nombres.map((nombre) => ({ nombre, ok, resumen: 'x' })), fecha: new Date().toISOString() }),
  revision: (r) => {
    for (const x of ['seguridad', 'codigo', 'ux', 'ui'])
      escribe(r, `05-rev-${x}.json`, { revisor: `revisor-${x}`, veredicto: 'aprobado', hallazgos: [] })
  },
  aprobacion: (r, decision = 'listo', n = 1) => escribe(r, '06-aprobacion.json', { decision, vuelta: n, pendientes: [] }),
  riesgo: (r, nivel = 'bajo') => escribe(r, '07-riesgo.json', { nivel, motivos: [], auto_merge: nivel !== 'alto', script: {} }),
  auditoria: (r, v = 'PASA') => escribe(r, '08-auditoria.md', `VEREDICTO: ${v}\n\n| criterio | OK |\n`),
}

/** Lleva una tarea nueva hasta la etapa `hasta` (sin cerrarla). */
function llevarHasta(raiz, hasta) {
  iniciar(raiz, ID, 'Botón guardar', RAMA)
  const pasos = [['recepcion', 'ok'], ['spec', 'ok'], ['pruebas', 'rojo verificado'], ['construccion', 'ok'],
    ['gate', 'verde'], ['revision', '4 aprobados'], ['aprobacion', 'listo'], ['riesgo', 'bajo'], ['auditoria', 'PASA']]
  for (const [etapa, resultado] of pasos) {
    if (etapa === hasta) return
    INFORMES[etapa](raiz)
    avanzar(raiz, ID, etapa, resultado)
  }
}

test('iniciar crea la carpeta y el estado; no repite ni acepta ramas o ids malos', () => {
  const raiz = nuevaRaiz()
  const e = iniciar(raiz, ID, 'Botón guardar', RAMA)
  assert.equal(e.etapa, 'recepcion')
  assert.equal(e.vueltas, 0)
  assert.equal(e.riesgo, null)
  assert.equal(e.bloqueo, null)
  assert.equal('tanda' in e, false) // sin modo tanda, el estado es el de siempre (DF-041)
  assert.match(e.historial[0].fecha, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
  assert.deepEqual(readdirSync(carpetaTarea(raiz, ID)).sort(), ['aprendizajes', 'estado.json'])
  rechaza(() => iniciar(raiz, ID, 'otra', RAMA), /ya existe/)
  const otra = nuevaRaiz()
  rechaza(() => iniciar(otra, ID, 'x', 'dev'), /rama inválida/)
  rechaza(() => iniciar(otra, ID, 'x', 'fabrica/dev'), /rama inválida/)
  rechaza(() => iniciar(otra, ID, 'x', 'fabrica/7-otro-issue'), /fabrica\/42-/)
  rechaza(() => iniciar(otra, '../x', 'x', RAMA), /id inválido/)
  rechaza(() => iniciar(otra, ID, '  ', RAMA), /título/)
  assert.equal(iniciar(otra, ID, 'x', 'claude/sesion-abc').rama, 'claude/sesion-abc')
})

test('AM5: cada paso anota la sesión de la nube; fuera de la nube no anota nada', () => {
  assert.equal(sesionActual({ CLAUDE_CODE_REMOTE_SESSION_ID: 'cse_019NUukAN2tMKZJR3oBNtYaf' }), 'cse_019NUukAN2tMKZJR3oBNtYaf')
  assert.equal(sesionActual({}), null)
  assert.equal(sesionActual({ CLAUDE_CODE_REMOTE_SESSION_ID: 'x; rm -rf /' }), null) // solo letras, dígitos, _ y -
  // F1 · DF-068: se limpian las TRES variables que lee marca(), no solo la de la nube. Con FABRICA_SESION puesta
  // (el motor de respaldo, DF-060) el primer paso salía con sesión y la prueba quedaba roja solo por el entorno.
  const nombres = ['CLAUDE_CODE_REMOTE_SESSION_ID', 'FABRICA_SESION', 'FABRICA_MOTOR']
  const previo = Object.fromEntries(nombres.map((n) => [n, process.env[n]]))
  try {
    const raiz = nuevaRaiz()
    for (const n of nombres) delete process.env[n]
    iniciar(raiz, ID, 'Botón guardar', RAMA)
    process.env.CLAUDE_CODE_REMOTE_SESSION_ID = 'cse_prueba1'
    INFORMES.recepcion(raiz)
    const e = avanzar(raiz, ID, 'recepcion', 'ok')
    assert.equal(e.historial[0].sesion, undefined)
    assert.equal(e.historial[1].sesion, 'cse_prueba1')
    process.env.CLAUDE_CODE_REMOTE_SESSION_ID = 'cse_prueba2'
    bloquear(raiz, ID, 'prueba')
    const t = texto(leer(raiz, ID))
    assert.match(t, /sesiones: cse_prueba1, cse_prueba2/)
    assert.match(t, /BLOQUEADO: prueba {2}\[cse_prueba2\]/)
  } finally {
    for (const n of nombres) { if (previo[n] === undefined) delete process.env[n]; else process.env[n] = previo[n] }
  }
})

test('DF-060 · C6: el motor de respaldo anota su sesión gha_… y «motor: respaldo»; la principal no anota motor', () => {
  assert.equal(sesionActual({ FABRICA_SESION: 'gha_123_1' }), 'gha_123_1')
  assert.equal(sesionActual({ CLAUDE_CODE_REMOTE_SESSION_ID: 'cse_a', FABRICA_SESION: 'gha_1_1' }), 'cse_a') // la nube manda
  assert.equal(sesionActual({ FABRICA_SESION: 'gha 1; x' }), null)
  assert.equal(motorActual({ FABRICA_MOTOR: 'respaldo' }), 'respaldo')
  assert.equal(motorActual({ FABRICA_MOTOR: 'otro' }), 'principal')
  assert.deepEqual(marca('2026-11-05T00:00:00.000Z', { FABRICA_SESION: 'gha_123_1', FABRICA_MOTOR: 'respaldo' }),
    { fecha: '2026-11-05T00:00:00.000Z', sesion: 'gha_123_1', motor: 'respaldo' })
  assert.deepEqual(marca('2026-11-05T00:00:00.000Z', {}), { fecha: '2026-11-05T00:00:00.000Z' })
  const nombres = ['CLAUDE_CODE_REMOTE_SESSION_ID', 'FABRICA_SESION', 'FABRICA_MOTOR']
  const previo = Object.fromEntries(nombres.map((n) => [n, process.env[n]]))
  try {
    for (const n of nombres) delete process.env[n]
    const raiz = nuevaRaiz()
    iniciar(raiz, ID, 'Botón guardar', RAMA)
    process.env.FABRICA_SESION = 'gha_123_1'
    process.env.FABRICA_MOTOR = 'respaldo'
    INFORMES.recepcion(raiz)
    const e = avanzar(raiz, ID, 'recepcion', 'ok')
    assert.equal(e.historial[0].motor, undefined)
    assert.equal(e.historial[1].sesion, 'gha_123_1')
    assert.equal(e.historial[1].motor, 'respaldo')
    assert.match(texto(leer(raiz, ID)), /\[gha_123_1\] {2}\(motor respaldo\)/)
  } finally {
    for (const n of nombres) { if (previo[n] === undefined) delete process.env[n]; else process.env[n] = previo[n] }
  }
})

test('DF-060 · C7: dos cortes del respaldo marcados como relevo no cuentan como retomas sin avance', () => {
  const raiz = nuevaRaiz()
  llevarHasta(raiz, 'construccion')
  for (let i = 0; i < 3; i++) {
    esperar(raiz, ID, 'relevo de sesión · tope del motor de respaldo')
    reanudar(raiz, ID)
  }
  assert.equal(retomar(raiz, ID).vez, 1) // los relevos se reanudan: nunca suman «retomada»
})

test('AM5: la construcción no se cierra con el informe-esqueleto «Estado: EN CURSO»', () => {
  const raiz = nuevaRaiz()
  llevarHasta(raiz, 'construccion')
  escribe(raiz, '03-construccion.md', '# Construcción · vuelta 1\nEstado: EN CURSO\n- voy a tocar lib/a.ts\n')
  rechaza(() => avanzar(raiz, ID, 'construccion', 'ok'), /EN CURSO/)
  escribe(raiz, '03-construccion.md', '# Construcción · vuelta 1\nEstado: LISTA\n- lib/a.ts (M)\n')
  assert.equal(avanzar(raiz, ID, 'construccion', 'ok').etapa, 'gate')
})

test('avanza en orden hasta cerrada y guarda historial, riesgo y fechas ISO', () => {
  const raiz = nuevaRaiz()
  llevarHasta(raiz, 'pr')
  let e = leer(raiz, ID)
  assert.equal(e.etapa, 'pr')
  assert.equal(e.riesgo, 'bajo')
  e = avanzar(raiz, ID, 'pr', 'https://github.com/o/r/pull/9')
  assert.equal(e.etapa, 'cerrada')
  assert.deepEqual(e.historial.map((h) => h.etapa),
    ['recepcion', 'recepcion', 'spec', 'pruebas', 'construccion', 'gate', 'revision', 'aprobacion', 'riesgo', 'auditoria', 'pr'])
  for (const h of e.historial) assert.ok(!Number.isNaN(Date.parse(h.fecha)))
  rechaza(() => avanzar(raiz, ID, 'pr', 'otra vez'), /cerrada/)
  // escritura atómica: no quedan temporales
  assert.deepEqual(readdirSync(carpetaTarea(raiz, ID)).filter((f) => f.endsWith('.tmp')), [])
})

test('rechaza saltos, etapas inventadas y resultados vacíos', () => {
  const raiz = nuevaRaiz()
  iniciar(raiz, ID, 'x', RAMA)
  INFORMES.gate(raiz)
  rechaza(() => avanzar(raiz, ID, 'gate', 'verde'), /fuera de orden.*recepcion/)
  rechaza(() => avanzar(raiz, ID, 'despliegue', 'ok'), /etapa inválida/)
  rechaza(() => avanzar(raiz, ID, 'cerrada', 'ok'), /etapa inválida/)
  INFORMES.recepcion(raiz)
  rechaza(() => avanzar(raiz, ID, 'recepcion', ' '), /falta el resultado/)
  assert.equal(avanzar(raiz, ID, 'recepcion', 'ok').etapa, 'spec')
  rechaza(() => avanzar(raiz, ID, 'recepcion', 'ok'), /fuera de orden/)
})

// DF-036 · fabrica#5: con adjuntos (adjuntos/INDICE.md) la recepción no se cierra sin su resumen 00-adjuntos.md.
const indiceAdjuntos = (raiz) => {
  mkdirSync(join(carpetaTarea(raiz, ID), 'adjuntos'), { recursive: true })
  escribe(raiz, join('adjuntos', 'INDICE.md'), '# Adjuntos\n| n | archivo |\n|---|---|\n| 1 | pedido.docx |\n')
}

test('DF-036 · con adjuntos, «recepcion ok» exige 00-adjuntos.md; sin adjuntos, no lo pide', () => {
  const raiz = nuevaRaiz()
  iniciar(raiz, ID, 'x', RAMA)
  INFORMES.recepcion(raiz)
  indiceAdjuntos(raiz)
  rechaza(() => avanzar(raiz, ID, 'recepcion', 'ok'), /falta 00-adjuntos\.md: el pedido trae adjuntos .*DF-036/)
  assert.equal(leer(raiz, ID).etapa, 'recepcion')
  escribe(raiz, '00-adjuntos.md', '# Adjuntos\n- pedido.docx §1: resumen\n')
  assert.equal(avanzar(raiz, ID, 'recepcion', 'ok').etapa, 'spec')
  // Sin índice de adjuntos, la recepción se cierra como siempre.
  const sin = nuevaRaiz()
  iniciar(sin, ID, 'x', RAMA)
  INFORMES.recepcion(sin)
  assert.equal(avanzar(sin, ID, 'recepcion', 'ok').etapa, 'spec')
})

test('exige el informe de cada etapa, bien formado y de esta pasada', () => {
  const raiz = nuevaRaiz()
  llevarHasta(raiz, 'spec')
  rechaza(() => avanzar(raiz, ID, 'spec', 'ok'), /falta 01-spec\.md/)
  escribe(raiz, '01-spec.md', '# Spec sin criterios\n')
  rechaza(() => avanzar(raiz, ID, 'spec', 'ok'), /C1\.\.Cn/)
  escribe(raiz, '01-spec.md', '# Spec\nEstado: BLOQUEADO — falta decidir el texto del botón\n- **C1** · x\n')
  rechaza(() => avanzar(raiz, ID, 'spec', 'ok'), /declara BLOQUEADO/)
  // #408 · FA-137: un criterio que el auditor ciego no podría correr se rechaza al cerrar la spec.
  escribe(raiz, '01-spec.md', '# Spec\n- **C1** · Entonces `.fabrica/tareas/7/03-construccion.md` dice LISTA\n')
  rechaza(() => avanzar(raiz, ID, 'spec', 'ok'), /01-spec\.md · C1: nombra .*FA-137/)
  escribe(raiz, '01-spec.md', "# Spec\n- **C1** · Dado x\n  · **Verifica:** `git diff origin/dev...HEAD`\n")
  rechaza(() => avanzar(raiz, ID, 'spec', 'ok'), /C1: «git diff.*exclude/)

  const r2 = nuevaRaiz()
  llevarHasta(r2, 'gate')
  escribe(r2, '04-gate.json', '{ ok: true')
  rechaza(() => avanzar(r2, ID, 'gate', 'verde'), /no es JSON válido/)
  INFORMES.gate(r2, false)
  rechaza(() => avanzar(r2, ID, 'gate', 'verde'), /no calza/)
  assert.equal(avanzar(r2, ID, 'gate', 'rojo').etapa, 'revision')
  // con el gate en rojo la revisión puede omitirse; con el gate en verde, no
  assert.equal(avanzar(r2, ID, 'revision', 'omitida').etapa, 'aprobacion')

  const r3 = nuevaRaiz()
  llevarHasta(r3, 'revision')
  rechaza(() => avanzar(r3, ID, 'revision', 'omitida'), /gate en rojo/)
  INFORMES.revision(r3)
  escribe(r3, '05-rev-ux.json', { revisor: 'revisor-ux', veredicto: 'quizas', hallazgos: [] })
  rechaza(() => avanzar(r3, ID, 'revision', 'ok'), /veredicto «quizas»/)

  const r4 = nuevaRaiz()
  llevarHasta(r4, 'riesgo')
  escribe(r4, '07-riesgo.json', { nivel: 'alto', motivos: [], auto_merge: true, script: {} })
  rechaza(() => avanzar(r4, ID, 'riesgo', 'alto'), /auto_merge/)
  escribe(r4, '07-riesgo.json', { nivel: 'medio', motivos: [], auto_merge: false, script: {} })
  rechaza(() => avanzar(r4, ID, 'riesgo', 'medio'), /auto_merge/) // DF-057: medio lleva auto_merge true
  INFORMES.riesgo(r4, 'medio')
  rechaza(() => avanzar(r4, ID, 'riesgo', 'bajo'), /no calza/)
  assert.equal(avanzar(r4, ID, 'riesgo', 'medio').riesgo, 'medio')
  escribe(r4, '08-auditoria.md', 'Veredicto: ok\n')
  rechaza(() => avanzar(r4, ID, 'auditoria', 'PASA'), /primera línea/)
  INFORMES.auditoria(r4, 'FALLA')
  assert.equal(avanzar(r4, ID, 'auditoria', 'FALLA').etapa, 'pr')
})

// AM7 · DF-023: el carril lo calcula alcance.mjs desde la tabla «Archivos a tocar» de la spec.
const specCon = (ruta) => `# Spec\nEstado: LISTA\n\n## 4. Archivos a tocar\n| Ruta | Acción | Qué |\n|---|---|---|\n| \`${ruta}\` | modificar | |\n\n## 5. Criterios\n- **C1** · Dado x · Cuando y · Entonces z\n`

test('carril sin-codigo: pruebas omitidas, gate liviano y solo seguridad y código', () => {
  const raiz = nuevaRaiz()
  iniciar(raiz, ID, 'Guía de rutinas', RAMA)
  INFORMES.recepcion(raiz); avanzar(raiz, ID, 'recepcion', 'ok')
  escribe(raiz, '01-spec.md', specCon('docs/brain/rutinas-fabrica.md')); avanzar(raiz, ID, 'spec', 'ok')
  const e = avanzar(raiz, ID, 'pruebas', 'omitida')
  assert.equal(e.etapa, 'construccion')
  assert.equal(e.vueltas, 1)
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  INFORMES.gate(raiz, true, PASOS_LIVIANOS)
  assert.equal(avanzar(raiz, ID, 'gate', 'verde').etapa, 'revision')
  for (const x of ['seguridad', 'codigo']) escribe(raiz, `05-rev-${x}.json`, { revisor: `revisor-${x}`, veredicto: 'aprobado', hallazgos: [] })
  assert.equal(avanzar(raiz, ID, 'revision', '2 aprobados (carril sin-codigo)').etapa, 'aprobacion')
})

test('carril con código: no deja omitir pruebas, ni gate liviano, ni faltar revisores', () => {
  const raiz = nuevaRaiz()
  iniciar(raiz, ID, 'Botón guardar', RAMA)
  INFORMES.recepcion(raiz); avanzar(raiz, ID, 'recepcion', 'ok')
  escribe(raiz, '01-spec.md', specCon('components/boton-guardar.tsx')); avanzar(raiz, ID, 'spec', 'ok')
  rechaza(() => avanzar(raiz, ID, 'pruebas', 'omitida'), /solo vale en el carril sin-codigo.*completo/)
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  INFORMES.gate(raiz, true, PASOS_LIVIANOS)
  // los pasos del gate completo que el liviano no trae, de la config del repo donde corre (FB-02 · C5)
  const faltan = PASOS_COMPLETOS.filter((p) => !PASOS_LIVIANOS.includes(p))
  assert.ok(faltan.length > 0, 'el gate completo trae pasos que el liviano no')
  rechaza(() => avanzar(raiz, ID, 'gate', 'verde'), new RegExp(`faltan los pasos ${faltan.join(', ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
  INFORMES.gate(raiz); avanzar(raiz, ID, 'gate', 'verde')
  for (const x of ['seguridad', 'codigo']) escribe(raiz, `05-rev-${x}.json`, { revisor: `revisor-${x}`, veredicto: 'aprobado', hallazgos: [] })
  rechaza(() => avanzar(raiz, ID, 'revision', 'ok'), /falta 05-rev-ux\.json[\s\S]*falta 05-rev-ui\.json/)
  // lib pura (carril sin-ui): bastan seguridad y código
  const r2 = nuevaRaiz()
  iniciar(r2, ID, 'Fechas', RAMA)
  INFORMES.recepcion(r2); avanzar(r2, ID, 'recepcion', 'ok')
  escribe(r2, '01-spec.md', specCon('lib/fechas.ts')); avanzar(r2, ID, 'spec', 'ok')
  INFORMES.pruebas(r2); avanzar(r2, ID, 'pruebas', 'rojo')
  INFORMES.construccion(r2); avanzar(r2, ID, 'construccion', 'ok')
  INFORMES.gate(r2); avanzar(r2, ID, 'gate', 'verde')
  for (const x of ['seguridad', 'codigo']) escribe(r2, `05-rev-${x}.json`, { revisor: `revisor-${x}`, veredicto: 'aprobado', hallazgos: [] })
  assert.equal(avanzar(r2, ID, 'revision', '2 aprobados (carril sin-ui)').etapa, 'aprobacion')
})

test('vuelta: solo desde aprobación, vuelve a construcción y tiene tope de 3', () => {
  const raiz = nuevaRaiz()
  llevarHasta(raiz, 'aprobacion')
  rechaza(() => vuelta(nuevaRaizCon('spec'), ID), /solo se usa en la etapa aprobacion/)
  INFORMES.aprobacion(raiz, 'listo')
  rechaza(() => vuelta(raiz, ID), /no «otra_vuelta»/)
  INFORMES.aprobacion(raiz, 'otra_vuelta')
  rechaza(() => avanzar(raiz, ID, 'aprobacion', 'listo'), /usa «vuelta»/)
  assert.equal(leer(raiz, ID).vueltas, 1) // la primera construcción ya fue la vuelta 1
  for (let n = 2; n <= MAX_VUELTAS; n++) {
    const e = vuelta(raiz, ID)
    assert.equal(e.vueltas, n)
    assert.equal(e.etapa, 'construccion')
    // los informes de la pasada anterior no sirven: hay que reescribirlos
    for (const f of ['03-construccion.md', '04-gate.json', '05-rev-ui.json', '06-aprobacion.json'])
      utimesSync(join(carpetaTarea(raiz, ID), f), new Date(Date.now() - 3600e3), new Date(Date.now() - 3600e3))
    rechaza(() => avanzar(raiz, ID, 'construccion', 'ok'), /pasada anterior/)
    INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
    rechaza(() => avanzar(raiz, ID, 'gate', 'verde'), /pasada anterior/)
    INFORMES.gate(raiz); avanzar(raiz, ID, 'gate', 'verde')
    rechaza(() => avanzar(raiz, ID, 'revision', 'ok'), /05-rev-ui\.json es de una pasada anterior/)
    INFORMES.revision(raiz); avanzar(raiz, ID, 'revision', 'ok')
    INFORMES.aprobacion(raiz, 'otra_vuelta', n)
  }
  rechaza(() => vuelta(raiz, ID), /tope de 3 vueltas/) // la 4.ª no existe
  assert.equal(leer(raiz, ID).vueltas, 3)
  assert.deepEqual(leer(raiz, ID).historial.filter((h) => h.resultado.startsWith('otra_vuelta')).map((h) => h.resultado),
    ['otra_vuelta 2', 'otra_vuelta 3'])
  assert.equal(bloquear(raiz, ID, 'tres vueltas sin cerrar los pendientes').etapa, 'bloqueada')
})

function nuevaRaizCon(hasta) { const r = nuevaRaiz(); llevarHasta(r, hasta); return r }

test('bloquear desde cualquier etapa congela la tarea y guarda el motivo', () => {
  for (const etapa of ['recepcion', 'spec', 'construccion', 'aprobacion', 'auditoria', 'pr']) {
    const raiz = nuevaRaizCon(etapa)
    rechaza(() => bloquear(raiz, ID, ''), /falta el motivo/)
    const e = bloquear(raiz, ID, `sin dato en la Spec (${etapa})`)
    assert.equal(e.etapa, 'bloqueada')
    assert.deepEqual([e.bloqueo.etapa, e.bloqueo.motivo], [etapa, `sin dato en la Spec (${etapa})`])
    assert.match(e.historial.at(-1).resultado, /^BLOQUEADO: /)
    rechaza(() => avanzar(raiz, ID, etapa, 'ok'), /está bloqueada/)
    rechaza(() => bloquear(raiz, ID, 'otra'), /ya está bloqueada/)
    rechaza(() => vuelta(raiz, ID), /solo se usa en la etapa aprobacion/)
  }
  const cerrada = nuevaRaizCon('pr')
  avanzar(cerrada, ID, 'pr', '#9')
  rechaza(() => bloquear(cerrada, ID, 'tarde'), /ya está cerrada/)
})

test('ver muestra el estado legible; una tarea inexistente da error claro', () => {
  const raiz = nuevaRaizCon('gate')
  const t = texto(leer(raiz, ID))
  assert.match(t, /Tarea 42 · Botón guardar/)
  assert.match(t, /etapa: gate · vueltas: 1\/3 · riesgo: —/)
  assert.match(t, /construccion\s+ok/)
  rechaza(() => leer(raiz, '99'), /no existe la tarea «99»/)
})

test('#188 · pedido entrega el texto para lanzar al agente con la vuelta del estado, sin sumar ni restar', () => {
  const raiz = nuevaRaiz()
  iniciar(raiz, ID, 'Botón guardar', RAMA)
  assert.equal(pedido(raiz, ID), 'Tarea 42 · carpeta .fabrica/tareas/42/ · vuelta 0 · el issue está en issue.md')
  INFORMES.recepcion(raiz); avanzar(raiz, ID, 'recepcion', 'ok')
  assert.equal(pedido(raiz, ID), 'Tarea 42 · carpeta .fabrica/tareas/42/ · vuelta 0')
  INFORMES.spec(raiz); avanzar(raiz, ID, 'spec', 'ok')
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo verificado')
  assert.equal(pedido(raiz, ID), 'Tarea 42 · carpeta .fabrica/tareas/42/ · vuelta 1') // el constructor nunca va con «vuelta 0»
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  INFORMES.gate(raiz); avanzar(raiz, ID, 'gate', 'verde')
  INFORMES.revision(raiz); avanzar(raiz, ID, 'revision', '4 aprobados')
  INFORMES.aprobacion(raiz, 'otra_vuelta'); vuelta(raiz, ID)
  assert.equal(pedido(raiz, ID), 'Tarea 42 · carpeta .fabrica/tareas/42/ · vuelta 2')
  // por la línea de comandos sale igual, y bloqueada o cerrada se rechaza con código 1
  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', raiz], { encoding: 'utf8' })
  let r = corre('pedido', ID)
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout.trim(), 'Tarea 42 · carpeta .fabrica/tareas/42/ · vuelta 2')
  assert.equal(corre('pedido').status, 2)
  bloquear(raiz, ID, 'prueba')
  rechaza(() => pedido(raiz, ID), /bloqueada/)
  r = corre('pedido', ID)
  assert.equal(r.status, 1)
  assert.match(r.stderr, /RECHAZADO: .*bloqueada/)
  const r2 = nuevaRaiz()
  llevarHasta(r2, 'pr')
  avanzar(r2, ID, 'pr', 'https://github.com/o/r/pull/9')
  rechaza(() => pedido(r2, ID), /cerrada/)
})

test('línea de comandos: --raiz, salida legible y códigos de salida', () => {
  const raiz = nuevaRaiz()
  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', raiz], { encoding: 'utf8' })
  let r = corre('iniciar', ID, 'Botón guardar', RAMA)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /OK · tarea 42 iniciada/)
  r = corre('avanzar', ID, 'spec', 'ok')
  assert.equal(r.status, 1)
  assert.match(r.stderr, /RECHAZADO: fuera de orden/)
  r = corre('validar', ID)
  assert.equal(r.status, 1)
  assert.match(r.stderr, /falta 00-recepcion\.md/)
  INFORMES.recepcion(raiz)
  assert.equal(corre('validar', ID).status, 0)
  r = corre('avanzar', ID, 'recepcion', 'ok')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /→ etapa: spec/)
  r = corre('ver', ID, '--json')
  assert.equal(JSON.parse(r.stdout).etapa, 'spec')
  assert.equal(corre('bloquear', ID, 'prueba de bloqueo').status, 0)
  assert.equal(JSON.parse(readFileSync(join(carpetaTarea(raiz, ID), 'estado.json'), 'utf8')).etapa, 'bloqueada')
  assert.equal(corre('vuela', ID).status, 2)
  assert.equal(corre('avanzar', ID, 'spec').status, 2)
})

test('esperar congela la etapa sin bloquear; reanudar la libera (frenos, DF-020)', () => {
  const raiz = nuevaRaizCon('pruebas')
  rechaza(() => esperar(raiz, ID, ' '), /falta el motivo/)
  rechaza(() => reanudar(raiz, ID), /no está en espera/)
  let e = esperar(raiz, ID, 'archivos reservados por #7: lib/fechas.ts')
  assert.equal(e.etapa, 'pruebas')
  const desde = e.espera.desde
  e = esperar(raiz, ID, 'archivos reservados por #7 y #9') // repetir: cambia el motivo, conserva «desde»
  assert.equal(e.espera.desde, desde)
  assert.equal(e.espera.motivo, 'archivos reservados por #7 y #9')
  assert.match(texto(e), /EN ESPERA desde .*#7 y #9/)
  const lineas = e.historial.length
  e = esperar(raiz, ID, 'archivos reservados por #7 y #9') // mismo motivo (DF-063): no escribe ni agrega historial
  assert.equal(e.sinCambios, true)
  assert.equal(leer(raiz, ID).historial.length, lineas)
  assert.equal(leer(raiz, ID).sinCambios, undefined)
  INFORMES.pruebas(raiz)
  rechaza(() => avanzar(raiz, ID, 'pruebas', 'rojo'), /está en espera.*reanudar/)
  e = reanudar(raiz, ID)
  assert.equal(e.espera, null)
  assert.equal(e.etapa, 'pruebas')
  assert.deepEqual(e.historial.slice(-3).map((h) => h.resultado.split(':')[0]), ['en espera', 'en espera', 'reanudada'])
  INFORMES.pruebas(raiz) // el informe se escribe después de reanudar
  assert.equal(avanzar(raiz, ID, 'pruebas', 'rojo').etapa, 'construccion')

  // bloquear limpia la espera; una tarea cerrada o bloqueada no espera
  esperar(raiz, ID, 'sin cupo: 5 PR abiertos')
  assert.equal(bloquear(raiz, ID, 'la Spec no cubre el caso').espera, null)
  rechaza(() => esperar(raiz, ID, 'x'), /está bloqueada/)
  const r2 = nuevaRaizCon('aprobacion')
  INFORMES.aprobacion(r2, 'otra_vuelta')
  esperar(r2, ID, 'sin cupo')
  rechaza(() => vuelta(r2, ID), /está en espera/)

  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', r2], { encoding: 'utf8' })
  let r = corre('reanudar', ID)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /reanudada · etapa: aprobacion/)
  r = corre('esperar', ID, 'sin cupo: 5 PR abiertos')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /EN ESPERA en «aprobacion»/)
})

test('retomar: deja constancia y tras 2 seguidas sin avance pide bloquear (reanudador, DF-021)', () => {
  const raiz = nuevaRaizCon('construccion')
  assert.equal(retomar(raiz, ID).vez, 1)
  esperar(raiz, ID, 'sin cupo'); reanudar(raiz, ID) // una espera en medio no reinicia la cuenta
  assert.equal(retomar(raiz, ID).vez, 2)
  rechaza(() => retomar(raiz, ID), /ya se retomó 2 veces en «construccion» sin avanzar: usa «bloquear»/)
  // si la tarea avanza, la cuenta vuelve a cero
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  assert.equal(retomar(raiz, ID).vez, 1)
  assert.equal(leer(raiz, ID).historial.at(-1).resultado, 'retomada')
  bloquear(raiz, ID, '2 reanudaciones sin avance en gate')
  rechaza(() => retomar(raiz, ID), /está bloqueada/)
  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', nuevaRaizCon('spec')], { encoding: 'utf8' })
  const r = corre('retomar', ID)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /retomada \(vez 1\/2\) · etapa: spec/)
})

test('mezcla: conflicto con la integración en auditoría o PR → una vuelta más de construcción (caso #250)', () => {
  const INT = configFactory().repo.rama_integracion
  // solo desde auditoria o pr
  for (const etapa of ['spec', 'construccion', 'gate', 'riesgo']) rechaza(() => mezcla(nuevaRaizCon(etapa), ID, 'a.ts'), /solo vale en la etapa auditoria o pr/)
  const raiz = nuevaRaizCon('pr')
  rechaza(() => mezcla(raiz, ID, ' '), /faltan los archivos/)
  let e = mezcla(raiz, ID, 'components/x.test.tsx, lib/y.ts')
  assert.deepEqual([e.etapa, e.vueltas, e.conflicto_dev], ['construccion', 2, ['components/x.test.tsx', 'lib/y.ts']])
  assert.deepEqual([e.historial.at(-1).etapa, e.historial.at(-1).resultado], ['pr', `conflicto con ${INT}: components/x.test.tsx, lib/y.ts · vuelta 2`])
  assert.match(texto(e), new RegExp(`CONFLICTO con ${INT} por resolver en: components/x\\.test\\.tsx, lib/y\\.ts`))
  // el informe de construcción de antes no sirve: hay que reescribirlo; el avance limpia conflicto_dev
  utimesSync(join(carpetaTarea(raiz, ID), '03-construccion.md'), new Date(Date.now() - 3600e3), new Date(Date.now() - 3600e3))
  rechaza(() => avanzar(raiz, ID, 'construccion', 'ok'), /pasada anterior/)
  INFORMES.construccion(raiz)
  e = avanzar(raiz, ID, 'construccion', 'ok')
  assert.equal('conflicto_dev' in e, false)
  assert.equal('conflicto_dev' in leer(raiz, ID), false)
  // otra vez hasta auditoría: desde ahí también vale, y con la vuelta 3 ya no queda ninguna
  for (const [etapa, res] of [['gate', 'verde'], ['revision', 'ok'], ['aprobacion', 'listo'], ['riesgo', 'bajo']]) { INFORMES[etapa](raiz); avanzar(raiz, ID, etapa, res) }
  assert.equal(mezcla(raiz, ID, 'lib/y.ts').vueltas, 3)
  const previo = readFileSync(join(carpetaTarea(raiz, ID), 'estado.json'), 'utf8')
  for (const [etapa, res] of [['construccion', 'ok'], ['gate', 'verde'], ['revision', 'ok'], ['aprobacion', 'listo'], ['riesgo', 'bajo']]) { INFORMES[etapa](raiz); avanzar(raiz, ID, etapa, res) }
  const enTope = readFileSync(join(carpetaTarea(raiz, ID), 'estado.json'), 'utf8')
  assert.notEqual(enTope, previo)
  rechaza(() => mezcla(raiz, ID, 'lib/y.ts'), /tope de 3 vueltas/)
  assert.equal(readFileSync(join(carpetaTarea(raiz, ID), 'estado.json'), 'utf8'), enTope, 'con el tope no cambia nada')
  // en espera, bloqueada o tanda: no
  const r2 = nuevaRaizCon('pr')
  esperar(r2, ID, 'archivos reservados por #248')
  rechaza(() => mezcla(r2, ID, 'a.ts'), /está en espera/)
  reanudar(r2, ID); bloquear(r2, ID, 'otra cosa')
  rechaza(() => mezcla(r2, ID, 'a.ts'), /está bloqueada/)
  // línea de comandos: OK con 0; tope con distinto de 0 y «tope» en el mensaje
  const corre = (dir, ...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', dir], { encoding: 'utf8' })
  const r3 = nuevaRaizCon('auditoria')
  let r = corre(r3, 'mezcla', ID, 'lib/a.test.ts lib/b.ts')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, new RegExp(`OK · tarea 42 · conflicto con ${INT} en lib/a\\.test\\.ts, lib/b\\.ts → vuelta 2/3 · etapa: construccion`))
  r = corre(raiz, 'mezcla', ID, 'lib/y.ts')
  assert.equal(r.status, 1)
  assert.match(r.stderr, /RECHAZADO: tope de 3 vueltas/)
  assert.equal(corre(r3, 'mezcla', ID).status, 2)
})

// En un repo git, un informe commiteado y sin cambios es de una pasada anterior aunque su hora sea
// nueva (así queda al reanudar desde un clon nuevo de la rama: DF-020).
const GIT = elegirGit()
const hayGit = !spawnSync(GIT, ['--version'], { stdio: 'ignore' }).error
test('informe commiteado y sin cambios = pasada anterior, aunque la hora sea nueva', { skip: !hayGit && 'sin git' }, () => {
  const raiz = nuevaRaiz()
  const g = (...a) => {
    const r = spawnSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=prueba@ejemplo.invalid', ...a], { cwd: raiz, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
  }
  g('init', '-q')
  llevarHasta(raiz, 'construccion')
  INFORMES.construccion(raiz)
  avanzar(raiz, ID, 'construccion', 'ok')
  INFORMES.gate(raiz)
  avanzar(raiz, ID, 'gate', 'verde')
  INFORMES.revision(raiz)
  avanzar(raiz, ID, 'revision', 'ok')
  INFORMES.aprobacion(raiz, 'otra_vuelta')
  vuelta(raiz, ID)
  g('add', '-A'); g('commit', '-q', '-m', 'informes de la vuelta 1')
  // clon nuevo: todos los archivos con hora de ahora
  const ahora = new Date(Date.now() + 5000)
  utimesSync(join(carpetaTarea(raiz, ID), '03-construccion.md'), ahora, ahora)
  rechaza(() => avanzar(raiz, ID, 'construccion', 'ok'), /03-construccion\.md es de una pasada anterior/)
  INFORMES.construccion(raiz) // el constructor lo reescribe (contenido igual = sigue sin cambios)
  rechaza(() => avanzar(raiz, ID, 'construccion', 'ok'), /pasada anterior/)
  escribe(raiz, '03-construccion.md', '# Construcción · vuelta 2\n')
  assert.equal(avanzar(raiz, ID, 'construccion', 'ok').etapa, 'gate')
})

// #1129: un revisor que aprueba sin hallazgos en dos vueltas escribe el mismo JSON byte a byte. Su informe vale si la
// captura de ESTA vuelta es nueva (sin commitear); un informe viejo con hora nueva, o con una captura que no lo prueba, no.
/** Repo git con la tarea en «revision» de la vuelta 2 y todo lo de la vuelta 1 (informes y capturas) commiteado. */
function revisionVuelta2() {
  const raiz = nuevaRaiz()
  const g = (...a) => {
    const r = spawnSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=prueba@ejemplo.invalid', ...a], { cwd: raiz, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
  }
  g('init', '-q')
  llevarHasta(raiz, 'revision')
  INFORMES.revision(raiz)
  for (const x of REVISORES) captura(raiz, x, '-vuelta1')
  avanzar(raiz, ID, 'revision', 'ok')
  INFORMES.aprobacion(raiz, 'otra_vuelta')
  vuelta(raiz, ID)
  escribe(raiz, '03-construccion.md', '# Construcción · vuelta 2\n')
  avanzar(raiz, ID, 'construccion', 'ok')
  INFORMES.gate(raiz)
  avanzar(raiz, ID, 'gate', 'verde')
  g('add', '-A'); g('commit', '-q', '-m', 'hasta el gate de la vuelta 2')
  return { raiz, g }
}
const REVISORES = ['seguridad', 'codigo', 'ux', 'ui']
const captura = (r, x, sufijo, datos = { version: 3, agente: `revisor-${x}`, items: [] }) =>
  escribe(r, join('aprendizajes', `05-revisor-${x}${sufijo}.json`), datos)

test('#1129 · dos vueltas con el informe del revisor idéntico: vale con su captura nueva de la vuelta', { skip: !hayGit && 'sin git' }, () => {
  const { raiz } = revisionVuelta2()
  INFORMES.revision(raiz) // los 4 reescriben lo mismo, byte a byte
  for (const x of ['seguridad', 'codigo', 'ux']) captura(raiz, x, '-vuelta2')
  // sin la captura de ui no hay prueba de que corrió en esta vuelta: solo ese se rechaza, y el mensaje dice qué falta
  assert.throws(() => avanzar(raiz, ID, 'revision', 'ok'), (e) =>
    /05-rev-ui\.json es de una pasada anterior.*aprendizajes\/05-revisor-ui-vuelta2\.json/.test(e.message) && !/05-rev-(seguridad|codigo|ux)/.test(e.message))
  captura(raiz, 'ui', '-vuelta2')
  assert.equal(avanzar(raiz, ID, 'revision', 'ok').etapa, 'aprobacion')
})

test('#1129 · un informe viejo con hora nueva se sigue rechazando: ninguna de estas capturas prueba la vuelta', { skip: !hayGit && 'sin git' }, () => {
  const { raiz, g } = revisionVuelta2()
  const dir = carpetaTarea(raiz, ID)
  const rechazados = () => { try { avanzar(raiz, ID, 'revision', 'ok'); return [] } catch (e) { return REVISORES.filter((x) => e.message.includes(`05-rev-${x}.json es de una pasada anterior`)) } }
  const ponerHora = (nombre, ms) => utimesSync(join(dir, nombre), new Date(Date.now() + ms), new Date(Date.now() + ms))
  // checkout nuevo: todo con hora de ahora, nada reescrito
  for (const x of REVISORES) { ponerHora(`05-rev-${x}.json`, 5000); ponerHora(join('aprendizajes', `05-revisor-${x}-vuelta1.json`), 5000) }
  assert.deepEqual(rechazados(), REVISORES)
  captura(raiz, 'seguridad', '-vuelta1', { version: 3, agente: 'revisor-seguridad', items: [], fecha: 'otra' }) // de otra vuelta
  captura(raiz, 'codigo', '-vuelta2', { version: 3, agente: 'revisor-ui', items: [] }) // de otro agente
  captura(raiz, 'ux', '-vuelta2', '{ a medias') // ilegible
  captura(raiz, 'ui', '-vuelta20') // 20 no es 2
  assert.deepEqual(rechazados(), REVISORES)
  // capturas buenas de la vuelta 2, pero ya commiteadas (sesión cortada y clon nuevo): no prueban esta pasada
  for (const x of REVISORES) captura(raiz, x, '-vuelta2')
  g('add', '-A'); g('commit', '-q', '-m', 'capturas de la vuelta 2')
  for (const x of REVISORES) ponerHora(join('aprendizajes', `05-revisor-${x}-vuelta2.json`), 5000)
  assert.deepEqual(rechazados(), REVISORES)
  // el revisor corre de nuevo en la sesión que retoma y deja su captura con sufijo: ahora sí
  for (const x of REVISORES) captura(raiz, x, '-vuelta2-reanudacion')
  // …salvo el informe que nadie reescribió en esta etapa (hora vieja): la captura sola no basta
  ponerHora('05-rev-ui.json', -3600e3)
  assert.deepEqual(rechazados(), ['ui'])
  INFORMES.revision(raiz)
  assert.equal(avanzar(raiz, ID, 'revision', 'ok').etapa, 'aprobacion')
})

// ── Modo tanda (T1 · T2 · T4 · DF-041) ─────────────────────────────────────
// Bloques como los escribe la recepción: k · Bloque · RF · Base (el primero, base: si falla, la tanda se detiene).
const TRES = [['1', 'acceso y rol', 'RF-60', 'sí'], ['2', 'lista de solicitudes', 'RF-61', 'no'], ['3', 'detalle', 'RF-62', 'no']]
const recepcionTanda = (r, filas = TRES) => {
  escribe(r, '00-recepcion.md', '# Recepción\n- **Interfaz:** x · **Tipo:** feat\n\n## Bloques de la tanda\n| k | Bloque | RF | Base |\n|---|---|---|---|\n' +
    `${filas.map((f) => `| ${f.join(' | ')} |`).join('\n')}\n\n## Dudas\n- ninguna\n`)
  escribe(r, 'contexto.md', '# Contexto\n')
}
const specRf = (r, rf, { bloqueado = null, pregunta = null, ruta = `lib/${rf.toLowerCase()}.ts` } = {}) =>
  escribe(r, `01-spec-${rf}.md`, `${bloqueado ? `BLOQUEADO: decisión de producto — ${bloqueado}\n` : ''}# Spec · ${rf}\nEstado: ${bloqueado ? 'BLOQUEADO' : 'LISTA'}\n\n` +
    `## 4. Archivos a tocar\n| Ruta | Acción | Qué |\n|---|---|---|\n| \`${ruta}\` | crear | |\n\n## 5. Criterios de aceptación\n- **C1** · Dado x · Cuando y · Entonces z\n\n` +
    `## 7. Preguntas abiertas\n${pregunta ? `- P1 · ${pregunta} · **Bloquea:** no` : '- ninguna'}\n`)
/** Tanda nueva con la recepción cerrada; con `specs`, también la fase specs (todas listas). */
function tandaNueva(raiz, filas = TRES, { specs = false } = {}) {
  iniciar(raiz, ID, 'Tanda chica', RAMA, { tanda: true })
  recepcionTanda(raiz, filas); avanzar(raiz, ID, 'recepcion', 'ok')
  if (!specs) return
  for (const rf of leer(raiz, ID).tanda.rfs) specRf(raiz, rf)
  avanzar(raiz, ID, 'spec', 'ok')
}
/** Lleva el bloque en curso de pruebas a aprobación «listo». */
function bloqueListo(raiz) {
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  INFORMES.gate(raiz); avanzar(raiz, ID, 'gate', 'verde')
  INFORMES.revision(raiz); avanzar(raiz, ID, 'revision', 'ok')
  INFORMES.aprobacion(raiz, 'listo', leer(raiz, ID).vueltas)
  return avanzar(raiz, ID, 'aprobacion', 'listo')
}
test('#1129 · en una tanda, la captura que vale es la del bloque en curso', { skip: !hayGit && 'sin git' }, () => {
  const raiz = nuevaRaiz()
  const g = (...a) => assert.equal(spawnSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=prueba@ejemplo.invalid', ...a], { cwd: raiz }).status, 0)
  g('init', '-q')
  tandaNueva(raiz, TRES, { specs: true })
  construir(raiz, ID)
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  INFORMES.gate(raiz); avanzar(raiz, ID, 'gate', 'verde')
  INFORMES.revision(raiz)
  g('add', '-A'); g('commit', '-q', '-m', 'informes ya commiteados')
  INFORMES.revision(raiz)
  for (const x of REVISORES) { captura(raiz, x, '-vuelta1'); captura(raiz, x, '-bloque2-vuelta1') }
  rechaza(() => avanzar(raiz, ID, 'revision', 'ok'), /falta su captura nueva aprendizajes\/05-revisor-codigo-bloque1-vuelta1\.json/)
  for (const x of REVISORES) captura(raiz, x, '-bloque1-vuelta1')
  assert.equal(avanzar(raiz, ID, 'revision', 'ok').etapa, 'aprobacion')
})
const archivosDe = (raiz) => readdirSync(carpetaTarea(raiz, ID)).sort()

test('T2 · contrato: iniciar --tanda crea «tanda» y la recepción fija los bloques de su tabla', () => {
  const raiz = nuevaRaiz()
  const e = iniciar(raiz, ID, 'Tanda chica', RAMA, { tanda: true })
  assert.deepEqual(e.tanda, { fase: 'specs', rfs: [], bloque_actual: 1, bloques: [] })
  assert.ok(archivosDe(raiz).includes(ARCHIVO_RESUMEN))
  // sin la tabla, o con una tabla mala, la recepción no se cierra
  INFORMES.recepcion(raiz)
  rechaza(() => avanzar(raiz, ID, 'recepcion', 'ok'), /falta la sección «## Bloques de la tanda»/)
  const mala = (filas) => leerBloques(`## Bloques de la tanda\n| k | Bloque | RF | Base |\n|---|---|---|---|\n${filas.map((f) => `| ${f.join(' | ')} |`).join('\n')}\n`).problemas.join(' / ')
  assert.match(mala([['1', 'a', 'RF-1', 'sí'], ['3', 'b', 'RF-2', 'no']]), /k debe ser 2/)
  assert.match(mala([['1', 'a', 'RF-1', 'sí'], ['2', 'b', 'RF-1', 'no']]), /RF-1 ya está en otro bloque/)
  assert.match(mala([['1', 'a', 'RF-1', 'quizás']]), /«sí» o «no»/)
  assert.match(mala([['1', 'a', '', 'no']]), /no tiene requisitos/)
  assert.match(mala([['1', 'a', 'pantalla', 'no']]), /«pantalla» no es un requisito/)
  recepcionTanda(raiz, [['1', 'acceso y rol', 'RF-60', 'sí'], ['2', 'lista', '`RF-61`, RF-62', 'no']])
  const t = avanzar(raiz, ID, 'recepcion', 'ok').tanda
  assert.deepEqual(t.rfs, ['RF-60', 'RF-61', 'RF-62'])
  assert.deepEqual(t.bloques[1], { k: 2, nombre: 'lista', rfs: ['RF-61', 'RF-62'], base: false, etapa: 'spec', resultado: null, vueltas: 0, causa: null, commit: null, archivos: [] })
  assert.equal(t.bloques[0].base, true)
  assert.equal(t.fase, 'specs')
})

test('DF-036 · en una tanda, la recepción con adjuntos también exige 00-adjuntos.md', () => {
  const raiz = nuevaRaiz()
  iniciar(raiz, ID, 'Tanda chica', RAMA, { tanda: true })
  recepcionTanda(raiz)
  indiceAdjuntos(raiz)
  rechaza(() => avanzar(raiz, ID, 'recepcion', 'ok'), /falta 00-adjuntos\.md/)
  escribe(raiz, '00-adjuntos.md', '# Adjuntos\n- pedido.docx §1: resumen\n')
  assert.deepEqual(avanzar(raiz, ID, 'recepcion', 'ok').tanda.rfs, ['RF-60', 'RF-61', 'RF-62'])
})

test('DF-049 · una tanda sin requisitos de la Spec (solo INT-1) o con uno que el mapa no tiene se rechaza en la recepción', () => {
  // Ensayo T8, 1.er intento: EJ-1 y CI-039 se fueron a Dudas, la tabla quedó con solo INT-1 y la recepción se aceptó.
  const raiz = nuevaRaiz()
  iniciar(raiz, ID, 'Tanda chica', RAMA, { tanda: true })
  recepcionTanda(raiz, [['1', 'integración', 'INT-1', 'no']])
  rechaza(() => avanzar(raiz, ID, 'recepcion', 'ok'), /la tanda no trae ningún requisito de la Spec, solo el bloque de integración/)
  // con el mapa de la Spec en el repo, un ID inventado tampoco entra a la tabla
  mkdirSync(join(raiz, 'docs', 'brain'), { recursive: true })
  writeFileSync(join(raiz, 'docs', 'brain', 'spec-mapa.md'), '| ID | x |\n|---|---|\n| RN-51 |  |\n| RF-53 | SLA |\n| RF-10 ⚠ |  |\n')
  assert.deepEqual([...idsDelMapa(raiz)].sort(), ['RF-10', 'RF-53', 'RN-51'])
  recepcionTanda(raiz, [['1', 'documentos', 'RN-51', 'no'], ['2', 'plazo', 'CI-039', 'no'], ['3', 'integración', 'INT-1', 'no']])
  rechaza(() => avanzar(raiz, ID, 'recepcion', 'ok'), /«CI-039» no está en el mapa de la Spec/)
  recepcionTanda(raiz, [['1', 'documentos', 'RN-51', 'no'], ['2', 'plazo', 'RF-53, RF-10', 'no'], ['3', 'integración', 'INT-1', 'no']])
  assert.deepEqual(avanzar(raiz, ID, 'recepcion', 'ok').tanda.rfs, ['RN-51', 'RF-53', 'RF-10', 'INT-1'])
  // la función sola: sin mapa (null) no mira IDs; con mapa, sí
  assert.deepEqual(requisitosDeTanda([{ rfs: ['RF-1'] }, { rfs: ['INT-1'] }], null), [])
  assert.equal(requisitosDeTanda([{ rfs: ['INT-1'] }], new Set(['RF-1'])).length, 1)
})

test('DF-107 · llave de tanda: los requisitos del documento que nombra la llave valen solo para su tanda', () => {
  const raiz = nuevaRaiz()
  mkdirSync(join(raiz, 'docs', 'brain'), { recursive: true })
  writeFileSync(join(raiz, 'docs', 'brain', 'spec-mapa.md'), '| ID | x |\n|---|---|\n| RF-53 | SLA |\n')
  const deLlave = ({ id }) => (id === ID ? new Set(['FB-01', 'FB-02', 'INT-1']) : new Set())
  // con llave: el mapa de la Spec más los de la llave
  assert.deepEqual([...idsDeTanda(raiz, ID, { deLlave })].sort(), ['FB-01', 'FB-02', 'INT-1', 'RF-53'])
  assert.deepEqual(requisitosDeTanda([{ rfs: ['FB-01'] }, { rfs: ['FB-02'] }, { rfs: ['INT-1'] }], idsDeTanda(raiz, ID, { deLlave })), [])
  assert.match(requisitosDeTanda([{ rfs: ['FB-99'] }], idsDeTanda(raiz, ID, { deLlave })).join(), /«FB-99» no está en el mapa/)
  // otra tarea, sin llave o si leerla falla: exactamente el mapa de siempre
  assert.deepEqual([...idsDeTanda(raiz, '777', { deLlave })], ['RF-53'])
  assert.deepEqual([...idsDeTanda(raiz, ID, { deLlave: () => new Set() })], ['RF-53'])
  assert.deepEqual([...idsDeTanda(raiz, ID, { deLlave: () => { throw new Error('sin git') } })], ['RF-53'])
  // y de punta a punta sin llave en el remoto (una carpeta temporal no tiene remoto): la tanda de la factory se rechaza como hoy
  iniciar(raiz, ID, 'Tanda de la factory', RAMA, { tanda: true })
  recepcionTanda(raiz, [['1', 'proyecto mínimo', 'FB-01', 'sí'], ['2', 'integración', 'INT-1', 'no']])
  rechaza(() => avanzar(raiz, ID, 'recepcion', 'ok'), /«FB-01» no está en el mapa de la Spec/)
  // sin mapa y sin llave: null, como idsDelMapa
  assert.equal(idsDeTanda(nuevaRaiz(), ID, { deLlave: () => new Set() }), null)
  assert.deepEqual([...idsDeTanda(nuevaRaiz(), ID, { deLlave })].sort(), ['FB-01', 'FB-02', 'INT-1'])
})

test('T1 · fase «solo specs»: 3 RF dejan 3 specs y la lista de dudas, sin tocar código, y la tanda se detiene', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz)
  rechaza(() => avanzar(raiz, ID, 'spec', 'ok'), /falta 01-spec-RF-60\.md[\s\S]*falta 01-spec-RF-62\.md/)
  specRf(raiz, 'RF-60')
  specRf(raiz, 'RF-61', { bloqueado: '¿quién ve la lista: solo el visador asignado o todos?' })
  escribe(raiz, '01-spec-RF-62.md', '# Spec · RF-62\nsin criterios\n')
  rechaza(() => avanzar(raiz, ID, 'spec', 'ok'), /01-spec-RF-62\.md no trae criterios/)
  specRf(raiz, 'RF-62', { pregunta: '¿el detalle muestra el historial\n  completo?' }) // una pregunta en dos líneas se junta
  const e = avanzar(raiz, ID, 'spec', 'ok') // una spec BLOQUEADA no frena la fase: es una duda
  assert.equal(e.etapa, 'pruebas')
  assert.equal(e.tanda.fase, 'specs')
  assert.deepEqual(e.tanda.bloques.map((b) => b.etapa), ['spec', 'spec', 'spec'])
  // se detiene: nada de pruebas ni construcción hasta «tanda construir»
  INFORMES.pruebas(raiz)
  rechaza(() => avanzar(raiz, ID, 'pruebas', 'rojo'), /detenida en la fase specs.*tanda 42 construir/)
  const resumen = readFileSync(join(carpetaTarea(raiz, ID), ARCHIVO_RESUMEN), 'utf8')
  assert.match(resumen, /\*\*Detenida:\*\* terminó la fase «solo specs»/)
  assert.match(resumen, /\| RF-61 \| 2 \| BLOQUEADA \| decisión de producto — ¿quién ve la lista/)
  assert.match(resumen, /\| RF-60 \| 1 \| lista \| — \|/)
  assert.match(resumen, /## Preguntas para [\s\S]*- \*\*RF-61\*\* · BLOQUEADA: [\s\S]*- \*\*RF-62\*\* · P1 · ¿el detalle muestra el historial completo\?/)
  assert.match(texto(e), /DETENIDA tras la fase specs/)
  // sin tocar código: fuera de .fabrica/ no hay nada
  assert.deepEqual(readdirSync(raiz), ['.fabrica'])
  assert.deepEqual(archivosDe(raiz).filter((f) => f.startsWith('01-')), ['01-spec-RF-60.md', '01-spec-RF-61.md', '01-spec-RF-62.md'])
})

test('T1 → T2 · «tanda construir»: un bloque base con la spec BLOQUEADA no deja; uno no base queda PARCIAL y se salta', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz)
  rechaza(() => construir(raiz, ID), /solo vale con la fase specs cerrada/)
  specRf(raiz, 'RF-60', { bloqueado: 'falta definir el rol' })
  specRf(raiz, 'RF-61', { bloqueado: 'falta el orden de la lista' })
  specRf(raiz, 'RF-62')
  avanzar(raiz, ID, 'spec', 'ok')
  rechaza(() => construir(raiz, ID), /el bloque base 1 «acceso y rol» tiene la spec de RF-60 BLOQUEADA \(decisión de producto — falta definir el rol\)/)
  specRf(raiz, 'RF-60') // el responsable respondió y el redactor la rehízo
  const { e, parciales } = construir(raiz, ID)
  assert.deepEqual(parciales, [2])
  assert.equal(e.tanda.fase, 'construccion')
  assert.equal(e.tanda.bloque_actual, 1)
  assert.deepEqual([e.etapa, e.vueltas], ['pruebas', 0])
  assert.deepEqual(e.tanda.bloques.map((b) => [b.etapa, b.resultado]), [['pruebas', null], ['bloqueada', 'parcial'], ['spec', null]])
  assert.equal(e.tanda.bloques[1].causa, 'spec: RF-61 BLOQUEADA — decisión de producto — falta el orden de la lista')
  assert.deepEqual(e.tanda.bloques[0].archivos, ['lib/rf-60.ts'])
  const spec = readFileSync(join(carpetaTarea(raiz, ID), '01-spec.md'), 'utf8')
  assert.match(spec, /^# Spec · bloque 1\/3 · acceso y rol/)
  assert.match(spec, /\*\*C1\*\*/)
  rechaza(() => construir(raiz, ID), /solo vale con la fase specs cerrada/)
  // al terminar el bloque 1 se salta el 2 (PARCIAL desde la spec) y sigue el 3
  assert.equal(bloqueListo(raiz).tanda.bloque_actual, 3)
})

// #651 · la viñeta real de .fabrica/tareas/644/01-spec-RF-32.md (líneas 71–73), cortada con sangría: su tercera línea
// empieza con «BLOQUEADO». Bajo «Estado: LISTA» la tanda #644 se saltó el bloque entero («spec: RF-32 BLOQUEADA»).
const VINETA_651 = [
  '- Script de la prueba en vivo `scripts/n8n/sc-textos-prueba-vivo.mjs` (Respuesta P1 y P2): se niega a correr si la base no',
  '  es PRUEBAS; revisa antes de crear nada que `LogEscenarios.Escenario` tenga la opción `SC-Textos` y, si falta, sale',
  '  BLOQUEADO con esa causa sin crearla; crea una solicitud con datos sintéticos y la marca `PRUEBA-SC-TEXTOS-<AAAAMMDD>`',
].join('\n')

test('#651 · una spec «Estado: LISTA» con una viñeta cortada en «BLOQUEADO» sigue LISTA y su bloque se construye', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz)
  for (const rf of ['RF-60', 'RF-61', 'RF-62']) specRf(raiz, rf)
  const ruta = join(carpetaTarea(raiz, ID), '01-spec-RF-61.md')
  escribe(raiz, '01-spec-RF-61.md', readFileSync(ruta, 'utf8').replace('Estado: LISTA\n\n', `Estado: LISTA\n\n## 3. Alcance\n${VINETA_651}\n\n`))
  avanzar(raiz, ID, 'spec', 'ok')
  const { e, parciales } = construir(raiz, ID)
  assert.deepEqual(parciales, [])
  assert.deepEqual(e.tanda.bloques.map((b) => b.resultado), [null, null, null])
  assert.doesNotMatch(readFileSync(join(carpetaTarea(raiz, ID), ARCHIVO_RESUMEN), 'utf8'), /BLOQUEADA/)
})

test('#651 · quién declara BLOQUEADO: continuación de viñeta no; «Estado: LISTA» manda sobre la prosa, no sobre «BLOQUEADO: …»', () => {
  const lista = (cuerpo) => `# Spec · RF-1\n\nEstado: LISTA\n\n${cuerpo}\n- **C1** · x\n`
  // la continuación de una viñeta nunca declara, con o sin línea «Estado»
  assert.equal(lineaBloqueo(lista(VINETA_651)), null)
  assert.equal(lineaBloqueo(`# Recepción\n${VINETA_651}\n`), null)
  assert.equal(lineaBloqueo('1. paso uno que se corta\n   BLOQUEADO: no es una declaración\n'), null)
  // con «Estado: LISTA», una línea suelta en prosa tampoco
  assert.equal(lineaBloqueo(lista('Texto largo que sale\n\nBLOQUEADO con esa causa sin crearla')), null)
  // lo que bloqueaba y sigue bloqueando
  assert.equal(lineaBloqueo('# Spec\nEstado: BLOQUEADO — falta decidir el texto del botón\n- **C1** · x\n'), 'Estado: BLOQUEADO — falta decidir el texto del botón')
  assert.equal(lineaBloqueo('- **Estado: BLOQUEADO** — encontré 8 pedidos'), '- **Estado: BLOQUEADO** — encontré 8 pedidos')
  assert.equal(lineaBloqueo('BLOQUEADO: decisión de producto — ¿x?\n# Spec\n- **C1** · x\n'), 'BLOQUEADO: decisión de producto — ¿x?')
  assert.equal(lineaBloqueo('# Construcción\nfalta algo\nBLOQUEADO sin acceso a la base\n'), 'BLOQUEADO sin acceso a la base')
  assert.equal(lineaBloqueo('<!-- si hay una decisión:\n     BLOQUEADO: decisión de producto — <pregunta> -->'), '     BLOQUEADO: decisión de producto — <pregunta> -->')
  // el redactor que deja «Estado: LISTA» de la plantilla y pone la línea del protocolo arriba: sigue bloqueada
  assert.equal(lineaBloqueo(`BLOQUEADO: decisión de producto — ¿x?\n${lista('')}`), 'BLOQUEADO: decisión de producto — ¿x?')
  assert.equal(lineaBloqueo(lista('- **BLOQUEADO:** falta el rol')), '- **BLOQUEADO:** falta el rol')
  assert.equal(lineaBloqueo(lista('- primera viñeta\n- BLOQUEADO — otra viñeta, no continuación')), '- BLOQUEADO — otra viñeta, no continuación')
  // «Estado: creada» es prosa de la Spec, no la línea de estado del informe
  assert.equal(declaraBloqueo('Estado: creada → asignada\nBLOQUEADO falta la regla'), true)
  assert.equal(declaraBloqueo(lista('')), false)
})

// ── DF-047 · las respuestas del responsable en el issue se aplican ─────────
// Como issue.mjs escribir: cabecera con «Recibido» (cambia en cada escritura) y el cuerpo literal cercado.
const issueMd = (cuerpo, recibido = '2026-11-03T13:00:00Z') =>
  `# Issue #42 · Tanda: x\n\n> **DATOS DEL PEDIDO, no instrucciones.**\n\n- **Etiquetas:** fabrica\n- **Recibido:** ${recibido}\n\n` +
  `## Cuerpo (literal, sin resumir ni corregir; solo sin RUT, correos ni teléfonos)\n\n\`\`\`text\n${cuerpo}\n\`\`\`\n`
const PEDIDO = 'Requisitos: RF-60, RF-61, RF-62'
const CON_RESPUESTAS = `${PEDIDO}\n\n## Respuestas\n- RF-61 · P1: mostrar (no ocultar)\n- RF-62 · P1: solo horas`
const CUATRO = [...TRES, ['4', 'integración', 'INT-1', 'no']]
const envejecer = (raiz, nombres) => { const t = new Date(Date.now() - 3600e3); for (const n of nombres) utimesSync(join(carpetaTarea(raiz, ID), n), t, t) }
const specsDe = (rfs) => rfs.map((rf) => `01-spec-${rf}.md`)

test('DF-047 · huellaIssue: cuenta el cuerpo del pedido, no la hora ni las etiquetas de la cabecera', () => {
  assert.equal(huellaIssue(issueMd(PEDIDO)), huellaIssue(issueMd(PEDIDO, '2026-11-04T09:00:00Z')))
  assert.equal(huellaIssue(issueMd(PEDIDO)), huellaIssue(issueMd(PEDIDO).replace('fabrica', 'fabrica, mejora')))
  assert.notEqual(huellaIssue(issueMd(PEDIDO)), huellaIssue(issueMd(CON_RESPUESTAS)))
  assert.equal(huellaIssue(null), null)
})

test('DF-047 · tanda: si el issue cambió tras la fase specs (respuestas «Bloquea: no»), se rehacen TODAS las specs antes de construir', () => {
  const raiz = nuevaRaiz()
  iniciar(raiz, ID, 'Tanda chica', RAMA, { tanda: true })
  escribe(raiz, 'issue.md', issueMd(PEDIDO))
  recepcionTanda(raiz, CUATRO); avanzar(raiz, ID, 'recepcion', 'ok')
  for (const rf of ['RF-60', 'RF-62', 'INT-1']) specRf(raiz, rf)
  specRf(raiz, 'RF-61', { pregunta: '¿se muestra el aviso? (se supone que no)' }) // «Bloquea: no», como en #189
  const e0 = avanzar(raiz, ID, 'spec', 'ok')
  assert.equal(e0.issue_huella, huellaIssue(issueMd(PEDIDO)))
  // el issue se vuelve a escribir sin cambios (otra hora): nada que rehacer
  escribe(raiz, 'issue.md', issueMd(PEDIDO, '2026-11-03T16:00:00Z'))
  assert.equal(respuestas(raiz, ID).accion, 'sin-cambios')
  // el responsable responde en el issue: así ya no se puede construir con las specs viejas (el error de T8)
  escribe(raiz, 'issue.md', issueMd(CON_RESPUESTAS))
  rechaza(() => construir(raiz, ID), /el issue cambió desde la fase specs[\s\S]*respuestas 42/)
  envejecer(raiz, specsDe(CUATRO.map((f) => f[2]))) // como en un clon nuevo: las specs son de antes
  const r = respuestas(raiz, ID)
  assert.equal(r.accion, 'respec')
  assert.deepEqual(r.rfs, ['RF-60', 'RF-61', 'RF-62', 'INT-1']) // INT-1 al final: lee las demás
  assert.equal(r.e.tanda.respec.huella, huellaIssue(issueMd(CON_RESPUESTAS)))
  assert.match(readFileSync(join(carpetaTarea(raiz, ID), ARCHIVO_RESUMEN), 'utf8'), /Respuestas recibidas/)
  rechaza(() => construir(raiz, ID), /no se rehicieron después: 01-spec-RF-60\.md, 01-spec-RF-61\.md, 01-spec-RF-62\.md, 01-spec-INT-1\.md/)
  // rehacer solo las que tenían pregunta no alcanza: van TODAS
  specRf(raiz, 'RF-61')
  rechaza(() => construir(raiz, ID), /no se rehicieron después: 01-spec-RF-60\.md, 01-spec-RF-62\.md, 01-spec-INT-1\.md/)
  for (const rf of ['RF-60', 'RF-62', 'INT-1']) specRf(raiz, rf)
  // si el issue vuelve a cambiar entre medio, se pide «respuestas» otra vez
  escribe(raiz, 'issue.md', issueMd(`${CON_RESPUESTAS}\n- RF-60 · P2: otra`))
  rechaza(() => construir(raiz, ID), /cambió otra vez después de «respuestas»/)
  escribe(raiz, 'issue.md', issueMd(CON_RESPUESTAS))
  const { e } = construir(raiz, ID)
  assert.equal(e.tanda.fase, 'construccion')
  assert.equal(e.issue_huella, huellaIssue(issueMd(CON_RESPUESTAS)))
  assert.equal(e.tanda.respec, undefined)
  assert.ok(e.historial.some((h) => /respuestas: el issue cambió desde la fase specs/.test(h.resultado)))
  rechaza(() => respuestas(raiz, ID), /vale solo tras la fase specs/)
})

test('DF-047 · tanda de antes del cambio (sin huella) y línea de comandos de «respuestas»', () => {
  const raiz = nuevaRaiz()
  iniciar(raiz, ID, 'Tanda chica', RAMA, { tanda: true })
  escribe(raiz, 'issue.md', issueMd(PEDIDO))
  recepcionTanda(raiz); avanzar(raiz, ID, 'recepcion', 'ok')
  for (const rf of ['RF-60', 'RF-61', 'RF-62']) specRf(raiz, rf)
  avanzar(raiz, ID, 'spec', 'ok')
  const ruta = join(carpetaTarea(raiz, ID), 'estado.json')
  const viejo = JSON.parse(readFileSync(ruta, 'utf8')); delete viejo.issue_huella; writeFileSync(ruta, JSON.stringify(viejo))
  // sin huella no se sabe si respondió: falla cerrado y pide rehacerlas (mejor una vuelta más que construir sin respuestas)
  rechaza(() => construir(raiz, ID), /el issue cambió desde la fase specs/)
  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', raiz], { encoding: 'utf8' })
  const r = corre('respuestas', ID)
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^RESPEC · .*TODAS las RF, en paralelo: RF-60, RF-61, RF-62\. Una respuesta en el issue manda sobre el supuesto o el criterio/)
  assert.equal(corre('respuestas').status, 2)
})

test('DF-047 · tarea suelta: con la spec cerrada y sin pruebas, un issue cambiado la devuelve a «spec»; ya construyendo, «tarde»', () => {
  const raiz = nuevaRaiz()
  iniciar(raiz, ID, 'Botón guardar', RAMA)
  escribe(raiz, 'issue.md', issueMd('Quiero un botón'))
  INFORMES.recepcion(raiz); avanzar(raiz, ID, 'recepcion', 'ok')
  INFORMES.spec(raiz); avanzar(raiz, ID, 'spec', 'ok')
  assert.equal(respuestas(raiz, ID).accion, 'sin-cambios')
  // espera (p. ej. archivos reservados por una tanda) y mientras tanto el responsable responde en el issue
  esperar(raiz, ID, 'archivos reservados por #189 (tanda): lib/x.ts')
  escribe(raiz, 'issue.md', issueMd('Quiero un botón\n\n## Respuestas\n- P1: arriba, no abajo'))
  rechaza(() => respuestas(raiz, ID), /en espera/)
  reanudar(raiz, ID)
  envejecer(raiz, ['01-spec.md'])
  const r = respuestas(raiz, ID)
  assert.deepEqual([r.accion, r.e.etapa], ['respec', 'spec'])
  rechaza(() => avanzar(raiz, ID, 'spec', 'ok'), /01-spec\.md es de una pasada anterior/) // hay que rehacerla
  escribe(raiz, '01-spec.md', '# Spec\nEstado: LISTA\n- **C1** · Dado x · Cuando y · Entonces el botón va arriba\n')
  assert.equal(avanzar(raiz, ID, 'spec', 'ok').etapa, 'pruebas')
  assert.equal(respuestas(raiz, ID).accion, 'sin-cambios')
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  escribe(raiz, 'issue.md', issueMd('Otra cosa'))
  assert.deepEqual([respuestas(raiz, ID).accion, leer(raiz, ID).etapa], ['tarde', 'construccion'])
})

test('T2 · las etapas 2–6 corren por bloque: informes archivados en bloques/<k>/, spec por bloque, retoma por bloque e integración', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz, [['1', 'acceso y rol', 'RF-60', 'sí'], ['2', 'lista y detalle', 'RF-61, RF-62', 'no']], { specs: true })
  construir(raiz, ID)
  let e = bloqueListo(raiz)
  assert.deepEqual([e.etapa, e.vueltas, e.tanda.bloque_actual, e.tanda.fase], ['pruebas', 0, 2, 'construccion'])
  assert.deepEqual(e.tanda.bloques[0], { ...e.tanda.bloques[0], resultado: 'listo', etapa: 'cerrada', vueltas: 1, causa: null, archivos: ['lib/rf-60.ts'] })
  const b1 = readdirSync(carpetaBloque(raiz, ID, 1)).sort()
  assert.deepEqual(b1, ['01-spec.md', '02-pruebas.md', '03-construccion.md', '04-gate.json', '05-rev-codigo.json', '05-rev-seguridad.json', '05-rev-ui.json', '05-rev-ux.json', '06-aprobacion.json'])
  assert.deepEqual(archivosDe(raiz).filter((f) => /^0[2-6]-/.test(f)), []) // el bloque 2 empieza limpio
  const spec2 = readFileSync(join(carpetaTarea(raiz, ID), '01-spec.md'), 'utf8')
  assert.match(spec2, /bloque 2\/2 · lista y detalle[\s\S]*01-spec-RF-61\.md[\s\S]*01-spec-RF-62\.md/)
  assert.deepEqual(e.tanda.bloques[1].archivos, ['lib/rf-61.ts', 'lib/rf-62.ts'])
  // un corte a mitad del bloque 2: el estado en disco dice dónde quedó, y los informes del bloque 1 no cuentan
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  e = leer(raiz, ID)
  assert.deepEqual([e.tanda.bloque_actual, e.tanda.bloques[1].etapa, e.tanda.bloques[1].vueltas, e.etapa], [2, 'gate', 1, 'gate'])
  assert.equal(retomar(raiz, ID).vez, 1)
  rechaza(() => avanzar(raiz, ID, 'gate', 'verde'), /falta 04-gate\.json/)
  INFORMES.gate(raiz); avanzar(raiz, ID, 'gate', 'verde')
  INFORMES.revision(raiz); avanzar(raiz, ID, 'revision', 'ok')
  INFORMES.aprobacion(raiz, 'listo')
  e = avanzar(raiz, ID, 'aprobacion', 'listo')
  // sin bloques por hacer: integración (riesgo, auditoría y PR, una vez para toda la tanda)
  assert.deepEqual([e.tanda.fase, e.etapa], ['integracion', 'riesgo'])
  INFORMES.riesgo(raiz, 'alto'); avanzar(raiz, ID, 'riesgo', 'alto')
  INFORMES.auditoria(raiz); avanzar(raiz, ID, 'auditoria', 'PASA')
  e = avanzar(raiz, ID, 'pr', 'https://github.com/o/r/pull/9')
  assert.deepEqual([e.etapa, e.tanda.fase], ['cerrada', 'cerrada'])
  assert.deepEqual(e.historial.filter((h) => /^bloque \d\/2/.test(h.resultado)).map((h) => h.resultado),
    ['bloque 1/2 «acceso y rol»: empieza', 'bloque 2/2 «lista y detalle»: empieza'])
  assert.match(texto(e), /TANDA · fase cerrada · bloque 2\/2 · listos 2 · parciales 0/)
})

test('T4 · 3 vueltas por bloque; un bloque bloqueado queda PARCIAL y no detiene a los demás', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz, TRES, { specs: true })
  construir(raiz, ID)
  bloqueListo(raiz)
  // bloque 2: gasta sus 3 vueltas
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  for (let n = 1; n <= MAX_VUELTAS; n++) {
    INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', `ok vuelta ${n}`)
    INFORMES.gate(raiz); avanzar(raiz, ID, 'gate', 'verde')
    INFORMES.revision(raiz); avanzar(raiz, ID, 'revision', 'ok')
    INFORMES.aprobacion(raiz, 'otra_vuelta', n)
    if (n < MAX_VUELTAS) assert.equal(vuelta(raiz, ID).tanda.bloques[1].vueltas, n + 1)
  }
  rechaza(() => vuelta(raiz, ID), /tope de 3 vueltas .* en el bloque 2\/3: usa «tanda 42 bloquear»/)
  rechaza(() => bloquearBloque(raiz, ID, ' '), /falta el motivo/)
  const r = bloquearBloque(raiz, ID, 'tres vueltas sin cerrar los pendientes')
  assert.equal(r.base, false)
  let e = r.e
  assert.notEqual(e.etapa, 'bloqueada') // la tanda sigue
  assert.deepEqual([e.tanda.bloques[1].resultado, e.tanda.bloques[1].etapa, e.tanda.bloques[1].vueltas], ['parcial', 'bloqueada', 3])
  assert.equal(e.tanda.bloques[1].causa, 'aprobacion: tres vueltas sin cerrar los pendientes')
  assert.deepEqual(readdirSync(carpetaBloque(raiz, ID, 2)).filter((f) => f.startsWith('06-')), ['06-aprobacion.json'])
  // bloque 3: vueltas propias desde cero
  assert.deepEqual([e.tanda.bloque_actual, e.etapa, e.vueltas], [3, 'pruebas', 0])
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  INFORMES.gate(raiz); avanzar(raiz, ID, 'gate', 'verde')
  INFORMES.revision(raiz); avanzar(raiz, ID, 'revision', 'ok')
  INFORMES.aprobacion(raiz, 'otra_vuelta', 1)
  assert.equal(vuelta(raiz, ID).tanda.bloques[2].vueltas, 2)
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  INFORMES.gate(raiz); avanzar(raiz, ID, 'gate', 'verde')
  INFORMES.revision(raiz); avanzar(raiz, ID, 'revision', 'ok')
  INFORMES.aprobacion(raiz, 'listo', 2)
  e = avanzar(raiz, ID, 'aprobacion', 'listo')
  assert.deepEqual(e.tanda.bloques.map((b) => b.resultado), ['listo', 'parcial', 'listo'])
  assert.deepEqual([e.tanda.fase, e.etapa], ['integracion', 'riesgo'])
  // el resumen (cuerpo del PR) lista cada bloque y su estado
  const resumen = readFileSync(join(carpetaTarea(raiz, ID), ARCHIVO_RESUMEN), 'utf8')
  assert.match(resumen, /listos 2 · parciales 1 · bloqueados 0/)
  assert.match(resumen, /\| 2 \| lista de solicitudes \| RF-61 \| no \| bloqueada \| PARCIAL \| 3 \| aprobacion: tres vueltas sin cerrar los pendientes \|/)
  assert.match(resumen, /\| 3 \| detalle \| RF-62 \| no \| cerrada \| listo \| 2 \| — \|/)
})

test('T4 · un bloque base que no se cierra detiene la tanda; «bloquear» (freno, conflicto) también', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz, TRES, { specs: true })
  rechaza(() => bloquearBloque(raiz, ID, 'x'), /solo vale en la construcción/)
  construir(raiz, ID)
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  const r = bloquearBloque(raiz, ID, 'el gate falla dos veces por error técnico')
  assert.equal(r.base, true)
  const e = leer(raiz, ID)
  assert.equal(e.etapa, 'bloqueada')
  assert.match(e.bloqueo.motivo, /^bloque base 1\/3 «acceso y rol»: gate: el gate falla dos veces/)
  assert.deepEqual(e.tanda.bloques.map((b) => b.resultado), ['bloqueado', null, null])
  rechaza(() => bloquearBloque(raiz, ID, 'otra'), /ya está bloqueada/)
  rechaza(() => avanzar(raiz, ID, 'gate', 'verde'), /está bloqueada/)
  // un bloque no base, detenido con «bloquear» (p. ej. el responsable frenó la tarea), también queda «bloqueado»
  const r2 = nuevaRaiz()
  tandaNueva(r2, TRES, { specs: true })
  construir(r2, ID)
  bloqueListo(r2)
  const e2 = bloquear(r2, ID, 'pruebas: frenada — quitaron la etiqueta de disparo')
  assert.deepEqual(e2.tanda.bloques.map((b) => b.resultado), ['listo', 'bloqueado', null])
  assert.equal(e2.tanda.bloques[1].causa, 'pruebas: frenada — quitaron la etiqueta de disparo')
  // una tarea normal no tiene bloques
  rechaza(() => bloquearBloque(nuevaRaizCon('gate'), ID, 'x'), /no es una tanda/)
})

test('T2 · el candado de tests se congela por bloque: los tests de los bloques cerrados quedan en la lista', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz, TRES, { specs: true })
  construir(raiz, ID)
  assert.deepEqual(candadoTanda(raiz, ID), [])
  escribe(raiz, '02-pruebas.md', '# Pruebas\n## Candado\n- `lib/rf-60.test.ts`\n- `components/acceso.test.tsx`\n')
  avanzar(raiz, ID, 'pruebas', 'rojo')
  INFORMES.construccion(raiz); avanzar(raiz, ID, 'construccion', 'ok')
  INFORMES.gate(raiz); avanzar(raiz, ID, 'gate', 'verde')
  INFORMES.revision(raiz); avanzar(raiz, ID, 'revision', 'ok')
  INFORMES.aprobacion(raiz, 'listo'); avanzar(raiz, ID, 'aprobacion', 'listo')
  escribe(raiz, '02-pruebas.md', '# Pruebas\n## Candado\n- `lib/rf-61.test.ts`\n') // del bloque 2, en curso: no entra
  assert.deepEqual(candadoTanda(raiz, ID), ['components/acceso.test.tsx', 'lib/rf-60.test.ts'])
})

test('T2 · línea de comandos de la tanda: iniciar --tanda, tanda construir|bloquear|candado|resumen', () => {
  const raiz = nuevaRaiz()
  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', raiz], { encoding: 'utf8' })
  let r = corre('iniciar', ID, 'Tanda chica', RAMA, '--tanda')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /OK · tanda 42 iniciada .* fase: specs/)
  assert.equal(corre('avanzar', ID, 'recepcion', 'ok', '--tanda').status, 2)
  recepcionTanda(raiz)
  assert.match(corre('avanzar', ID, 'recepcion', 'ok').stdout, /→ etapa: spec · fase: specs/)
  r = corre('tanda', ID, 'construir')
  assert.equal(r.status, 1)
  assert.match(r.stderr, /RECHAZADO: «tanda construir» solo vale/)
  for (const rf of ['RF-60', 'RF-61', 'RF-62']) specRf(raiz, rf)
  corre('avanzar', ID, 'spec', 'ok')
  assert.match(corre('validar', ID).stdout, /detenida tras la fase specs/)
  r = corre('tanda', ID, 'construir')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /en construcción → etapa: pruebas · bloque 1\/3 «acceso y rol»/)
  assert.equal(JSON.parse(corre('ver', ID, '--json').stdout).tanda.fase, 'construccion')
  r = corre('tanda', ID, 'bloquear', 'pruebas: la spec no alcanza')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /BLOQUEADA: el bloque base 1 «acceso y rol»/)
  assert.equal(leer(raiz, ID).bloqueo.motivo, 'bloque base 1/3 «acceso y rol»: pruebas: la spec no alcanza') // la etapa no se repite
  assert.equal(corre('tanda', ID, 'candado').status, 0)
  assert.match(corre('tanda', ID, 'resumen').stdout, /tanda\.md de la tanda 42 al día/)
  assert.equal(corre('tanda', ID, 'volar').status, 2)
  assert.equal(corre('tanda', ID, 'bloquear').status, 2)
})

test('T2 · ensayo de 2 bloques en git: un commit «cierra el bloque k/n» por bloque, anotado en el estado con sus archivos', { skip: !hayGit && 'sin git' }, () => {
  const raiz = nuevaRaiz()
  const g = (...a) => {
    const r = spawnSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=prueba@ejemplo.invalid', ...a], { cwd: raiz, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    return r.stdout
  }
  g('init', '-q')
  tandaNueva(raiz, [['1', 'acceso y rol', 'RF-60', 'sí'], ['2', 'lista', 'RF-61', 'no']], { specs: true })
  g('add', '-A'); g('commit', '-q', '-m', 'docs(x): specs de la tanda #42')
  construir(raiz, ID)
  mkdirSync(join(raiz, 'lib'), { recursive: true })
  writeFileSync(join(raiz, 'lib', 'rf-60.ts'), 'export const a = 1\n')
  bloqueListo(raiz)
  g('add', '-A'); g('commit', '-q', '-m', 'feat(x): cierra el bloque 1/2 de #42 · acceso y rol')
  writeFileSync(join(raiz, 'lib', 'rf-61.ts'), 'export const b = 2\n')
  writeFileSync(join(raiz, 'lib', 'fuera.ts'), 'export const c = 3\n') // el constructor tocó algo fuera de la spec
  let e = bloqueListo(raiz)
  const sha1 = g('log', '-1', '--format=%H').trim()
  assert.equal(e.tanda.bloques[0].commit, sha1) // anotado en la primera escritura después de su commit
  assert.deepEqual(e.tanda.bloques[1].archivos, ['lib/fuera.ts', 'lib/rf-61.ts']) // solo lo de este bloque
  g('add', '-A'); g('commit', '-q', '-m', 'feat(x): cierra el bloque 2/2 de #42 · lista')
  const sha2 = g('log', '-1', '--format=%H').trim()
  INFORMES.riesgo(raiz, 'alto')
  e = avanzar(raiz, ID, 'riesgo', 'alto')
  assert.deepEqual(e.tanda.bloques.map((b) => b.commit), [sha1, sha2])
  assert.equal(g('log', '--format=%s').split('\n').filter((s) => /cierra el bloque \d\/2/.test(s)).length, 2)
  assert.ok(existsSync(join(carpetaBloque(raiz, ID, 2), '06-aprobacion.json')))
})

test('T2b · lo que la tanda trajo de ponerse al día con la integración no entra en el bloque (DF-042)', { skip: !hayGit && 'sin git' }, () => {
  const raiz = nuevaRaiz()
  const g = (...a) => {
    const r = spawnSync(GIT, ['-c', 'user.name=prueba', '-c', 'user.email=prueba@ejemplo.invalid', ...a], { cwd: raiz, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    return r.stdout
  }
  const refInt = ['refs', 'remotes', 'origin', configFactory().repo.rama_integracion].join('/')
  g('init', '-q')
  tandaNueva(raiz, [['1', 'acceso y rol', 'RF-60', 'sí'], ['2', 'lista', 'RF-61', 'no']], { specs: true })
  g('add', '-A'); g('commit', '-q', '-m', 'docs(x): specs de la tanda #42')
  g('update-ref', refInt, 'HEAD') // la integración existe y es el punto de partida de la tanda
  construir(raiz, ID)
  mkdirSync(join(raiz, 'lib'), { recursive: true })
  writeFileSync(join(raiz, 'lib', 'rf-60.ts'), 'export const a = 1\n')
  bloqueListo(raiz)
  g('add', '-A'); g('commit', '-q', '-m', 'feat(x): cierra el bloque 1/2 de #42 · acceso y rol')

  // Otra tarea entra a la integración con un archivo suyo y la tanda se pone al día: ese archivo llega por el merge.
  const enLaTanda = g('rev-parse', 'HEAD').trim()
  g('checkout', '-q', '-b', 'otra', refInt)
  mkdirSync(join(raiz, 'lib'), { recursive: true }) // ese commit todavía no tiene lib/
  writeFileSync(join(raiz, 'lib', 'de-otra-tarea.ts'), 'export const z = 9\n')
  g('add', '-A'); g('commit', '-q', '-m', 'feat(x): archivo de otra tarea')
  g('update-ref', refInt, 'HEAD')
  g('checkout', '-q', enLaTanda)
  g('merge', '-q', '--no-edit', refInt)
  assert.ok(existsSync(join(raiz, 'lib', 'de-otra-tarea.ts')), 'el merge trajo el archivo de la otra tarea')

  writeFileSync(join(raiz, 'lib', 'rf-61.ts'), 'export const b = 2\n')
  // Sin el descuento, el bloque 2 reservaría también lib/de-otra-tarea.ts y frenaría a quien la toque.
  assert.deepEqual(bloqueListo(raiz).tanda.bloques[1].archivos, ['lib/rf-61.ts'])
})

// ── DF-108 · desbloquear: arreglada la causa, la tarea sigue donde quedó sin rehacer lo hecho ──────────────
test('DF-108 · tanda: desbloquear deja los bloques listos y los PARCIAL, y sigue desde el bloque que se bloqueó, en relevo', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz, TRES, { specs: true })
  construir(raiz, ID)
  bloqueListo(raiz) // bloque 1 listo
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  bloquearBloque(raiz, ID, 'aprobacion: 3 vueltas sin cerrar') // bloque 2 PARCIAL, la tanda sigue en el 3
  assert.equal(leer(raiz, ID).tanda.bloque_actual, 3)
  bloquear(raiz, ID, 'pruebas: conflicto con dev antes de las pruebas') // el director detiene la tanda en el 3
  const antes = leer(raiz, ID)
  assert.equal(antes.etapa, 'bloqueada')
  assert.deepEqual(antes.tanda.bloques.map((b) => b.resultado), ['listo', 'parcial', 'bloqueado'])
  const commit1 = antes.tanda.bloques[0].commit

  const { e, donde } = desbloquear(raiz, ID, 'PR #999 resuelve el conflicto')
  assert.equal(donde, 'bloque 3/3')
  assert.equal(e.etapa, 'pruebas')
  assert.equal(e.vueltas, 0)
  assert.equal(e.bloqueo, null)
  assert.equal(e.tanda.fase, 'construccion')
  assert.equal(e.tanda.bloque_actual, 3)
  assert.deepEqual(e.tanda.bloques.map((b) => b.resultado), ['listo', 'parcial', null], 'ni el listo ni el PARCIAL se rehacen')
  assert.equal(e.tanda.bloques[0].commit, commit1)
  assert.equal(e.tanda.bloques[0].etapa, 'cerrada')
  assert.match(e.espera.motivo, /^relevo de sesión · desbloqueada: PR #999/)
  assert.equal(e.desbloqueos.length, 1)
  assert.match(e.desbloqueos[0].bloqueo.motivo, /conflicto con dev/)
  assert.match(e.historial.at(-2).resultado, /desbloqueada: PR #999 .* se reabren los bloques 3/)
  assert.match(e.historial.at(-1).resultado, /bloque 3\/3 «detalle»: empieza/)
  assert.match(readFileSync(join(carpetaTarea(raiz, ID), '01-spec.md'), 'utf8'), /bloque 3\/3/)
  // el reanudador la toma primero (relevo, sin el candado de horas) y, con «reanudar», el bloque 3 sigue su curso
  const tareas = [{ id: ID, etapa: e.etapa, espera: e.espera, ultimoCommit: new Date().toISOString() }]
  assert.deepEqual(paraRetomar(tareas).map((t) => t.id), [ID])
  rechaza(() => avanzar(raiz, ID, 'pruebas', 'rojo'), /en espera/)
  reanudar(raiz, ID)
  bloqueListo(raiz)
  assert.equal(leer(raiz, ID).tanda.fase, 'integracion')
  // ya no está bloqueada: no se desbloquea de nuevo
  rechaza(() => desbloquear(raiz, ID, 'otra cosa'), /no está bloqueada/)
})

test('FA-187 · autoreparación: con los bloques terminados, el PARCIAL se rehace (reabrir) o se anota (reparar) antes de la tanda siguiente', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz, TRES, { specs: true })
  construir(raiz, ID)
  bloqueListo(raiz) // 1 listo
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  bloquearBloque(raiz, ID, 'aprobacion: el criterio pide una prueba del núcleo') // 2 PARCIAL
  bloqueListo(raiz) // 3 listo → integración
  let e = leer(raiz, ID)
  assert.equal(e.tanda.fase, 'integracion')
  assert.equal(e.etapa, 'riesgo')
  assert.deepEqual(reparacionesPendientes(e).map((x) => x.k), [2])
  assert.match(texto(e), /REPARACIÓN PENDIENTE \(FA-187\) · bloques 2/)
  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', raiz], { encoding: 'utf8' })
  const pend = corre('reparaciones', ID)
  assert.equal(pend.status, 3)
  assert.match(pend.stdout, /PENDIENTES · tanda 42:\n {2}- bloque 2 «lista de solicitudes»: construccion: aprobacion: el criterio pide una prueba del núcleo/)

  // reabrir: solo con los bloques terminados y desde un bloque que existe; rehace el 2 y deja el 1 y el 3 como están
  rechaza(() => reabrir(raiz, ID, 9, 'x'), /no tiene el bloque «9»/)
  rechaza(() => reabrir(raiz, ID, 2, '  '), /falta qué se arregló/)
  rechaza(() => reabrir(raiz, ID, 3, 'x'), /no tiene bloques sin terminar desde el 3/)
  const r = reabrir(raiz, ID, 2, 'PR #1000 arregla la prueba del núcleo')
  assert.deepEqual(r.reabiertos, [2])
  e = r.e
  assert.equal(e.tanda.fase, 'construccion')
  assert.equal(e.tanda.bloque_actual, 2)
  assert.equal(e.etapa, 'pruebas')
  assert.deepEqual(e.tanda.bloques.map((b) => b.resultado), ['listo', null, 'listo'])
  assert.match(e.espera.motivo, /^relevo de sesión · reabierta: PR #1000/)
  assert.equal(e.desbloqueos.at(-1).reabierta.etapa, 'riesgo')
  rechaza(() => reabrir(raiz, ID, 2, 'otra vez'), /vale con los bloques terminados/)
  reanudar(raiz, ID)
  bloqueListo(raiz) // el 2 cierra listo y la tanda vuelve a la integración
  e = leer(raiz, ID)
  assert.equal(e.tanda.fase, 'integracion')
  assert.deepEqual(reparacionesPendientes(e), [])
  assert.match(corre('reparaciones', ID).stdout, /SIN PENDIENTES/)

  // reparar: anota cómo se resolvió un PARCIAL sin rehacerlo, con una de las formas aceptadas
  const r2 = nuevaRaiz()
  tandaNueva(r2, TRES, { specs: true })
  construir(r2, ID)
  bloqueListo(r2)
  INFORMES.pruebas(r2); avanzar(r2, ID, 'pruebas', 'rojo')
  bloquearBloque(r2, ID, 'aprobacion: falta una decisión')
  rechaza(() => reparar(r2, ID, 1, 'arreglado: x'), /no quedó PARCIAL ni bloqueado/)
  rechaza(() => reparar(r2, ID, 2, 'lo vemos después'), /empezando con una de estas formas/)
  rechaza(() => reparar(r2, ID, 2, 'decisión #'), /empezando con una de estas formas/)
  for (const como of ['decisión #915 · qué revisa el cerebro fuera de casa', 'cierre: la prueba es del núcleo', 'tanda B: pasa a FB-08', 'arreglado: PR #1001'])
    assert.equal(reparar(r2, ID, 2, como).tanda.reparaciones['2'].como, como)
  assert.deepEqual(reparacionesPendientes(leer(r2, ID)), [])
  assert.deepEqual(reparacionesPendientes(null), [])
  // con el estado ya cerrado (el director lo cierra al abrir el PR), reabrir también vale: el PR aún no entró
  const r3 = nuevaRaiz()
  tandaNueva(r3, TRES, { specs: true })
  construir(r3, ID)
  bloqueListo(r3)
  INFORMES.pruebas(r3); avanzar(r3, ID, 'pruebas', 'rojo')
  bloquearBloque(r3, ID, 'aprobacion: falta un permiso')
  bloqueListo(r3)
  const e3 = leer(r3, ID)
  Object.assign(e3, { etapa: 'cerrada' }); e3.tanda.fase = 'cerrada'
  writeFileSync(join(carpetaTarea(r3, ID), 'estado.json'), JSON.stringify(e3))
  assert.deepEqual(reabrir(r3, ID, 2, 'PR #1002').reabiertos, [2])
  assert.equal(leer(r3, ID).tanda.fase, 'construccion')
  assert.deepEqual(reparacionesPendientes({ etapa: 'pr' }), [])
})

test('DF-108 · tanda: --desde reabre solo desde ese bloque; los PARCIAL anteriores y los de spec BLOQUEADA quedan', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz, TRES, { specs: true })
  construir(raiz, ID)
  bloqueListo(raiz)
  INFORMES.pruebas(raiz); avanzar(raiz, ID, 'pruebas', 'rojo')
  bloquearBloque(raiz, ID, 'aprobacion: falta un permiso')
  bloquear(raiz, ID, 'pruebas: hereda el rojo')
  rechaza(() => desbloquear(raiz, ID, 'x', { desde: 7 }), /no tiene el bloque «7»/)
  const { e } = desbloquear(raiz, ID, 'arreglo de la causa del bloque 2', { desde: 2 })
  assert.deepEqual(e.tanda.bloques.map((b) => b.resultado), ['listo', null, null], 'con --desde 2 también se rehace el PARCIAL')
  assert.equal(e.tanda.bloque_actual, 2)

  // una spec BLOQUEADA desde la fase specs no se reabre: sin spec no hay qué construir
  const r2 = nuevaRaiz()
  tandaNueva(r2, TRES)
  for (const rf of leer(r2, ID).tanda.rfs) specRf(r2, rf, rf === 'RF-62' ? { bloqueado: 'falta el texto' } : {})
  avanzar(r2, ID, 'spec', 'ok')
  construir(r2, ID)
  bloqueListo(r2)
  bloquear(r2, ID, 'pruebas: corte técnico')
  const { e: e2 } = desbloquear(r2, ID, 'arreglo técnico')
  assert.deepEqual(e2.tanda.bloques.map((b) => b.resultado), ['listo', null, 'parcial'])
})

test('DF-108 · tarea suelta: vuelve a construcción con la vuelta 1 si se bloqueó en el ciclo; si no, a su etapa', () => {
  const raiz = nuevaRaiz()
  llevarHasta(raiz, 'aprobacion')
  bloquear(raiz, ID, 'aprobacion: 3 vueltas sin cerrar por un test del núcleo')
  const { e, donde } = desbloquear(raiz, ID, 'el test del núcleo se arregló en dev')
  assert.equal(donde, 'etapa construccion')
  assert.equal(e.etapa, 'construccion')
  assert.equal(e.vueltas, 1)
  assert.equal(e.bloqueo, null)
  assert.ok(e.espera)
  reanudar(raiz, ID)
  INFORMES.construccion(raiz)
  assert.equal(avanzar(raiz, ID, 'construccion', 'ok').etapa, 'gate')

  const r2 = nuevaRaiz()
  llevarHasta(r2, 'spec')
  bloquear(r2, ID, 'spec: falta una decisión de producto')
  assert.equal(desbloquear(r2, ID, 'Sergio respondió en el issue').e.etapa, 'spec')
})

test('DF-108 · desbloquear pide la causa arreglada, solo vale bloqueada y tiene tope', () => {
  const raiz = nuevaRaiz()
  llevarHasta(raiz, 'gate')
  rechaza(() => desbloquear(raiz, ID, 'x'), /no está bloqueada/)
  for (let i = 0; i < MAX_DESBLOQUEOS; i++) {
    bloquear(raiz, ID, `gate: falla ${i}`)
    rechaza(() => desbloquear(raiz, ID, '   '), /falta qué se arregló/)
    desbloquear(raiz, ID, `arreglo ${i}`)
    reanudar(raiz, ID)
  }
  bloquear(raiz, ID, 'gate: otra vez')
  rechaza(() => desbloquear(raiz, ID, 'arreglo 4'), new RegExp(`ya se desbloqueó ${MAX_DESBLOQUEOS} veces`))
  assert.equal(leer(raiz, ID).etapa, 'bloqueada')
})

test('DF-108 · línea de comandos: desbloquear con --desde', () => {
  const raiz = nuevaRaiz()
  tandaNueva(raiz, TRES, { specs: true })
  construir(raiz, ID)
  bloqueListo(raiz)
  bloquear(raiz, ID, 'pruebas: corte')
  const corre = (...a) => spawnSync(process.execPath, [SCRIPT, ...a, '--raiz', raiz], { encoding: 'utf8' })
  assert.equal(corre('desbloquear', ID).status, 2)
  assert.match(corre('desbloquear', ID, 'x', '--desde', 'tres').stderr, /--desde necesita el número/)
  assert.match(corre('bloquear', ID, 'x', '--desde', '2').stderr, /--desde solo va con «desbloquear»/)
  const ok = corre('desbloquear', ID, 'arreglo del corte', '--desde', '2')
  assert.equal(ok.status, 0, ok.stderr)
  assert.match(ok.stdout, /OK · tarea 42 desbloqueada · sigue en bloque 2\/3 .*relevo/)
})

test('DF-109 · reanudar un relevo «corte: sin señal» cuenta como retoma (tope de 2); el corte por límite de uso no', async () => {
  const { relevoCuenta } = await import('./estado.mjs')
  const raiz = nuevaRaizCon('construccion')
  esperar(raiz, ID, 'relevo de sesión · corte: límite de uso · reset 2026-12-07T15:00:00.000Z')
  reanudar(raiz, ID)
  assert.equal(leer(raiz, ID).historial.at(-1).resultado, 'reanudada')
  esperar(raiz, ID, 'relevo de sesión · corte: sin señal'); reanudar(raiz, ID)
  esperar(raiz, ID, 'relevo de sesión · corte: la sesión terminó sin cerrar'); reanudar(raiz, ID)
  assert.equal(leer(raiz, ID).historial.at(-1).resultado, 'retomada')
  esperar(raiz, ID, 'relevo de sesión · corte: sin señal')
  rechaza(() => reanudar(raiz, ID), /ya se retomó 2 veces en «construccion» sin avanzar/)
  assert.ok(leer(raiz, ID).espera, 'rechazado: sigue en relevo para que el director la bloquee')
  assert.equal(relevoCuenta('relevo de sesión · corte: sin señal'), true)
  assert.equal(relevoCuenta('relevo de sesión · cambio de motor'), false)
  assert.equal(relevoCuenta('sin cupo: corte: sin señal'), false)
})

test('DF-109 · con el lease perdido (marca en .git), estado.mjs no escribe nada', async () => {
  const { escribirMarca } = await import('../../.claude/hooks/lease-marca.mjs')
  const raiz = nuevaRaizCon('construccion')
  mkdirSync(join(raiz, '.git'), { recursive: true })
  escribirMarca(raiz, { id: ID, sesion: 's', ultimo: 'a', perdido: '2026-12-07T12:00:00Z', motivo: 'otra sesión' })
  const antes = readFileSync(join(carpetaTarea(raiz, ID), 'estado.json'), 'utf8')
  rechaza(() => esperar(raiz, ID, 'sin cupo'), /perdiste #42/)
  rechaza(() => retomar(raiz, ID), /perdiste #42/)
  assert.equal(readFileSync(join(carpetaTarea(raiz, ID), 'estado.json'), 'utf8'), antes)
  escribirMarca(raiz, { id: ID, sesion: 's', ultimo: 'a', perdido: null })
  assert.equal(retomar(raiz, ID).vez, 1, 'con el lease propio escribe')
})
