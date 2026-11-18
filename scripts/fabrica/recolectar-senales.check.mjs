// Pruebas de scripts/fabrica/recolectar-senales.mjs con el runner de Node (sin dependencias):
//   node --test scripts/fabrica/recolectar-senales.check.mjs
// Usa las tareas reales #27, #37 y #74 del repo (cerradas: no cambian) y tareas falsas en una carpeta temporal.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { tmpLimpio } from './tmp-limpio.mjs'
import { compararSalud, decidirFirma, dominioDeTema, fotoBateria, fotosPrevias, indiceFirmas, inicioDelTema, nuevaSalud, olvidoDesdeTema, principal, senalesTarea, TOPE_HISTORIAL, totales, validarCaptura, ventana } from './recolectar-senales.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const real = (id) => senalesTarea(join(REPO, '.fabrica', 'tareas', id))

const captura = (agente, items = [], extra = {}) => ({
  version: 1, issue: 900, agente, modelo: `modelo-de-${agente}`, fecha: '2026-11-01T10:00:00Z', paso: 'x',
  lecturas: { archivos: [], no_encontrado: [] }, items, ...extra,
})
const item = (firma, extra = {}) => ({
  id: 'x-01', tipo: 'leccion', resumen: 'r', firma, evidencia: [{ ruta: 'a' }], destino_sugerido: 'bitacora',
  verificable_con_codigo: false, severidad: 'baja', confianza: 'medida', ...extra,
})

function tareaFalsa(raiz, id, { historial, vueltas = 1, etapa = 'cerrada', bloqueo = null, capturas = {}, revisores = {} }) {
  const dir = join(raiz, '.fabrica', 'tareas', id)
  const w = (ruta, x) => { mkdirSync(dirname(join(dir, ruta)), { recursive: true }); writeFileSync(join(dir, ruta), typeof x === 'string' ? x : JSON.stringify(x)) }
  w('estado.json', { id, titulo: `tarea ${id}`, rama: `fabrica/${id}-x`, etapa, vueltas, riesgo: 'bajo', bloqueo, historial })
  w('01-spec.md', '## 4. Archivos a tocar\n| Ruta | A | Q |\n|---|---|---|\n| `lib/a.ts` | M | x |\n| `lib/b.ts` | M | x |\n')
  for (const [n, c] of Object.entries(capturas)) w(`aprendizajes/${n}`, c)
  for (const [n, c] of Object.entries(revisores)) w(n, c)
  return dir
}
const H = (etapa, resultado, min, extra = {}) => ({ etapa, resultado, fecha: new Date(Date.parse('2026-11-01T10:00:00Z') + min * 60000).toISOString(), ...extra })

test('validarCaptura: acepta una captura bien formada y nombra lo que falta', () => {
  assert.deepEqual(validarCaptura(captura('constructor', [item('tests/a-b')])), [])
  assert.deepEqual(validarCaptura(captura('director')), []) // AM5: el director también captura
  const p = validarCaptura({ ...captura('nadie', [item('Mala Firma'), { id: 'y-01' }]), version: 3, lecturas: {} })
  assert.ok(p.some((x) => /version/.test(x)) && p.some((x) => /agente «nadie»/.test(x)) && p.some((x) => /lecturas/.test(x)))
  assert.ok(p.some((x) => /firma «Mala Firma»/.test(x)) && p.some((x) => /ítem 2: falta/.test(x)))
  assert.deepEqual(validarCaptura(null), ['no es un objeto'])
  // la plantilla del director (AM5) es una captura válida y trae su rastro de operación
  const plantilla = JSON.parse(readFileSync(join(REPO, '.fabrica', 'plantillas', '09-director.json'), 'utf8'))
  assert.deepEqual(validarCaptura(plantilla), [])
  assert.ok(plantilla.sesion && Array.isArray(plantilla.operacion.relanzados) && Array.isArray(plantilla.operacion.bloqueos_guardia))
})

test('AA4: captura de una sesión manual (versión 2, sin issue) y la plantilla de sesión', () => {
  const s = { ...captura('sesion-local', [item('comandos/x-y')]), version: 2, origen: 'sesion', nombre: '2026-10-31-fase1', titulo: 'Fase 1' }
  delete s.issue
  assert.deepEqual(validarCaptura(s), [])
  assert.ok(validarCaptura({ ...s, version: 1 }).some((x) => /versión 2/.test(x)))
  assert.ok(validarCaptura({ ...s, agente: 'constructor' }).some((x) => /sesion-local o sesion-nube/.test(x)))
  assert.ok(validarCaptura({ ...s, nombre: 'fase1' }).some((x) => /nombre/.test(x)))
  assert.ok(validarCaptura({ ...s, titulo: ' ' }).some((x) => /titulo/.test(x)))
  // una captura de tarea sigue exigiendo issue
  const t = captura('constructor'); delete t.issue
  assert.ok(validarCaptura(t).some((x) => /falta «issue»/.test(x)))
  const plantilla = JSON.parse(readFileSync(join(REPO, '.fabrica', 'plantillas', 'sesion.json'), 'utf8'))
  assert.deepEqual(validarCaptura(plantilla), [])
})

test('tarea real #27: una vuelta, gate verde, 2 hallazgos bajos, 12 capturas válidas', () => {
  const t = real('27')
  assert.deepEqual([t.vueltas_extra, t.gate.verdes, t.gate.rojos], [0, 1, 0])
  assert.deepEqual(t.hallazgos, { alta: 0, media: 0, baja: 2 })
  assert.deepEqual([t.revision.aprobado, t.revision.cambios, t.revision.bloqueante], [4, 0, 0])
  assert.deepEqual([t.capturas.validas, t.capturas.invalidas.length, t.capturas.items, t.capturas.no_encontrado], [12, 0, 20, 7])
  assert.equal(t.capturas.fugas, 0) // ninguna captura declara fuga: las del libro mayor las dedujo el bibliotecario
  assert.equal(t.minutos.total, 32.6)
  assert.equal(t.auditoria, 'PASA')
  assert.equal(t.modelos.constructor, 'claude-opus-5-5')
})

test('tareas reales #37 y #74: las cifras que leerá el barrido', () => {
  const t37 = real('37'), t74 = real('74')
  assert.deepEqual([t37.capturas.items, t37.capturas.no_encontrado, t37.minutos.total, t37.hallazgos.baja], [18, 7, 40.9, 0])
  assert.deepEqual([t74.capturas.items, t74.capturas.no_encontrado, t74.minutos.total, t74.hallazgos.baja], [11, 3, 14.1, 1])
  assert.equal(t74.minutos.por_etapa.auditoria, 2.6)
  const tot = totales([real('27'), t37, t74])
  assert.deepEqual([tot.tareas, tot.vueltas_extra_promedio, tot.gates_rojos_por_tarea, tot.auditorias_falla], [3, 0, 0, 0])
  assert.equal(tot.no_encontrado_por_tarea, 5.67)
  assert.equal(tot.minutos_promedio, 29.2)
})

test('tarea con caminos tristes: otra vuelta, gate rojo, revisión omitida, retoma, espera y bloqueo', () => {
  const raiz = tmpLimpio('senales-')
  const dir = tareaFalsa(raiz, '900', {
    vueltas: 2, etapa: 'bloqueada', bloqueo: { motivo: 'auditoria: falla' },
    historial: [H('recepcion', 'iniciada', 0, { sesion: 'cse_a' }), H('recepcion', 'ok', 2, { sesion: 'cse_a' }), H('spec', 'ok', 5),
      H('pruebas', 'rojo', 9), H('construccion', 'ok', 20), H('gate', 'rojo', 30), H('revision', 'omitida', 31),
      H('aprobacion', 'otra_vuelta 2', 33), H('construccion', 'en espera: sin cupo', 40), H('construccion', 'reanudada', 50),
      H('construccion', 'retomada', 60, { sesion: 'cse_b' }), H('construccion', 'ok', 70), H('gate', 'verde', 80),
      H('revision', 'aprobado 3 · cambios 1 · bloqueante 0', 85), H('aprobacion', 'listo', 86), H('riesgo', 'medio', 87),
      H('auditoria', 'FALLA', 90), H('auditoria', 'BLOQUEADO: auditoria: falla', 91)],
    revisores: { '05-rev-codigo.json': { veredicto: 'cambios', hallazgos: [{ severidad: 'alta' }, { severidad: 'media' }] }, '05-rev-ux.json': '{roto' },
    capturas: {
      '03-constructor-vuelta1.json': captura('constructor', [item('tests/x-y', { fuga: true, verificable_con_codigo: true })]),
      '05-revisor-ux.json': '{ no es json',
      '09-director.json': captura('director', [], { sesion: 'cse_b', operacion: { minutos: 91, relanzados: [{ agente: 'constructor', motivo: 'no dejó informe' }], bloqueos_guardia: [{ motivo: 'rama en variable' }] } }),
    },
  })
  const t = senalesTarea(dir)
  assert.deepEqual([t.vueltas_extra, t.gate.rojos, t.gate.verdes, t.revision.omitidas, t.revision.cambios], [1, 1, 1, 1, 1])
  assert.deepEqual([t.aprobacion.otra_vuelta, t.retomas, t.esperas, t.bloqueada, t.auditoria], [1, 1, 1, true, 'BLOQUEADO: auditoria: falla'])
  assert.deepEqual(t.hallazgos, { alta: 1, media: 1, baja: 0 })
  assert.deepEqual([t.capturas.validas, t.capturas.invalidas.length, t.capturas.fugas, t.capturas.verificables], [2, 1, 1, 1])
  assert.deepEqual(t.sesiones, ['cse_a', 'cse_b'])
  assert.deepEqual(t.director, { modelo: 'modelo-de-director', sesion: 'cse_b', minutos: 91, relanzados: 1, bloqueos_guardia: 1 })
  assert.equal(t.archivos_spec, 2)
  assert.ok(t.avisos.some((a) => /05-rev-ux\.json ilegible/.test(a)) && t.avisos.some((a) => /1 captura\(s\) inválida/.test(a)))
  assert.equal(t.minutos.total, 91)
  assert.equal(t.minutos.por_etapa.gate, 20) // 10 + 10
})

test('firmas: canónica por alias del libro mayor; las desconocidas se listan para unificar', () => {
  const idx = indiceFirmas({ firmas: { 'entorno/git-fuera-del-path': { alias: ['entorno/sin-git-en-path'] } } })
  assert.equal(idx.get('entorno/sin-git-en-path'), 'entorno/git-fuera-del-path')
  const raiz = tmpLimpio('senales-')
  const dir = tareaFalsa(raiz, '901', { historial: [H('recepcion', 'iniciada', 0), H('pr', 'x', 5)],
    capturas: { '00-recepcion.json': captura('recepcion', [item('entorno/sin-git-en-path'), item('nube/algo-nuevo')]) } })
  const t = senalesTarea(dir, { indice: idx })
  assert.deepEqual(t.firmas.map((f) => f.canonica), ['entorno/git-fuera-del-path', null])
  assert.deepEqual(totales([t]).firmas_sin_canonizar, ['nube/algo-nuevo'])
})

test('ventana: tareas de los últimos 30 días, como máximo las 10 más nuevas', () => {
  const t = (id, fin) => ({ id, fin })
  const lista = [t('1', '2026-09-01T10:00:00Z'), ...Array.from({ length: 12 }, (_, i) => t(String(10 + i), `2026-10-${String(10 + i).padStart(2, '0')}T10:00:00Z`)), t('99', '2026-12-01T00:00:00Z')]
  const v = ventana(lista, '2026-10-31')
  assert.equal(v.length, 10)
  assert.equal(v[0].id, '21') // la más nueva primero; la de septiembre y la futura quedan fuera
  assert.ok(!v.some((x) => ['1', '99', '10', '11'].includes(x.id)))
})

test('nuevaSalud: flechas frente a la foto anterior, historial con tope y batería nueva', () => {
  const s = (id, vueltas, rojos, noenc, fin = '2026-10-31T10:00:00Z') => ({ id, fin, vueltas, vueltas_extra: vueltas - 1, gate: { rojos }, auditoria: 'PASA', hallazgos: {}, capturas: { fugas: 0, no_encontrado: noenc }, firmas: [], modelos: {} })
  const previa = { fecha: '2026-10-30', bateria_ciega: { puntaje: 0.9 }, vueltas_promedio_aprobador: 1, fugas: 2, vueltas_extra_promedio: 0, gates_rojos_por_tarea: 0, no_encontrado_por_tarea: 7, fugas_30d: 0,
    historial: Array.from({ length: TOPE_HISTORIAL }, (_, i) => ({ fecha: `h${i}` })) }
  const r = nuevaSalud([s('1', 2, 1, 3), s('2', 1, 0, 3)], previa, { fecha: '2026-10-31', bateria: { puntaje: 0.8, fecha: '2026-10-31', por_ambito: { factory: { puntaje: 1 }, proyecto: { puntaje: 0.75 } } } })
  assert.deepEqual([r.ventana_tareas, r.vueltas_promedio_aprobador, r.vueltas_extra_promedio, r.gates_rojos_por_tarea, r.no_encontrado_por_tarea], [2, 1.5, 0.5, 0.5, 3])
  assert.deepEqual(r.flechas, { vueltas_extra_promedio: '↑ peor', gates_rojos_por_tarea: '↑ peor', fugas_30d: '=', no_encontrado_por_tarea: '↓ mejor', bateria_ciega: '↓ peor' })
  assert.deepEqual(r.bateria_ciega, { puntaje: 0.8, factory: 1, proyecto: 0.75, fecha: '2026-10-31' })
  assert.equal(r.fugas, 2) // las del libro mayor no se pisan
  assert.equal(r.historial.length, TOPE_HISTORIAL)
  assert.equal(r.historial.at(-1).fecha, '2026-10-30')
  assert.equal(r.anterior.historial, undefined)
  // sin salud anterior: sin flechas ni historial
  const r0 = nuevaSalud([], null, { fecha: '2026-10-31' })
  assert.deepEqual([r0.flechas, r0.historial, r0.ventana_tareas], [null, [], 0])
})

test('nuevaSalud: un segundo barrido del mismo día reemplaza la foto del día y se compara con el día anterior (parte del 14-nov)', () => {
  const dia12a = { fecha: '2026-11-12', gates_rojos_por_tarea: 0.2, fugas_30d: 3, vueltas_extra_promedio: 0.3, no_encontrado_por_tarea: 2.6, bateria_ciega: { puntaje: 0.778, fecha: '2026-11-12' } }
  const previa = { ...dia12a, fecha: '2026-11-12', gates_rojos_por_tarea: 0.4, anterior: dia12a, flechas: {},
    historial: [{ fecha: '2026-11-11', gates_rojos_por_tarea: 0.1, fugas_30d: 1, vueltas_extra_promedio: 0.3, no_encontrado_por_tarea: 2, bateria_ciega: { puntaje: 0.889 } }, dia12a] }
  const r = nuevaSalud([], previa, { fecha: '2026-11-12' })
  assert.equal(r.anterior.fecha, '2026-11-11') // nunca «12-nov comparado con 12-nov»
  assert.equal(r.flechas.bateria_ciega, '↓ peor')
  assert.deepEqual(r.historial.map((h) => h.fecha), ['2026-11-11', '2026-11-12']) // la previa del mismo día no se suma
  // al día siguiente, la anterior es la última del 12
  const r2 = nuevaSalud([], r, { fecha: '2026-11-14', bateria: { puntaje: 0.833, fecha: '2026-11-14' } })
  assert.equal(r2.anterior.fecha, '2026-11-12')
  assert.equal(r2.flechas.bateria_ciega, '↑ mejor')
  assert.equal(r2.anterior.historial, undefined)
})

test('compararSalud: sin foto de un día anterior no hay flechas', () => {
  assert.deepEqual(compararSalud({ fecha: '2026-11-12' }, [{ fecha: '2026-11-12' }, { fecha: '2026-11-13' }]), { anterior: null, flechas: null })
  assert.deepEqual(fotosPrevias({ historial: [{ fecha: 'a' }], anterior: { fecha: 'b', historial: [1] } }), [{ fecha: 'a' }, { fecha: 'b' }])
  assert.deepEqual(fotoBateria({ puntaje: 0.8, por_ambito: { factory: { puntaje: 1 } } }, '2026-11-14'), { puntaje: 0.8, factory: 1, proyecto: null, fecha: '2026-11-14' })
})

test('decidirFirma: reforzar, control, archivar y mantener (nunca archiva una crítica)', () => {
  const oc = (...xs) => xs.map(([issue, fuga]) => ({ issue, fuga }))
  const hoy = '2026-10-31'
  assert.equal(decidirFirma('a', { ocurrencias: oc([27, true], [37, true]), ultima_cita: hoy }, { hoy }).decision, 'reforzar')
  assert.equal(decidirFirma('a', { ocurrencias: oc([27, true], [27, true]), ultima_cita: hoy }, { hoy }).decision, 'mantener') // 2 fugas en 1 tarea
  assert.equal(decidirFirma('a', { ocurrencias: oc([27, true], [37, true]), ultima_cita: hoy }, { hoy, verificable: true }).decision, 'control')
  assert.equal(decidirFirma('a', { escalon: 'claude_carpeta', ocurrencias: oc([40, true]), ultima_cita: hoy }, { hoy }).decision, 'control')
  assert.equal(decidirFirma('a', { escalon: 'codigo', ocurrencias: [], ultima_cita: hoy }, { hoy, verificable: true }).decision, 'mantener')
  assert.equal(decidirFirma('a', { ocurrencias: [], ultima_cita: '2026-04-01' }, { hoy }).decision, 'archivar')
  assert.equal(decidirFirma('a', { ocurrencias: [], ultima_cita: '2026-06-30', guarda: 'x.test.ts' }, { hoy }).decision, 'archivar')
  assert.equal(decidirFirma('a', { ocurrencias: [], ultima_cita: '2026-06-30' }, { hoy }).decision, 'mantener')
  assert.equal(decidirFirma('a', { critica: true, ocurrencias: [], ultima_cita: '2026-01-01' }, { hoy }).decision, 'control')
})

test('AA6: temas que toca una tarea (firmas y archivos de reglas leídos) y olvido de una sembrada de proyecto', () => {
  const raiz = tmpLimpio('senales-')
  const lecturas = { archivos: [{ ruta: 'docs/brain/reglas/carbone-informe.md', util: 'si' }, { ruta: 'docs\\brain\\reglas\\airtable.md', util: 'no' },
    { ruta: 'docs/brain/reglas/README.md', util: 'si' }, { ruta: 'docs/brain/INDICE.md', util: 'si' }], no_encontrado: [] }
  const dir = tareaFalsa(raiz, '902', { historial: [H('recepcion', 'iniciada', 0), H('pr', 'x', 5)],
    capturas: { '00-recepcion.json': captura('recepcion', [item('ui/algo-x')], { lecturas }) } })
  const t = senalesTarea(dir)
  assert.deepEqual(t.dominios, ['airtable', 'carbone', 'ui'])
  assert.equal(dominioDeTema('carbone-informe'), 'carbone')
  const tareas = [{ dominios: ['ui'], inicio: '2026-10-30T10:00:00Z' }, { dominios: ['ui'], inicio: '2026-11-05T10:00:00Z' }, { dominios: ['api'], inicio: '2026-11-02T10:00:00Z' }, t]
  assert.equal(inicioDelTema(tareas, 'ui', '2026-11-01'), '2026-11-01') // la tarea falsa empezó el 1-nov
  assert.equal(inicioDelTema(tareas.slice(0, 3), 'ui', '2026-11-01'), '2026-11-05') // la del 30-oct es anterior a la siembra
  assert.equal(inicioDelTema(tareas, 'make', '2026-11-01'), null)
  const sembrada = { origen: 'siembra', alcance: 'proyecto', sembrada: '2026-11-01', ultima_cita: null, ocurrencias: [] }
  assert.equal(olvidoDesdeTema(sembrada), true)
  assert.equal(olvidoDesdeTema({ ...sembrada, alcance: 'factory' }), false)
  assert.equal(decidirFirma('ui/ro-08', sembrada, { hoy: '2027-12-31' }).decision, 'mantener') // ninguna tarea tocó su tema
  assert.equal(decidirFirma('ui/ro-08', sembrada, { hoy: '2027-12-31', inicioTema: '2027-01-01' }).decision, 'archivar')
  // una vez citada, manda ultima_cita como siempre
  assert.equal(decidirFirma('ui/ro-08', { ...sembrada, ultima_cita: '2027-12-01' }, { hoy: '2027-12-31', inicioTema: '2027-01-01' }).decision, 'mantener')
})

test('libro mayor real: entorno/git-fuera-del-path ya cumple «reforzar» (2 fugas en #27 y #37)', () => {
  const reg = JSON.parse(principal(['firmas', '--raiz', REPO, '--fecha', '2026-10-31']).salida)
  const git = reg.find((x) => x.firma === 'entorno/git-fuera-del-path')
  assert.ok(['reforzar', 'control'].includes(git.decision), git.decision) // control si alguna captura la marcó verificable
  assert.ok(reg.every((x) => ['reforzar', 'control', 'mantener', 'archivar'].includes(x.decision)))
})

test('línea de comandos: tarea, todas, salud y errores de uso', () => {
  const t = JSON.parse(principal(['tarea', '74', '--raiz', REPO]).salida)
  assert.equal(t.id, '74')
  const todas = JSON.parse(principal(['todas', '--raiz', REPO, '--desde', '2026-10-31']).salida)
  assert.ok(todas.tareas.some((x) => x.id === '74') && !todas.tareas.some((x) => x.id === '27'))
  const salud = JSON.parse(principal(['salud', '--raiz', REPO, '--fecha', '2026-10-31']).salida)
  assert.ok(salud.ventana_tareas >= 3 && Array.isArray(salud.historial))
  assert.throws(() => principal(['tarea', '--raiz', REPO]), /necesita el número/)
  assert.throws(() => principal(['tarea', '9999', '--raiz', REPO]), /no existe/)
  assert.throws(() => principal(['todas', 'x', '--raiz', REPO]), /no lleva argumentos/)
  assert.throws(() => principal(['todas', '--desde', 'ayer', '--raiz', REPO]), /AAAA-MM-DD/)
  assert.throws(() => principal(['otra', '--raiz', REPO]), /subcomando desconocido/)
  assert.throws(() => principal(['salud', '--raiz', REPO, '--registro', join(REPO, 'no-existe.json')]), /no pude leer el libro mayor/)
})
