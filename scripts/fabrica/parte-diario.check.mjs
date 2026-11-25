// Pruebas de scripts/fabrica/parte-diario.mjs (AA9). Runner de Node, sin dependencias ni red:
//   node --test scripts/fabrica/parte-diario.check.mjs   (o pnpm test:hooks)
// GitHub es un `fetch` falso que anota cada llamada; las tareas en ramas se inyectan; el libro mayor y las
// tareas de dev viven en una carpeta temporal.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import {
  armarParte, avisoLlave, clasificarTareas, codigoSalida, ETIQUETA_PARTE, hace, issueFijo, MARCA_ISSUE, MARCA_PARTE, mergeadosRecientes,
  issuesCerrados, principal, resumen, saludVigente, sinIssuesCerrados, ultimaBateria, veredictoSalud,
} from './parte-diario.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'
import { crearGh } from './crear-issues.mjs'
import { configFactory } from './config.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
// FB-02 · C3 y C6: rama de integración, topes y etiqueta de conflicto de la config del repo donde corre.
const CFG = configFactory()
const INT = CFG.repo.rama_integracion
const TOPE = CFG.frenos.tope_pr
const TOPE_REV = CFG.frenos.tope_revision
const sinRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const AHORA = new Date('2026-11-02T11:07:00Z')
const horasAtras = (h) => new Date(AHORA.getTime() - h * 3600e3).toISOString()

const tarea = (id, extra = {}) => ({ id: String(id), titulo: `tarea ${id}`, rama: `fabrica/${id}-x`, ref: `origin/fabrica/${id}-x`,
  etapa: 'construccion', vueltas: 1, espera: null, bloqueo: null, mergeada: false, ultimoCommit: horasAtras(1), ...extra })
const pr = (n, extra = {}) => ({ number: n, title: `PR ${n}`, state: 'open', head: { ref: `fabrica/${n}-x` }, base: { ref: INT }, labels: [], merged_at: null, ...extra })

const SALUD = {
  fecha: '2026-11-02', vueltas_extra_promedio: 0.13, gates_rojos_por_tarea: 0.13, fugas_30d: 0, no_encontrado_por_tarea: 4.25,
  bateria_ciega: { puntaje: 0.947 },
  anterior: { fecha: '2026-11-01', vueltas_extra_promedio: 0.2, gates_rojos_por_tarea: 0.2, fugas_30d: 0, no_encontrado_por_tarea: 4.8, bateria_ciega: { puntaje: 1 } },
  flechas: { vueltas_extra_promedio: '↓ mejor', gates_rojos_por_tarea: '↓ mejor', fugas_30d: '=', no_encontrado_por_tarea: '↓ mejor', bateria_ciega: '↓ peor' },
}

function datosDev({ salud = SALUD } = {}) {
  const raiz = tmpLimpio('parte-')
  const w = (ruta, x) => { mkdirSync(dirname(join(raiz, ruta)), { recursive: true }); writeFileSync(join(raiz, ruta), JSON.stringify(x)) }
  w('.fabrica/aprendizajes/registro.json', { firmas: {}, salud })
  const h = (etapa, resultado, horas) => ({ etapa, resultado, fecha: horasAtras(horas) })
  w('.fabrica/tareas/50/estado.json', { id: '50', titulo: 't50', rama: 'fabrica/50-x', etapa: 'cerrada', vueltas: 2,
    historial: [h('recepcion', 'iniciada', 30), h('gate', 'rojo', 28), h('gate', 'verde', 27), h('pr', '#140', 26)] })
  return raiz
}

/** GitHub falso: rutas → respuesta. Anota cada llamada en `llamadas`. */
function githubFalso(rutas = {}) {
  const llamadas = []
  const fetchFn = async (url, op = {}) => {
    const metodo = op.method ?? 'GET'
    const ruta = url.replace('https://api.github.com/', '')
    llamadas.push({ metodo, ruta, cuerpo: op.body ? JSON.parse(op.body) : null })
    const clave = Object.keys(rutas).find((k) => { const [m, p] = k.split(' '); return m === metodo && ruta.startsWith(p) })
    const r = clave ? rutas[clave] : { status: 404, datos: { message: 'Not Found' } }
    const { status = 200, datos = null } = typeof r === 'function' ? r(ruta, op) : r
    return { ok: status < 300, status, json: async () => datos, headers: { get: () => '' } }
  }
  return { fetchFn, llamadas }
}

const RUTAS_BASE = {
  'GET repos/o/r/pulls?state=open': { datos: [pr(141), pr(142, { labels: [{ name: CFG.etiquetas.revision }] }), pr(7, { head: { ref: 'feat/otra' } })] },
  'GET repos/o/r/pulls?state=closed': { datos: [pr(140, { state: 'closed', merged_at: horasAtras(2) }), pr(139, { state: 'closed', merged_at: horasAtras(30) })] },
  'GET repos/o/r/issues?labels=origen': { datos: [{ number: 150, title: '[lección a código] algo', state: 'open', labels: [{ name: 'origen:bibliotecario' }] }] },
  'GET repos/o/r/labels/fabrica-pausa': { status: 404 },
}
const env = (extra = {}) => ({ GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 'x', DATOS_DEV: datosDev(), ...extra })
// Las pruebas de `principal` no leen la llave de tanda del repo de verdad (DF-107): sin llave, salvo que se diga.
const sinLlave = () => null
const tareasFijas = () => [tarea(160), tarea(161, { ultimoCommit: horasAtras(5) }), tarea(162, { espera: { motivo: 'sin cupo: 5 PR', desde: horasAtras(2) } }),
  tarea(163, { etapa: 'bloqueada', bloqueo: 'gate rojo 3 veces' }), tarea(164, { etapa: 'cerrada' }), tarea(165, { mergeada: true })]

test('clasificarTareas: separa trabajando, quietas, en espera y bloqueadas; ignora lo que ya entró a dev', () => {
  const c = clasificarTareas(tareasFijas(), AHORA.getTime())
  assert.deepEqual(c.trabajando.map((t) => [t.id, t.quieta]), [['160', false], ['161', true]])
  assert.deepEqual(c.enEspera.map((t) => t.id), ['162'])
  assert.deepEqual(c.bloqueadas.map((t) => t.id), ['163'])
  assert.deepEqual(c.conPr.map((t) => t.id), ['164'])
})

test('mergeadosRecientes: solo lo mergeado en las últimas 24 h, el más nuevo primero', () => {
  const prs = [pr(1, { merged_at: horasAtras(30) }), pr(2, { merged_at: horasAtras(1) }), pr(3, { merged_at: null }), pr(4, { merged_at: horasAtras(23) })]
  assert.deepEqual(mergeadosRecientes(prs, AHORA.getTime()).map((p) => p.number), [2, 4])
  assert.equal(hace(horasAtras(5), AHORA.getTime()), 'hace 5 h')
  assert.equal(hace(horasAtras(0.5), AHORA.getTime()), 'hace 30 min')
})

test('veredictoSalud: cuenta flechas mejor y peor', () => {
  assert.match(veredictoSalud(SALUD.flechas), /^Aprendiendo: 3 .* 1 empeoran/)
  assert.match(veredictoSalud({ a: '↑ peor', b: '=' }), /^Atención/)
  assert.match(veredictoSalud(null), /no hay una foto anterior/)
})

test('armarParte: trae las 6 secciones, la mención al inicio y no inventa lo que no pudo leer', () => {
  const texto = armarParte({
    ahora: AHORA, mencion: 'smorales-ia', pausa: true, tareas: clasificarTareas(tareasFijas(), AHORA.getTime()),
    mergeados: [pr(140, { merged_at: horasAtras(2) })], cupo: { tope: 5, abiertos: [{ numero: 141, rama: 'fabrica/141-x', titulo: 'PR 141' }], hayCupo: true },
    otrosAbiertos: 1, senales: null, salud: SALUD, hayRegistro: true,
    dudas: { issues: [{ numero: 150, titulo: 'algo' }], revision: null, bloqueadas: [tarea(163)] }, avisos: ['las tareas de dev: no existe'],
  })
  assert.ok(texto.startsWith(`${MARCA_PARTE}\n@smorales-ia · **Parte diario de la factory**`))
  assert.match(texto, /hora de Chile/)
  assert.match(texto, /La factory está en pausa/)
  for (const s of ['### 1. Tareas', '### 2. Mergeado', '### 3. PR abiertos de la factory: 1 de 5', '### 4. Señales', '### 5. Salud', '### 6. Dudas para ti'])
    assert.ok(texto.includes(s), s)
  assert.match(texto, /#161 .*⚠️ quieta/)
  assert.match(texto, /#162 .*sin cupo: 5 PR/)
  assert.match(texto, /#163 .*gate rojo 3 veces/)
  assert.ok(texto.includes(`PR #140 → \`${INT}\``), texto)
  assert.match(texto, /\| Batería ciega .* \| 1 \| 0\.947 \| ↓ peor \|/)
  assert.ok(texto.includes(`No pude leer las tareas de ${INT}`), texto)
  assert.ok(texto.includes(`No pude leer los PR con ${CFG.etiquetas.revision}`), texto)
  assert.match(texto, /Issue #150/)
})

test('armarParte: un título de afuera no avisa a nadie ni mete HTML (solo la mención de Sergio es real)', () => {
  const texto = armarParte({ ahora: AHORA, mencion: 'smorales-ia', tareas: clasificarTareas([tarea(9, { titulo: 'hola @otro <img src=x>' })], AHORA.getTime()),
    mergeados: [], cupo: null, senales: null, salud: null, hayRegistro: true, dudas: {}, avisos: [] })
  assert.equal(texto.match(/(^|[^\w`])@[\w-]/gm).length, 1)
  assert.ok(!texto.includes('<img'))
  assert.match(texto, /Sin foto de salud todavía/)
  // una mención inválida no se escribe
  assert.ok(!armarParte({ ahora: AHORA, mencion: 'mal usuario', dudas: {} }).includes('@'))
})

test('principal: sin issue fijo, crea la etiqueta y el issue, y comenta el parte con la mención (nunca pone `fabrica`)', async () => {
  const { fetchFn, llamadas } = githubFalso({
    ...RUTAS_BASE,
    'GET repos/o/r/issues?labels=parte-diario': { datos: [] },
    'POST repos/o/r/labels': { status: 201, datos: {} },
    'POST repos/o/r/issues/77/comments': { status: 201, datos: { html_url: 'https://github.com/o/r/issues/77#c1' } },
    'POST repos/o/r/issues': { status: 201, datos: { number: 77 } },
  })
  const res = await principal({ fetchFn, env: env(), ahora: AHORA, leerTareas: tareasFijas, leerLlave: sinLlave })
  assert.deepEqual(res.errores, [])
  assert.deepEqual(res.avisos, [])
  assert.deepEqual(res.issue, { numero: 77, creado: true })
  const escrituras = llamadas.filter((c) => c.metodo !== 'GET')
  assert.deepEqual(escrituras.map((c) => c.ruta), ['repos/o/r/labels', 'repos/o/r/issues', 'repos/o/r/issues/77/comments'])
  assert.deepEqual(escrituras[1].cuerpo.labels, [ETIQUETA_PARTE.name])
  assert.ok(escrituras[1].cuerpo.body.includes(MARCA_ISSUE))
  for (const c of escrituras) assert.ok(!JSON.stringify(c.cuerpo).includes('"fabrica"'))
  const body = escrituras[2].cuerpo.body
  assert.ok(body.includes(`@${CFG.proyecto.mencion_github}`), 'la mención por defecto es la de la config')
  assert.match(body, /Mergeado en 24 h: \*\*1\*\*/) // #140 sí, #139 (30 h) no
  assert.match(body, new RegExp(`PR abiertos de la factory: 1 de ${TOPE}\\b`)) // #141 activo; #142 lleva la etiqueta de revisión (cola, DF-063); #7 (feat/otra) no cuenta
  assert.match(body, new RegExp(`Esperan tu revisión \\(no ocupan el cupo de trabajo, DF-063\\): 1 de ${TOPE_REV}\\.`))
  assert.match(body, new RegExp(`esperan tu revisión: \\*\\*1 de ${TOPE_REV}\\*\\*`))
  assert.match(body, /Otros PR abiertos \(no cuentan para el tope\): 1\./)
  assert.ok(new RegExp(`PR #142 .*${CFG.etiquetas.revision}`).test(body), body)
  assert.match(body, /Issue #150/)
  assert.match(body, /últimas 1 tareas terminadas/)
  assert.match(body, /Gates rojos por tarea \| 1 \|/)
  assert.equal(codigoSalida(res), 0)
  assert.match(resumen(res), /Publicado en el issue #77 \(creado/)
})

test('principal: con el issue fijo abierto solo comenta; PARTE_ISSUE manda; «simular» no escribe nada', async () => {
  const fijo = { 'GET repos/o/r/issues?labels=parte-diario': { datos: [{ number: 12, state: 'open', body: `${MARCA_ISSUE}\nx` }] },
    'POST repos/o/r/issues/12/comments': { status: 201, datos: {} } }
  const a = githubFalso({ ...RUTAS_BASE, ...fijo })
  const r1 = await principal({ fetchFn: a.fetchFn, env: env(), ahora: AHORA, leerTareas: tareasFijas, leerLlave: sinLlave })
  assert.deepEqual(r1.issue, { numero: 12, creado: false })
  assert.deepEqual(a.llamadas.filter((c) => c.metodo !== 'GET').map((c) => c.ruta), ['repos/o/r/issues/12/comments'])

  const b = githubFalso({ ...RUTAS_BASE, 'GET repos/o/r/issues/33': { datos: { number: 33, state: 'open' } }, 'POST repos/o/r/issues/33/comments': { status: 201, datos: {} } })
  const r2 = await principal({ fetchFn: b.fetchFn, env: env({ PARTE_ISSUE: '33' }), ahora: AHORA, leerTareas: tareasFijas, leerLlave: sinLlave })
  assert.deepEqual(r2.issue, { numero: 33, creado: false })

  const c = githubFalso(RUTAS_BASE)
  const r3 = await principal({ fetchFn: c.fetchFn, env: env({ PARTE_SIMULAR: '1' }), ahora: AHORA, leerTareas: tareasFijas, leerLlave: sinLlave })
  assert.equal(r3.simulado, true)
  assert.equal(c.llamadas.filter((x) => x.metodo !== 'GET').length, 0)
  assert.match(r3.texto, /### 6\. Dudas para ti/)
  assert.match(resumen(r3), /\(simulado\)/)
})

test('principal: si GitHub falla al leer, igual publica lo que tiene, lo dice y deja el run en rojo', async () => {
  const { fetchFn, llamadas } = githubFalso({
    ...RUTAS_BASE,
    'GET repos/o/r/pulls?state=open': { status: 500 },
    'GET repos/o/r/issues?labels=parte-diario': { datos: [{ number: 12, state: 'open', body: MARCA_ISSUE }] },
    'POST repos/o/r/issues/12/comments': { status: 201, datos: {} },
  })
  const res = await principal({ fetchFn, env: env(), ahora: AHORA, leerTareas: () => { throw new Error('git no está') }, leerLlave: sinLlave })
  assert.ok(res.avisos.some((a) => /PR abiertos/.test(a)) && res.avisos.some((a) => /ramas de tareas/.test(a)))
  const body = llamadas.find((c) => c.metodo === 'POST').cuerpo.body
  assert.match(body, /No pude leer los PR abiertos/)
  assert.match(body, /No pude leer las ramas de tareas/)
  assert.equal(codigoSalida(res), 1)
})

test('principal: sin token o sin repo no llama a GitHub', async () => {
  const { fetchFn, llamadas } = githubFalso(RUTAS_BASE)
  const res = await principal({ fetchFn, env: { GITHUB_REPOSITORY: 'mal' }, ahora: AHORA, leerTareas: tareasFijas, leerLlave: sinLlave })
  assert.equal(llamadas.length, 0)
  assert.equal(res.errores.length, 2)
  assert.equal(codigoSalida(res), 1)
})

test('issueFijo: PARTE_ISSUE cerrado o que no es número es un error, no un issue nuevo', async () => {
  const { fetchFn, llamadas } = githubFalso({ 'GET repos/o/r/issues/5': { datos: { number: 5, state: 'closed' } } })
  const gh = crearGh(fetchFn, 'x')
  await assert.rejects(issueFijo(gh, 'o/r', '5'), /no es un issue abierto/)
  await assert.rejects(issueFijo(gh, 'o/r', '5; rm'), /no es un número/)
  assert.equal(llamadas.filter((c) => c.metodo !== 'GET').length, 0)
})

test('fabrica-parte.yml: horario y a mano, desde main, con todas las ramas, permisos mínimos y acciones por SHA', () => {
  const y = readFileSync(join(REPO, '.github', 'workflows', 'fabrica-parte.yml'), 'utf8')
  assert.match(y, /^\s+schedule:\s*\n\s+- cron: '\d+ \d+ \* \* \*'/m)
  assert.match(y, /^\s+workflow_dispatch:/m)
  assert.match(y, /ref: \$\{\{ github\.event\.repository\.default_branch \}\}/)
  assert.match(y, /fetch-depth: 0/)
  assert.match(y, /run: node scripts\/fabrica\/parte-diario\.mjs/)
  assert.match(y, /^\s+issues: write/m)
  assert.ok(!/contents: write|pull-requests: write/.test(y))
  for (const m of y.matchAll(/uses: (\S+)/g)) assert.match(m[1], /@[0-9a-f]{40}$/, m[1])
  assert.ok(!/\$\{\{[^}]*\}\}/.test(y.split(/\n/).filter((l) => /^\s+run:/.test(l)).join('\n')), 'nada se interpola dentro de run:')
})

test('DF-067 · armarParte: marca la espera ya liberada y dice por qué un PR de la cola no avanza solo', async () => {
  const { contarCupo } = await import('./frenos.mjs')
  const tareas = [tarea(280, { etapa: 'cerrada', mergeada: true }),
    tarea(282, { etapa: 'pruebas', espera: { motivo: 'archivos reservados por #280: lib/a.ts', desde: horasAtras(12) } }),
    tarea(283, { etapa: 'pruebas', espera: { motivo: 'archivos reservados por #284: lib/b.ts', desde: horasAtras(12) } }),
    tarea(284)]
  const c = clasificarTareas(tareas, AHORA.getTime())
  assert.deepEqual(c.enEspera.map((t) => [t.id, t.liberada]), [['282', true], ['283', false]])
  const cupo = contarCupo({ ahora: AHORA.getTime(), prs: [pr(300, { auto_merge: null, created_at: horasAtras(3) }), pr(301, { labels: [{ name: CFG.etiquetas.conflicto }] })] })
  const texto = armarParte({ ahora: AHORA, mencion: 'smorales-ia', tareas: c, mergeados: [], cupo, senales: null, salud: null, hayRegistro: true, dudas: {}, avisos: [] })
  assert.match(texto, /#282 .*\*\*ya liberada\*\*.*antes: archivos reservados por #280/)
  assert.doesNotMatch(texto, /#283 .*ya liberada/)
  assert.match(texto, /PR #300 .*detenido: no entra solo/)
  assert.match(texto, new RegExp(`PR #301 .*con conflicto con ${sinRe(INT)}`))
})

test('parte del 14-nov · saludVigente: compara con el último día anterior y usa la batería medida después del barrido', () => {
  const dia12 = { fecha: '2026-11-12', vueltas_extra_promedio: 0.3, gates_rojos_por_tarea: 0.2, fugas_30d: 3, no_encontrado_por_tarea: 2.6, bateria_ciega: { puntaje: 0.778, fecha: '2026-11-12' } }
  // así quedó el libro mayor: dos barridos el 12-nov, el segundo con «anterior» del mismo día
  const salud = { ...dia12, gates_rojos_por_tarea: 0.4, anterior: dia12, flechas: { bateria_ciega: '=' },
    historial: [{ fecha: '2026-11-11', vueltas_extra_promedio: 0.3, gates_rojos_por_tarea: 0.1, fugas_30d: 1, no_encontrado_por_tarea: 2, bateria_ciega: { puntaje: 0.889 } }, dia12] }
  const sinBateria = saludVigente(salud)
  assert.equal(sinBateria.anterior.fecha, '2026-11-11')
  assert.equal(sinBateria.bateriaMasNueva, null)
  const v = saludVigente(salud, { puntaje: 0.833, factory: 1, proyecto: 0.806, fecha: '2026-11-14' })
  assert.equal(v.bateria_ciega.puntaje, 0.833)
  assert.equal(v.flechas.bateria_ciega, '↓ peor') // 0.889 (11-nov) → 0.833
  // una batería más vieja que la de la foto no manda
  assert.equal(saludVigente(salud, { puntaje: 1, fecha: '2026-11-10' }).bateria_ciega.puntaje, 0.778)
  const texto = armarParte({ ahora: new Date('2026-11-14T17:00:00Z'), mencion: 'smorales-ia', salud, bateria: { puntaje: 0.833, fecha: '2026-11-14' }, hayRegistro: true, dudas: {}, avisos: [] })
  assert.match(texto, /Foto del barrido del 2026-11-12 comparada con la del 2026-11-11\./)
  assert.match(texto, /batería ciega es la medida el 2026-11-14/)
  assert.match(texto, /\| Batería ciega .* \| 0\.889 \| 0\.833 \| ↓ peor \|/)
  assert.doesNotMatch(texto, /comparada con la del 2026-11-12/)
})

test('ultimaBateria: la más nueva de .fabrica/metricas; sin carpeta, null', () => {
  const raiz = tmpLimpio('parte-bat-')
  assert.equal(ultimaBateria(raiz), null)
  mkdirSync(join(raiz, '.fabrica', 'metricas'), { recursive: true })
  writeFileSync(join(raiz, '.fabrica', 'metricas', 'bateria-2026-11-12.json'), JSON.stringify({ fecha: '2026-11-12', puntaje: 0.778 }))
  writeFileSync(join(raiz, '.fabrica', 'metricas', 'bateria-2026-11-14.json'), JSON.stringify({ fecha: '2026-11-14', puntaje: 0.833, por_ambito: { factory: { puntaje: 1 }, proyecto: { puntaje: 0.806 } } }))
  writeFileSync(join(raiz, '.fabrica', 'metricas', 'otra-2026-12-01.json'), '{}')
  assert.deepEqual(ultimaBateria(raiz), { puntaje: 0.833, factory: 1, proyecto: 0.806, fecha: '2026-11-14' })
})

test('parte del 14-nov · una tarea cuyo issue está cerrado no sale como bloqueada ni como duda', async () => {
  const fijo = { 'GET repos/o/r/issues?labels=parte-diario': { datos: [{ number: 12, state: 'open', body: MARCA_ISSUE }] },
    'POST repos/o/r/issues/12/comments': { status: 201, datos: {} },
    'GET repos/o/r/issues/89': { datos: { number: 89, state: 'closed', state_reason: 'not_planned' } },
    'GET repos/o/r/issues/163': { datos: { number: 163, state: 'open' } } }
  const { fetchFn, llamadas } = githubFalso({ ...RUTAS_BASE, ...fijo })
  const tareas = () => [...tareasFijas(), tarea(89, { etapa: 'bloqueada', bloqueo: 'decisión de producto' })]
  const res = await principal({ fetchFn, env: env(), ahora: AHORA, leerTareas: tareas, leerLlave: sinLlave })
  assert.deepEqual(res.avisos, []) // los 404 (tareas sin issue) no son un aviso
  assert.ok(llamadas.some((c) => c.ruta === 'repos/o/r/issues/89'))
  assert.match(res.texto, /\*\*Bloqueadas \(1\)\*\*/)
  assert.match(res.texto, /#163 .*gate rojo 3 veces/)
  assert.doesNotMatch(res.texto, /#89 ·/)
  assert.doesNotMatch(res.texto, /Tarea #89 bloqueada/)
  assert.match(res.texto, /No cuento 1 tarea\(s\) cuyo issue ya está cerrado: #89\./)
  assert.match(res.texto, /bloqueadas: \*\*1\*\*/)
})

test('issuesCerrados: un error que no es 404 deja la tarea y lo avisa', async () => {
  const { fetchFn } = githubFalso({ 'GET repos/o/r/issues/5': { status: 500 }, 'GET repos/o/r/issues/6': { datos: { state: 'closed' } } })
  const avisos = []
  const c = await issuesCerrados(crearGh(fetchFn, 'x'), 'o/r', [tarea(5), tarea(6), tarea(7), { id: 'x; rm' }], avisos)
  assert.deepEqual([...c], ['6'])
  assert.equal(avisos.length, 1)
  assert.deepEqual(sinIssuesCerrados(clasificarTareas([tarea(5), tarea(6)], AHORA.getTime()), c).trabajando.map((t) => t.id), ['5'])
})

// ── Llave de tanda (DF-107): el aviso «llave abierta» ──────────────────────────────────────────
test('DF-107 · el parte avisa cada mañana que hay una llave de tanda abierta, en qué tanda va y cuándo vence', async () => {
  const llave = { id: 'tanda-de-prueba-20260101', vence: '2026-12-19' }
  const tandas = (entraron, tareaActual = null) => ['A', 'B', 'C'].map((letra) => ({ letra, nombre: `${letra} · x`, entro: entraron.includes(letra), tarea: entraron.includes(letra) ? '901' : (tareaActual ?? null) }))
  const base = { estado: 'vigente', llave, sabe: true, agotada: false }
  assert.deepEqual(avisoLlave(null), [])
  assert.deepEqual(avisoLlave({ estado: 'sin-llave', llave: null }), [])
  const enCurso = avisoLlave({ ...base, toca: 'B', tandas: tandas(['A'], '905') }).join('\n')
  assert.match(enCurso, /Llave de tanda abierta.*«tanda-de-prueba-20260101».*tanda B en curso \(issue #905\).*ya entraron: A.*vence el 2026-12-19/)
  assert.match(enCurso, /un PR que borre `\.fabrica\/llave\.json`, o la etiqueta `fabrica-pausa`/)
  assert.match(avisoLlave({ ...base, toca: 'A', tandas: tandas([]) }).join('\n'), /toca la tanda A \(su issue lo crea/)
  assert.match(avisoLlave({ ...base, estado: 'vencida', toca: 'B', tandas: tandas(['A']) }).join('\n'), /venció el 2026-12-19.*gate en rojo/)
  assert.match(avisoLlave({ ...base, toca: null, agotada: true, tandas: tandas(['A', 'B', 'C']) }).join('\n'), /ya cerró todas sus tandas.*falta el PR que borre/)
  assert.match(avisoLlave({ ...base, sabe: false, toca: null, tandas: [] }).join('\n'), /no pude leer en qué tanda va/)
  // En el parte completo va arriba, antes de «En 5 segundos»; sin llave, el parte no la nombra.
  const con = armarParte({ ahora: AHORA, mencion: 'smorales-ia', dudas: {}, llave: { ...base, toca: 'B', tandas: tandas(['A'], '905') } })
  assert.ok(con.indexOf('Llave de tanda abierta') > 0 && con.indexOf('Llave de tanda abierta') < con.indexOf('### En 5 segundos'))
  assert.ok(!armarParte({ ahora: AHORA, mencion: 'smorales-ia', dudas: {} }).includes('Llave de tanda'))
  // principal: la lee con `leerLlave`; si falla, es un aviso más y el parte sale igual.
  const { fetchFn } = githubFalso(RUTAS_BASE)
  const res = await principal({ fetchFn, env: env({ PARTE_SIMULAR: '1' }), ahora: AHORA, leerTareas: tareasFijas, leerLlave: () => ({ ...base, toca: 'C', tandas: tandas(['A', 'B'], '910') }) })
  assert.match(res.texto, /tanda C en curso \(issue #910\) · ya entraron: A, B/)
  const falla = await principal({ fetchFn, env: env({ PARTE_SIMULAR: '1' }), ahora: AHORA, leerTareas: tareasFijas, leerLlave: () => { throw new Error('git no está') } })
  assert.ok(falla.avisos.some((a) => /la llave de tanda/.test(a)))
  assert.ok(!falla.texto.includes('Llave de tanda abierta'))
})

test('FB-12 · C9 · el parte muestra la salud de la fábrica', () => {
  const base = { ahora: AHORA, mencion: 'smorales-ia', hayRegistro: true, dudas: {}, avisos: [] }
  const con = armarParte({ ...base, salud: { ...SALUD, fabrica: { enviadas: 3, respondidas: 1, fugas_fa: 2 } } })
  assert.ok(con.includes('Lecciones para la fábrica: enviadas **3** · respondidas **1** · fugas de FA **2**.'), con)
  const sin = armarParte({ ...base, salud: SALUD })
  assert.ok(sin.includes('Lecciones para la fábrica: sin cuenta todavía (la saca el barrido).'), sin)
  assert.ok(!sin.includes('enviadas **'))
})
