// Pruebas de scripts/fabrica/doppler-respaldo.mjs (ADR-060) con el runner de Node, sin red:
//   node --test "scripts/fabrica/*.check.mjs"
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { armarEnv, principal, URL_DESCARGA, valorEnv } from './doppler-respaldo.mjs'

const resp = (status, cuerpo = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => cuerpo })

test('valores simples tal cual; con espacios, comillas, saltos o $ van entre comillas y escapados', () => {
  assert.equal(valorEnv('appABC123'), 'appABC123')
  assert.equal(valorEnv('https://x.example/a?b=1'), '"https://x.example/a?b=1"')
  assert.equal(valorEnv('con espacio'), '"con espacio"')
  assert.equal(valorEnv('a"b\\c'), '"a\\"b\\\\c"')
  assert.equal(valorEnv('l1\nl2'), '"l1\\nl2"')
  assert.equal(valorEnv('$HOME'), '"\\$HOME"')
  assert.equal(valorEnv(''), '')
})

test('armarEnv ordena, descarta nombres raros y no cuenta valores vacíos para las máscaras', () => {
  const { texto, valores, n } = armarEnv({ ZETA: 'z1', ALFA: 'a b', 'mal-nombre': 'x', VACIA: '' })
  assert.equal(texto, 'ALFA="a b"\nVACIA=\nZETA=z1\n')
  assert.equal(n, 3)
  assert.deepEqual(valores.sort(), ['a b', 'z1'])
  assert.throws(() => armarEnv(['x']), /objeto/)
})

test('baja con el token de servicio, enmascara cada valor antes de escribir y dice solo cuántas', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'doppler-respaldo-'))
  try {
    const llamadas = []
    const f = async (url, op) => { llamadas.push({ url, op }); return resp(200, { CLAVE_A: 'secreto-1', CLAVE_B: 'dos\nlineas' }) }
    const salida = []
    const destino = join(dir, '.env.local')
    const n = await principal({ DOPPLER_TOKEN_RESPALDO: 'dp.st.falso' }, { fetch: f, escribir: (t) => salida.push(t), destino })
    assert.equal(n, 2)
    assert.equal(llamadas[0].url, URL_DESCARGA)
    assert.equal(llamadas[0].op.headers.Authorization, 'Bearer dp.st.falso')
    assert.equal(readFileSync(destino, 'utf8'), 'CLAVE_A=secreto-1\nCLAVE_B="dos\\nlineas"\n')
    const texto = salida.join('')
    assert.match(texto, /::add-mask::secreto-1\n/)
    assert.match(texto, /::add-mask::dos\n::add-mask::lineas\n/)
    // fuera de las máscaras, ni valores ni el token
    const resto = texto.split('\n').filter((l) => !l.startsWith('::add-mask::')).join('\n')
    assert.ok(!/secreto-1|dp\.st\.falso|lineas/.test(resto), resto)
    assert.match(resto, /: 2 variables en \.env\.local/)
    assert.ok(texto.indexOf('::add-mask::') < texto.indexOf('variables en'), 'las máscaras van antes')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('sin token o con error de la API falla con un mensaje claro y no escribe nada', async () => {
  await assert.rejects(principal({}, { fetch: async () => resp(200, {}), escribir: () => {}, destino: join(tmpdir(), 'no-se-escribe') }), /DOPPLER_TOKEN_RESPALDO/)
  const dir = mkdtempSync(join(tmpdir(), 'doppler-respaldo-'))
  try {
    const destino = join(dir, '.env.local')
    await assert.rejects(principal({ DOPPLER_TOKEN_RESPALDO: 't' }, { fetch: async () => resp(401), escribir: () => {}, destino }), /respondió 401/)
    assert.throws(() => readFileSync(destino))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
