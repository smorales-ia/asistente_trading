// Pruebas de la ceguera del auditor (.claude/hooks/ceguera.mjs). Runner de Node, sin dependencias:
//   node --test .claude/hooks/ceguera.check.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { clasificar, criteriosCiegos, debeActuar, evaluar } from './ceguera.mjs'

const raiz = mkdtempSync(join(tmpdir(), 'ceguera-'))
for (const f of ['.fabrica/tareas/12/01-spec.md', '.fabrica/tareas/12/02-pruebas.md', '.fabrica/tareas/12/contexto.md',
  '.fabrica/tareas/12/estado.json', '.fabrica/tareas/12/aprendizajes/01-redactor-spec.json',
  '.fabrica/tareas/12/aprendizajes/08-auditor-ciego.json', '.fabrica/README.md',
  'app/page.tsx', 'lib/x.ts', 'docs/a.md']) {
  mkdirSync(dirname(join(raiz, f)), { recursive: true })
  writeFileSync(join(raiz, f), 'x')
}
// El resultado del CI que el director deja fuera del repo (scratchpad) en el modo «desde el PC de Sergio».
const scratch = mkdtempSync(join(tmpdir(), 'scratchpad-'))
const CI = join(scratch, 'ci-gate-12.md')
writeFileSync(CI, 'x')
after(() => { rmSync(raiz, { recursive: true, force: true }); rmSync(scratch, { recursive: true, force: true }) })

const T = join(raiz, '.fabrica', 'tareas', '12')
const ev = (tool_name, tool_input, cwd = raiz) => evaluar({ tool_name, tool_input, cwd }, { raiz, cwd })
const bloquea = (...a) => assert.ok(ev(...a), `debió bloquear: ${JSON.stringify(a[1])}`)
const deja = (...a) => assert.equal(ev(...a), null, `debió dejar pasar: ${JSON.stringify(a[1])}`)
const bash = (command, cwd) => ['Bash', { command }, cwd]

test('solo actúa con --siempre o dentro del subagente auditor-ciego', () => {
  assert.equal(debeActuar({ tool_name: 'Read' }, []), false)
  assert.equal(debeActuar({ agent_type: 'constructor' }, []), false)
  assert.equal(debeActuar({ agent_type: 'auditor-ciego' }, []), true)
  assert.equal(debeActuar({ agent_type: 'mi-plugin:auditor-ciego' }, []), true)
  assert.equal(debeActuar({}, ['--siempre']), true)
})

test('clasificar: lo visible y lo ciego dentro de .fabrica', () => {
  for (const r of ['.fabrica/tareas/12/contexto.md', '.fabrica/tareas/12/02-pruebas.md', '.fabrica/tareas/12/07-riesgo.json',
    '.fabrica/tareas/12/05-rev-ui.json', '.fabrica/tareas/12/aprendizajes/01-x.json',
    '.fabrica/tareas/12/aprendizajes/07-revisor-riesgo.json', '.fabrica/tareas/12/aprendizajes/08-*',
    '.fabrica/tareas/12/aprendizajes/*', '.fabrica/tareas/12/aprendizajes/sub/08-x.json',
    '.fabrica/aprendizajes/registro.json', '.fabrica/aprendizajes/08-x.json', '.fabrica/tareas/*/02-pruebas.md', '.fabrica/tareas/12/*', '.fabrica/tareas/12/0*',
    '.fabrica/*/12/02-pruebas.md', 'C:\\repo\\.fabrica\\tareas\\12\\03-construccion.md', 'HEAD:.fabrica/tareas/12/04-gate.json',
    '/home/u/repo/.fabrica/tareas/x/bibliotecario.pendiente', '.fabrica/tareas/12/00-recepcion.md',
    '.fabrica/tareas/12/estado.json'])
    assert.equal(clasificar(r), 'ciega', r)
  for (const r of ['.fabrica/tareas/12/01-spec.md', '.fabrica/tareas/12/08-auditoria.md',
    '.fabrica/tareas/12/aprendizajes/08-auditor-ciego.json', 'C:\\repo\\.fabrica\\tareas\\12\\aprendizajes\\08-auditor-ciego.json',
    '.fabrica/README.md', '.fabrica/aprendizajes.schema.json', 'lib/x.ts', '.fabricante/x',
    'C:\\Users\\Sergio\\AppData\\Local\\Temp\\claude\\x\\scratchpad\\ci-gate-27.md'])
    assert.equal(clasificar(r), null, r)
  for (const r of ['.fabrica', '.fabrica/', '.fabrica/tareas', '.fabrica/tareas/12', '.fabrica/tareas/*',
    '.fabrica/tareas/12/aprendizajes', '.fabrica/tareas/12/aprendizajes/'])
    assert.equal(clasificar(r), 'carpeta', r)
})

test('su propia captura (aprendizajes/08-*): la lee y la escribe; las de los demás no', () => {
  const propia = join(T, 'aprendizajes', '08-auditor-ciego.json')
  deja('Read', { file_path: propia })
  deja(...bash('cat .fabrica/tareas/12/aprendizajes/08-auditor-ciego.json'))
  deja(...bash(`Get-Content "${propia}"`))
  deja(...bash('Set-Content -Encoding utf8 .fabrica/tareas/12/aprendizajes/08-auditor-ciego.json "{}"'))
  deja(...bash('mkdir -p .fabrica/tareas/12/aprendizajes'))
  deja(...bash('ls .fabrica/tareas/12/aprendizajes'))
  deja('Grep', { pattern: 'x', path: join(T, 'aprendizajes'), output_mode: 'content', glob: '08-*' })
  bloquea('Read', { file_path: join(T, 'aprendizajes', '01-redactor-spec.json') })
  bloquea(...bash('cat .fabrica/tareas/12/aprendizajes/*'))
  bloquea(...bash('cat .fabrica/tareas/12/aprendizajes/08-auditor-ciego.json .fabrica/tareas/12/aprendizajes/01-redactor-spec.json'))
  bloquea(...bash('tar -cf x.tar .fabrica/tareas/12/aprendizajes'))
  bloquea(...bash('Copy-Item -Recurse .fabrica/tareas/12/aprendizajes C:/tmp/x'))
  bloquea('Grep', { pattern: 'x', path: join(T, 'aprendizajes'), output_mode: 'content' })
})

test('el resultado del CI fuera del repo (scratchpad) se puede leer', () => {
  deja('Read', { file_path: CI })
  deja(...bash(`Get-Content "${CI}"`))
  deja(...bash(`cat ${CI}`))
  deja('Grep', { pattern: 'gate', path: CI, output_mode: 'content' })
})

test('Read: bloquea contexto, 02–07 y aprendizajes; deja la spec, 08 y el código', () => {
  bloquea('Read', { file_path: join(T, 'contexto.md') })
  bloquea('Read', { file_path: join(T, '02-pruebas.md') })
  bloquea('Read', { file_path: join(T, 'aprendizajes', '01-redactor-spec.json') })
  bloquea('Read', { file_path: join(raiz, '.fabrica', 'aprendizajes', 'registro.json') })
  deja('Read', { file_path: join(T, '01-spec.md') })
  bloquea('Read', { file_path: join(T, 'estado.json') })
  deja('Read', { file_path: join(raiz, 'lib', 'x.ts') })
})

test('Grep: con contenido sobre la raíz o .fabrica bloquea; acotado o solo nombres deja', () => {
  bloquea('Grep', { pattern: 'x', output_mode: 'content' })
  bloquea('Grep', { pattern: 'x', path: raiz, output_mode: 'count' })
  bloquea('Grep', { pattern: 'x', path: join(raiz, '.fabrica'), output_mode: 'content' })
  bloquea('Grep', { pattern: 'x', path: T, output_mode: 'content', glob: '01-*' })
  bloquea('Grep', { pattern: 'x', path: join(T, '02-pruebas.md') })
  bloquea('Grep', { pattern: 'x', output_mode: 'content', glob: '*.md' })
  bloquea('Grep', { pattern: 'x', output_mode: 'content', type: 'json' })
  deja('Grep', { pattern: 'x' }) // files_with_matches: solo nombres
  deja('Grep', { pattern: 'x', path: join(raiz, 'app'), output_mode: 'content' })
  deja('Grep', { pattern: 'x', output_mode: 'content', glob: '*.{ts,tsx}' })
  deja('Grep', { pattern: 'x', output_mode: 'content', type: 'ts' })
  deja('Grep', { pattern: 'x', output_mode: 'content', glob: '!.fabrica/**' })
  deja('Grep', { pattern: 'x', path: join(T, '01-spec.md'), output_mode: 'content' })
})

test('Bash: leer archivos ciegos, por ruta o comodín, bloquea', () => {
  bloquea(...bash('cat .fabrica/tareas/12/contexto.md'))
  bloquea(...bash('type .fabrica\\tareas\\12\\03-construccion.md'))
  bloquea(...bash('Get-Content ".fabrica/tareas/12/02-pruebas.md"'))
  bloquea(...bash('cat .fabrica/tareas/*/0*'))
  bloquea(...bash('cat .fabrica/tareas/12/*'))
  bloquea(...bash('head -n 5 .fabrica/aprendizajes/registro.json'))
  bloquea(...bash('cat .fabrica/tareas/12/aprendizajes/01-redactor-spec.json'))
  bloquea(...bash('cat contexto.md', T)) // desde dentro de la carpeta de la tarea
  bloquea(...bash('tar -cf x.tar .fabrica/tareas/12'))
  deja(...bash('cat .fabrica/tareas/12/01-spec.md'))
  deja(...bash('ls .fabrica/tareas/12'))
  deja(...bash('pnpm test'))
})

test('Bash: git con parche debe excluir .fabrica', () => {
  bloquea(...bash('git diff origin/dev...HEAD'))
  bloquea(...bash('git diff origin/dev...HEAD -- .'))
  bloquea(...bash('git diff origin/dev...HEAD -- .fabrica/tareas/12'))
  bloquea(...bash('git show HEAD'))
  bloquea(...bash('git show HEAD:.fabrica/tareas/12/02-pruebas.md'))
  bloquea(...bash('git log -p -3'))
  bloquea(...bash("git diff origin/dev...HEAD -- . ':!.fabrica/tareas/12/01-spec.md'")) // excluir un solo archivo no basta
  bloquea(...bash('git grep -n foo'))
  bloquea(...bash('git archive HEAD'))
  deja(...bash("git diff origin/dev...HEAD -- . ':(exclude).fabrica'"))
  deja(...bash("git diff origin/dev...HEAD -- . ':!.fabrica'"))
  deja(...bash('git diff origin/dev...HEAD -- app lib'))
  deja(...bash('git diff --stat origin/dev...HEAD'))
  deja(...bash('git diff --name-only origin/dev...HEAD'))
  deja(...bash('git log --oneline -5'))
  deja(...bash('git show HEAD:lib/x.ts'))
  deja(...bash('git show --stat HEAD'))
  deja(...bash('git grep -l foo'))
  deja(...bash('git status'))
})

test('Bash: búsquedas recursivas deben acotarse o excluir .fabrica', () => {
  bloquea(...bash('grep -rn foo .'))
  bloquea(...bash('grep -r foo'))
  bloquea(...bash('rg foo'))
  bloquea(...bash('rg app')) // «app» es el patrón, no la carpeta
  bloquea(...bash('rg foo .fabrica/tareas/12'))
  bloquea(...bash('find . -type f -exec cat {} +'))
  bloquea(...bash('Get-ChildItem -Recurse | Select-String foo'))
  bloquea(...bash('findstr /s /i foo *.md'))
  deja(...bash('grep -rn foo app lib'))
  deja(...bash('rg "use client" components app'))
  deja(...bash("rg foo -g '!.fabrica'"))
  deja(...bash('grep -rn --exclude-dir=.fabrica foo .'))
  deja(...bash('grep foo lib/x.ts'))
  deja(...bash('Get-ChildItem -Recurse app | Select-String foo'))
})

test('#408 · criteriosCiegos: avisa los criterios que el auditor no podría correr, y solo esos', () => {
  const spec = (criterio) => [
    '## 5. Criterios de aceptación',
    '**Estándar** (toda tarea): CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/<N>/` · CE2 …',
    '',
    '**Del cambio**:',
    criterio,
    '- **C9** · Dado x · Cuando y · Entonces z',
    '  · **Verifica:** `lib/x.test.ts` › «C9 · caso»',
    '',
    '## 6. Riesgos',
    '- Toca `.fabrica/tareas/7/03-construccion.md` (fuera de los criterios: no cuenta).',
  ].join('\n')
  // Raíz propia: los casos de abajo cuentan con estas carpetas y archivos de código (en el repo de la app existen; en
  // una copia de la fábrica sin app, no). FA-187 · tanda #894: la prueba no depende del proyecto donde corre.
  const raiz = mkdtempSync(join(tmpdir(), 'ceguera-408-'))
  for (const d of ['lib', 'components', 'app', 'docs/brain']) mkdirSync(join(raiz, d), { recursive: true })
  writeFileSync(join(raiz, 'app', 'layout.tsx'), 'export default function L() { return null }\n')
  writeFileSync(join(raiz, 'docs', 'brain', 'make.md'), '# make\n')
  const avisa = (c) => criteriosCiegos(spec(c), raiz)
  // git diff de todo el repo sin la exclusión al final → avisa; acotado a una ruta de código o con la exclusión → no
  // (las mismas reglas que la ceguera aplica al auditor).
  assert.match(avisa('- **C1** · Dado …\n  · **Verifica:** `git diff origin/dev...HEAD` no trae nada más').join(), /C1: «git diff.*exclude/)
  assert.deepEqual(avisa("- **C1** · Dado …\n  · **Verifica:** `git diff origin/dev...HEAD -- 'lib/x.ts'`"), [])
  assert.deepEqual(avisa("- **C1** · Dado …\n  · **Verifica:** `git diff origin/dev...HEAD -- . ':(exclude).fabrica'`"), [])
  // Rutas de la tarea: las ciegas y la carpeta avisan; 01-* y 08-* no.
  assert.match(avisa('- **C1** · Entonces `.fabrica/tareas/7/03-construccion.md` dice LISTA').join(), /C1: nombra «\.fabrica\/tareas\/7\/03-construccion\.md»/)
  assert.match(avisa('- **C1** · Entonces `ls .fabrica/tareas/7/` muestra dos archivos').join(), /C1: nombra la carpeta/)
  assert.match(avisa('- **C1** · Entonces `.fabrica/tareas/7/estado.json` queda en cerrada').join(), /C1: nombra/)
  assert.deepEqual(avisa('- **C1** · Entonces `.fabrica/tareas/7/01-spec.md` trae C1 y `.fabrica/tareas/7/08-auditoria.md` dice PASA'), [])
  // Búsqueda recursiva sobre todo el repo → avisa; acotada → no.
  assert.match(avisa('- **C1** · Entonces `grep -rn "x" .` no encuentra nada').join(), /búsqueda recursiva/)
  assert.deepEqual(avisa('- **C1** · Entonces `grep -rn "x" lib/` no encuentra nada'), [])
  // Un «|», «/» o «\» dentro del patrón entre comillas no es una tubería ni una ruta.
  assert.deepEqual(avisa('- **C1** · Entonces `rg -c "hook|Bearer " docs/brain/make.md` da 0'), [])
  assert.deepEqual(avisa('- **C1** · Entonces `rg -n "^\\| SC05 \\|" docs/brain/make.md` trae una fila'), [])
  assert.deepEqual(avisa('- **C1** · Entonces `rg -n "<A />|<B>" app/layout.tsx` trae las dos'), [])
  // Lo mismo en git grep: el «|» del patrón no corta los pathspecs ni la exclusión (#835 · RN-63 C9).
  assert.deepEqual(avisa("- **C1** · Entonces `git grep -n -E \"codigo_raiz|clon_numero\" -- app components lib ':(exclude).fabrica'` no trae nada"), [])
  assert.deepEqual(avisa("- **C1** · Entonces `git grep -n -E \"codigo_raiz|clon_numero\" -- . ':(exclude).fabrica'` no trae nada"), [])
  assert.deepEqual(avisa('- **C1** · Entonces `git grep -n -E "codigo_raiz|clon_numero" -- app components lib` no trae nada'), [])
  assert.deepEqual(avisa("- **C1** · Entonces `git grep -n -E 'a|b' -- app lib ':(exclude).fabrica'` no trae nada"), [])
  // Sin pathspecs ni exclusión sigue avisando, aunque el patrón lleve «|».
  assert.match(avisa('- **C1** · Entonces `git grep -n -E "codigo_raiz|clon_numero"` no trae nada').join(), /C1: «git grep.*exclude/)
  assert.match(avisa("- **C1** · Entonces `git grep -E 'a|b' HEAD` no trae nada").join(), /C1: «git grep/)
  // El párrafo «Estándar», los comentarios y las secciones fuera de §5 no cuentan.
  assert.deepEqual(avisa('- **C1** · Dado x <!-- ver .fabrica/tareas/7/contexto.md --> · Entonces y'), [])
  // #12 (Tanda 1 del Radar, 27-nov-2026): la exclusión al final del comando, pegada a la comilla invertida de cierre del
  // Markdown, es una exclusión y no «nombra la carpeta»; vale igual que con el flag antes del patrón.
  assert.deepEqual(avisa('- **C1** · Entonces `grep -rn "x" . --exclude-dir=.fabrica` no encuentra nada'), [])
  assert.deepEqual(avisa('- **C1** · Entonces `grep -rn --exclude-dir=.fabrica "x" .` no encuentra nada'), [])
  assert.deepEqual(avisa("- **C1** · Entonces `rg -n x -g '!.fabrica'` no encuentra nada"), [])
  // Nombrar la carpeta en la prosa sigue avisando, y el aviso dice cómo escribir la exclusión.
  assert.match(avisa('- **C1** · Entonces `grep -rn "x" lib/` no encuentra nada (sin mirar .fabrica)').join(), /C1: nombra la carpeta «\.fabrica».*--exclude-dir=\.fabrica/)
})

test('herramientas sin lectura de contenido pasan', () => {
  deja('Glob', { pattern: '.fabrica/**' })
  deja('Edit', { file_path: join(T, 'contexto.md') })
})

test('proceso real: exit 2 con --siempre; exit 0 fuera del auditor', () => {
  const hook = join(dirname(fileURLToPath(import.meta.url)), 'ceguera.mjs')
  const entrada = JSON.stringify({ tool_name: 'Read', tool_input: { file_path: join(T, 'contexto.md') }, cwd: raiz })
  const env = { ...process.env, CLAUDE_PROJECT_DIR: raiz }
  const correr = (args, input) => spawnSync(process.execPath, [hook, ...args], { input, encoding: 'utf8', env })
  const r1 = correr(['--siempre'], entrada)
  assert.equal(r1.status, 2)
  assert.match(r1.stderr, /auditor ciego/)
  assert.equal(correr([], entrada).status, 0)
  const conAgente = JSON.stringify({ ...JSON.parse(entrada), agent_type: 'auditor-ciego', agent_id: 'a1' })
  assert.equal(correr([], conAgente).status, 2)
  assert.equal(correr(['--siempre'], 'esto no es json').status, 2)
  assert.equal(correr([], 'esto no es json').status, 0)
})
