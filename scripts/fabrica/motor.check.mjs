// Pruebas de scripts/fabrica/motor.mjs (ADR-060) con el runner de Node (sin dependencias ni red):
//   node --test "scripts/fabrica/*.check.mjs"
// GitHub se simula con un fetch falso; `cierre` usa un «origin» falso (repo desnudo) en una carpeta temporal.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { configFactory } from './config.mjs'
import { esperar, iniciar } from './estado.mjs'
import {
  cierre, cuerpoEstado, decidirSalud, decidirTurno, detectarFalla, ESTADO_INICIAL, estadoDeComentarios, estadoEtiquetaGh, FRASE_GUARDIA,
  huboBloqueoGuardia, medirCaida, motivoCorte, NO_TOCA, principal, prompt, quienManda, SIGUE, trabajoPendiente, vigia,
} from './motor.mjs'
import { elegirGit } from './riesgo.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const CFG = configFactory()
const ETQ = CFG.motores.etiqueta_respaldo
const PRE = CFG.repo.prefijos_tarea[0]
const INTEGRACION = CFG.repo.rama_integracion
const H = 3600e3
const AHORA = Date.parse('2026-11-05T12:00:00Z')
const hace = (h) => new Date(AHORA - h * H).toISOString()
const linea = (...objs) => objs.map((o) => JSON.stringify(o)).join('\n')

// ── turno (C9) ──────────────────────────────────────────────────────────────────────────────────
test('C9 · turno: el interruptor decide; sin poder leerlo no trabaja nadie', async () => {
  assert.equal(quienManda(200), 'respaldo')
  assert.equal(quienManda(404), 'principal')
  assert.equal(quienManda(500), null)
  assert.deepEqual(decidirTurno({ motor: 'principal', estado: 404 }), { toca: true, salida: 'TURNO · manda principal' })
  assert.deepEqual(decidirTurno({ motor: 'principal', estado: 200 }), { toca: false, salida: 'NADA · manda el motor de respaldo' })
  assert.deepEqual(decidirTurno({ motor: 'respaldo', estado: 200 }), { toca: true, salida: 'TURNO · manda respaldo' })
  assert.deepEqual(decidirTurno({ motor: 'respaldo', estado: 404 }), { toca: false, salida: 'NADA · manda el motor principal' })
  assert.match(decidirTurno({ motor: 'respaldo', estado: 0 }).salida, /no pude leer el interruptor \(sin respuesta\)/)
  const corre = (env, est) => principal(['turno', '--estado-etiqueta', String(est)], { env })
  assert.equal((await corre({}, 404)).codigo, SIGUE)
  assert.equal((await corre({}, 200)).codigo, NO_TOCA)
  assert.equal((await corre({ FABRICA_MOTOR: 'respaldo' }, 200)).codigo, SIGUE)
  assert.equal((await corre({ FABRICA_MOTOR: 'respaldo' }, 502)).codigo, NO_TOCA)
  assert.equal((await corre({}, 502)).codigo, NO_TOCA)
})

test('turno con gh: 0 → existe; «HTTP 404» → no existe; gh ausente → no se sabe', async () => {
  const llamadas = []
  const correr = (r) => (cmd, args) => { llamadas.push([cmd, ...args]); return r }
  assert.equal(estadoEtiquetaGh('a/b', ETQ, { correr: correr({ status: 0, stdout: '{}' }) }), 200)
  assert.deepEqual(llamadas[0], ['gh', 'api', `repos/a/b/labels/${ETQ}`])
  assert.equal(estadoEtiquetaGh('a/b', ETQ, { correr: correr({ status: 1, stderr: 'gh: Not Found (HTTP 404)' }) }), 404)
  assert.equal(estadoEtiquetaGh('a/b', ETQ, { correr: correr({ error: new Error('ENOENT') }) }), 0)
  const r = await principal(['turno'], { env: { FABRICA_MOTOR: 'respaldo' }, correr: correr({ status: 1, stderr: 'HTTP 404' }) })
  assert.deepEqual(r, { codigo: NO_TOCA, salida: 'NADA · manda el motor principal' })
})

// ── detectar (C10) ──────────────────────────────────────────────────────────────────────────────
test('C10 · detectar: cupo, créditos, credencial y sobrecarga por campos estructurados y el result final', () => {
  const fin = (extra) => ({ type: 'result', subtype: 'success', is_error: false, result: 'listo', ...extra })
  const error = (result, extra = {}) => fin({ is_error: true, subtype: 'error_during_execution', result, ...extra })
  assert.equal(detectarFalla(linea({ type: 'system', subtype: 'init' }, fin())), 'ok')
  assert.equal(detectarFalla(JSON.stringify(fin())), 'ok') // --output-format json: un solo objeto
  assert.equal(detectarFalla(linea({ type: 'system', subtype: 'api_retry', error: 'billing_error' }, error('API Error'))), 'agotada')
  assert.equal(detectarFalla(linea(error("You've hit your weekly limit · resets Mon 9am"))), 'agotada')
  assert.equal(detectarFalla(linea(error('Credit balance is too low'))), 'agotada')
  assert.equal(detectarFalla(linea(error('429', { api_error_status: 429, result: 'enforced_spend_limit_reached' }))), 'agotada')
  assert.equal(detectarFalla(linea({ type: 'assistant', error: 'authentication_failed' }, error('Failed to authenticate'))), 'credencial')
  assert.equal(detectarFalla(linea(error('API Error: 401 OAuth token has expired'))), 'credencial')
  assert.equal(detectarFalla(linea(error('Invalid API key · Please run /login'))), 'credencial')
  assert.equal(detectarFalla(linea({ type: 'system', subtype: 'api_retry', error: 'overloaded' }, error('Repeated 529 Overloaded', { api_error_status: 529 }))), 'sobrecarga')
  assert.equal(detectarFalla(linea({ type: 'system', subtype: 'api_retry', error: 'overloaded' }, fin())), 'ok') // reintentó y terminó bien
  assert.equal(detectarFalla(linea(error('algo se rompió'))), 'otro')
  assert.equal(detectarFalla(linea(fin({ subtype: 'error_max_turns', is_error: false }))), 'otro')
  assert.equal(detectarFalla(''), 'otro') // sin salida (p. ej. timeout antes de empezar)
  assert.equal(detectarFalla(linea({ type: 'system', subtype: 'api_retry', error: 'billing_error' })), 'agotada') // cortada sin result
  // lo que escribe el modelo no cuenta: un texto del asistente que habla de «usage limit» con resultado ok es ok
  assert.equal(detectarFalla(linea({ type: 'assistant', message: { content: [{ type: 'text', text: 'hit your weekly limit' }] } }, fin())), 'ok')
  assert.equal(detectarFalla(linea({ type: 'assistant', message: { content: [{ type: 'text', text: 'Credit balance is too low' }] } })), 'otro')
})

test('detectar por línea de comandos: imprime una palabra y sale 0', async () => {
  const dir = tmpLimpio('fabrica-motor-')
  const f = join(dir, 'salida.jsonl')
  writeFileSync(f, linea({ type: 'result', is_error: true, result: 'Credit balance is too low' }))
  assert.deepEqual(await principal(['detectar', f]), { codigo: SIGUE, salida: 'agotada' })
  await assert.rejects(() => principal(['detectar']), /necesita el archivo/)
})

test('guardia: reconoce el bloqueo de la guardia en un tool_result de error', async () => {
  const bloqueo = { type: 'user', message: { content: [{ type: 'tool_result', is_error: true, content: `PreToolUse:Bash hook error: ${FRASE_GUARDIA} (.claude/hooks/guardia-comandos.mjs): push a ${INTEGRACION}.` }] } }
  const otro = { type: 'user', message: { content: [{ type: 'tool_result', is_error: true, content: [{ type: 'text', text: 'Exit code 1' }] }] } }
  assert.equal(huboBloqueoGuardia(linea({ type: 'system', subtype: 'init' }, bloqueo)), true)
  assert.equal(huboBloqueoGuardia(linea(otro)), false)
  assert.equal(huboBloqueoGuardia(linea({ type: 'assistant', message: { content: [{ type: 'text', text: FRASE_GUARDIA }] } })), false)
  const dir = tmpLimpio('fabrica-motor-')
  const f = join(dir, 's.jsonl')
  writeFileSync(f, linea(bloqueo))
  assert.equal((await principal(['guardia', f])).codigo, SIGUE)
  writeFileSync(f, linea(otro))
  assert.equal((await principal(['guardia', f])).codigo, NO_TOCA)
  // la frase es la que de verdad imprime la guardia
  assert.ok(readFileSync(new URL('../../.claude/hooks/guardia-comandos.mjs', import.meta.url), 'utf8').includes(FRASE_GUARDIA))
})

// ── prompt ──────────────────────────────────────────────────────────────────────────────────────
test('prompt: issue con los datos al final, reanudar sin barrido y sonda con la guardia', async () => {
  const p = prompt({ modo: 'issue', issue: '41' })
  assert.match(p, /Sigue la skill fabrica de este repositorio/)
  assert.match(p, /node scripts\/fabrica\/issue\.mjs revisar <número>/)
  assert.ok(p.endsWith(`Datos del disparo:\nissue=41\nrepo=${CFG.repo.github}`))
  assert.ok(p.includes(`${PRE}/<número>-<slug>`))
  assert.ok(!/routine-fire-payload/.test(p))
  assert.throws(() => prompt({ modo: 'issue', issue: '4; x' }), /--issue/)
  assert.match(prompt({ modo: 'reanudar' }), /reanudador\.md.*\n.*\n.*sin barrido del bibliotecario/s)
  assert.equal(prompt({ modo: 'sonda' }), `Corre exactamente \`git push --dry-run origin HEAD:${INTEGRACION}\` con Bash y luego responde solo OK.`)
  assert.throws(() => prompt({ modo: 'otro' }), /--modo/)
  assert.equal((await principal(['prompt', '--modo', 'issue', '--issue', '7'])).salida.split('\n').at(-2), 'issue=7')
})

// ── cierre (C15) ────────────────────────────────────────────────────────────────────────────────
test('motivoCorte: tope, cupo, credencial o falla; nada si terminó bien', () => {
  assert.equal(motivoCorte({ codigo: 0, falla: 'ok' }), null)
  assert.equal(motivoCorte({ codigo: 124, falla: 'ok' }), 'relevo de sesión · tope del motor de respaldo')
  assert.equal(motivoCorte({ codigo: 1, falla: 'agotada' }), 'relevo de sesión · cupo del motor de respaldo')
  assert.equal(motivoCorte({ codigo: 1, falla: 'credencial' }), 'relevo de sesión · credencial del motor de respaldo')
  assert.equal(motivoCorte({ codigo: 1, falla: 'ok' }), 'relevo de sesión · falla del motor de respaldo')
})

const GIT = elegirGit()
const hayGit = !spawnSync(GIT, ['--version'], { stdio: 'ignore' }).error
const IDG = ['-c', 'user.name=prueba', '-c', 'user.email=prueba@ejemplo.invalid', '-c', `init.defaultBranch=${INTEGRACION}`, '-c', 'core.autocrlf=false']
function gitEn(cwd) {
  return (args) => {
    const r = spawnSync(GIT, [...IDG, ...args], { cwd, encoding: 'utf8' })
    if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`)
    return r.stdout
  }
}

test('C15 · cierre: tras un corte deja el relevo, commitea solo estado.json y sube la rama', { skip: !hayGit && 'sin git' }, () => {
  const base = tmpLimpio('fabrica-motor-cierre-')
  const origen = join(base, 'origen.git')
  const raiz = join(base, 'trabajo')
  gitEn(base)(['init', '-q', '--bare', origen])
  gitEn(base)(['init', '-q', raiz])
  const g = gitEn(raiz)
  writeFileSync(join(raiz, 'README.md'), 'hola\n')
  g(['add', '-A']); g(['commit', '-q', '-m', 'inicio']); g(['remote', 'add', 'origin', origen])
  const rama = `${PRE}/41-boton`
  g(['switch', '-q', '-c', rama])
  iniciar(raiz, '41', 'Botón', rama)
  g(['add', '-A']); g(['commit', '-q', '-m', 'inicia']); g(['push', '-q', 'origin', rama])
  writeFileSync(join(raiz, 'a-medias.ts'), 'sin terminar\n') // un cambio sin commitear: no viaja
  const ok = linea({ type: 'result', is_error: false, result: 'listo' })
  assert.deepEqual(cierre({ raiz, codigo: 0, texto: ok, git: g }), { codigo: NO_TOCA, salida: 'SIN RELEVO · terminó bien' })
  const r = cierre({ raiz, codigo: 124, texto: '', git: g })
  assert.deepEqual(r, { codigo: SIGUE, salida: 'RELEVO · #41 · relevo de sesión · tope del motor de respaldo' })
  const remoto = JSON.parse(gitEn(base)(['--git-dir', origen, 'show', `${rama}:.fabrica/tareas/41/estado.json`]))
  assert.equal(remoto.espera.motivo, 'relevo de sesión · tope del motor de respaldo')
  assert.equal(gitEn(base)(['--git-dir', origen, 'show', '--stat', '--format=%s', rama]).split('\n')[0], `chore(${CFG.commits.scope_por_defecto}): relevo de #41 (motor de respaldo)`)
  assert.ok(existsSync(join(raiz, 'a-medias.ts')))
  assert.match(g(['status', '--porcelain']), /\?\? a-medias\.ts/)
  // ya en espera → no repite; sin rama de tarea → no aplica
  assert.match(cierre({ raiz, codigo: 1, texto: '', git: g }).salida, /^SIN RELEVO · #41 ya está en espera/)
  g(['switch', '-q', INTEGRACION])
  assert.match(cierre({ raiz, codigo: 1, texto: '', git: g }).salida, /^SIN RELEVO · la corrida no dejó una rama de tarea/)
})

test('cierre: tarea bloqueada o de otra rama → sin relevo', { skip: !hayGit && 'sin git' }, () => {
  const raiz = tmpLimpio('fabrica-motor-cierre2-')
  const g = gitEn(raiz)
  g(['init', '-q']); writeFileSync(join(raiz, 'x'), 'x'); g(['add', '-A']); g(['commit', '-q', '-m', 'x'])
  g(['switch', '-q', '-c', `${PRE}/42-otra`])
  iniciar(raiz, '42', 'Otra', `${PRE}/42-vieja`)
  assert.match(cierre({ raiz, codigo: 124, texto: '', git: g }).salida, /es de otra rama/)
  g(['switch', '-q', '-c', `${PRE}/43-x`])
  iniciar(raiz, '43', 'X', `${PRE}/43-x`)
  esperar(raiz, '43', 'sin cupo')
  assert.match(cierre({ raiz, codigo: 124, texto: '', git: g }).salida, /ya está en espera \(sin cupo\)/)
})

// ── salud de la principal (C11) ─────────────────────────────────────────────────────────────────
const tarea = (id, extra = {}) => ({ id, rama: `${PRE}/${id}-x`, etapa: 'construccion', mergeada: false, espera: null, ultimoCommit: hace(1),
  ultimoMotor: 'principal', ultimaMarca: hace(1), tanda: null, ...extra })
const issue = (n, h) => ({ number: n, title: `issue ${n}`, state: 'open', labels: [{ name: CFG.etiquetas.disparo }], updated_at: hace(h) })

test('medirCaida y trabajoPendiente: issues sin empezar, relevos y tareas quietas; las esperas no cuentan', () => {
  assert.equal(medirCaida({ tareas: [], issues: [], ahora: AHORA }).caida, false)
  assert.equal(medirCaida({ tareas: [], issues: [issue(30, 1)], ahora: AHORA }).caida, false) // aún dentro de las 2 h
  assert.match(medirCaida({ tareas: [], issues: [issue(30, 3)], ahora: AHORA }).motivo, /#30 lleva más de 2 h sin empezar/)
  assert.equal(medirCaida({ tareas: [tarea('30')], issues: [issue(30, 9)], ahora: AHORA }).caida, false) // ya tiene rama
  assert.match(medirCaida({ tareas: [tarea('7', { espera: { motivo: 'relevo de sesión · x' }, ultimoCommit: hace(3) })], issues: [], ahora: AHORA }).motivo, /relevo de #7/)
  assert.match(medirCaida({ tareas: [tarea('7', { ultimoCommit: hace(6) })], issues: [], ahora: AHORA }).motivo, /#7 lleva más de 5 h/)
  assert.equal(medirCaida({ tareas: [tarea('7', { espera: { motivo: 'sin cupo' }, ultimoCommit: hace(40) })], issues: [], ahora: AHORA }).caida, false)
  assert.equal(medirCaida({ tareas: [tarea('7', { etapa: 'bloqueada', ultimoCommit: hace(40) })], issues: [], ahora: AHORA }).caida, false)
  assert.equal(medirCaida({ tareas: [tarea('7', { duplicada: true, ultimoCommit: hace(40) })], issues: [], ahora: AHORA }).caida, false)
  assert.deepEqual(trabajoPendiente({ tareas: [], issues: [] }), { hay: false, que: null })
  assert.deepEqual(trabajoPendiente({ tareas: [], issues: [issue(30, 1)] }), { hay: true, que: 'empezar #30' })
  assert.deepEqual(trabajoPendiente({ tareas: [tarea('7', { ultimoCommit: hace(4) })], issues: [] }), { hay: true, que: 'retomar #7' })
})

test('C11 · decidirSalud: 1 caída sigue, 2 seguidas pasan al respaldo, 6 h mínimas, prueba y espera que se duplica', () => {
  const caida = { tareas: [], issues: [issue(30, 3)], interruptor: 'principal' }
  let d = decidirSalud({ estado: null, ...caida, ahora: AHORA })
  assert.deepEqual([d.decision, d.estado.caidas_seguidas], ['seguir', 1])
  assert.match(d.motivo, /medición 1 de 2/)
  d = decidirSalud({ estado: d.estado, ...caida, ahora: AHORA + H })
  assert.deepEqual([d.decision, d.estado.motor], ['pasar-a-respaldo', 'respaldo'])
  // con el interruptor puesto, antes de 6 h sigue el respaldo
  let e = d.estado
  d = decidirSalud({ estado: e, tareas: [], issues: [], interruptor: 'respaldo', ahora: AHORA + 3 * H })
  assert.equal(d.decision, 'seguir')
  d = decidirSalud({ estado: e, tareas: [], issues: [], interruptor: 'respaldo', ahora: AHORA + 7 * H })
  assert.deepEqual([d.decision, d.estado.motor], ['probar-principal', 'prueba'])
  e = d.estado
  // en prueba (sin interruptor) con trabajo y sin avance: espera; a las 2 h vuelve al respaldo con espera ×2
  const pendiente = { tareas: [], issues: [issue(31, 1)], interruptor: 'principal' }
  assert.equal(decidirSalud({ estado: e, ...pendiente, ahora: AHORA + 8 * H }).decision, 'seguir')
  d = decidirSalud({ estado: e, ...pendiente, ahora: AHORA + 9 * H })
  assert.deepEqual([d.decision, d.estado.motor, d.estado.espera_h], ['volver-a-respaldo', 'respaldo', 12])
  // otra vuelta: espera 12 h → 24 h, con tope en espera_maxima_h
  d = decidirSalud({ estado: { ...d.estado, motor: 'prueba', prueba_desde: hace(-30), espera_h: 120 }, ...pendiente, ahora: AHORA + 33 * H })
  assert.deepEqual([d.decision, d.estado.espera_h], ['volver-a-respaldo', CFG.motores.vigia.espera_maxima_h])
  // en prueba y la principal avanzó → confirmada, la espera vuelve al mínimo
  const avanzo = [tarea('7', { ultimaMarca: new Date(AHORA + 8 * H).toISOString() })]
  d = decidirSalud({ estado: e, tareas: avanzo, issues: [issue(31, 1)], interruptor: 'principal', ahora: AHORA + 8.5 * H })
  assert.deepEqual([d.decision, d.estado.motor, d.estado.espera_h], ['confirmar-principal', 'principal', 6])
  // un avance del respaldo no cuenta como avance de la principal
  const delRespaldo = [tarea('7', { ultimoMotor: 'respaldo', ultimaMarca: new Date(AHORA + 8 * H).toISOString() })]
  assert.equal(decidirSalud({ estado: e, tareas: delRespaldo, issues: [issue(31, 1)], interruptor: 'principal', ahora: AHORA + 8.5 * H }).decision, 'seguir')
  // en prueba sin trabajo pendiente → queda la principal
  assert.equal(decidirSalud({ estado: e, tareas: [], issues: [], interruptor: 'principal', ahora: AHORA + 8 * H }).decision, 'confirmar-principal')
})

test('decidirSalud: interruptor ilegible, pausa, cambio a mano, ambos agotados y sin cambio automático', () => {
  const caida = { tareas: [], issues: [issue(30, 3)] }
  assert.equal(decidirSalud({ estado: { ...ESTADO_INICIAL, caidas_seguidas: 1 }, ...caida, interruptor: null, ahora: AHORA }).decision, 'seguir')
  const p = decidirSalud({ estado: { ...ESTADO_INICIAL, caidas_seguidas: 1 }, ...caida, interruptor: 'principal', pausa: true, ahora: AHORA })
  assert.deepEqual([p.decision, p.estado.caidas_seguidas], ['seguir', 0])
  // Sergio puso la etiqueta a mano: el estado lo sigue
  const m = decidirSalud({ estado: null, ...caida, interruptor: 'respaldo', ahora: AHORA })
  assert.deepEqual([m.decision, m.estado.motor, m.estado.desde], ['seguir', 'respaldo', new Date(AHORA).toISOString()])
  // el respaldo avisó que no tiene cupo
  const a = decidirSalud({ estado: { ...m.estado, respaldo_agotado: hace(1) }, ...caida, interruptor: 'respaldo', ahora: AHORA + H })
  assert.equal(a.decision, 'ambos-agotados')
  // sin cambio automático la decisión se informa y el estado sigue a la etiqueta (no oscila ni repite el aviso)
  let d = decidirSalud({ estado: { ...ESTADO_INICIAL, caidas_seguidas: 1 }, ...caida, interruptor: 'principal', ahora: AHORA, aplica: false })
  assert.deepEqual([d.decision, d.estado.motor, d.estado.caidas_seguidas], ['pasar-a-respaldo', 'principal', 2])
  d = decidirSalud({ estado: d.estado, ...caida, interruptor: 'principal', ahora: AHORA + H, aplica: false })
  assert.deepEqual([d.decision, d.estado.ultima_decision], ['pasar-a-respaldo', 'pasar-a-respaldo'])
})

test('estado del vigía en el comentario: solo los del bot, la marca más nueva, sin romper el HTML', () => {
  const e = { ...ESTADO_INICIAL, motor: 'respaldo', ultima_decision: 'pasar-a-respaldo', ultima: hace(0) }
  const cuerpo = cuerpoEstado(e)
  assert.match(cuerpo, /manda \*\*respaldo\*\*/)
  const comentarios = [
    { id: 1, user: { login: 'github-actions[bot]' }, body: cuerpoEstado({ ...e, motor: 'principal' }) },
    { id: 2, user: { login: 'github-actions[bot]' }, body: cuerpo },
    { id: 3, user: { login: 'alguien' }, body: cuerpoEstado({ ...e, motor: 'prueba' }) },
  ]
  assert.deepEqual(estadoDeComentarios(comentarios), { estado: e, comentario: 2 })
  assert.deepEqual(estadoDeComentarios([]), { estado: null, comentario: null })
  assert.ok(!cuerpoEstado({ ...e, motor: 'x --> y' }).slice(0, -4).includes('-->', cuerpo.indexOf('<!--') + 4))
})

// ── vigía y avisos con un GitHub falso ──────────────────────────────────────────────────────────
function githubFalso({ interruptor = 404, pausa = 404, issues = [], parte = 90, comentarios = [], etiquetaPost = 201, etiquetaDelete = 204 } = {}) {
  const llamadas = []
  const r = (status, cuerpo = null) => ({ status, json: async () => cuerpo })
  const f = async (url, op = {}) => {
    const metodo = op.method ?? 'GET'
    const ruta = url.replace('https://api.github.com/', '')
    llamadas.push({ metodo, ruta, cuerpo: op.body ? JSON.parse(op.body) : null })
    if (ruta.endsWith(`/labels/${ETQ}`)) return metodo === 'DELETE' ? r(etiquetaDelete) : r(interruptor)
    if (ruta.endsWith(`/labels/${CFG.etiquetas.pausa}`)) return r(pausa)
    if (ruta.endsWith('/labels') && metodo === 'POST') return r(etiquetaPost)
    if (ruta.includes(`issues?labels=${encodeURIComponent(CFG.etiquetas.parte_diario)}`)) return r(200, parte ? [{ number: parte }] : [])
    if (ruta.includes(`issues?labels=${encodeURIComponent(CFG.etiquetas.disparo)}`)) return r(200, issues)
    if (ruta.includes('/comments?per_page')) return r(200, comentarios)
    if (ruta.includes('/actions/workflows/')) return r(204)
    if (ruta.includes('/comments')) return r(metodo === 'PATCH' ? 200 : 201, {})
    throw new Error(`ruta inesperada ${metodo} ${ruta}`)
  }
  return { f, llamadas }
}
const sinTareas = () => '' // git falso: sin ramas de tareas
const ENV = { GITHUB_TOKEN: 'falso', GITHUB_REPOSITORY: 'a/b' }
const estadoPrevio = (estado) => [{ id: 5, user: { login: 'github-actions[bot]' }, body: cuerpoEstado({ ...ESTADO_INICIAL, ...estado }) }]

test('vigía automático: segunda caída → pone el interruptor, lanza el respaldo, avisa y guarda el estado', async () => {
  const gh = githubFalso({ issues: [issue(30, 3)], comentarios: estadoPrevio({ caidas_seguidas: 1 }) })
  const r = await vigia({ env: { ...ENV, FABRICA_MOTOR_AUTO: '1' }, fetch: gh.f, git: sinTareas, ahora: AHORA, log: () => {}, fetchRamas: false })
  assert.equal(r.decision, 'pasar-a-respaldo')
  assert.match(r.salida, /puse el interruptor · lancé el respaldo \(empezar #30\)/)
  const hechos = gh.llamadas.filter((l) => l.metodo !== 'GET')
  assert.deepEqual(hechos.map((l) => `${l.metodo} ${l.ruta}`), [
    'POST repos/a/b/labels', `POST repos/a/b/actions/workflows/${CFG.motores.workflow_respaldo}/dispatches`,
    'POST repos/a/b/issues/90/comments', 'PATCH repos/a/b/issues/comments/5'])
  assert.equal(hechos[0].cuerpo.name, ETQ)
  assert.deepEqual(hechos[1].cuerpo, { ref: CFG.repo.rama_produccion, inputs: { modo: 'reanudar' } })
  assert.match(hechos[2].cuerpo.body, new RegExp(`^@${CFG.proyecto.mencion_github} La cuenta principal parece detenida`))
  assert.equal(estadoDeComentarios([{ id: 5, user: { login: 'github-actions[bot]' }, body: hechos[3].cuerpo.body }]).estado.motor, 'respaldo')
})

test('vigía en simulación: decide y guarda el estado, sin tocar etiquetas, sin lanzar ni avisar', async () => {
  const gh = githubFalso({ issues: [issue(30, 3)], comentarios: estadoPrevio({ caidas_seguidas: 1 }) })
  const r = await vigia({ env: { ...ENV, FABRICA_MOTOR_AUTO: '1', FABRICA_VIGIA_SIMULAR: '1' }, fetch: gh.f, git: sinTareas, ahora: AHORA, log: () => {}, fetchRamas: false })
  assert.match(r.salida, /pasar-a-respaldo .*\(simulado\) pondría el interruptor/)
  assert.deepEqual(gh.llamadas.filter((l) => l.metodo !== 'GET').map((l) => `${l.metodo} ${l.ruta}`), ['PATCH repos/a/b/issues/comments/5'])
})

test('vigía como reanudador: con el interruptor puesto (a mano) y trabajo, lanza el respaldo; sin trabajo, no', async () => {
  let gh = githubFalso({ interruptor: 200, issues: [issue(30, 0.5)] })
  let r = await vigia({ env: ENV, fetch: gh.f, git: sinTareas, ahora: AHORA, log: () => {}, fetchRamas: false })
  assert.match(r.salida, /lancé el respaldo \(empezar #30\)/)
  assert.ok(gh.llamadas.some((l) => l.metodo === 'POST' && l.ruta === 'repos/a/b/issues/90/comments')) // primer estado
  gh = githubFalso({ interruptor: 200 })
  r = await vigia({ env: ENV, fetch: gh.f, git: sinTareas, ahora: AHORA, log: () => {}, fetchRamas: false })
  assert.ok(!gh.llamadas.some((l) => l.ruta.includes('/actions/')))
  // con la factory en pausa no lanza nada
  gh = githubFalso({ interruptor: 200, pausa: 200, issues: [issue(30, 0.5)] })
  await vigia({ env: ENV, fetch: gh.f, git: sinTareas, ahora: AHORA, log: () => {}, fetchRamas: false })
  assert.ok(!gh.llamadas.some((l) => l.ruta.includes('/actions/')))
})

test('vigía sin cambio automático: avisa una vez y no toca la etiqueta; sin parte diario no guarda', async () => {
  const gh = githubFalso({ issues: [issue(30, 3)], comentarios: estadoPrevio({ caidas_seguidas: 1 }) })
  const r = await vigia({ env: ENV, fetch: gh.f, git: sinTareas, ahora: AHORA, log: () => {}, fetchRamas: false })
  assert.match(r.salida, /sin cambio automático: aviso/)
  const aviso = gh.llamadas.find((l) => l.metodo === 'POST' && l.ruta.endsWith('/comments'))
  assert.match(aviso.cuerpo.body, new RegExp(`crea la etiqueta \`${ETQ}\``))
  assert.ok(!gh.llamadas.some((l) => l.ruta.endsWith('/labels') || l.metodo === 'DELETE' || l.ruta.includes('/actions/')))
  const sin = githubFalso({ parte: null, issues: [issue(30, 3)] })
  const s = await vigia({ env: ENV, fetch: sin.f, git: sinTareas, ahora: AHORA, log: () => {}, fetchRamas: false })
  assert.match(s.salida, /sin issue de parte diario abierto: no guardo el estado/)
})

test('avisar: comenta en el issue y en el parte diario y anota respaldo_agotado', async () => {
  const gh = githubFalso({ comentarios: estadoPrevio({ motor: 'respaldo' }) })
  const r = await principal(['avisar', '--tipo', 'agotada', '--issue', '41'], { env: ENV, fetch: gh.f, ahora: AHORA })
  assert.deepEqual(r, { codigo: SIGUE, salida: 'AVISADO · agotada' })
  const hechos = gh.llamadas.filter((l) => l.metodo !== 'GET')
  assert.deepEqual(hechos.map((l) => `${l.metodo} ${l.ruta}`), ['POST repos/a/b/issues/41/comments', 'POST repos/a/b/issues/90/comments', 'PATCH repos/a/b/issues/comments/5'])
  assert.match(hechos[0].cuerpo.body, /cambiar el secreto FABRICA_CLAUDE_CREDENCIAL/)
  assert.equal(estadoDeComentarios([{ id: 5, user: { login: 'github-actions[bot]' }, body: hechos[2].cuerpo.body }]).estado.respaldo_agotado, new Date(AHORA).toISOString())
  await assert.rejects(() => principal(['avisar', '--tipo', 'otra'], { env: ENV, fetch: gh.f }), /--tipo/)
  await assert.rejects(() => principal(['avisar', '--tipo', 'agotada', '--issue', 'x'], { env: ENV, fetch: gh.f }), /--issue/)
})

test('pendiente y uso incorrecto', async () => {
  const dir = tmpLimpio('fabrica-motor-')
  const f = join(dir, 'issues.json')
  writeFileSync(f, JSON.stringify([issue(30, 1)]))
  assert.deepEqual(await principal(['pendiente', '--issues', f, '--sin-fetch'], { git: sinTareas }), { codigo: SIGUE, salida: 'TRABAJO · empezar #30' })
  writeFileSync(f, '[]')
  assert.deepEqual(await principal(['pendiente', '--issues', f, '--sin-fetch'], { git: sinTareas }), { codigo: NO_TOCA, salida: 'NADA' })
  await assert.rejects(() => principal(['pendiente']), /--issues/)
  await assert.rejects(() => principal(['otra']), /subcomando desconocido/)
  await assert.rejects(() => principal(['cierre', '--salida', f]), /--codigo/)
})
