// Pruebas de scripts/fabrica/recolector-sentry.mjs. Runner de Node, sin dependencias ni red:
//   node --test scripts/fabrica/recolector-sentry.check.mjs
// Sentry y GitHub se simulan con un `fetch` falso que responde según la URL y anota cada pedido.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  TOPE_CON_ABIERTOS, TOPE_POR_DIA, TOPE_POR_HORA, codigoSalida, cuerpoIssue, cupo, enlaceSentry, huella, huellasDe,
  juntarPorIssue, leerAmbientes, limpiarDatosPersonales, marcaHuella, principal, siguienteGithub, siguienteSentry,
  textoSeguro, tituloIssue, urlIssuesSentry,
} from './recolector-sentry.mjs'

const AHORA = new Date('2026-10-30T15:00:00Z')
const ENV = {
  SENTRY_AUTH_TOKEN: 'token-de-prueba-sentry', SENTRY_ORG: 'iapro-2i', SENTRY_PROJECT: 'vproperty-consola',
  GITHUB_TOKEN: 'token-de-prueba-github', GITHUB_REPOSITORY: 'smorales-ia/if-ejecutiva', RECOLECTOR_AMBIENTES: 'qa,production',
}

const issueSentry = (id, extra = {}) => ({
  id: String(id), shortId: `VPROPERTY-CONSOLA-${id}`, title: `TypeError: fallo ${id}`, culprit: 'app/api/tasaciones/[id]/route.ts',
  permalink: `https://iapro-2i.sentry.io/issues/${id}/`, count: '3', userCount: 1, level: 'error',
  firstSeen: '2026-10-30T10:00:00Z', lastSeen: '2026-10-30T14:00:00Z', ...extra,
})
const issueGithub = (numero, idSentry, extra = {}) => ({
  number: numero, state: 'closed', created_at: '2026-10-01T00:00:00Z', body: `${marcaHuella(idSentry)}\nTexto`, ...extra,
})

/**
 * fetch falso. `sentry`: { ambiente: [issues] } o { ambiente: 'falla' }; `github`: issues ya creados o 'falla';
 * `red`: si es true, todo fetch lanza (sin conexión). Devuelve { fetchFn, pedidos, creados }.
 */
function simulador({ sentry = {}, github = [], etiquetasExisten = true, red = false, crearFalla = false } = {}) {
  const pedidos = []
  const creados = []
  let siguiente = 100
  const json = (datos, status = 200, headers = {}) => new Response(JSON.stringify(datos), { status, headers })
  const fetchFn = async (url, opciones = {}) => {
    pedidos.push({ url, metodo: opciones.method || 'GET', cuerpo: opciones.body, auth: opciones.headers?.Authorization })
    if (red) throw new TypeError('fetch failed')
    const u = new URL(url)
    if (u.hostname === 'sentry.io') {
      if (/\/issues\/\d+\/$/.test(u.pathname)) return json({ lastRelease: { version: 'if-ejecutiva@abc1234' } })
      const ambiente = (u.searchParams.get('query') || '').match(/environment:(\S+)/)?.[1]
      const r = sentry[ambiente]
      if (r === 'falla') return json({ detail: 'x' }, 500)
      return json(r || [], 200, { link: `<${url}&cursor=0:100:0>; rel="next"; results="false"` })
    }
    if (u.hostname === 'api.github.com') {
      if (u.pathname.endsWith('/issues') && (opciones.method || 'GET') === 'GET') {
        if (github === 'falla') return json({ message: 'x' }, 502)
        return json(github)
      }
      if (u.pathname.includes('/labels/')) return etiquetasExisten ? json({}) : json({ message: 'Not Found' }, 404)
      if (u.pathname.endsWith('/labels')) return json({}, 201)
      if (u.pathname.endsWith('/issues') && opciones.method === 'POST') {
        if (crearFalla) return json({ message: 'x' }, 500)
        const datos = JSON.parse(opciones.body)
        creados.push(datos)
        return json({ number: siguiente++ }, 201)
      }
    }
    return json({ message: 'ruta no simulada' }, 404)
  }
  return { fetchFn, pedidos, creados }
}

// ── Huella ──────────────────────────────────────────────────────────────────────────────────────────
test('huella: sentry:<id> escrita como comentario HTML y leída de vuelta', () => {
  assert.equal(huella('123'), 'sentry:123')
  assert.equal(marcaHuella('123'), '<!-- huella: sentry:123 -->')
  assert.deepEqual(huellasDe('hola\n<!-- huella: sentry:123 -->\n<!-- huella: sentry:9 -->'), ['sentry:123', 'sentry:9'])
  assert.deepEqual(huellasDe(null), [])
  assert.deepEqual(huellasDe('<!-- huella: sentry:abc -->'), [])
})

test('el cuerpo del issue empieza con su huella y un título de Sentry no puede inyectar otra', () => {
  const c = { id: '77', issue: issueSentry(77, { title: 'x <!-- huella: sentry:1 -->', culprit: '<script>' }), ambientes: [{ nombre: 'qa', veces: 2, personas: 0 }] }
  const cuerpo = cuerpoIssue(c, { org: 'iapro-2i', release: null })
  assert.ok(cuerpo.startsWith('<!-- huella: sentry:77 -->'))
  assert.deepEqual(huellasDe(cuerpo), ['sentry:77'])
  assert.ok(!cuerpo.includes('<script>'))
  assert.match(tituloIssue(c.issue), /^\[error\] x ‹!-- huella: sentry:1 --›$/)
})

// ── Limpieza de datos personales ─────────────────────────────────────────────────────────────────────
test('limpia RUT, emails y teléfonos', () => {
  assert.equal(limpiarDatosPersonales('RUT 12.345.678-9 y 7654321-K'), 'RUT [rut] y [rut]')
  assert.equal(limpiarDatosPersonales('falló para ana.perez+x@vproperty.cl'), 'falló para [email]')
  assert.equal(limpiarDatosPersonales('llamar al +56 9 1234 5678 o 912345678 o 56987654321'),
    'llamar al [telefono] o [telefono] o [telefono]')
  assert.equal(limpiarDatosPersonales('tasación VP-2026-0079 rec123ABC'), 'tasación VP-2026-0079 rec123ABC')
})

test('textoSeguro: sin parámetros de URL, sin menciones, una línea y con largo máximo', () => {
  assert.equal(textoSeguro('GET /consola?rut=12345678-9&x=1 falló'), 'GET /consola?… falló')
  assert.equal(textoSeguro('¿Qué pasó? nada'), '¿Qué pasó? nada')
  assert.equal(textoSeguro('avisar a @sergio'), 'avisar a @​sergio')
  assert.equal(textoSeguro('a\n\n`b`\tc'), 'a b c')
  assert.equal(textoSeguro('x'.repeat(50), 10).length, 10)
})

test('título: [error] + título de Sentry limpio', () => {
  assert.equal(tituloIssue({ title: 'No se encontró la tasación de juan@correo.cl (RUT 11.111.111-1)' }),
    '[error] No se encontró la tasación de [email] (RUT [rut])')
  assert.equal(tituloIssue({}), '[error] Error sin título')
})

test('cuerpo: ambiente, veces, fechas, culpable, enlace y release; sin datos del evento', () => {
  const c = { id: '5', issue: issueSentry(5, { culprit: 'GET /api/x?email=a@b.cl' }), ambientes: [
    { nombre: 'production', veces: 12, personas: 3 }, { nombre: 'qa', veces: 1, personas: 0 }] }
  const cuerpo = cuerpoIssue(c, { org: 'iapro-2i', release: 'if-ejecutiva@abc1234' })
  for (const s of ['**production**: 12 veces', '3 personas afectadas', '**qa**: 1 vez', '2026-10-30 10:00 UTC',
    '2026-10-30 14:00 UTC', 'GET /api/x?…', 'https://iapro-2i.sentry.io/issues/5/', 'if-ejecutiva@abc1234'])
    assert.ok(cuerpo.includes(s), s)
  assert.ok(!cuerpo.includes('a@b.cl'))
})

test('enlace a Sentry: solo https de sentry.io, sin parámetros; si no, se arma', () => {
  assert.equal(enlaceSentry({ permalink: 'https://iapro-2i.sentry.io/issues/9/?referrer=x' }, 'iapro-2i', '9'), 'https://iapro-2i.sentry.io/issues/9/')
  assert.equal(enlaceSentry({ permalink: 'https://malo.example.com/issues/9/' }, 'iapro-2i', '9'), 'https://iapro-2i.sentry.io/issues/9/')
  assert.equal(enlaceSentry({}, 'iapro-2i', '9'), 'https://iapro-2i.sentry.io/issues/9/')
})

// ── Sentry: URL, paginación y junta por issue ────────────────────────────────────────────────────────
test('URL de Sentry: slug → endpoint del proyecto; ID numérico → endpoint de la organización', () => {
  const porSlug = new URL(urlIssuesSentry({ org: 'iapro-2i', proyecto: 'vproperty-consola', ambiente: 'qa' }))
  assert.equal(porSlug.pathname, '/api/0/projects/iapro-2i/vproperty-consola/issues/')
  assert.equal(porSlug.searchParams.get('query'), 'is:unresolved environment:qa')
  assert.equal(porSlug.searchParams.get('statsPeriod'), '24h')
  const porId = new URL(urlIssuesSentry({ org: 'iapro-2i', proyecto: '4501', ambiente: 'production' }))
  assert.equal(porId.pathname, '/api/0/organizations/iapro-2i/issues/')
  assert.equal(porId.searchParams.get('project'), '4501')
  assert.equal(porId.searchParams.get('environment'), 'production')
})

test('paginación: Link de Sentry (results) y de GitHub (rel=next)', () => {
  const s = '<https://sentry.io/a?cursor=0:0:1>; rel="previous"; results="false", <https://sentry.io/a?cursor=0:100:0>; rel="next"; results="true"'
  assert.equal(siguienteSentry(s), 'https://sentry.io/a?cursor=0:100:0')
  assert.equal(siguienteSentry(s.replace('results="true"', 'results="false"')), null)
  assert.equal(siguienteSentry(''), null)
  assert.equal(siguienteGithub('<https://api.github.com/x?page=2>; rel="next", <https://api.github.com/x?page=5>; rel="last"'), 'https://api.github.com/x?page=2')
  assert.equal(siguienteGithub('<https://api.github.com/x?page=1>; rel="prev"'), null)
})

test('un mismo issue en qa y production queda como uno, con los dos ambientes; los más repetidos primero', () => {
  const c = juntarPorIssue([
    { ambiente: 'qa', issues: [issueSentry(1, { count: '2' }), issueSentry(2, { count: '1' })] },
    { ambiente: 'production', issues: [issueSentry(1, { count: '5', lastSeen: '2026-10-30T14:30:00Z' }), { id: 'no-numero' }] },
  ])
  assert.deepEqual(c.map((x) => x.id), ['1', '2'])
  assert.deepEqual(c[0].ambientes.map((a) => [a.nombre, a.veces]), [['qa', 2], ['production', 5]])
  assert.equal(c[0].issue.lastSeen, '2026-10-30T14:30:00Z')
})

test('ambientes: por defecto qa y production; configurable', () => {
  assert.deepEqual(leerAmbientes(undefined), ['qa', 'production'])
  assert.deepEqual(leerAmbientes(' dev , qa ,'), ['dev', 'qa'])
})

// ── Topes ───────────────────────────────────────────────────────────────────────────────────────────
test('cupo: 5 por corrida/hora, 15 por día y 3 si ya hay abiertos', () => {
  assert.equal(TOPE_POR_HORA, 5); assert.equal(TOPE_POR_DIA, 15); assert.equal(TOPE_CON_ABIERTOS, 3)
  assert.equal(cupo({ abiertos: 0, hoy: 0, ultimaHora: 0 }), 5)
  assert.equal(cupo({ abiertos: 2, hoy: 0, ultimaHora: 0 }), 3)
  assert.equal(cupo({ abiertos: 0, hoy: 0, ultimaHora: 4 }), 1)
  assert.equal(cupo({ abiertos: 0, hoy: 13, ultimaHora: 0 }), 2)
  assert.equal(cupo({ abiertos: 0, hoy: 20, ultimaHora: 9 }), 0)
})

test('principal: crea a lo más 5 y cuenta el resto como omitidos por tope', async () => {
  const s = simulador({ sentry: { production: Array.from({ length: 8 }, (_, i) => issueSentry(i + 1)) } })
  const r = await principal({ fetchFn: s.fetchFn, env: ENV, ahora: AHORA })
  assert.equal(r.revisados, 8)
  assert.deepEqual(r.creados, [100, 101, 102, 103, 104])
  assert.equal(r.omitidos_por_tope, 3)
  assert.deepEqual(r.errores, [])
  assert.equal(codigoSalida(r), 0)
})

test('principal: con issues abiertos crea a lo más 3; con 15 creados hoy, ninguno', async () => {
  const abierto = issueGithub(1, '900', { state: 'open' })
  let s = simulador({ sentry: { qa: Array.from({ length: 6 }, (_, i) => issueSentry(i + 1)) }, github: [abierto] })
  let r = await principal({ fetchFn: s.fetchFn, env: ENV, ahora: AHORA })
  assert.equal(r.creados.length, 3)
  assert.equal(r.omitidos_por_tope, 3)

  const deHoy = Array.from({ length: 15 }, (_, i) => issueGithub(i + 1, String(500 + i), { created_at: '2026-10-30T01:00:00Z' }))
  s = simulador({ sentry: { qa: [issueSentry(1)] }, github: deHoy })
  r = await principal({ fetchFn: s.fetchFn, env: ENV, ahora: AHORA })
  assert.deepEqual(r.creados, [])
  assert.equal(r.omitidos_por_tope, 1)
  assert.ok(!s.pedidos.some((p) => p.metodo === 'POST'))
})

// ── Dedupe ──────────────────────────────────────────────────────────────────────────────────────────
test('dedupe: no crea un issue cuya huella ya existe (abierto o cerrado)', async () => {
  const s = simulador({ sentry: { qa: [issueSentry(1), issueSentry(2)], production: [issueSentry(2)] }, github: [issueGithub(7, '1')] })
  const r = await principal({ fetchFn: s.fetchFn, env: ENV, ahora: AHORA })
  assert.equal(r.revisados, 2)
  assert.equal(r.duplicados, 1)
  assert.deepEqual(r.creados, [100])
  assert.equal(s.creados.length, 1)
  assert.ok(s.creados[0].body.startsWith('<!-- huella: sentry:2 -->'))
  assert.deepEqual(s.creados[0].labels, ['error', 'origen:sentry'])
  assert.ok(!s.creados[0].labels.includes('fabrica'))
  assert.match(s.creados[0].title, /^\[error\] /)
})

test('dedupe: si no se puede leer lo que ya existe en GitHub, no crea nada', async () => {
  const s = simulador({ sentry: { qa: [issueSentry(1)] }, github: 'falla' })
  const r = await principal({ fetchFn: s.fetchFn, env: ENV, ahora: AHORA })
  assert.deepEqual(r.creados, [])
  assert.equal(r.errores.length, 1)
  assert.ok(!s.pedidos.some((p) => p.metodo === 'POST'))
  assert.equal(codigoSalida(r), 1)
})

test('etiquetas: crea las que faltan antes de crear el issue', async () => {
  const s = simulador({ sentry: { qa: [issueSentry(1)] }, etiquetasExisten: false })
  const r = await principal({ fetchFn: s.fetchFn, env: ENV, ahora: AHORA })
  const nuevas = s.pedidos.filter((p) => p.metodo === 'POST' && p.url.endsWith('/labels')).map((p) => JSON.parse(p.cuerpo))
  assert.deepEqual(nuevas.map((e) => e.name), ['error', 'origen:sentry', 'pedido', 'mejora'])
  assert.equal(nuevas[0].color, 'B91C1C')
  assert.deepEqual(r.creados, [100])
})

// ── Sin token, simulación y errores ─────────────────────────────────────────────────────────────────
test('sin SENTRY_AUTH_TOKEN: no hace nada, ni un pedido, y sale 0', async () => {
  const s = simulador()
  const r = await principal({ fetchFn: s.fetchFn, env: { ...ENV, SENTRY_AUTH_TOKEN: '' }, ahora: AHORA })
  assert.equal(r.aviso, 'sin token: no se hace nada')
  assert.equal(s.pedidos.length, 0)
  assert.equal(codigoSalida(r), 0)
})

test('simular: dice qué crearía sin escribir en GitHub', async () => {
  const s = simulador({ sentry: { qa: [issueSentry(1)] } })
  const r = await principal({ fetchFn: s.fetchFn, env: { ...ENV, RECOLECTOR_SIMULAR: '1' }, ahora: AHORA })
  assert.deepEqual(r.simulados, [{ huella: 'sentry:1', titulo: '[error] TypeError: fallo 1' }])
  assert.ok(!s.pedidos.some((p) => p.metodo === 'POST'))
})

test('errores de red no revientan: todo fetch lanza y principal devuelve los errores', async () => {
  const s = simulador({ red: true })
  const r = await principal({ fetchFn: s.fetchFn, env: ENV, ahora: AHORA })
  assert.equal(r.errores.length, 2) // uno por ambiente
  assert.match(r.errores[0], /^Sentry \(qa\): fetch failed$/)
  assert.deepEqual(r.creados, [])
  assert.equal(codigoSalida(r), 1)
})

test('un ambiente que falla no frena al otro', async () => {
  const s = simulador({ sentry: { qa: 'falla', production: [issueSentry(3)] } })
  const r = await principal({ fetchFn: s.fetchFn, env: ENV, ahora: AHORA })
  assert.deepEqual(r.errores, ['Sentry (qa): Sentry respondió 500'])
  assert.deepEqual(r.creados, [100])
})

test('si crear un issue falla, lo anota y sigue con el siguiente', async () => {
  const s = simulador({ sentry: { qa: [issueSentry(1), issueSentry(2)] }, crearFalla: true })
  const r = await principal({ fetchFn: s.fetchFn, env: ENV, ahora: AHORA })
  assert.equal(r.errores.length, 2)
  assert.deepEqual(r.creados, [])
})

test('configuración inválida: no pide nada y explica qué falta, sin imprimir tokens', async () => {
  const s = simulador()
  const r = await principal({ fetchFn: s.fetchFn, env: { ...ENV, SENTRY_ORG: '../x', GITHUB_REPOSITORY: 'malo', GITHUB_TOKEN: '' }, ahora: AHORA })
  assert.equal(s.pedidos.length, 0)
  assert.equal(r.errores.length, 3)
  assert.ok(!JSON.stringify(r).includes('token-de-prueba'))
})

test('los tokens viajan solo en la cabecera Authorization, nunca en la URL', async () => {
  const s = simulador({ sentry: { qa: [issueSentry(1)] } })
  await principal({ fetchFn: s.fetchFn, env: ENV, ahora: AHORA })
  assert.ok(s.pedidos.length > 0)
  for (const p of s.pedidos) {
    assert.ok(!p.url.includes('token-de-prueba'), p.url)
    assert.match(p.auth, /^Bearer token-de-prueba-(sentry|github)$/)
    const esSentry = new URL(p.url).hostname === 'sentry.io'
    assert.equal(p.auth.includes('sentry'), esSentry, 'cada token va solo a su servicio')
  }
})
