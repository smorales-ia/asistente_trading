// Pruebas de scripts/fabrica/latido.mjs (DF-109) con el runner de Node, sin red: un «origin» desnudo en una carpeta
// temporal y dos clones que compiten por el lease de verdad (git push sin force = compare-and-swap).
//   node --test scripts/fabrica/latido.check.mjs
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { leerMarca } from '../../.claude/hooks/lease-marca.mjs'
import { crearGitLatido, estadoLease, latidoLocal, latir, leerMensaje, liberar, NO, principal, ramaLatido, SIGUE, soltarVencido, tomar, ver } from './latido.mjs'

const SCRIPT = fileURLToPath(new URL('./latido.mjs', import.meta.url))
const g = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const T0 = Date.parse('2026-12-07T12:00:00Z')
const min = (n) => T0 + n * 60e3

function montar() {
  const dir = mkdtempSync(join(tmpdir(), 'latido-'))
  const origen = join(dir, 'origen.git')
  g(dir, 'init', '--bare', '-q', '-b', 'dev', origen)
  const clon = (nombre) => {
    const c = join(dir, nombre)
    g(dir, 'clone', '-q', origen, c)
    g(c, 'config', 'user.name', 'p'); g(c, 'config', 'user.email', 'p@p.invalid')
    return { raiz: c, git: crearGitLatido('git', c) }
  }
  return { dir, origen, clon, limpiar: () => rmSync(dir, { recursive: true, force: true }) }
}

test('estadoLease: ninguno, libre, vivo y vencido a los 20 min', () => {
  assert.equal(estadoLease(null), 'ninguno')
  assert.equal(estadoLease({ estado: 'libre', hora: new Date(T0).toISOString() }, { ahora: T0 }), 'libre')
  const d = { estado: 'vivo', hora: new Date(T0).toISOString() }
  assert.equal(estadoLease(d, { ahora: min(19), venceMin: 20 }), 'vivo')
  assert.equal(estadoLease(d, { ahora: min(20), venceMin: 20 }), 'vencido')
  assert.equal(estadoLease({ estado: 'vivo', hora: 'basura' }, { ahora: T0 }), 'vencido')
  assert.equal(leerMensaje('no es json'), null)
})

test('tomar: el primero gana; el segundo sale 3 sin tocar nada mientras el lease está vivo', () => {
  const m = montar()
  try {
    const a = m.clon('a'), b = m.clon('b')
    const ra = tomar({ ...a, id: '7', sesion: 'ses_a', rama: 'fabrica/7-x', ahora: T0 })
    assert.equal(ra.codigo, SIGUE, ra.salida)
    assert.match(ra.salida, /TOMADA/)
    const rb = tomar({ ...b, id: '7', sesion: 'ses_b', ahora: min(5) })
    assert.equal(rb.codigo, NO)
    assert.match(rb.salida, /OCUPADA · el lease de #7 es de la sesión ses_a/)
    assert.equal(leerMarca(b.raiz, '7'), null, 'el perdedor no deja marca')
    assert.equal(leerMarca(a.raiz, '7').sesion, 'ses_a')
  } finally { m.limpiar() }
})

test('carrera real: dos procesos toman a la vez y gana exactamente uno', async () => {
  const m = montar()
  try {
    const a = m.clon('a'), b = m.clon('b')
    const correr = (c, sesion) => new Promise((res) => {
      const p = spawn(process.execPath, [SCRIPT, 'tomar', '9', '--sesion', sesion, '--raiz', c.raiz], { cwd: c.raiz, env: { ...process.env, CLAUDE_CODE_REMOTE: '' } })
      let out = ''
      p.stdout.on('data', (d) => { out += d })
      p.on('close', (codigo) => res({ codigo, out }))
    })
    for (let ronda = 0; ronda < 3; ronda++) {
      const id = `9`
      const [x, y] = await Promise.all([correr(a, `ses_a${ronda}`), correr(b, `ses_b${ronda}`)])
      const ganan = [x, y].filter((r) => r.codigo === 0)
      assert.equal(ganan.length, 1, `ronda ${ronda}: ${x.out} | ${y.out}`)
      assert.ok([x, y].some((r) => r.codigo === 3), 'el otro sale 3')
      // el ganador suelta para la ronda siguiente
      const ganador = x.codigo === 0 ? a : b
      assert.equal(liberar({ ...ganador, id }).codigo, SIGUE)
    }
  } finally { m.limpiar() }
})

test('zombi: si otro toma el lease vencido, el latido del zombi se rechaza y queda «perdido»', () => {
  const m = montar()
  try {
    const a = m.clon('a'), b = m.clon('b')
    assert.equal(tomar({ ...a, id: '5', sesion: 'ses_a', ahora: T0 }).codigo, SIGUE)
    assert.equal(latir({ ...a, id: '5', ahora: min(4) }).codigo, SIGUE)
    // a deja de latir; a los 19 min b no puede; a los 25 min (21 sin latido) sí
    assert.equal(tomar({ ...b, id: '5', sesion: 'ses_b', ahora: min(23), venceMin: 20 }).codigo, NO)
    const rb = tomar({ ...b, id: '5', sesion: 'ses_b', ahora: min(25), venceMin: 20 })
    assert.equal(rb.codigo, SIGUE, rb.salida)
    assert.match(rb.salida, /vencido/)
    // el zombi vuelve
    const z = latir({ ...a, id: '5', ahora: min(26) })
    assert.equal(z.codigo, NO)
    assert.match(z.salida, /PERDIDA/)
    assert.ok(leerMarca(a.raiz, '5').perdido, 'marca perdida')
    assert.equal(latir({ ...a, id: '5', ahora: min(27) }).codigo, NO, 'sigue perdido')
    assert.equal(liberar({ ...a, id: '5' }).codigo, NO, 'no suelta lo que no es suyo')
    // el dueño nuevo sigue latiendo bien
    assert.equal(latir({ ...b, id: '5', ahora: min(28) }).codigo, SIGUE)
  } finally { m.limpiar() }
})

test('una sesión revivida con el mismo id no es dueña si su marca no calza con la punta', () => {
  const m = montar()
  try {
    const a = m.clon('a'), a2 = m.clon('a2')
    assert.equal(tomar({ ...a, id: '3', sesion: 'ses_x', ahora: T0 }).codigo, SIGUE)
    // el mismo id de sesión en otro contenedor (revivida): puede tomar de nuevo, y la copia vieja queda perdida
    assert.equal(tomar({ ...a2, id: '3', sesion: 'ses_x', ahora: min(2) }).codigo, SIGUE)
    assert.equal(latir({ ...a, id: '3', ahora: min(6) }).codigo, NO)
    assert.equal(latir({ ...a2, id: '3', ahora: min(7) }).codigo, SIGUE)
  } finally { m.limpiar() }
})

test('latir --si-toca: solo cada latido_min; liberar deja el lease libre y otro lo toma al tiro', () => {
  const m = montar()
  try {
    const a = m.clon('a'), b = m.clon('b')
    tomar({ ...a, id: '4', sesion: 'ses_a', ahora: T0 })
    assert.match(latir({ ...a, id: '4', siToca: true, ahora: min(2), latidoMin: 5 }).salida, /NO TOCA/)
    assert.match(latir({ ...a, id: '4', siToca: true, ahora: min(5), latidoMin: 5 }).salida, /LATIDO/)
    assert.equal(liberar({ ...a, id: '4', ahora: min(6) }).codigo, SIGUE)
    assert.equal(leerMarca(a.raiz, '4'), null)
    assert.equal(tomar({ ...b, id: '4', sesion: 'ses_b', ahora: min(7) }).codigo, SIGUE, 'libre = se toma sin esperar')
    assert.match(ver({ ...b, id: '4', ahora: min(8) }).salida, /VIVO · sesión ses_b.*es tuyo/)
  } finally { m.limpiar() }
})

test('rama del lease borrada (PR cerrado): latir la da por perdida y liberar no la revive', () => {
  const m = montar()
  try {
    const a = m.clon('a')
    tomar({ ...a, id: '6', sesion: 'ses_a', ahora: T0 })
    g(m.origen, 'update-ref', '-d', `refs/heads/${ramaLatido('6')}`)
    assert.match(liberar({ ...a, id: '6' }).salida, /ya no existe/)
    assert.equal(g(m.origen, 'for-each-ref', 'refs/heads/fabrica-latido'), '')
    tomar({ ...a, id: '8', sesion: 'ses_a', ahora: T0 })
    g(m.origen, 'update-ref', '-d', `refs/heads/${ramaLatido('8')}`)
    assert.equal(latir({ ...a, id: '8', ahora: min(5) }).codigo, NO)
  } finally { m.limpiar() }
})

test('soltarVencido (relanzador): no toca un lease vivo; suelta uno vencido por CAS y el dueño viejo queda perdido', () => {
  const m = montar()
  try {
    const a = m.clon('a'), v = m.clon('vigia')
    tomar({ ...a, id: '2', sesion: 'ses_a', ahora: T0 })
    assert.equal(soltarVencido({ git: v.git, id: '2', sesion: 'gha_1', ahora: min(10), venceMin: 20 }), 'vivo')
    assert.equal(soltarVencido({ git: v.git, id: '2', sesion: 'gha_1', ahora: min(21), venceMin: 20 }), 'tomado')
    assert.equal(latir({ ...a, id: '2', ahora: min(22) }).codigo, NO)
    assert.equal(soltarVencido({ git: v.git, id: '99', sesion: 'gha_1', ahora: min(21) }), 'ninguno')
    g(v.raiz, 'fetch', '-q', 'origin', '+refs/heads/fabrica-latido/*:refs/remotes/origin/fabrica-latido/*')
    assert.equal(latidoLocal(v.git, '2').estado, 'libre')
    assert.equal(latidoLocal(v.git, '99'), null)
  } finally { m.limpiar() }
})

test('robar: una sesión sin humano no roba; una persona sí, con motivo', () => {
  const m = montar()
  try {
    const a = m.clon('a'), h = m.clon('h')
    tomar({ ...a, id: '1', sesion: 'ses_a', ahora: T0 })
    const env = { CLAUDE_CODE_REMOTE: 'true' }
    assert.equal(principal(['robar', '1', '--motivo', 'x', '--raiz', h.raiz], { env }).codigo, NO)
    assert.throws(() => principal(['robar', '1', '--raiz', h.raiz], { env: {} }), /--motivo/)
    const r = principal(['robar', '1', '--motivo', 'la sesión se colgó', '--raiz', h.raiz], { env: {} })
    assert.equal(r.codigo, SIGUE, r.salida)
    assert.equal(latir({ ...a, id: '1' }).codigo, NO)
  } finally { m.limpiar() }
})

test('el latido anota la rama de la tarea en cuanto la sesión está en ella (tomó el lease antes de crearla)', () => {
  const m = montar()
  try {
    const a = m.clon('a')
    tomar({ ...a, id: '12', sesion: 'ses_a', rama: null, ahora: T0 })
    g(a.raiz, 'switch', '-q', '-c', 'fabrica/12-nueva')
    assert.equal(latir({ ...a, id: '12', ahora: min(5) }).codigo, SIGUE)
    assert.equal(leerMarca(a.raiz, '12').rama, 'fabrica/12-nueva')
    assert.match(g(m.origen, 'log', '-1', '--format=%B', 'fabrica-latido/12'), /"rama":"fabrica\/12-nueva"/)
  } finally { m.limpiar() }
})
