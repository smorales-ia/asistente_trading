// Pruebas de scripts/fabrica/token-app.mjs (ADR-060) con el runner de Node, sin red:
//   node --test "scripts/fabrica/*.check.mjs"
// La llave de la App se genera en la prueba y GitHub se simula con un fetch falso.
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { test } from 'node:test'

import { configFactory } from './config.mjs'
import { jwtDeApp, PERMISOS, principal, tokenDeInstalacion } from './token-app.mjs'

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
const LLAVE = privateKey.export({ type: 'pkcs1', format: 'pem' })
const REPO = configFactory().repo.github
const resp = (status, cuerpo = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => cuerpo })

function fetchFalso({ inst = resp(200, { id: 77 }), token = resp(201, { token: 'ghs_falso123', expires_at: '2026-11-05T23:00:00Z' }) } = {}) {
  const llamadas = []
  const f = async (url, op = {}) => {
    llamadas.push({ url, metodo: op.method ?? 'GET', cabeceras: op.headers, cuerpo: op.body ? JSON.parse(op.body) : null })
    if (url.endsWith(`/repos/${REPO}/installation`)) return inst
    if (url.endsWith('/app/installations/77/access_tokens')) return token
    throw new Error(`URL inesperada ${url}`)
  }
  return { f, llamadas }
}
const leerJwt = (jwt) => {
  const [c, b, s] = jwt.split('.')
  const dec = (x) => JSON.parse(Buffer.from(x.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'))
  return { cabeza: dec(c), cuerpo: dec(b), firmaOk: crypto.createVerify('RSA-SHA256').update(`${c}.${b}`).verify(publicKey, Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')) }
}

test('el JWT es RS256, firmado con la llave de la App, con iat −60 s, exp +540 s e iss = App ID', () => {
  const j = leerJwt(jwtDeApp({ appId: '12345', llave: LLAVE, ahora: 1_000_000 }))
  assert.deepEqual(j.cabeza, { alg: 'RS256', typ: 'JWT' })
  assert.deepEqual(j.cuerpo, { iat: 999_940, exp: 1_000_540, iss: '12345' })
  assert.equal(j.firmaOk, true)
})

test('sin App ID o sin llave .pem, error claro y sin red', () => {
  assert.throws(() => jwtDeApp({ appId: '', llave: LLAVE }), /RESPALDO_APP_ID/)
  assert.throws(() => jwtDeApp({ appId: '12; rm', llave: LLAVE }), /RESPALDO_APP_ID/)
  assert.throws(() => jwtDeApp({ appId: '1', llave: 'no es una llave' }), /RESPALDO_APP_KEY/)
})

test('pide la instalación del repo y un token limitado al repo, con permisos mínimos (sin workflows)', async () => {
  const { f, llamadas } = fetchFalso()
  const r = await tokenDeInstalacion({ appId: '1', llave: LLAVE, repo: REPO, fetch: f })
  assert.deepEqual(r, { token: 'ghs_falso123', expira: '2026-11-05T23:00:00Z' })
  const pedido = llamadas.find((l) => l.metodo === 'POST')
  assert.deepEqual(pedido.cuerpo, { repositories: [REPO.split('/')[1]], permissions: PERMISOS })
  assert.equal(PERMISOS.workflows, undefined)
  assert.equal(PERMISOS.administration, undefined)
  assert.match(pedido.cabeceras.Authorization, /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/)
})

test('errores de GitHub se explican sin mostrar la llave ni el JWT', async () => {
  for (const [caso, esperado] of [[{ inst: resp(404) }, /no está instalada/], [{ token: resp(403) }, /no pude sacar el token/], [{ token: resp(201, {}) }, /no devolvió el token/]]) {
    const { f } = fetchFalso(caso)
    await assert.rejects(tokenDeInstalacion({ appId: '1', llave: LLAVE, repo: REPO, fetch: f }), (err) => {
      assert.match(err.message, esperado)
      assert.ok(!err.message.includes('PRIVATE KEY') && !/eyJ/.test(err.message))
      return true
    })
  }
})

test('el paso del workflow solo escribe la máscara y la salida token=…; nunca el token suelto', async () => {
  const { f } = fetchFalso()
  const salida = []
  const anexos = []
  await principal({ RESPALDO_APP_ID: '1', RESPALDO_APP_KEY: LLAVE, GITHUB_OUTPUT: '/tmp/salida' },
    { fetch: f, escribir: (t) => salida.push(t), anexar: (archivo, t) => anexos.push({ archivo, t }) })
  assert.deepEqual(anexos, [{ archivo: '/tmp/salida', t: 'token=ghs_falso123\n' }])
  const lineasConToken = salida.join('').split('\n').filter((l) => l.includes('ghs_falso123'))
  assert.deepEqual(lineasConToken, ['::add-mask::ghs_falso123'])
  await assert.rejects(principal({ RESPALDO_APP_ID: '1', RESPALDO_APP_KEY: LLAVE }, { fetch: f, escribir: () => {}, anexar: () => {} }), /GITHUB_OUTPUT/)
})
