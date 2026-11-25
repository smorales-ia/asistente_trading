// Pruebas de scripts/fabrica/alcance.mjs con el runner de Node (sin dependencias). Corre en test:hooks.
// Cada prueba usa una carpeta temporal y un git simulado: nunca toca .fabrica/ del repo.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import {
  alcanceDeTarea, buscarSecretos, clasificar, esPantalla, fueraDeSpec, leerTabla, lineasAgregadas,
  modoGate, PASOS_COMPLETOS, PASOS_LIVIANOS, principal, raizDesde, verificar,
} from './alcance.mjs'
import { POR_DEFECTO } from './config.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const spec = (filas) => `# Spec\n\n## 3. Alcance\n- x\n\n## 4. Archivos a tocar\n| Ruta | Acción | Qué |\n|---|---|---|\n${filas.map((f) => `| ${f} | modificar | |`).join('\n')}\n\n## 5. Criterios\n- **C1** · x\n`
function tarea(archivos = {}) {
  const raiz = tmpLimpio('fabrica-alcance-')
  const dir = join(raiz, '.fabrica', 'tareas', '7')
  mkdirSync(dir, { recursive: true })
  for (const [n, t] of Object.entries(archivos)) writeFileSync(join(dir, n), t)
  return raiz
}
/** git simulado: responde según el primer argumento («diff» con o sin -U0, «status»). */
const gitFalso = ({ nombres = [], diff = '', status = '' } = {}) => (args) => {
  if (args[0] === 'status') return status
  if (args[0] === 'diff' && args.includes('--name-only')) return nombres.join('\n')
  if (args[0] === 'diff') return diff
  throw new Error(`git ${args.join(' ')} no simulado`)
}

test('leerTabla: rutas con y sin backticks; filas con «…» o vacías quedan como dudosas', () => {
  const t = leerTabla(spec(['`docs/brain/a.md`', 'lib/x.ts, lib/y.ts', 'components/…', '']), /^##\s*4\b.*archivos/i)
  assert.deepEqual(t.rutas.sort(), ['docs/brain/a.md', 'lib/x.ts', 'lib/y.ts'])
  assert.equal(t.dudosas.length, 2)
  assert.deepEqual(leerTabla('# nada', /^##\s*4/i), { rutas: [], dudosas: [] })
})

test('leerTabla: entre backticks una ruta con espacios es exacta; sin backticks sigue dudosa (tarea #262)', () => {
  const blueprint = 'docs/_artefactos/make/SC01 - Crear solicitud.blueprint.json'
  const t = leerTabla(spec([`\`${blueprint}\``, 'docs/_artefactos/make/SC05 - Aviso.blueprint.json']), /^##\s*4\b.*archivos/i)
  assert.deepEqual(t.rutas, [blueprint])
  assert.deepEqual(t.dudosas, ['docs/_artefactos/make/SC05 - Aviso.blueprint.json'])
  // CE1 ya no la marca «fuera de la tabla» cuando el diff la trae
  assert.deepEqual(fueraDeSpec([blueprint, '.fabrica/tareas/262/estado.json'], t.rutas, '262'), [])
})

test('esPantalla: componentes, páginas, tsx, css y ganchos; no app/api ni lib pura', () => {
  for (const r of ['components/x/a.ts', 'app/(ejecutiva)/page.tsx', 'app/globals.css', 'lib/use-catalogos.ts', 'public/logo.svg', 'lib/a.tsx'])
    assert.ok(esPantalla(r), r)
  for (const r of ['app/api/solicitudes/route.ts', 'lib/avisar-error.ts', 'docs/a.md', 'scripts/fabrica/x.mjs'])
    assert.ok(!esPantalla(r), r)
})

test('C4 · rutas.pantallas por defecto da las mismas pantallas de hoy', () => {
  const lista = POR_DEFECTO.rutas.pantallas
  assert.ok(Array.isArray(lista) && lista.length > 0, 'rutas.pantallas debe ser una lista no vacía')
  assert.ok(lista.every((p) => typeof p === 'string' && p.length > 0), 'cada patrón es un texto')
  const pantalla = ['components/x/a.ts', 'app/(ejecutiva)/page.tsx', 'app/globals.css', 'app/layout.ts', 'lib/use-catalogos.ts',
    'lib/x/use-forma.mjs', 'public/logo.svg', 'lib/a.tsx', 'hooks/b.mjs', 'scripts/a.jsx', 'app/api/x/vista.tsx']
  const noPantalla = ['app/api/solicitudes/route.ts', 'lib/avisar-error.ts', 'docs/a.md', 'scripts/fabrica/x.mjs',
    'lib/user-datos.ts', 'lib/use-datos.json']
  for (const r of pantalla) assert.equal(esPantalla(r), true, `${r} es pantalla`)
  for (const r of noPantalla) assert.equal(esPantalla(r), false, `${r} no es pantalla`)
})

test('C5 · otra lista de pantallas cambia qué es pantalla', () => {
  const patrones = ['src/ui/**']
  assert.equal(esPantalla('src/ui/boton.ts', patrones), true)
  assert.equal(esPantalla('components/a.tsx', patrones), false)
  assert.equal(esPantalla('app/page.tsx', patrones), false)
})

test('clasificar: solo .md → sin-codigo, gate liviano, Sonnet, sin UI ni UX', () => {
  const a = clasificar(['docs/brain/rutinas-fabrica.md', '.fabrica/tareas/7/01-spec.md'])
  assert.equal(a.carril, 'sin-codigo')
  assert.deepEqual(a.revisores, ['seguridad', 'codigo'])
  assert.equal(a.omitir_pruebas, true)
  assert.deepEqual(a.pasos, PASOS_LIVIANOS)
  assert.equal(a.modelo, 'sonnet')
  assert.deepEqual(a.archivos, ['docs/brain/rutinas-fabrica.md'])
})

test('clasificar: código sin pantalla → sin-ui; app/api conserva UX; pantalla → completo', () => {
  const lib = clasificar(['lib/avisar-error.ts', 'lib/avisar-error.test.ts'])
  assert.equal(lib.carril, 'sin-ui')
  assert.deepEqual(lib.revisores, ['seguridad', 'codigo'])
  assert.equal(lib.omitir_pruebas, false)
  assert.deepEqual(lib.pasos, PASOS_COMPLETOS)
  const api = clasificar(['app/api/solicitudes/route.ts'])
  assert.equal(api.carril, 'sin-ui')
  assert.deepEqual(api.revisores, ['seguridad', 'codigo', 'ux'])
  const ui = clasificar(['components/pantalla-error.tsx', 'docs/a.md'])
  assert.equal(ui.carril, 'completo')
  assert.deepEqual(ui.revisores, ['seguridad', 'codigo', 'ux', 'ui'])
})

test('clasificar: sin archivos o con filas dudosas → completo (ante la duda, todo)', () => {
  assert.equal(clasificar([]).carril, 'completo')
  const d = clasificar(['docs/a.md'], { dudosas: ['components/…'] })
  assert.equal(d.carril, 'completo')
  assert.equal(d.omitir_pruebas, false)
  assert.deepEqual(d.revisores, ['seguridad', 'codigo', 'ux', 'ui'])
})

test('alcanceDeTarea: la spec + lo que la rama ya cambió (si se sale de la spec, se ensancha)', () => {
  const raiz = tarea({ '01-spec.md': spec(['`docs/brain/a.md`']) })
  assert.equal(alcanceDeTarea(raiz, '7').carril, 'sin-codigo')
  const git = gitFalso({ nombres: ['docs/brain/a.md', 'components/b.tsx', '.fabrica/tareas/7/03-construccion.md'] })
  const a = alcanceDeTarea(raiz, '7', { git })
  assert.equal(a.carril, 'completo')
  assert.deepEqual(a.archivos, ['components/b.tsx', 'docs/brain/a.md'])
  const sinCommitear = alcanceDeTarea(raiz, '7', { git: gitFalso({ status: ' M lib/x.ts\n' }) })
  assert.equal(sinCommitear.carril, 'sin-ui')
})

test('alcanceDeTarea --desde recepcion lee «Archivos probables»; sin el archivo → completo', () => {
  const raiz = tarea({ '00-recepcion.md': '# Recepción\n\n## Archivos probables\n| Ruta | Existe | Por qué |\n|---|---|---|\n| docs/brain/x.md | existe | |\n' })
  assert.equal(alcanceDeTarea(raiz, '7', { desde: 'recepcion' }).carril, 'sin-codigo')
  assert.equal(alcanceDeTarea(raiz, '7').carril, 'completo') // falta 01-spec.md
})

test('fueraDeSpec: rutas exactas, globs y carpetas; la carpeta de la tarea siempre vale', () => {
  const fuera = fueraDeSpec(['docs/a.md', 'lib/x/y.ts', 'lib/z.ts', '.fabrica/tareas/7/04-gate.json', '.fabrica/tareas/8/x.md'],
    ['docs/a.md', 'lib/x/*.ts'], '7')
  assert.deepEqual(fuera, ['lib/z.ts', '.fabrica/tareas/8/x.md'])
  assert.deepEqual(fueraDeSpec(['docs/sub/b.md'], ['docs/sub/'], '7'), [])
})

test('buscarSecretos: encuentra los patrones del proyecto solo en líneas agregadas', () => {
  const clerk = 'sk_' + 'live_' + 'Ab1'.repeat(8)
  const make = 'https://hook.us1.' + 'make.com/' + 'abc123def456ghi789jkl0'
  const diff = ['+++ b/lib/x.ts', `+const k = '${clerk}'`, `-const viejo = '${make}'`, '+++ b/docs/a.md', `+ver ${make}`].join('\n')
  const agregadas = lineasAgregadas(diff)
  assert.equal(agregadas.length, 2)
  assert.deepEqual(buscarSecretos(agregadas).map((h) => h.archivo), ['lib/x.ts', 'docs/a.md'])
  assert.deepEqual(buscarSecretos([{ archivo: 'a', texto: 'sk_live_corto' }]), [])
})

test('verificar: CE1 y CE2 en verde, y falla con un archivo fuera de la spec o un secreto', () => {
  const raiz = tarea({ '01-spec.md': spec(['`docs/brain/a.md`']) })
  const ok = verificar(raiz, '7', { git: gitFalso({ nombres: ['docs/brain/a.md', '.fabrica/tareas/7/01-spec.md'], diff: '+++ b/docs/brain/a.md\n+hola\n' }) })
  assert.equal(ok.ok, true)
  assert.equal(ok.carril, 'sin-codigo')
  const fuera = verificar(raiz, '7', { git: gitFalso({ nombres: ['docs/brain/a.md', 'lib/x.ts'], diff: '' }) })
  assert.equal(fuera.ok, false)
  assert.match(fuera.criterios.find((c) => c.id === 'CE1').detalle, /lib\/x\.ts/)
  const pat = 'pat' + 'A1b2C3d4E5f6G7' + '.' + 'a1'.repeat(32)
  const secreto = verificar(raiz, '7', { git: gitFalso({ nombres: ['docs/brain/a.md'], diff: `+++ b/docs/brain/a.md\n+${pat}\n` }) })
  assert.equal(secreto.ok, false)
  assert.match(secreto.criterios.find((c) => c.id === 'CE2').detalle, /Airtable/)
})

test('verificar: sin git o sin spec falla cerrado; CE3 usa el resultado de brain:check', () => {
  const raiz = tarea({ '01-spec.md': spec(['`docs/a.md`']) })
  assert.equal(verificar(raiz, '7').ok, false)
  const conBrain = verificar(raiz, '7', { git: gitFalso({ nombres: ['docs/a.md'] }), brain: () => ({ ok: false, detalle: 'brain:check con errores' }) })
  assert.equal(conBrain.ok, false)
  assert.equal(conBrain.criterios.find((c) => c.id === 'CE3').ok, false)
  assert.equal(verificar(tarea(), '7', { git: gitFalso() }).ok, false)
})

test('verificar en una tanda (DF-047): CE1 usa la unión de las §4 de todas las specs, no solo la del último bloque', () => {
  // Así quedó el ensayo T8 (#189) en la integración: 01-spec.md es la del bloque INT-1 y el diff es el de toda la rama.
  const estado = JSON.stringify({ id: '7', rama: 'fabrica/7-x', etapa: 'auditoria', tanda: { fase: 'integracion', rfs: ['RN-51', 'RF-53', 'INT-1'], bloques: [] } })
  const archivos = {
    'estado.json': estado,
    '01-spec-RN-51.md': spec(['`components/console/document-checklist.tsx`', '`lib/tipos-documento.ts`']),
    '01-spec-RF-53.md': spec(['`lib/solicitudes.ts`']),
    '01-spec-INT-1.md': spec(['`lib/integracion.test.ts`']),
    '01-spec.md': spec(['`lib/integracion.test.ts`']),
  }
  const nombres = ['components/console/document-checklist.tsx', 'lib/tipos-documento.ts', 'lib/solicitudes.ts', 'lib/integracion.test.ts', '.fabrica/tareas/7/tanda.md']
  const ok = verificar(tarea(archivos), '7', { git: gitFalso({ nombres }) })
  assert.equal(ok.criterios.find((c) => c.id === 'CE1').ok, true, ok.criterios[0].detalle)
  // un archivo que ninguna spec de la tanda nombra sigue fallando
  const mal = verificar(tarea(archivos), '7', { git: gitFalso({ nombres: [...nombres, 'lib/otro.ts'] }) })
  const ce1 = mal.criterios.find((c) => c.id === 'CE1')
  assert.equal(ce1.ok, false)
  assert.match(ce1.detalle, /de las 4 specs de la tanda\): lib\/otro\.ts$/)
  // una tarea suelta (sin «tanda» en estado.json) sigue leyendo solo 01-spec.md
  assert.equal(verificar(tarea({ ...archivos, 'estado.json': '{"id":"7"}' }), '7', { git: gitFalso({ nombres }) }).criterios[0].ok, false)
})

test('principal: códigos de salida y errores de uso', () => {
  const raiz = tarea({ '01-spec.md': spec(['`docs/a.md`']) })
  const log = console.log; const err = console.error
  console.log = () => {}; console.error = () => {}
  try {
    assert.equal(principal(['ver', '7', '--raiz', raiz], { git: gitFalso() }), 0)
    assert.equal(principal(['verificar', '7', '--raiz', raiz, '--sin-brain'], { git: gitFalso({ nombres: ['docs/a.md'] }) }), 0)
    assert.equal(principal(['verificar', '7', '--raiz', raiz, '--sin-brain'], { git: gitFalso({ nombres: ['lib/a.ts'] }) }), 1)
    assert.equal(principal(['ver', '99', '--raiz', raiz], { git: gitFalso() }), 1)
    assert.equal(principal(['otra', '7']), 2)
    assert.equal(principal(['ver', '7', '--desde', 'x', '--raiz', raiz]), 2)
  } finally { console.log = log; console.error = err }
})

test('#353 · sin --raiz encuentra la tarea aunque se corra desde .fabrica/tareas/<id>/ u otra subcarpeta', () => {
  const raiz = tarea({ '01-spec.md': spec(['`docs/a.md`']) })
  writeFileSync(join(raiz, 'factory.config.json'), '{}')
  const dentro = join(raiz, '.fabrica', 'tareas', '7')
  assert.equal(raizDesde(dentro), raiz)
  assert.equal(raizDesde(raiz), raiz)
  const sinConfig = tmpLimpio('fabrica-alcance-sin-config-')
  assert.equal(raizDesde(sinConfig), sinConfig) // sin factory.config.json hacia arriba: la carpeta actual, como antes
  const log = console.log; const err = console.error
  console.log = () => {}; console.error = () => {}
  try {
    assert.equal(principal(['ver', '7'], { git: gitFalso(), cwd: dentro }), 0)
    assert.equal(principal(['ver', '7'], { git: gitFalso(), cwd: join(raiz, '.fabrica') }), 0)
    assert.equal(principal(['ver', '99'], { git: gitFalso(), cwd: dentro }), 1)
  } finally { console.log = log; console.error = err }
})

test('DF-071 · modoGate: solo .md → liviano; cualquier otro archivo, vacío o ilegible → completo', () => {
  assert.equal(modoGate('docs/brain/n8n.md\ndocs/brain/decisiones/README.md\n'), 'liviano')
  assert.equal(modoGate('docs\\brain\\n8n.md\r\n'), 'liviano')
  assert.equal(modoGate('docs/brain/n8n.md\ninfra/n8n/pruebas/Dockerfile'), 'completo')
  assert.equal(modoGate('docs/a.md\napp/api/x/route.ts'), 'completo')
  assert.equal(modoGate('package.json'), 'completo')
  assert.equal(modoGate('.github/workflows/gate.yml'), 'completo')
  assert.equal(modoGate('.fabrica/tareas/7/01-spec.md'), 'completo') // solo informes de la tarea: no hay qué clasificar
  assert.equal(modoGate(''), 'completo')
  assert.equal(modoGate(null), 'completo')
})

test('DF-071 · principal gate: imprime el modo y valida el uso', () => {
  const raiz = tmpLimpio('fabrica-alcance-gate-')
  const lista = join(raiz, 'archivos.txt')
  writeFileSync(lista, 'docs/brain/n8n.md\n')
  const salida = []
  const { log, error: err } = console
  console.log = (t) => salida.push(String(t))
  console.error = () => {}
  try {
    assert.equal(principal(['gate', '--archivos', lista]), 0)
    assert.equal(principal(['gate', '--archivos', join(raiz, 'no-existe.txt')]), 0)
    assert.equal(principal(['gate']), 2)
    assert.equal(principal(['gate', '--archivos']), 2)
  } finally { console.log = log; console.error = err }
  assert.deepEqual(salida, ['liviano', 'completo'])
})
