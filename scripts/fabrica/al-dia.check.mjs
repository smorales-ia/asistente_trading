// Pruebas de scripts/fabrica/al-dia.mjs y de fabrica-al-dia.yml (F9 · F10 · F14 · DF-066). Runner de Node, sin
// dependencias; corre en test:hooks. Los casos salen de la nota de fallas del 6-nov-2026.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { cambiosDeFabrica, decidir, decidirPR, ETQ_ACTUALIZAR, ETQ_CONFLICTO, MARCA, principal } from './al-dia.mjs'
import { configFactory } from './config.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'
import { revisarWorkflow } from './workflows.check.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const D = configFactory()
const pr = (x = {}) => ({ numero: 305, titulo: 't', borrador: false, rama: 'fabrica/265-x', sha: 'a'.repeat(40), etiquetas: [],
  mergeable: true, estado_mezcla: 'clean', atras: 0, etapa: 'cerrada', ...x })

test('las etiquetas salen de la config', () => {
  assert.equal(ETQ_ACTUALIZAR, D.etiquetas.actualizar_rama)
  assert.equal(ETQ_CONFLICTO, D.etiquetas.conflicto)
})

test('F9 · tarea cerrada 9 commits atrás → actualizar (con gate lanzable); sin gate lanzable → solo avisar', () => {
  const d = decidirPR(pr({ atras: 9 }), { evento: 'push', puedeGate: true })
  assert.equal(d.accion, 'actualizar')
  assert.match(d.comentario, /se mezclaron 9 commits/)
  assert.ok(d.comentario.startsWith(MARCA))
  const sin = decidirPR(pr({ atras: 9 }), { evento: 'push', puedeGate: false })
  assert.equal(sin.accion, 'avisar') // nunca deja un PR sin gate: sin el disparador en main, no toca la rama
  assert.match(sin.comentario, /Todavía no se actualiza sola/)
})

test('F9 · una tarea en curso no se toca (el push le haría rechazar el suyo al director)', () => {
  for (const etapa of ['construccion', 'auditoria', 'pr', 'bloqueada'])
    assert.equal(decidirPR(pr({ atras: 3, etapa }), { evento: 'push', puedeGate: true }).accion, 'nada', etapa)
})

test('F10 · con la etiqueta actualizar-rama: un borrador cerrado o bloqueado se actualiza; en curso, solo comentario', () => {
  const op = { evento: 'etiqueta', etiqueta: ETQ_ACTUALIZAR, puedeGate: true }
  const borrador = decidirPR(pr({ borrador: true, atras: 2, etiquetas: [ETQ_ACTUALIZAR] }), op)
  assert.equal(borrador.accion, 'actualizar')
  assert.deepEqual(borrador.quitar, [ETQ_ACTUALIZAR])
  assert.equal(decidirPR(pr({ atras: 2, etapa: 'bloqueada' }), op).accion, 'actualizar')
  const curso = decidirPR(pr({ atras: 2, etapa: 'gate', etiquetas: [ETQ_ACTUALIZAR] }), op)
  assert.equal(curso.accion, 'avisar')
  assert.match(curso.comentario, /sigue en curso/)
  assert.equal(decidirPR(pr({ atras: 2 }), { ...op, etiqueta: 'riesgo:alto' }).accion, 'nada')
  // ya al día: se quita la etiqueta y se dice
  const aldia = decidirPR(pr({ etiquetas: [ETQ_ACTUALIZAR] }), op)
  assert.equal(aldia.accion, 'nada')
  assert.deepEqual(aldia.quitar, [ETQ_ACTUALIZAR])
  assert.match(aldia.comentario, /Rama al día/)
})

test('F14 · PR con conflicto → etiqueta conflicto-dev y comentario «por eso no corren las pruebas»; resuelto → se quita', () => {
  const d = decidirPR(pr({ mergeable: false, estado_mezcla: 'dirty', atras: 4 }), { evento: 'pr' })
  assert.equal(d.accion, 'conflicto')
  assert.deepEqual(d.poner, [ETQ_CONFLICTO])
  assert.match(d.comentario, /no corren las pruebas automáticas/)
  assert.match(d.comentario, /No es una falla de GitHub/)
  // el conflicto vale para cualquier etapa (avisar no toca la rama)
  assert.equal(decidirPR(pr({ estado_mezcla: 'dirty', mergeable: false, etapa: 'construccion' }), { evento: 'pr' }).accion, 'conflicto')
  // con la etiqueta ya puesta, no se repite
  assert.deepEqual(decidirPR(pr({ estado_mezcla: 'dirty', mergeable: false, etiquetas: [ETQ_CONFLICTO] })).poner, [])
  const resuelto = decidirPR(pr({ etiquetas: [ETQ_CONFLICTO] }), { evento: 'push' })
  assert.deepEqual(resuelto.quitar, [ETQ_CONFLICTO])
  assert.match(resuelto.comentario, /no tiene conflictos/)
})

test('GitHub sin calcular → reintentar; PR sin carpeta de tarea → nada (o aviso si se pidió)', () => {
  assert.equal(decidirPR(pr({ mergeable: null, estado_mezcla: 'unknown' })).accion, 'reintentar')
  assert.equal(decidirPR(pr({ etapa: null, atras: 5 }), { puedeGate: true }).accion, 'nada')
  const pedido = decidirPR(pr({ etapa: null, atras: 5 }), { evento: 'etiqueta', etiqueta: ETQ_ACTUALIZAR, puedeGate: true })
  assert.equal(pedido.accion, 'avisar')
  assert.match(pedido.comentario, /Update branch/)
})

test('CLI: lee --prs, valida opciones', () => {
  const dir = tmpLimpio('fabrica-al-dia-')
  const f = join(dir, 'prs.json')
  writeFileSync(f, JSON.stringify([pr({ atras: 1 }), pr({ numero: 306, estado_mezcla: 'dirty', mergeable: false })]))
  const r = principal(['decidir', '--prs', f, '--puede-gate', 'si'])
  assert.deepEqual(r.map((x) => x.accion), ['actualizar', 'conflicto'])
  assert.throws(() => principal(['decidir', '--prs', f, '--evento', 'otro']), /--evento/)
  assert.throws(() => principal(['decidir']), /uso/)
  assert.throws(() => decidir([{ numero: 'x' }]), /numero/)
})

test('fabrica-al-dia.yml: forma válida, lee la config, usa el script de la base y lanza el gate solo si se puede', () => {
  const t = readFileSync(join(RAIZ, '.github/workflows/fabrica-al-dia.yml'), 'utf8')
  assert.deepEqual(revisarWorkflow(t), [])
  const codigo = t.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n')
  // La rama y los prefijos escritos a mano en el workflow se comparan con el origen en config.check.mjs
  // («igual al origen · workflows»): fuera del origen no aplican (FA-187 · tanda #894).
  for (const k of ['repo.rama_integracion', 'repo.prefijos_tarea', 'etiquetas.actualizar_rama', 'etiquetas.conflicto'])
    assert.ok(codigo.includes(`cfg ${k}`), `lee ${k}`)
  assert.match(codigo, /pull_request_target:/)
  assert.match(codigo, /ref: \$\{\{ github\.event\.pull_request\.base\.sha \|\| github\.sha \}\}/) // nunca el código del PR
  assert.match(codigo, /node scripts\/fabrica\/al-dia\.mjs decidir/)
  assert.match(codigo, /update-branch" -f expected_head_sha="\$sha"/)
  assert.match(codigo, /actions\/workflows\/gate\.yml\/dispatches/)
  assert.match(codigo, /--puede-gate "\$\{PUEDE_GATE:-no\}"/)
  assert.doesNotMatch(codigo, /\$\{\{ github\.event\.(label|pull_request)\.[^}]*\}\}[^\n]*\n?[^\n]*run:/) // datos del evento solo por env
  assert.doesNotMatch(codigo, /gh pr merge|pulls\/\$n\/merge/) // nunca mergea
  const gate = readFileSync(join(RAIZ, '.github/workflows/gate.yml'), 'utf8')
  assert.match(gate, /^ {2}workflow_dispatch:/m)
})

// ── F11 · DF-067 (7-nov-2026) ───────────────────────────────────────────────────────────────────
test('F11 · cambiosDeFabrica: solo .claude/, .github/, scripts/fabrica/ y factory.config.json', () => {
  assert.deepEqual(cambiosDeFabrica(['.claude/hooks/sin-humano.check.mjs', 'app/page.tsx', './.github/gitleaks.toml', 'scripts/fabrica/frenos.mjs',
    'factory.config.json', 'scripts/adaptadores/x.mjs', 'docs/factory.config.json', '', '.claude/hooks/sin-humano.check.mjs']),
  ['.claude/hooks/sin-humano.check.mjs', '.github/gitleaks.toml', 'scripts/fabrica/frenos.mjs', 'factory.config.json'])
  assert.deepEqual(cambiosDeFabrica(null), [])
})

test('F11 · entró a dev un arreglo de la fábrica: el PR de una tarea bloqueada también se pone al día y repite el gate', () => {
  // #263 se bloqueó por sin-humano.check.mjs con el arreglo ya en dev; #305 seguía rojo por gitleaks tras #311
  const fabrica = cambiosDeFabrica(['.github/gitleaks.toml'])
  const d = decidirPR(pr({ atras: 3, etapa: 'bloqueada', borrador: true }), { evento: 'push', puedeGate: true, fabrica })
  assert.equal(d.accion, 'actualizar')
  assert.match(d.comentario, /está \*\*bloqueada\*\*/)
  assert.match(d.comentario, /`\.github\/gitleaks\.toml`/)
  assert.match(d.comentario, /no cierres este PR/)
  assert.match(d.comentario, /estado\.mjs desbloquear/)
  // un cambio que no es de la fábrica no toca a las bloqueadas (ni nunca a una tarea en curso)
  assert.equal(decidirPR(pr({ atras: 3, etapa: 'bloqueada' }), { evento: 'push', puedeGate: true, fabrica: [] }).accion, 'nada')
  for (const etapa of ['construccion', 'gate', 'pr'])
    assert.equal(decidirPR(pr({ atras: 3, etapa }), { evento: 'push', puedeGate: true, fabrica }).accion, 'nada', etapa)
  // solo en el push a dev: un evento del propio PR no la toca
  assert.equal(decidirPR(pr({ atras: 3, etapa: 'bloqueada' }), { evento: 'pr', puedeGate: true, fabrica }).accion, 'nada')
  // sin gate lanzable, solo avisa (nunca deja un PR sin gate); la cerrada sigue igual que antes
  assert.equal(decidirPR(pr({ atras: 3, etapa: 'bloqueada' }), { evento: 'push', puedeGate: false, fabrica }).accion, 'avisar')
  assert.doesNotMatch(decidirPR(pr({ atras: 3 }), { evento: 'push', puedeGate: true, fabrica }).comentario, /bloqueada/)
})

test('F11 · CLI: --cambios lee un archivo por línea; si no existe, como si el push no trajera nada de la fábrica', () => {
  const dir = tmpLimpio('fabrica-al-dia-f11-')
  const f = join(dir, 'prs.json')
  const c = join(dir, 'cambios.txt')
  writeFileSync(f, JSON.stringify([pr({ atras: 2, etapa: 'bloqueada' })]))
  writeFileSync(c, 'app/x.tsx\n.claude/hooks/sin-humano.check.mjs\n')
  assert.equal(principal(['decidir', '--prs', f, '--puede-gate', 'si', '--cambios', c])[0].accion, 'actualizar')
  assert.equal(principal(['decidir', '--prs', f, '--puede-gate', 'si', '--cambios', join(dir, 'no-existe.txt')])[0].accion, 'nada')
})

test('F11 · fabrica-al-dia.yml: en el push a dev pasa los archivos del push al script (--cambios)', () => {
  const t = readFileSync(join(RAIZ, '.github/workflows/fabrica-al-dia.yml'), 'utf8')
  const codigo = t.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n')
  assert.match(codigo, /ANTES: \$\{\{ github\.event\.before \}\}/)
  assert.match(codigo, /compare\/\$ANTES\.\.\.\$DESPUES/)
  assert.match(codigo, /--cambios "\$RUNNER_TEMP\/cambios\.txt"/)
})

test('DF-109 · con el lease de la tarea vivo (una sesión todavía late), su rama no se toca', () => {
  const vivo = decidirPR(pr({ lease_vivo: true, atras: 3 }), { evento: 'push', puedeGate: true })
  assert.equal(vivo.accion, 'nada')
  assert.match(vivo.motivo, /lease vivo/)
  const pedido = decidirPR(pr({ lease_vivo: true, atras: 3, etiquetas: [ETQ_ACTUALIZAR] }), { evento: 'etiqueta', etiqueta: ETQ_ACTUALIZAR, puedeGate: true })
  assert.equal(pedido.accion, 'avisar')
  assert.equal(decidirPR(pr({ lease_vivo: false, atras: 3 }), { evento: 'push', puedeGate: true }).accion, 'actualizar')
})
