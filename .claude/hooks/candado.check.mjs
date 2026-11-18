// Pruebas del candado del constructor (.claude/hooks/candado.mjs). Runner de Node, sin dependencias:
//   node --test .claude/hooks/candado.check.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { ZONAS, agenteDe, debeActuar, esSoloLectura, evaluar, quitarHeredocs, separadorSedNeutro, rutasDeTests, testsDeEtapa2, tramosConCarpeta } from './candado.mjs'

const repos = []
function repo(archivos) {
  const raiz = mkdtempSync(join(tmpdir(), 'candado-'))
  repos.push(raiz)
  for (const [f, txt] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, f)), { recursive: true })
    writeFileSync(join(raiz, f), txt)
  }
  return raiz
}
after(() => repos.forEach((r) => rmSync(r, { recursive: true, force: true })))

const PRUEBAS = `# Pruebas en rojo
| Test | Ruta |
|---|---|
| C1 | \`lib/tasador/formato.test.ts\` |
| C2 | [ver](app/(consola)/tasaciones/[id]/page.test.tsx) |
- scripts/x/y.check.mjs (falla: «esperaba 3»)
`
const base = {
  '.fabrica/tareas/12/estado.json': JSON.stringify({ id: '12', etapa: 'construccion' }),
  '.fabrica/tareas/12/02-pruebas.md': PRUEBAS,
  '.fabrica/tareas/9/estado.json': JSON.stringify({ id: '9', etapa: 'cerrada' }),
  '.fabrica/tareas/9/02-pruebas.md': '- lib/viejo.test.ts',
  'lib/tasador/formato.test.ts': 'x', 'lib/tasador/formato.ts': 'x', 'lib/otro.test.ts': 'x', 'lib/viejo.test.ts': 'x',
  'app/(consola)/tasaciones/[id]/page.test.tsx': 'x', 'app/api/CLAUDE.md': 'x', 'components/a.tsx': 'x',
}
const raiz = repo(base)

const ev = (tool_name, tool_input, opts = {}) => evaluar({ tool_name, tool_input, cwd: raiz }, { raiz, cwd: raiz, ...opts })
const edit = (rel, opts) => ev('Edit', { file_path: join(raiz, rel), old_string: 'a', new_string: 'b' }, opts)
const bash = (command, opts) => ev('Bash', { command }, opts)

test('solo actúa con --siempre o dentro de un subagente de la factory', () => {
  assert.equal(debeActuar({ tool_name: 'Edit' }, []), false)
  assert.equal(debeActuar({ agent_type: 'bibliotecario' }, []), false)
  assert.equal(debeActuar({ agent_type: 'probador-rojo' }, []), true) // AM8: zona propia
  assert.equal(debeActuar({ agent_type: 'constructor' }, []), true)
  assert.equal(debeActuar({}, ['--siempre']), true)
  assert.equal(agenteDe({ agent_type: 'plugin:revisor-ui' }, []), 'revisor-ui')
  assert.equal(agenteDe({}, ['--siempre', '--agente', 'aprobador']), 'aprobador')
  assert.equal(agenteDe({ agent_type: 'constructor' }, ['--siempre']), null)
})

test('AM8 · cada agente escribe solo sus informes y su captura en la carpeta de la tarea', () => {
  const como = (agente) => ({ agente })
  const w = (rel, agente) => ev('Write', { file_path: join(raiz, rel), content: 'x' }, como(agente))
  assert.equal(w('.fabrica/tareas/12/00-recepcion.md', 'recepcion'), null)
  assert.equal(w('.fabrica/tareas/12/contexto.md', 'recepcion'), null)
  assert.equal(w('.fabrica/tareas/12/aprendizajes/00-recepcion.json', 'recepcion'), null)
  assert.match(w('components/a.tsx', 'recepcion'), /fuera de lo que recepcion puede escribir/)
  assert.match(w('.fabrica/tareas/12/01-spec.md', 'recepcion'), /fuera de lo que recepcion/)
  assert.match(w('.fabrica/tareas/12/estado.json', 'recepcion'), /fuera de lo que/)
  assert.equal(w('.fabrica/tareas/12/05-rev-ui.json', 'revisor-ui'), null)
  assert.equal(w('.fabrica/tareas/12/aprendizajes/05-revisor-ui-vuelta2.json', 'revisor-ui'), null)
  assert.match(w('.fabrica/tareas/12/05-rev-codigo.json', 'revisor-ui'), /fuera de lo que revisor-ui/)
  assert.match(w('.fabrica/tareas/12/aprendizajes/05-revisor-codigo-vuelta1.json', 'revisor-ui'), /fuera de lo que/)
  assert.equal(w('.fabrica/tareas/12/08-auditoria.md', 'auditor-ciego'), null)
  assert.match(w('docs/brain/INDICE.md', 'aprobador'), /fuera de lo que aprobador/)
  const temporal = join(tmpdir(), 'salida-candado.txt') // fuera del repo: temporales
  assert.equal(ev('Write', { file_path: temporal, content: 'x' }, como('probador-gate')), null)
})

test('AM8 · probador-rojo: además de su informe, tests (pero no los de rutas fijas)', () => {
  const w = (rel) => ev('Write', { file_path: join(raiz, rel), content: 'x' }, { agente: 'probador-rojo' })
  assert.equal(w('.fabrica/tareas/12/02-pruebas.md'), null)
  assert.equal(w('lib/tasador/nuevo.test.ts'), null)
  assert.equal(w('components/a.test.tsx'), null)
  assert.match(w('components/a.tsx'), /fuera de lo que probador-rojo/)
  assert.match(w('scripts/fabrica/x.check.mjs'), /bajo candado/)
})

test('AM8 · Bash con zona: redirigir a su informe o a un temporal sí; a código, no', () => {
  const b = (cmd, agente = 'probador-gate') => bash(cmd, { agente })
  assert.equal(b('pnpm test 2>&1 | tee .fabrica/tareas/12/04-salida.txt'), null)
  assert.equal(b('pnpm test > /tmp/x.txt'), null)
  assert.equal(b('git diff origin/dev...HEAD > /tmp/d.txt'), null)
  assert.equal(b('node lib/tasador/formato.ts > /tmp/y.txt'), null) // el script que corre no es lo que escribe
  assert.equal(b('pnpm install --frozen-lockfile'), null)
  assert.match(b('echo hola > components/a.tsx'), /fuera de lo que probador-gate/)
  assert.match(b('echo x >> components/nuevo.tsx'), /fuera de lo que/)
  assert.match(b('rm -rf components'), /carpeta|fuera de lo que/)
  assert.match(b('cp /tmp/x lib/*.ts'), /comodín/)
  assert.match(b('git checkout -- components/a.tsx', 'revisor-codigo'), /reescribe archivos/)
})

test('cd y heredoc: el destino se resuelve desde la carpeta del cd y el texto escrito no son rutas (#122)', () => {
  const ux = (cmd) => bash(cmd, { agente: 'revisor-ux' })
  // El comando exacto que bloqueó al revisor UX del #122 (el JSON trae una ruta del repo adentro).
  const informe = [
    `cd ${raiz}/.fabrica/tareas/12 && cat > 05-rev-ux.json <<'E'`,
    '{ "revisor": "ux", "veredicto": "aprobado", "hallazgos": [], "lei": "components/a.tsx" }',
    'E',
  ].join('\n')
  assert.equal(ux(informe), null)
  assert.equal(ux(`cd .fabrica/tareas/12 && echo hola > 05-rev-ux.json`), null)
  assert.equal(ux(`ls .fabrica/tareas/12 > /tmp/lista.txt`), null) // nombrar la carpeta no es escribir en ella
  // Con el cd, el destino de otro agente o de código sigue cerrado.
  assert.match(ux(`cd .fabrica/tareas/12 && echo x > 05-rev-codigo.json`), /fuera de lo que revisor-ux/)
  assert.match(ux(`cd components && echo x > a.tsx`), /fuera de lo que revisor-ux/)
  // Borrar o mover una carpeta nunca vale, ni la de la tarea.
  assert.match(ux(`rm -rf .fabrica/tareas/12`), /no borra ni mueve carpetas/)
  // El hueco del constructor: un cd ya no esconde un test de la etapa 2.
  assert.match(bash('cd lib/tasador && echo x > formato.test.ts'), /test de la etapa 2/)
  assert.equal(bash('cd lib/tasador && echo x > formato.ts'), null)
})

test('comandos que solo leen no se bloquean: variables, /dev/null, código en línea y carpetas (#123)', () => {
  const aud = (cmd) => bash(cmd, { agente: 'auditor-ciego' })
  // Los tres que bloquearon al auditor y al revisor de riesgo del #123.
  assert.equal(aud('ls components >/dev/null 2>&1 && echo ok; pnpm test 2>&1 | tail -25'), null)
  assert.equal(aud('pnpm build > /tmp/build.log 2>&1; echo "EXIT build=$?" >> /tmp/build.log'), null)
  assert.equal(bash(`node -e 'const a=JSON.parse(require("fs").readFileSync("x.json","utf8")); console.log(a)' > /tmp/y`, { agente: 'revisor-riesgo' }), null)
  // Siguen cerrados los destinos reales, aunque el comando sea de código en línea.
  assert.match(aud(`node -e "require('fs').writeFileSync('components/x.tsx','')"`), /fuera de lo que auditor-ciego/)
  assert.match(aud('echo x > components/nuevo.tsx'), /fuera de lo que auditor-ciego/)
  assert.match(aud('echo x > notas.md'), /fuera de lo que auditor-ciego/) // sin «/», pero con extensión real
  assert.match(aud('cp /tmp/x components'), /carpeta con archivos/) // copiar dentro de una carpeta ajena
})

test('#354 · el constructor lee una carpeta con un test de la etapa 2 (grep, ls, find), aunque busque «rm» o «copy»', () => {
  const r = repo({
    '.fabrica/tareas/30/estado.json': JSON.stringify({ etapa: 'construccion' }),
    '.fabrica/tareas/30/02-pruebas.md': '- `app/api/webhooks/crear-solicitud/route.test.ts`',
    'app/api/webhooks/crear-solicitud/route.test.ts': 'x', 'app/api/webhooks/crear-solicitud/route.ts': 'x',
  })
  const b = (command) => evaluar({ tool_name: 'Bash', tool_input: { command }, cwd: r }, { raiz: r, cwd: r })
  for (const c of [
    'grep -rn "firma" app/api/webhooks/crear-solicitud/', 'ls app/api/webhooks/crear-solicitud/',
    'find app/api/webhooks -name "*.ts"', 'grep -rn "firma" app/api/webhooks/crear-solicitud/ | head -20',
    'grep -rn "rm" app/api/webhooks/crear-solicitud/', 'grep -rn "copy\\|install" app/api/webhooks/crear-solicitud/',
    'grep -rln touch app/', 'git grep -n rm -- app/api | sort | uniq -c', 'grep -rn mv app/ 2>/dev/null | wc -l',
    "cat > /tmp/nota.txt <<'E'\nrevisar '.claude/**' y app/**\nE",
  ]) assert.equal(b(c), null, c)
  // Lo que escribe sigue cerrado, aunque vaya en una tubería.
  for (const c of [
    'rm app/api/webhooks/crear-solicitud/route.test.ts', 'echo x > app/api/webhooks/crear-solicitud/route.test.ts',
    'cp /tmp/x app/api/webhooks/crear-solicitud/', 'sed -i s/a/b/ app/api/webhooks/crear-solicitud/route.test.ts',
    'grep -rn x app/ > app/api/webhooks/crear-solicitud/route.test.ts', 'grep x app/ | tee .claude/x.md',
    'find app/api -name "*.test.ts" -delete', 'find app/api -exec rm {} \\;', 'sort -o .claude/x.md app/a',
    'cat $(rm -rf .claude)', 'grep -rn x app/ | xargs rm', 'rg --pre ./rompe.sh x app/',
  ]) assert.ok(b(c), c)
})

test('#355 · «$?», un «|» de sed o un «| head» no son escribir; lo que escribe bajo candado sigue cerrado', () => {
  for (const c of [
    'echo $?', 'pnpm test > /tmp/s.txt 2>&1; echo $?', 'grep -n x docs/brain/make.md | head -80',
    'grep -rn "rm -rf" docs/brain/make.md | head -80', "sed -i 's/a\\/b/c/' lib/tasador/formato.ts",
    "sed -i 's/app\\/api\\/x/y/' lib/tasador/formato.ts", "sed -i 's|scripts/fabrica/|x|' lib/tasador/formato.ts",
  ]) assert.equal(bash(c), null, c)
  assert.equal(bash('grep -n x docs/brain/make.md | head -80', { agente: 'revisor-seguridad' }), null)
  for (const c of [
    "sed -i 's|a|b|' lib/tasador/formato.test.ts", "sed -i 's|a|b|' .claude/hooks/candado.mjs",
    "sed -i 's|a|b|w .claude/x.md' lib/tasador/formato.ts", "perl -pi -e 's|a|b|' .claude/settings.json",
  ]) assert.ok(bash(c), c)
})

test('esSoloLectura y separadorSedNeutro', () => {
  assert.equal(esSoloLectura('grep -rn "a|b" x | head'), true)
  assert.equal(esSoloLectura('git log --oneline | head -5'), true)
  assert.equal(esSoloLectura('git diff --output=x.md'), false)
  assert.equal(esSoloLectura('git checkout x'), false)
  assert.equal(esSoloLectura('echo "sin cerrar'), false)
  assert.equal(esSoloLectura('cat a > b'), false)
  assert.equal(esSoloLectura('cat `rm x`'), false)
  assert.equal(separadorSedNeutro("sed -i 's|a/b|c|' f"), "sed -i 's#a/b#c#' f")
  assert.equal(separadorSedNeutro("grep 'a|b' f"), "grep 'a|b' f")
})

test('quitarHeredocs y tramosConCarpeta', () => {
  assert.equal(quitarHeredocs("cat > a <<'E'\nlinea con docs/x.md\nE\necho fin"), "cat > a <<'E'\necho fin")
  assert.equal(quitarHeredocs('cat > b <<-FIN\n  texto\n  FIN\nls'), 'cat > b <<-FIN\nls')
  const t = tramosConCarpeta('cd x && echo 1 > a; cd ../y\necho 2 > b', '/r')
  assert.deepEqual(t.map((p) => [p.texto.trim(), p.cwd.replace(/\\/g, '/').replace(/^[A-Z]:/i, '')]), [['echo 1 > a', '/r/x'], ['echo 2 > b', '/r/y']])
})

test('extrae las rutas de tests de 02-pruebas.md (tabla, enlace, lista; grupos y [id] de Next)', () => {
  assert.deepEqual(rutasDeTests(PRUEBAS).sort(), [
    'app/(consola)/tasaciones/[id]/page.test.tsx', 'lib/tasador/formato.test.ts', 'scripts/x/y.check.mjs',
  ])
  const info = testsDeEtapa2(raiz)
  assert.equal(info.todos, false)
  assert.ok(!info.rutas.includes('lib/viejo.test.ts'), 'las tareas cerradas no cuentan')
})

test('Edit/Write: tests de la etapa 2 bajo candado; código y tests nuevos libres', () => {
  assert.ok(edit('lib/tasador/formato.test.ts'))
  assert.ok(edit('app/(consola)/tasaciones/[id]/page.test.tsx'))
  assert.ok(ev('Write', { file_path: join(raiz, 'scripts/x/y.check.mjs'), content: '' }))
  assert.equal(edit('lib/tasador/formato.ts'), null)
  assert.equal(edit('lib/otro.test.ts'), null) // no lo escribió la etapa 2
  assert.equal(edit('lib/viejo.test.ts'), null) // de una tarea cerrada
  assert.equal(ev('Write', { file_path: join(raiz, 'lib/nuevo.test.ts'), content: '' }), null)
})

test('Edit/Write: rutas fijas bajo candado', () => {
  for (const r of ['.github/workflows/gate.yml', '.claude/settings.json', '.claude/hooks/candado.mjs', '.mcp.json',
    'docs/_md/VProperty_Especificacion_Proyecto_v1_9_49.md', 'scripts/fabrica/riesgo.mjs', 'CLAUDE.md', 'app/api/CLAUDE.md',
    'docs/brain/reglas/comandos.md', 'docs/aprendizajes.md', 'vitest.config.mts', '.fabrica/tareas/12/02-pruebas.md',
    '.fabrica/tareas/12/estado.json', '.fabrica/tareas/12/06-aprobacion.json', '.fabrica/aprendizajes/registro.json'])
    assert.ok(edit(r), r)
  for (const r of ['.fabrica/tareas/12/03-construccion.md', '.fabrica/tareas/12/aprendizajes/03-constructor.json',
    'app/api/tasaciones/route.ts', 'docs/brain/INDICE.md', 'components/a.tsx'])
    assert.equal(edit(r), null, r)
  assert.equal(ev('Write', { file_path: join(tmpdir(), 'fuera-del-repo.txt'), content: '' }), null)
})

test('AA10 · factory.config.json bajo el candado de todos los agentes de la factory', () => {
  assert.match(edit('factory.config.json'), /configuración de la factory/)
  assert.ok(bash('echo {} > factory.config.json'))
  assert.equal(edit('sub/factory.config.json'), null) // solo el de la raíz
  for (const agente of Object.keys(ZONAS)) assert.ok(edit('factory.config.json', { agente }), agente)
})

test('sin lista legible en una tarea activa → todos los tests bajo candado', () => {
  const r2 = repo({ '.fabrica/tareas/5/estado.json': JSON.stringify({ etapa: 'construccion' }), 'lib/a.test.ts': 'x', 'lib/a.ts': 'x' })
  const e = (rel) => evaluar({ tool_name: 'Edit', tool_input: { file_path: join(r2, rel) } }, { raiz: r2, cwd: r2 })
  assert.match(e('lib/a.test.ts'), /no tiene una lista de tests/)
  assert.ok(e('components/b.check.mjs'))
  assert.equal(e('lib/a.ts'), null)
  const r3 = repo({ '.fabrica/tareas/6/02-pruebas.md': 'Sin rutas aquí.', 'lib/a.ts': 'x' })
  assert.ok(evaluar({ tool_name: 'Write', tool_input: { file_path: join(r3, 'x/y.spec.tsx') } }, { raiz: r3, cwd: r3 }))
})

test('sin tareas en curso: solo las rutas fijas', () => {
  const r4 = repo({ 'lib/a.test.ts': 'x' })
  const e = (rel) => evaluar({ tool_name: 'Edit', tool_input: { file_path: join(r4, rel) } }, { raiz: r4, cwd: r4 })
  assert.equal(e('lib/a.test.ts'), null)
  assert.ok(e('.github/x.yml'))
})

test('Bash: escribir sobre lo bajo candado bloquea; leer o correr tests no', () => {
  for (const c of [
    'echo x > lib/tasador/formato.test.ts', 'sed -i s/a/b/ lib/tasador/formato.test.ts', 'rm .github/workflows/gate.yml',
    'Set-Content -Path .claude/settings.json -Value {}', 'mv lib/tasador/formato.test.ts lib/tasador/formato.test.ts.bak',
    'git checkout HEAD~1 -- lib/tasador/formato.test.ts', 'git restore lib/tasador/formato.test.ts', 'rm -rf .claude',
    'rm -rf lib/tasador', 'rm -rf app', 'cp /tmp/x lib/tasador/*.test.ts', 'rm *', 'Remove-Item -Recurse ./*',
    'node -e "require(\'fs\').writeFileSync(\'docs/_md/x.md\', \'\')"', 'echo x >> CLAUDE.md',
  ]) assert.ok(bash(c), c)
  for (const c of ['pnpm test', 'pnpm vitest run lib/tasador/formato.test.ts', 'cat .github/workflows/gate.yml',
    'git diff -- lib/tasador/formato.test.ts', 'echo x > lib/tasador/formato.ts', 'rm lib/otro.test.ts',
    'pnpm test 2>&1', 'git checkout -b fabrica/12-x', 'git status', 'git add -A', 'echo hola > .fabrica/tareas/12/03-construccion.md'])
    assert.equal(bash(c), null, c)
})

test('Bash: git que reescribe el árbol y formateo en lote', () => {
  for (const c of ['git reset --hard HEAD~1', 'git stash', 'git stash pop', 'git revert HEAD', 'git rebase dev', 'git pull',
    'git clean -fd', 'git checkout dev', 'git switch dev', 'pnpm format', 'pnpm exec prettier --write .', 'pnpm lint --fix'])
    assert.ok(bash(c), c)
  for (const c of ['git stash list', 'git merge-base HEAD origin/dev', 'pnpm exec prettier --write components/a.tsx', 'git log --oneline'])
    assert.equal(bash(c), null, c)
})

test('proceso real: exit 2 con --siempre; exit 0 fuera del constructor', () => {
  const hook = join(dirname(fileURLToPath(import.meta.url)), 'candado.mjs')
  const entrada = JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: join(raiz, 'lib/tasador/formato.test.ts') }, cwd: raiz })
  const env = { ...process.env, CLAUDE_PROJECT_DIR: raiz }
  const correr = (args, input) => spawnSync(process.execPath, [hook, ...args], { input, encoding: 'utf8', env })
  const r1 = correr(['--siempre'], entrada)
  assert.equal(r1.status, 2)
  assert.match(r1.stderr, /candado del constructor/)
  assert.equal(correr([], entrada).status, 0)
  assert.equal(correr([], JSON.stringify({ ...JSON.parse(entrada), agent_type: 'constructor' })).status, 2)
  assert.equal(correr(['--siempre'], '{roto').status, 2)
  assert.equal(correr([], '{roto').status, 0)
  // AM8: con --agente, la zona de ese agente
  const aCodigo = JSON.stringify({ tool_name: 'Write', tool_input: { file_path: join(raiz, 'components/a.tsx') }, cwd: raiz })
  const r2 = correr(['--siempre', '--agente', 'recepcion'], aCodigo)
  assert.equal(r2.status, 2)
  assert.match(r2.stderr, /candado de recepcion/)
  const aSuInforme = JSON.stringify({ tool_name: 'Write', tool_input: { file_path: join(raiz, '.fabrica/tareas/12/00-recepcion.md') }, cwd: raiz })
  assert.equal(correr(['--siempre', '--agente', 'recepcion'], aSuInforme).status, 0)
  assert.equal(correr([], JSON.stringify({ ...JSON.parse(aCodigo), agent_type: 'revisor-ux' })).status, 2)
})
