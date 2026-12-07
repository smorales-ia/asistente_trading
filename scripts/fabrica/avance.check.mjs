// Pruebas de scripts/fabrica/avance.mjs (AD6 · DF-037) con el runner de Node, sin dependencias ni red:
//   node --test scripts/fabrica/avance.check.mjs
// GitHub se simula con un fetch falso que anota cada llamada.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  avisar, avisarEspera, explicarEspera, loQueEntendi, marca, marcaEspera, MAX_LINEAS, numeroDeRama, ramaSinNumero, textoComentario, textoEspera,
} from './avance.mjs'
import { configFactory } from './config.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
// FB-02 · C6: la rama de integración de la config del repo donde corre (la que usa avance.mjs).
const INT = configFactory().repo.rama_integracion
const sinRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const workflow = (f) => readFileSync(join(RAIZ, '.github', 'workflows', f), 'utf8')

const BLOB = 'a'.repeat(40)
const OTRO_BLOB = 'b'.repeat(40)
const SHA = 'c'.repeat(40)
const RAMA = 'fabrica/12-boton-guardar'
const BASE = { RAMA, SHA, GITHUB_TOKEN: 'gh-falso', GITHUB_REPOSITORY: 'smorales-ia/if-ejecutiva' }

const RECEPCION = [
  '# Recepción · tarea 12 · Botón guardar',
  '',
  '- **Interfaz:** IF-02',
  '- **Tipo:** feat · **Scope:** cu-002',
  '',
  '## Lo que entendí de tu documento',
  '1. Quieres un botón «Guardar» arriba del formulario (cita: pedido.docx §2, imagen 3).',
  '2. Los campos son los de la hoja Campos, filas 2–9 (cita: campos.xlsx hoja Campos).',
  '- Haré: el botón y su mensaje. No haré: cambios en la base de datos.',
  '',
  '## Requisitos',
  '| ID o § | Fila del mapa | Nota |',
  '|---|---|---|',
  '| RF-07 | 1234 · 40 | |',
].join('\n')

const PLANTILLA = [
  '# Recepción · tarea 12 · Botón guardar',
  '- **Interfaz:** IF-02',
  '- **Tipo:** fix · **Scope:** cu-002',
  '## Requisitos',
  '| ID o § | Fila del mapa (línea inicial · nº de líneas) | Nota |',
  '|---|---|---|',
  '| RF-07 | 1234 · 40 | |',
  '| RN-12 | 2000 · 10 | ⚠ |',
  '## Archivos probables',
  '| Ruta | Existe / a crear | Por qué |',
  '|---|---|---|',
  '| components/x.tsx | existe | |',
  '## Dudas',
  '- ¿El botón va también en el celular?',
  '- ninguna',
  '<!-- nota de la recepción que no se copia -->',
].join('\n')
const COMENTARIO_PLANTILLA = ['<!-- Si hay una decisión de producto o el issue no tiene salida, la PRIMERA línea del archivo pasa a ser:',
  '     BLOQUEADO: decisión de producto — <pregunta en una línea> -->'].join('\n')

test('numeroDeRama: solo <prefijo>/<N>-<slug>, con cualquier prefijo de repo.prefijos_tarea (DF-075)', () => {
  assert.equal(numeroDeRama('fabrica/12-boton-guardar'), '12')
  assert.equal(numeroDeRama('fabrica/bitacora'), null)
  assert.equal(numeroDeRama('dev'), null)
  assert.equal(numeroDeRama('claude/12-x'), '12')
  assert.equal(numeroDeRama('claude/adoring-dijkstra-gc59a2'), null)
  assert.equal(numeroDeRama('otra/12-x'), null)
  assert.equal(numeroDeRama('fabrica/12-x; rm -rf'), null)
  assert.equal(numeroDeRama(undefined), null)
})

test('loQueEntendi: copia la sección de la recepción, con sus citas', () => {
  const r = loQueEntendi(RECEPCION)
  assert.equal(r.tipo, 'documento')
  assert.deepEqual(r.lineas, [
    '1. Quieres un botón «Guardar» arriba del formulario (cita: pedido.docx §2, imagen 3).',
    '2. Los campos son los de la hoja Campos, filas 2–9 (cita: campos.xlsx hoja Campos).',
    '- Haré: el botón y su mensaje. No haré: cambios en la base de datos.',
  ])
})

test('loQueEntendi: una línea BLOQUEADO gana, con el mismo criterio de estado.mjs (también en un comentario HTML)', () => {
  const b = loQueEntendi(`BLOQUEADO: decisión de producto — ¿el botón guarda o envía?\n\n${RECEPCION}`)
  assert.deepEqual(b, { tipo: 'bloqueado', lineas: ['BLOQUEADO: decisión de producto — ¿el botón guarda o envía?'] })
  assert.equal(loQueEntendi('- **Estado: BLOQUEADO** — encontré 8 pedidos: 1… 8…').tipo, 'bloqueado')
  assert.notEqual(loQueEntendi(PLANTILLA).tipo, 'bloqueado')
  // si la recepción deja el comentario de la plantilla, estado.mjs bloquea la tarea: el aviso no puede decir «está bien»
  assert.equal(loQueEntendi(`${RECEPCION}\n${COMENTARIO_PLANTILLA}`).tipo, 'bloqueado')
})

// #651 · la viñeta real de la spec RF-32 de la tanda #644 (líneas 71–73): su continuación con sangría empieza con
// «BLOQUEADO» y no es una declaración. Mismo criterio que estado.mjs.
const VINETA_651 = [
  '- Script de la prueba en vivo `scripts/n8n/sc-textos-prueba-vivo.mjs` (Respuesta P1 y P2): se niega a correr si la base no',
  '  es PRUEBAS; revisa antes de crear nada que `LogEscenarios.Escenario` tenga la opción `SC-Textos` y, si falta, sale',
  '  BLOQUEADO con esa causa sin crearla; crea una solicitud con datos sintéticos y la marca `PRUEBA-SC-TEXTOS-<AAAAMMDD>`',
].join('\n')

test('#651 · loQueEntendi: la continuación de una viñeta que empieza con «BLOQUEADO» no frena el aviso', () => {
  assert.equal(loQueEntendi(`Estado: LISTA\n\n${RECEPCION}\n\n## Notas\n${VINETA_651}\n`).tipo, 'documento')
  assert.equal(loQueEntendi(`${RECEPCION}\n\n## Notas\n${VINETA_651}\n`).tipo, 'documento')
  // una línea BLOQUEADO de verdad sigue ganando, aunque la viñeta esté
  assert.equal(loQueEntendi(`BLOQUEADO: decisión de producto — ¿x?\n${RECEPCION}\n${VINETA_651}\n`).tipo, 'bloqueado')
})

test('loQueEntendi: sin sección, un resumen de los campos fijos (interfaz, tipo, requisitos, dudas)', () => {
  assert.deepEqual(loQueEntendi(PLANTILLA), {
    tipo: 'pedido',
    lineas: ['- **Interfaz:** IF-02', '- **Tipo:** fix · **Scope:** cu-002', '- **Requisitos:** RF-07, RN-12', '- **Dudas:**', '- ¿El botón va también en el celular?'],
  })
  assert.deepEqual(loQueEntendi(''), { tipo: 'pedido', lineas: [] })
})

// DF-047 · el 3-nov el aviso salió vacío en #198, #200 y #190: la recepción escribió «Lo que entendí…» como una
// línea suelta (sin «##»), «**Interfaz:**» sin viñeta, Requisitos en lista y Dudas numeradas. Forma real de #198 y #190.
const RECEPCION_198 = [
  '# Recepción · tarea 198 · #198 Diálogo Asignar tasador: aviso de cobertura en ámbar y campo Motivo',
  '',
  '**Interfaz:** IF-02 (Consola de la Ejecutiva · diálogo «Asignar tasador»)',
  '**Tipo:** `style` (cambio de color y de textos, sin lógica). **Scope:** `cu-002` (IF-02).',
  '',
  '## Adjuntos',
  '| Archivo | Qué es | Lectura |',
  '|---|---|---|',
  '| `1-asignar.docx` | Word con 3 cambios | Leído: sí |',
  '',
  'Pedidos del documento: 1. «¿Qué parte del documento?» = «Todo es una sola cosa» → una tarea.',
  '',
  'Lo que entendí de tu documento (para `<responsable>`):',
  '- Pedido 1 (docx §3): el aviso «Fuera de cobertura territorial» pasa de rojo a ámbar (docx §3, imagen 2).',
  '- Haré: los tres cambios de texto y color. · No haré: cambiar quién aparece en la lista (docx §4).',
  '',
  '## Requisitos',
  '- Spec §1.6.2 «Diálogo de asignación y confirmación» — línea 2131, 57 líneas.',
  '',
  '## Dudas',
  '1. **Alcance del aviso ámbar:** se asume que NO se toca el de reasignar.',
].join('\n')
const RECEPCION_190 = [
  '# Recepción · tarea 190 · Consola de la Ejecutiva en celular (375 px)',
  '',
  '**Interfaz:** IF-02 (`id` de `interfaces`: IF-02, Ejecutiva Comercial, ruta `/consola`).',
  '**Tipo:** `feat` (mejora de pantalla; no corrige un fallo de lógica).',
  '',
  '## Requisitos',
  '- Decisión de producto de Sergio (3-nov-2026), tomada y escrita en el issue.',
  '  - RF-05 «Bandeja unificada de solicitudes» → Spec §1.1 «Vista de Solicitudes» (línea 1072, 78 líneas).',
  '  - RF-08 «Visión y mando del SLA» → Spec §1.2 (línea 1150, 49 líneas).',
  '',
  '## Archivos probables',
  '| Ruta | Existe | Por qué |',
  '|---|---|---|',
  '| `components/console/console-shell.tsx` | sí | layout |',
  '',
  '## Dudas',
  '1. La Spec §1.1 y §1.2 no hablan de móvil.',
  '2. El aviso «DEV» se monta en el layout raíz.',
].join('\n')

test('loQueEntendi (DF-047): «Lo que entendí» como línea suelta, sin título, también se copia (#198)', () => {
  const r = loQueEntendi(RECEPCION_198)
  assert.equal(r.tipo, 'documento')
  assert.deepEqual(r.lineas, [
    '- Pedido 1 (docx §3): el aviso «Fuera de cobertura territorial» pasa de rojo a ámbar (docx §3, imagen 2).',
    '- Haré: los tres cambios de texto y color. · No haré: cambiar quién aparece en la lista (docx §4).',
  ])
  // con título numerado o de otro nivel, y en negrita con el texto en la misma línea
  assert.equal(loQueEntendi('# R\n\n## 2. Lo que entendí de tu documento\n- punto uno\n\n## Requisitos\n- x').lineas[0], '- punto uno')
  assert.equal(loQueEntendi('# R\n#### Lo que entendí\n- punto dos').lineas[0], '- punto dos')
  assert.deepEqual(loQueEntendi('# R\n\n**Lo que entendí de tu documento:** quieres el botón arriba.\n\n## Requisitos').lineas,
    ['quieres el botón arriba.'])
  // el rótulo sin texto debajo no tapa el resumen de campos
  assert.equal(loQueEntendi('**Interfaz:** IF-02\nLo que entendí:\n\n## Dudas\n- una').tipo, 'pedido')
})

test('loQueEntendi (DF-047): sin sección, el resumen lee campos sin viñeta, requisitos en lista y dudas numeradas (#190)', () => {
  assert.deepEqual(loQueEntendi(RECEPCION_190), {
    tipo: 'pedido',
    lineas: [
      '- **Interfaz:** IF-02 (id de interfaces: IF-02, Ejecutiva Comercial, ruta /consola).',
      '- **Tipo:** feat (mejora de pantalla; no corrige un fallo de lógica).',
      '- **Requisitos:** RF-05, §1.1, RF-08, §1.2',
      '- **Dudas:**',
      '- La Spec §1.1 y §1.2 no hablan de móvil.',
      '- El aviso «DEV» se monta en el layout raíz.',
    ],
  })
})

test('loQueEntendi: como máximo 10 líneas y sin datos personales, HTML ni menciones', () => {
  const largo = ['## Lo que entendí de tu documento', ...Array.from({ length: 15 }, (_, i) => `- punto ${i + 1}`)].join('\n')
  const r = loQueEntendi(largo)
  assert.equal(r.lineas.length, MAX_LINEAS)
  assert.equal(r.lineas.at(-1), '… y 6 línea(s) más en el informe de recepción.')
  const sucio = ['## Lo que entendí', '- Cliente 12.345.678-5, ana@cliente.cl, +56 9 1234 5678',
    '- avisa a @equipo <b>ya</b> ' + marca(OTRO_BLOB), '- ' + 'x'.repeat(500)].join('\n')
  const s = loQueEntendi(sucio).lineas
  assert.ok(!/12\.345|ana@|1234 5678/.test(s[0]), s[0])
  assert.ok(!/(^|[^\w])@\w/.test(s[1]) && !/[<>]/.test(s[1]), s[1])
  assert.ok(s[2].length <= 300)
})

test('textoComentario: título según el caso, qué hacer y la huella al final', () => {
  const t = textoComentario(loQueEntendi(RECEPCION), { rama: RAMA, blob: BLOB })
  assert.match(t, /^\*\*Lo que entendí de tu documento\*\* \(recepción, rama `fabrica\/12-boton-guardar`\)/)
  assert.match(t, /quita la etiqueta `fabrica`/)
  assert.ok(t.endsWith(marca(BLOB)))
  const b = textoComentario({ tipo: 'bloqueado', lineas: ['BLOQUEADO: x'] }, { rama: RAMA, blob: BLOB })
  assert.match(b, /^\*\*La factory se frenó al leer tu pedido\*\*[\s\S]*BLOQUEADO: x[\s\S]*no lo cierres[\s\S]*sin perder lo hecho/)
  assert.match(textoComentario({ tipo: 'pedido', lineas: [] }, { rama: RAMA, blob: BLOB }), /la recepción no dejó un resumen/)
})

test('ramaSinNumero: la rama de la sesión en la nube (claude/<nombre>), no las del bibliotecario ni las ajenas (DF-075)', () => {
  assert.equal(ramaSinNumero('claude/adoring-dijkstra-gc59a2'), true)
  assert.equal(ramaSinNumero('claude/12-x'), false) // trae el número en el nombre
  assert.equal(ramaSinNumero('fabrica/bitacora'), false)
  assert.equal(ramaSinNumero('fabrica/aprendizajes'), false)
  assert.equal(ramaSinNumero('dev'), false)
  assert.equal(ramaSinNumero('fix/algo'), false)
  assert.equal(ramaSinNumero('claude/x; rm -rf'), false)
})

// ── avisar, con GitHub simulado ────────────────────────────────────────────────────────────────
const resp = (status, cuerpo = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => cuerpo })
const contenido = (texto, sha) => ({ type: 'file', encoding: 'base64', size: Buffer.byteLength(texto), sha, content: Buffer.from(texto).toString('base64') })

function fetchFalso({ estado = { rama: RAMA }, recepcion = RECEPCION, blob = BLOB, issue = { number: 12, state: 'open' }, comentarios = [], errorLista = false, diff = null } = {}) {
  const llamadas = []
  const f = async (url, op = {}) => {
    llamadas.push({ url, metodo: op.method ?? 'GET', cuerpo: op.body ? JSON.parse(op.body) : null, cabeceras: op.headers })
    if (diff && url.includes(`/compare/${INT}...`)) return resp(200, { files: diff.map((filename) => ({ filename })) })
    if (url.includes('/contents/.fabrica/tareas/12/estado.json?ref=')) return estado ? resp(200, contenido(JSON.stringify(estado), 'e'.repeat(40))) : resp(404)
    if (url.includes('/contents/.fabrica/tareas/12/00-recepcion.md?ref=')) return recepcion ? resp(200, contenido(recepcion, blob)) : resp(404)
    if (url.endsWith('/issues/12')) return issue ? resp(200, issue) : resp(404)
    if (url.includes('/issues/12/comments?')) return errorLista ? resp(500) : resp(200, comentarios)
    if (url.endsWith('/issues/12/comments') && op.method === 'POST') return resp(201, {})
    throw new Error(`URL inesperada ${url}`)
  }
  return { f, llamadas }
}
const callar = () => {}
const posts = (llamadas) => llamadas.filter((l) => l.metodo === 'POST')

test('avisar: comenta una vez lo que entendió la recepción, leyendo el informe del commit del push', async () => {
  const { f, llamadas } = fetchFalso()
  const r = await avisar(BASE, { fetch: f, log: callar })
  assert.equal(r.accion, 'comentado')
  assert.ok(llamadas.filter((l) => l.url.includes('/contents/')).every((l) => l.url.endsWith(`?ref=${SHA}`)))
  const [p] = posts(llamadas)
  assert.match(p.url, /\/repos\/smorales-ia\/if-ejecutiva\/issues\/12\/comments$/)
  assert.match(p.cuerpo.body, /Lo que entendí de tu documento[\s\S]*pedido\.docx §2, imagen 3[\s\S]*fabrica-avance: recepcion a{40}/)
  assert.equal(p.cabeceras.Authorization, 'Bearer gh-falso')
})

test('avisar: sin repetir el mismo contenido; otro contenido sí avisa; un comentario de persona no cuenta', async () => {
  const bot = { user: { login: 'github-actions[bot]', type: 'Bot' }, body: `x\n${marca(BLOB)}` }
  let { f, llamadas } = fetchFalso({ comentarios: [bot] })
  assert.equal((await avisar(BASE, { fetch: f, log: callar })).accion, 'nada')
  assert.equal(posts(llamadas).length, 0)
  ;({ f, llamadas } = fetchFalso({ comentarios: [bot], blob: OTRO_BLOB }))
  assert.equal((await avisar(BASE, { fetch: f, log: callar })).accion, 'comentado')
  ;({ f, llamadas } = fetchFalso({ comentarios: [{ user: { login: 'alguien', type: 'User' }, body: marca(BLOB) }] }))
  assert.equal((await avisar(BASE, { fetch: f, log: callar })).accion, 'comentado')
  // la misma recepción en una tarea que volvió a empezar (otro inicio en estado.json) sí avisa
  const viejo = { user: { login: 'github-actions[bot]', type: 'Bot' }, body: marca(BLOB, '2026-11-01T10:00:00Z') }
  ;({ f } = fetchFalso({ comentarios: [viejo], estado: { rama: RAMA, historial: [{ fecha: '2026-11-02T09:00:00Z' }] } }))
  const r = await avisar(BASE, { fetch: f, log: callar })
  assert.equal(r.accion, 'comentado')
  assert.ok(r.cuerpo.endsWith(marca(BLOB, '2026-11-02T09:00:00Z')))
  ;({ f } = fetchFalso({ comentarios: [viejo], estado: { rama: RAMA, historial: [{ fecha: '2026-11-01T10:00:00Z' }] } }))
  assert.equal((await avisar(BASE, { fetch: f, log: callar })).accion, 'nada')
})

test('avisar: no hace nada fuera de una tarea, sin informe o con el issue cerrado', async () => {
  for (const [env, op, motivo] of [
    [{ ...BASE, RAMA: 'dev' }, {}, /no es una rama de tarea/],
    [{ ...BASE, SHA: 'x' }, {}, /SHA/],
    [BASE, { estado: null }, /estado\.json/],
    [BASE, { estado: { rama: 'fabrica/12-otra' } }, /estado\.json/],
    [BASE, { recepcion: null }, /aún no hay/],
    [BASE, { issue: { number: 12, state: 'closed' } }, /closed/],
    [BASE, { issue: { number: 12, state: 'open', pull_request: {} } }, /no es un issue/],
  ]) {
    const { f, llamadas } = fetchFalso(op)
    const r = await avisar(env, { fetch: f, log: callar })
    assert.equal(r.accion, 'nada', JSON.stringify(op))
    assert.match(r.motivo, motivo)
    assert.equal(posts(llamadas).length, 0)
  }
  const { f, llamadas } = fetchFalso()
  await avisar({ ...BASE, RAMA: 'dev' }, { fetch: f, log: callar })
  assert.equal(llamadas.length, 0, 'fuera de una tarea ni siquiera lee')
})

test('DF-075: en una rama claude/<nombre> el número sale de la carpeta de tarea que trae respecto de dev', async () => {
  const NUBE = 'claude/adoring-dijkstra-gc59a2'
  const env = { ...BASE, RAMA: NUBE }
  const tarea = ['.fabrica/tareas/12/estado.json', '.fabrica/tareas/12/00-recepcion.md', 'lib/x.ts']
  let { f, llamadas } = fetchFalso({ diff: tarea, estado: { rama: NUBE } })
  const r = await avisar(env, { fetch: f, log: callar })
  assert.equal(r.accion, 'comentado')
  assert.match(llamadas[0].url, new RegExp(`/compare/${sinRe(INT)}\\.\\.\\.${SHA}$`))
  assert.match(posts(llamadas)[0].url, /\/issues\/12\/comments$/)
  assert.match(r.cuerpo, /rama `claude\/adoring-dijkstra-gc59a2`/)
  // una rama claude/* que no es de la fábrica (sin carpeta de tarea, o el estado.json es de otra rama) no se toca
  for (const [op, motivo] of [
    [{ diff: ['lib/x.ts'] }, /no trae una sola carpeta/],
    [{ diff: [] }, /no trae una sola carpeta/],
    [{ diff: ['.fabrica/tareas/12/estado.json', '.fabrica/tareas/13/estado.json'] }, /no trae una sola carpeta/],
    [{ diff: tarea, estado: { rama: 'fabrica/12-otra' } }, /estado\.json/],
  ]) {
    ;({ f, llamadas } = fetchFalso(op))
    const n = await avisar(env, { fetch: f, log: callar })
    assert.equal(n.accion, 'nada', JSON.stringify(op))
    assert.match(n.motivo, motivo)
    assert.equal(posts(llamadas).length, 0)
  }
  // las ramas del bibliotecario ni siquiera se leen
  ;({ f, llamadas } = fetchFalso({ diff: tarea }))
  assert.equal((await avisar({ ...BASE, RAMA: 'fabrica/bitacora' }, { fetch: f, log: callar })).accion, 'nada')
  assert.equal(llamadas.length, 0)
})

// ── AD7 · documento con varios pedidos (DF-040) ──────────────────────────────────────────────────
const SEPARAR = [
  'BLOQUEADO: separar — encontré 3 pedidos y pediste «Son varias cosas: sepáralas»',
  '# Recepción · tarea 12 · Pedido con documento',
  '## Pedidos que encontré',
  '1. Botón «Guardar» arriba del formulario (pedido.docx §2, imagen 3)',
  '2. Mensaje al guardar (pedido.docx §3)',
  '3. Campo comuna obligatorio (pedido.docx §4)',
].join('\n')
const PADRE_SEPARAR = ['### ¿Qué parte del documento?', '', 'Son varias cosas: sepáralas', '', '### Archivos adjuntos', '',
  '[pedido.docx](https://github.com/user-attachments/files/123/pedido.docx)'].join('\n')

/** GitHub con memoria para el circuito completo: informe, issue padre, issues hijos y comentarios. */
function githubSeparar({ cuerpoPadre = PADRE_SEPARAR, recepcion = SEPARAR } = {}) {
  const hijos = []
  const comentarios = []
  const f = async (url, op = {}) => {
    const metodo = op.method ?? 'GET'
    const u = new URL(url)
    const ok = (datos, status = 200) => ({ ok: true, status, json: async () => datos, headers: { get: () => '' } })
    if (u.pathname.endsWith('/contents/.fabrica/tareas/12/estado.json')) return ok(contenido(JSON.stringify({ rama: RAMA }), 'e'.repeat(40)))
    if (u.pathname.endsWith('/contents/.fabrica/tareas/12/00-recepcion.md')) return ok(contenido(recepcion, BLOB))
    if (u.pathname.endsWith('/issues/12') && metodo === 'GET') return ok({ number: 12, state: 'open', body: cuerpoPadre })
    if (u.pathname.endsWith('/issues') && metodo === 'GET') return ok(hijos.filter((h) => h.labels.some((l) => l.name === u.searchParams.get('labels'))))
    if (u.pathname.endsWith('/issues') && metodo === 'POST') {
      const c = JSON.parse(op.body)
      const nuevo = { number: 300 + hijos.length, state: 'open', title: c.title, body: c.body, labels: c.labels.map((name) => ({ name })) }
      hijos.push(nuevo)
      return ok(nuevo, 201)
    }
    if (/\/labels\/[^/]+$/.test(u.pathname)) return ok({ name: 'ya' })
    if (u.pathname.endsWith('/issues/12/comments') && metodo === 'GET') return ok(comentarios)
    if (u.pathname.endsWith('/issues/12/comments') && metodo === 'POST') { comentarios.push({ user: { type: 'Bot' }, body: JSON.parse(op.body).body }); return ok({}, 201) }
    throw new Error(`URL inesperada ${metodo} ${url}`)
  }
  return { f, hijos, comentarios }
}

test('AD7: el push del informe crea 3 issues hijos y avisa con la lista; repetirlo no duplica ni hijos ni aviso', async () => {
  const gh = githubSeparar()
  const r = await avisar(BASE, { fetch: gh.f, log: callar })
  assert.equal(r.accion, 'comentado')
  assert.deepEqual(gh.hijos.map((h) => h.title), [
    '#12 · punto 1 de pedido.docx · Botón «Guardar» arriba del formulario',
    '#12 · punto 2 de pedido.docx · Mensaje al guardar',
    '#12 · punto 3 de pedido.docx · Campo comuna obligatorio',
  ])
  assert.ok(gh.hijos.every((h) => !h.labels.some((l) => l.name === 'fabrica')))
  assert.match(r.cuerpo, /^\*\*Separé tu documento: un issue por pedido\*\*/)
  assert.match(r.cuerpo, /- #300 · punto 1: Botón «Guardar» arriba del formulario \(pedido\.docx §2, imagen 3\)/)
  assert.match(r.cuerpo, /- #302 · punto 3: /)
  assert.match(r.cuerpo, /ponle la etiqueta `fabrica` a cada issue/)
  assert.equal((await avisar(BASE, { fetch: gh.f, log: callar })).accion, 'nada')
  assert.equal(gh.hijos.length, 3)
  assert.equal(gh.comentarios.length, 1)
})

test('AD7: sin decir cuál, el aviso muestra la lista de pedidos y no crea issues', async () => {
  const noDijo = SEPARAR.replace(/^BLOQUEADO[^\n]*/, 'BLOQUEADO: encontré 3 pedidos y el issue no dice cuál')
  const gh = githubSeparar({ cuerpoPadre: 'Haz lo del Word.', recepcion: noDijo })
  const r = await avisar(BASE, { fetch: gh.f, log: callar })
  assert.equal(gh.hijos.length, 0)
  assert.match(r.cuerpo, /^\*\*La factory se frenó al leer tu pedido\*\*/)
  assert.match(r.cuerpo, /BLOQUEADO: encontré 3 pedidos[\s\S]*\n1\. Botón «Guardar»[\s\S]*\n3\. Campo comuna obligatorio/)
  assert.deepEqual(loQueEntendi(noDijo).lineas.length, 4)
})

// ── Los workflows de AD6 (la forma la revisa además workflows.check.mjs; el YAML se validó con PyYAML) ──
test('fabrica-avance.yml: solo leer y comentar, sin secretos, script de la rama por defecto, en el push del informe', () => {
  const y = workflow('fabrica-avance.yml')
  const permisos = /\npermissions:\n((?: {2}.+\n)+)/.exec(y)?.[1].trim().split('\n').map((l) => l.replace(/\s*#.*$/, '').trim())
  assert.deepEqual(permisos, ['contents: read', 'issues: write'])
  const sinComentarios = y.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n')
  assert.ok(!/secrets\.|environment:/.test(sinComentarios), 'sin secretos ni environment')
  assert.match(y, /on:\n {2}push:\n(?: {4}#[^\n]*\n)? {4}branches-ignore: \['fabrica-latido\/\*\*', 'fabrica-relanzador'\]\n {4}paths:\n {6}- '\.fabrica\/tareas\/\*\/00-recepcion\.md'/)
  assert.match(y, /ref: \$\{\{ github\.event\.repository\.default_branch \}\}/)
  assert.match(y, /persist-credentials: false/)
  assert.match(y, /\n {10}node scripts\/fabrica\/avance\.mjs\n/)
  assert.match(y, /if \[ ! -f scripts\/fabrica\/avance\.mjs \]; then[\s\S]*?exit 0/, 'verde si main aún no trae el script')
  // nada del evento se interpola dentro de un run:
  for (const l of y.split('\n').filter((x) => /^\s*run:/.test(x))) assert.ok(!l.includes('${{'), l)
})

test('fabrica-cierre.yml: también corre al cerrar sin mergear (borra la rama, quita la etiqueta y avisa)', () => {
  const y = workflow('fabrica-cierre.yml')
  const condicion = /\n {4}if: >-\n((?: {6}.+\n)+)/.exec(y)?.[1] ?? ''
  assert.ok(condicion && !/merged/.test(condicion), 'el if del job ya no exige merged')
  assert.match(y, /MERGEADO: \$\{\{ github\.event\.pull_request\.merged \}\}/)
  assert.match(y, /if \[ "\$MERGEADO" = "true" \]; then/)
  assert.match(y, /--method DELETE "repos\/\$REPO\/issues\/\$issue\/labels\/\$etq_uri"/)
  assert.match(y, /vuelve a poner la etiqueta/)
  assert.match(y, /cfg etiquetas\.disparo/)
  // la rama se borra antes de tocar la etiqueta, y la etiqueta solo se quita si no se volvió a poner tras el cierre
  assert.ok(y.indexOf('git/refs/heads/$RAMA') < y.indexOf('if [ "$MERGEADO" = "true" ]'), 'borra la rama primero')
  assert.match(y, /CERRADO_EN: \$\{\{ github\.event\.pull_request\.closed_at \}\}/)
  assert.match(y, /\[\[ "\$ultima" > "\$CERRADO_EN" \]\]/)
})

// ── Aviso de espera (DF-047) ───────────────────────────────────────────────────────────────────
const ESPERA_RESERVA = { motivo: 'archivos reservados por #189 (tanda): components/console/solicitud-detail.tsx', desde: '2026-11-03T14:51:00Z', ultima: '2026-11-03T14:51:00Z' }
const enEspera = (espera = ESPERA_RESERVA) => ({ rama: RAMA, etapa: 'pruebas', espera, historial: [{ fecha: '2026-11-03T14:00:00Z' }] })

test('explicarEspera: sin cupo y archivos reservados en palabras simples, con qué la destraba', () => {
  const c = explicarEspera('sin cupo: 5 PR abiertos de la factory (tope 5)')
  assert.match(c.porque, /5 PR activos de la factory[\s\S]*tope es 5/)
  assert.match(c.destraba, /entre \(merge\) o se cierre alguno/)
  const s = explicarEspera('sin cupo: 10 PR esperan la revisión de Sergio (tope 10)') // DF-063
  assert.match(s.porque, /parada hasta que revises 10 PR[\s\S]*tope es 10/)
  assert.match(s.destraba, /mergees, o cierres sin mergear/)
  const r = explicarEspera(ESPERA_RESERVA.motivo)
  assert.match(r.porque, /#189 \(una tanda\) \(components\/console\/solicitud-detail\.tsx\)/)
  assert.match(r.destraba, new RegExp(`que el PR de #189 \\(una tanda\\) entre a \`${sinRe(INT)}\`[\\s\\S]*una tanda gana`))
  const muchos = explicarEspera('archivos reservados por #12, #15: a.ts, b.ts, c.ts, d.ts, e.ts, f.ts, g.ts')
  assert.match(muchos.porque, /#12, #15 \(a\.ts, b\.ts, c\.ts, d\.ts, e\.ts y 2 más\)/)
  assert.doesNotMatch(muchos.destraba, /tanda/)
  assert.match(explicarEspera('otra cosa').porque, /^otra cosa\.$/)
})

test('textoEspera: título, por qué, qué la destraba, que no hay que responder y la huella', () => {
  const t = textoEspera(enEspera(), { rama: RAMA })
  assert.match(t, /^\*\*La factory dejó esta tarea en espera\*\* \(rama `fabrica\/12-boton-guardar`, etapa «pruebas»\)/)
  assert.match(t, /\*\*Por qué:\*\* otra tarea de la factory está cambiando los mismos archivos: #189/)
  assert.match(t, /\*\*Qué la destraba:\*\* que el PR de #189/)
  assert.match(t, /retoma sola en su próxima vuelta/)
  assert.ok(t.endsWith(marcaEspera(ESPERA_RESERVA)))
  // otra espera (otro motivo o desde otra hora) = otra huella
  assert.notEqual(marcaEspera(ESPERA_RESERVA), marcaEspera({ ...ESPERA_RESERVA, motivo: 'sin cupo: 5 PR abiertos de la factory (tope 5)' }))
})

test('avisarEspera: comenta una vez por espera; relevo, sin espera o issue cerrado no avisan', async () => {
  let { f, llamadas } = fetchFalso({ estado: enEspera() })
  let r = await avisarEspera(BASE, { fetch: f, log: callar })
  assert.equal(r.accion, 'comentado')
  assert.ok(llamadas.filter((l) => l.url.includes('/contents/')).every((l) => l.url.endsWith(`?ref=${SHA}`)))
  assert.ok(!llamadas.some((l) => l.url.includes('00-recepcion.md')), 'el aviso de espera no lee la recepción')
  assert.match(posts(llamadas)[0].cuerpo.body, /en espera[\s\S]*#189/)
  // ya avisada esta espera (comentario del bot con su huella) → nada; un comentario de persona no cuenta
  const bot = { user: { login: 'github-actions[bot]', type: 'Bot' }, body: `x\n${marcaEspera(ESPERA_RESERVA)}` }
  ;({ f, llamadas } = fetchFalso({ estado: enEspera(), comentarios: [bot] }))
  assert.equal((await avisarEspera(BASE, { fetch: f, log: callar })).accion, 'nada')
  assert.equal(posts(llamadas).length, 0)
  ;({ f } = fetchFalso({ estado: enEspera(), comentarios: [{ ...bot, user: { login: 'sergio', type: 'User' } }] }))
  assert.equal((await avisarEspera(BASE, { fetch: f, log: callar })).accion, 'comentado')
  for (const [op, motivo] of [
    [{ estado: enEspera({ motivo: 'relevo de sesión: sigue bloque 4/6 «x»', desde: 'x' }) }, /relevo/],
    [{ estado: { rama: RAMA, etapa: 'pruebas', espera: null } }, /no está en espera/],
    [{ estado: { ...enEspera(), rama: 'fabrica/12-otra' } }, /estado\.json/],
    [{ estado: enEspera(), issue: { number: 12, state: 'closed' } }, /closed/],
  ]) {
    ;({ f, llamadas } = fetchFalso(op))
    r = await avisarEspera(BASE, { fetch: f, log: callar })
    assert.equal(r.accion, 'nada', JSON.stringify(op))
    assert.match(r.motivo, motivo)
    assert.equal(posts(llamadas).length, 0)
  }
  ;({ f, llamadas } = fetchFalso({ estado: enEspera() }))
  assert.equal((await avisarEspera({ ...BASE, AVANCE_SIMULAR: '1' }, { fetch: f, log: callar })).accion, 'simulado')
  assert.equal(posts(llamadas).length, 0)
})

test('fabrica-espera.yml: solo leer y comentar, sin secretos, script de la rama por defecto, solo en el commit «en espera»', () => {
  const y = workflow('fabrica-espera.yml')
  const permisos = /\npermissions:\n((?: {2}.+\n)+)/.exec(y)?.[1].trim().split('\n').map((l) => l.replace(/\s*#.*$/, '').trim())
  assert.deepEqual(permisos, ['contents: read', 'issues: write'])
  const sinComentarios = y.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n')
  assert.ok(!/secrets\.|environment:/.test(sinComentarios), 'sin secretos ni environment')
  assert.match(y, /on:\n {2}push:\n(?: {4}#[^\n]*\n)? {4}branches-ignore: \['fabrica-latido\/\*\*', 'fabrica-relanzador'\]\n {4}paths:\n {6}- '\.fabrica\/tareas\/\*\/estado\.json'/)
  assert.match(y, /if: \$\{\{ !github\.event\.deleted && contains\(github\.event\.head_commit\.message, ' en espera'\) \}\}/)
  assert.match(y, /ref: \$\{\{ github\.event\.repository\.default_branch \}\}/)
  assert.match(y, /persist-credentials: false/)
  assert.match(y, /\n {10}node scripts\/fabrica\/avance\.mjs espera\n/)
  for (const l of y.split('\n').filter((x) => /^\s*run:/.test(x))) assert.ok(!l.includes('${{'), l)
})

test('avisar: si no puede leer los comentarios falla (sin aviso doble); simular no comenta', async () => {
  let { f, llamadas } = fetchFalso({ errorLista: true })
  await assert.rejects(avisar(BASE, { fetch: f, log: callar }), /respondió 500/)
  assert.equal(posts(llamadas).length, 0)
  ;({ f, llamadas } = fetchFalso())
  const r = await avisar({ ...BASE, AVANCE_SIMULAR: '1' }, { fetch: f, log: callar })
  assert.equal(r.accion, 'simulado')
  assert.equal(posts(llamadas).length, 0)
})

// #572 · si la recepción dejó su informe, el aviso «Lo que entendí de tu pedido» nunca sale vacío.
const REAL_190 = join(RAIZ, '.fabrica', 'tareas', '190', '00-recepcion.md')
test('#572 · loQueEntendi: un informe real de la factory con otros rótulos igual da al menos una línea', { skip: !existsSync(REAL_190) && 'no aplica · falta .fabrica/tareas/190/00-recepcion.md: ya no está la tarea 190' }, () => {
  const real = readFileSync(REAL_190, 'utf8')
  // la misma recepción sin los rótulos que busca el resumen (como si la plantilla hubiera cambiado)
  const sinRotulos = real.replace(/\*\*(Interfaz|Tipo|Scope):\*\*/g, '$1:').replace(/^## (Requisitos|Dudas)/gm, '## Notas')
  const r = loQueEntendi(sinRotulos)
  assert.equal(r.tipo, 'pedido')
  assert.ok(r.lineas.length >= 1)
  assert.equal(r.lineas[0], '- Recepción · tarea 190 · Consola de la Ejecutiva en celular (375 px)')
  assert.ok(r.lineas.length <= 4)
  assert.ok(!textoComentario(r, { rama: 'fabrica/190-x', blob: BLOB, inicio: '2026-11-03T00:00:00Z' }).includes('no dejó un resumen'))
})

test('#572 · loQueEntendi: «**Requisitos:**» en una línea cuenta como requisitos', () => {
  assert.deepEqual(loQueEntendi('# Recepción · tarea 9\n\n**Requisitos:** RF-05 (§1.1)\n').lineas, ['- **Requisitos:** RF-05 (§1.1)'])
})

// Mira las recepciones guardadas del repo donde corre, a propósito; un proyecto sin tareas todavía no tiene ninguna.
test('#572 · loQueEntendi: ninguna recepción guardada en .fabrica/tareas deja el aviso vacío', {
  skip: !existsSync(join(RAIZ, '.fabrica', 'tareas')) && 'no aplica · falta .fabrica/tareas: este repo aún no tiene tareas',
}, () => {
  const dir = join(RAIZ, '.fabrica', 'tareas')
  const vacias = readdirSync(dir).filter((d) => existsSync(join(dir, d, '00-recepcion.md')))
    .filter((d) => !loQueEntendi(readFileSync(join(dir, d, '00-recepcion.md'), 'utf8')).lineas.length)
  assert.deepEqual(vacias, [])
  // solo un informe sin texto queda vacío (y entonces el aviso lo dice)
  assert.deepEqual(loQueEntendi('\n\n<!-- nada -->\n').lineas, [])
})
