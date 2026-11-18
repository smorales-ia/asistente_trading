// Pruebas de scripts/fabrica/adjuntos-rama.mjs (plan B · ADR-046) con el runner de Node. Sin red ni git real:
// el issue, la descarga, el reloj y git se inyectan. Corre en test:hooks.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { tmpLimpio } from './tmp-limpio.mjs'
import { descargaDesdeCarpeta, ErrorAdjunto, REPO } from './adjuntos.mjs'
import { carpetaPorDefecto, LISTA, NO_LLEGO, PASE_ENV, preparar, principal, SIN_PASE, traer } from './adjuntos-rama.mjs'
import { ETIQUETA } from './issue.mjs'

const temporal = () => tmpLimpio('adjuntos-rama-')
const DUENO = REPO.split('/')[0]
const UUID = '0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b'
const DOC = 'https://github.com/user-attachments/files/123/pedido.docx'
const IMG = `https://github.com/user-attachments/assets/${UUID}`
const CUERPO = `Mira el [pedido.docx](${DOC}) y ![x](${IMG}). CUERPO SECRETO`

function api({ cuerpo = CUERPO, etiquetas = [ETIQUETA], etiqueto = DUENO, falla = false } = {}) {
  return (ruta) => {
    if (falla) throw new Error('HTTP 502')
    if (ruta === `repos/${REPO}/issues/7`) return { number: 7, title: 'Pedido', state: 'open', labels: etiquetas.map((name) => ({ name })), body: cuerpo }
    if (ruta.startsWith(`repos/${REPO}/issues/7/events`)) return [{ event: 'labeled', label: { name: ETIQUETA }, actor: { login: etiqueto, type: 'User' } }]
    throw new Error(`ruta no simulada ${ruta}`)
  }
}
const salida = () => { const t = []; return { t, log: (x) => t.push(x), error: (x) => t.push(x) } }

/** git falso: `remota()` = { sha, archivos } de la rama adjuntos/7 en GitHub, o null si no existe. */
function gitFalso(remota) {
  const llamadas = []
  let local = null
  const ok = (stdout = '') => ({ status: 0, stdout: Buffer.from(stdout), stderr: '' })
  const git = (args) => {
    llamadas.push(args.join(' '))
    const r = remota()
    if (args[0] === 'ls-remote') return ok(r ? `${r.sha}\trefs/heads/adjuntos/7\n` : '')
    if (args[0] === 'fetch') { local = r; return r ? ok() : { status: 1, stdout: Buffer.alloc(0), stderr: 'fatal: no existe' } }
    if (args[0] === 'cat-file') {
      const v = local?.archivos[args[2].slice(args[2].indexOf(':') + 1)]
      return v == null ? { status: 128, stdout: Buffer.alloc(0), stderr: 'fatal' } : ok(v)
    }
    if (args[0] === 'update-ref') { local = null; return ok() }
    throw new Error(`git no simulado: ${args.join(' ')}`)
  }
  return { git, llamadas }
}
const reloj = () => { let t = 0; return { ahora: () => t, dormir: async (ms) => { t += ms } } }
const lista = (archivos) => JSON.stringify({ issue: 7, archivos })

test('preparar: baja sin convertir, nombra por clave, anota las causas y nunca imprime cuerpo ni pase', async () => {
  const carpeta = join(temporal(), 'adjuntos')
  const o = salida()
  const pedidos = []
  const descargar = async (url, op) => {
    pedidos.push(url)
    assert.ok(op.maxBytes > 0)
    if (url === DOC) return Buffer.from('PK-docx')
    throw new ErrorAdjunto('no se pudo bajar (HTTP 404)')
  }
  assert.equal(await preparar('7', { carpeta, leer: api(), descargar, pase: 'ghp_NO_SE_IMPRIME', log: o.log }), 0)
  assert.deepEqual(pedidos, [DOC, IMG])
  assert.deepEqual(readdirSync(carpeta).sort(), ['files-123', LISTA])
  assert.equal(readFileSync(join(carpeta, 'files-123'), 'utf8'), 'PK-docx')
  const l = JSON.parse(readFileSync(join(carpeta, LISTA), 'utf8'))
  assert.equal(l.issue, 7)
  assert.equal(l.rama, 'adjuntos/7')
  assert.deepEqual(l.archivos[0], { clave: 'files-123', bytes: 7 })
  assert.equal(l.archivos[1].clave, `assets-${UUID}`)
  assert.match(l.archivos[1].error, new RegExp(`HTTP 404.*${PASE_ENV}`), 'un 404 sugiere revisar el pase')
  const texto = o.t.join('\n')
  assert.match(texto, /PREPARADO · #7 · 1 de 2/)
  assert.ok(!texto.includes('CUERPO SECRETO') && !texto.includes('ghp_NO_SE_IMPRIME') && !texto.includes('pedido.docx'))
  rmSync(carpeta, { recursive: true, force: true })
})

test('preparar sin pase: no intenta la red y deja la causa en lista.json para que la sesión la diga', async () => {
  const carpeta = join(temporal(), 'adjuntos')
  const original = globalThis.fetch
  let llamadas = 0
  globalThis.fetch = async () => { llamadas++; return { status: 404, headers: new Headers() } }
  try {
    assert.equal(await preparar('7', { carpeta, leer: api(), log: () => {} }), 0)
  } finally { globalThis.fetch = original }
  assert.equal(llamadas, 0)
  const l = JSON.parse(readFileSync(join(carpeta, LISTA), 'utf8'))
  assert.ok(l.archivos.every((a) => a.error === SIN_PASE))
  // La sesión, con --desde, dice esa causa y no un «no está en la carpeta» mudo.
  await assert.rejects(descargaDesdeCarpeta(carpeta)(DOC), (e) => e instanceof ErrorAdjunto && e.message === SIN_PASE)
  rmSync(carpeta, { recursive: true, force: true })
})

test('preparar: no corresponde (0, nada que subir), error de lectura (1) y sin adjuntos (0, sin carpeta)', async () => {
  const carpeta = join(temporal(), 'adjuntos')
  const nada = () => {}
  assert.equal(await preparar('7', { carpeta, leer: api({ etiquetas: ['otra'] }), log: nada }), 0)
  assert.equal(await preparar('7', { carpeta, leer: api({ falla: true }), log: nada }), 1)
  assert.equal(await preparar('7', { carpeta, leer: api({ cuerpo: 'sin archivos' }), log: nada }), 0)
  assert.ok(!existsSync(carpeta), 'sin lista.json el workflow no sube rama')
})

test('traer: espera la rama, trae solo las claves del issue de hoy y deja el comando siguiente', async () => {
  const carpeta = join(temporal(), 'tareas', '7', 'adjuntos')
  const { ahora, dormir } = reloj()
  let vueltas = 0
  const rama = {
    sha: 'a'.repeat(40),
    archivos: {
      [LISTA]: lista([{ clave: 'files-123', bytes: 7 }, { clave: `assets-${UUID}`, error: 'no se pudo bajar (HTTP 404)' }, { clave: '../../fuera', bytes: 1 }]),
      'files-123': 'PK-docx',
      '../../fuera': 'x',
    },
  }
  const { git, llamadas } = gitFalso(() => (vueltas++ < 2 ? null : rama))
  const o = salida()
  assert.equal(await traer('7', { carpeta, leer: api(), git, ahora, dormir, ...o }), 0)
  assert.deepEqual(readdirSync(carpeta).sort(), ['files-123', LISTA], 'nada de la rama decide un nombre en disco')
  assert.equal((await descargaDesdeCarpeta(carpeta)(DOC)).toString(), 'PK-docx')
  await assert.rejects(descargaDesdeCarpeta(carpeta)(IMG), /HTTP 404/)
  assert.ok(llamadas.some((l) => l === 'fetch --no-tags --depth 1 origin +refs/heads/adjuntos/7:refs/fabrica-adjuntos/7'))
  assert.ok(llamadas.includes('update-ref -d refs/fabrica-adjuntos/7'), 'borra la referencia local al terminar')
  const texto = o.t.join('\n')
  assert.match(texto, /LISTO · #7 · 1 de 2/)
  assert.ok(texto.includes(`Sigue: node scripts/fabrica/adjuntos.mjs bajar 7 --desde ${carpeta}`))
  assert.ok(!texto.includes('CUERPO SECRETO'))
  rmSync(carpeta, { recursive: true, force: true })
})

test('traer: una rama de otra versión del issue no sirve; si no cambia a tiempo, NO LLEGÓ (4)', async () => {
  const carpeta = join(temporal(), 'adjuntos')
  const { ahora, dormir } = reloj()
  const vieja = { sha: 'b'.repeat(40), archivos: { [LISTA]: lista([{ clave: 'files-123', bytes: 7 }]), 'files-123': 'PK' } }
  const { git, llamadas } = gitFalso(() => vieja)
  const o = salida()
  assert.equal(await traer('7', { carpeta, esperarMin: 1, leer: api(), git, ahora, dormir, ...o }), NO_LLEGO)
  assert.match(o.t.join('\n'), /NO LLEGÓ · #7\nMotivo: la rama adjuntos\/7 es de otra versión del issue \(le faltan 1 de 2/)
  assert.equal(llamadas.filter((l) => l.startsWith('fetch')).length, 1, 'el mismo commit no se vuelve a bajar')
  assert.ok(!existsSync(carpeta))
})

test('traer: sin rama en el plazo → NO LLEGÓ con la salida para el responsable; sin adjuntos → 0 sin git', async () => {
  const { ahora, dormir } = reloj()
  const { git } = gitFalso(() => null)
  const o = salida()
  assert.equal(await traer('7', { carpeta: join(temporal(), 'a'), esperarMin: 2, leer: api(), git, ahora, dormir, ...o }), NO_LLEGO)
  assert.match(o.t.join('\n'), /la rama adjuntos\/7 no apareció en 2 min.*Run workflow/s)
  const sinGit = () => { throw new Error('no debía usar git') }
  assert.equal(await traer('7', { leer: api({ cuerpo: 'nada' }), git: sinGit, log: () => {} }), 0)
  assert.equal(await traer('7', { leer: api({ falla: true }), git: sinGit, log: () => {}, error: () => {} }), 1)
})

test('principal: uso, pase desde el entorno y carpeta por defecto con la forma que cuida el guardia', async () => {
  const o = salida()
  assert.equal(await principal(['traer'], o), 2)
  assert.equal(await principal(['traer', 'siete'], o), 2)
  assert.equal(await principal(['preparar', '7'], o), 2, 'preparar exige --carpeta')
  assert.equal(await principal(['traer', '7', '--esperar', '30'], o), 2)
  assert.equal(await principal(['otra', '7'], o), 2)
  assert.match(carpetaPorDefecto(7).replace(/\\/g, '/'), /fabrica-originales\/tareas\/7\/adjuntos$/)
  // Con el pase en el entorno, preparar baja (aquí, la descarga inyectada) y nunca lo imprime.
  const carpeta = join(temporal(), 'adjuntos')
  const p = salida()
  assert.equal(await principal(['preparar', '7', '--carpeta', carpeta], { env: { [PASE_ENV]: 'ghp_X' }, ...p, leer: api(), descargar: async () => Buffer.from('x') }), 0)
  assert.ok(existsSync(join(carpeta, 'files-123')))
  assert.ok(!p.t.join('\n').includes('ghp_X'))
  rmSync(carpeta, { recursive: true, force: true })
})
