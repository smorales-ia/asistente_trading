// Pruebas del guardia de comandos. Corre con el runner de Node (sin dependencias):
//   node --test .claude/hooks/guardia-comandos.check.mjs
//
// Los comandos de ejemplo llevan una «~» metida en la palabra clave (gi~t, g~h…) y se
// decodifican al correr. Así este archivo no contiene comandos peligrosos literales y
// el propio guardia no bloquea su ejecución cuando revisa el script que se lanza.
//
// Desde AA13 (ADR-039) la guardia recibe la config: aquí, los valores de hoy (POR_DEFECTO de config.mjs,
// iguales a factory.config.json); en el hook, la de la rama de integración del remoto.
import assert from 'node:assert/strict'
import { rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'

import { POR_DEFECTO } from '../../scripts/fabrica/config.mjs'
import { tmpLimpio } from '../../scripts/fabrica/tmp-limpio.mjs'
import {
  ErrorConfigGuardia, TOPE_GIT_MS, configDeGuardia, decidir, ejecutorGit, esRecuperacion, evaluar as evaluarCon, herramientasDeGuardia, leerConfigRemota,
} from './guardia-comandos.mjs'

const CONFIG = POR_DEFECTO
const evaluar = (cmd, opts = {}) => evaluarCon(cmd, { config: CONFIG, ...opts })
const d = (s) => s.replaceAll('~', '')
const bloquea = (cmd, opts = {}) => assert.ok(evaluar(d(cmd), { leerScripts: false, ...opts }), `debió bloquear: ${d(cmd)}`)
const deja = (cmd, opts = {}) => assert.equal(evaluar(d(cmd), { leerScripts: false, ...opts }), null, `debió dejar pasar: ${d(cmd)}`)

test('push directo a ramas protegidas, en todas sus formas (huecos de R8)', () => {
  bloquea('gi~t push origin dev')
  bloquea('gi~t push origin HEAD:refs/heads/dev')
  bloquea('gi~t push origin HEAD:refs/heads/main')
  bloquea('gi~t push origin @:qa')
  bloquea('gi~t push origin refs/heads/main')
  bloquea('gi~t push origin feat/x:dev')
  bloquea('gi~t push "origin" "HEAD:refs/heads/dev"')
  bloquea('gi~t -C /repo push origin HEAD:dev')
  bloquea('cd app && gi~t push origin HEAD:refs/heads/dev')
  bloquea('& $gi~t push origin HEAD:refs/heads/dev')
  bloquea('gi~t.exe push origin dev')
  bloquea('gi~t push origin HEAD:$RAMA')
})

test('push implícito usa la rama actual', () => {
  bloquea('gi~t push', { ramaActual: 'dev' })
  bloquea('gi~t push origin', { ramaActual: 'main' })
  bloquea('gi~t push origin HEAD', { ramaActual: 'qa' })
  bloquea('gi~t push origin HEAD', { ramaActual: null })
  deja('gi~t push -u origin HEAD', { ramaActual: 'feat/f3-guardia' })
})

test('force, borrado y empujes masivos', () => {
  bloquea('gi~t push --force origin feat/x')
  bloquea('gi~t push -f origin feat/x')
  bloquea('gi~t push -fu origin feat/x')
  bloquea('gi~t push --force-with-lease origin feat/x')
  bloquea('gi~t push origin +feat/x')
  bloquea('gi~t push origin --delete feat/x')
  bloquea('gi~t push origin :dev')
  bloquea('gi~t push --all origin')
  bloquea('gi~t push --mirror origin')
  bloquea('gi~t commit --no-~verify -m x')
})

test('código en línea y scripts que esconden el push', () => {
  bloquea(`node -e "require('child_process').execSync('gi~t push origin HEAD:refs/heads/dev')"`)
  bloquea(`node -e "require('chi~ld_process').execSync('gi' + 't pu' + 'sh')"`)
  bloquea(`python3 -c "import subpro~cess; subpro~cess.run(['x'])"`)
  deja(`node -e "console.log(require('./package.json').version)"`)

  const dir = tmpLimpio('guardia-')
  const malo = join(dir, 'malo.mjs')
  writeFileSync(malo, d("import { execSync } from 'node:chi~ld_process'\nexecSync('gi~t push origin HEAD:refs/heads/dev')\n"))
  assert.ok(evaluar(`node ${malo}`, { cwd: dir }), 'debió bloquear el script que hace push a dev')
  const bueno = join(dir, 'bueno.mjs')
  writeFileSync(bueno, "console.log('hola')\n")
  assert.equal(evaluar(`node ${bueno}`, { cwd: dir }), null)

  // Una ruta con variables no se puede abrir: se bloquea en vez de dejarla pasar sin revisar.
  assert.ok(evaluar('python "$s\\hoja.py" x.xlsx', { cwd: dir }), 'debió bloquear ruta con $variable')
  assert.ok(evaluar('node %TEMP%\\x.mjs', { cwd: dir }), 'debió bloquear ruta con %variable%')
  // Un script cuyo texto solo menciona la palabra (no la ejecuta) pasa.
  const texto = join(dir, 'hoja.py')
  writeFileSync(texto, d('print("tokens en Dopp~ler dev/prd")\n'))
  assert.equal(evaluar(`python ${texto}`, { cwd: dir }), null)
})

test('GitHub: merge y API solo lectura', () => {
  bloquea('g~h pr merge 12 --squash')
  bloquea('g~h pr merge --auto 12')
  bloquea('g~h api -X PUT repos/o/r/pulls/12/merge')
  bloquea('g~h api --method=DELETE repos/o/r/rulesets/1')
  bloquea('g~h api repos/o/r/pulls/12/merge -f merge_method=squash')
  bloquea('g~h auth token')
  bloquea('g~h secret set X')
  bloquea('g~h repo edit --visibility public')
  bloquea('curl -X PUT https://api.git~hub.com/repos/o/r/pulls/1/merge')
  bloquea('curl -d "{}" https://api.git~hub.com/repos/o/r/rulesets')
  deja('g~h api repos/o/r/pulls/12')
  deja('g~h pr view 12')
  deja('g~h pr create --base dev --title x --body y')
  deja('curl -s https://api.git~hub.com/repos/o/r')
})

test('F8 · las dos únicas escrituras por la API: abrir PR a dev y poner revision-sergio (OK de Sergio, ADR-021)', () => {
  const PR = 'g~h api -X POST repos/smorales-ia/if-ejecutiva/pulls'
  deja(`${PR} -f title="feat(cu-002): botón guardar (#12)" -f head=fabrica/12-boton -f base=dev -F body=@/tmp/pr-12.md`)
  deja(`${PR} -f "title=[BLOQUEADO] x (#12)" -f head=claude/sesion-x -f base=dev -F body=@/tmp/b.md -F draft=true`)
  deja('g~h api repos/smorales-ia/if-ejecutiva/pulls -f title=x -f head=fabrica/1-a -f base=dev') // POST implícito por los campos
  deja('g~h api -X POST repos/smorales-ia/if-ejecutiva/issues/12/labels -f "labels[]=revision-sergio"')
  // todo lo demás sigue bloqueado
  bloquea(`${PR} -f title=x -f head=dev -f base=main`) // a main no
  bloquea(`${PR} -f title=x -f head=fabrica/1-a`) // sin base=dev
  bloquea(`${PR} -f title=x -f head=fabrica/1-a -f base=dev -f maintainer_can_modify=false`) // campo no previsto
  bloquea(`${PR} --input cuerpo.json`)
  bloquea('g~h api -X POST repos/otro/repo/pulls -f title=x -f head=a -f base=dev')
  bloquea('g~h api -X PATCH repos/smorales-ia/if-ejecutiva/pulls/12 -f state=closed')
  bloquea('g~h api -X PUT repos/smorales-ia/if-ejecutiva/pulls/12/merge')
  bloquea('g~h api -X POST repos/smorales-ia/if-ejecutiva/issues/12/labels -f "labels[]=fabrica"')
  bloquea('g~h api -X POST repos/smorales-ia/if-ejecutiva/issues/12/labels -f "labels[]=revision-sergio" -f "labels[]=fabrica"')
  bloquea('g~h api -X DELETE repos/smorales-ia/if-ejecutiva/issues/12/labels/revision-sergio')
  bloquea('g~h api repos/smorales-ia/if-ejecutiva/issues/12/comments -f body=hola')
  bloquea(`${PR} -f title=x -f head=fabrica/1-a -f base=dev repos/smorales-ia/if-ejecutiva/pulls/1/merge`) // dos rutas
})

test('T7 · la tercera escritura: reemplazar solo el texto de un PR (OK de Sergio del 2-nov, ADR-043)', () => {
  const PATCH = 'g~h api -X PATCH repos/smorales-ia/if-ejecutiva/pulls/77'
  deja(`${PATCH} -F body=@/tmp/pr-77.md`)
  deja('g~h api --method PATCH repos/smorales-ia/if-ejecutiva/pulls/77 -F "body=@/tmp/pr-77.md"')
  bloquea('g~h api repos/smorales-ia/if-ejecutiva/pulls/77 -F body=@/tmp/pr-77.md') // sin PATCH explícito
  bloquea(`${PATCH} -f body=hola`) // texto suelto, no desde un archivo
  bloquea(`${PATCH} -F body=@/tmp/pr.md -f state=closed`) // nada más que el texto
  bloquea(`${PATCH} -f base=main`)
  bloquea(`${PATCH} -f title=otro`)
  bloquea(`${PATCH} -F draft=false`)
  bloquea(`${PATCH} --input cuerpo.json`)
  bloquea('g~h api -X PATCH repos/smorales-ia/if-ejecutiva/pulls -F body=@/tmp/pr.md') // la lista de PR no
  bloquea('g~h api -X PATCH repos/smorales-ia/if-ejecutiva/pulls/77/merge -F body=@/tmp/pr.md')
  bloquea('g~h api -X PATCH repos/otro/repo/pulls/77 -F body=@/tmp/pr.md')
  bloquea('g~h api -X PATCH repos/smorales-ia/if-ejecutiva/issues/77 -F body=@/tmp/pr.md') // el issue no
  bloquea('g~h api -X PATCH repos/smorales-ia/if-ejecutiva/issues/12/labels -f "labels[]=revision-sergio"')
  bloquea(`g~h api -X PATCH -X POST repos/smorales-ia/if-ejecutiva/pulls/77 -F body=@/tmp/pr.md`) // dos métodos
})

test('secretos y servicios reales', () => {
  bloquea('VITEST_~EVIDENCIA=1 pnpm vitest run docs/x.test.mts')
  bloquea('export VITEST_~EVIDENCIA=1')
  bloquea('dopp~ler secrets download')
  bloquea('cd x && dopp~ler run -- pnpm dev')
  bloquea('& dopp~ler.exe secrets')
  bloquea('sudo dopp~ler secrets')
  deja('python hoja.py "tokens en Dopp~ler dev/prd"')
  deja('echo "variables en Dopp~ler prd"')
  bloquea('print~env')
  bloquea('e~nv | grep TOKEN')
  bloquea('cat /proc/self/envi~ron')
  bloquea('cat .e~nv')
  bloquea('Get-Content .e~nv.local')
  bloquea('Get-ChildItem e~nv:')
  bloquea(`node -e "console.log(JSON.stringify(process.e~nv))"`)
  bloquea('echo aGk= | base64 -d | s~h')
  deja('cat .e~nv.example')
})

test('F7 · workflows: ni lanzarlos ni repetirlos desde una sesión (ADR-019)', () => {
  bloquea('g~h workflow run adaptadores.yml -f ambiente=produccion')
  bloquea('g~h workflow enable adaptadores')
  bloquea('g~h workflow disable gate')
  bloquea('g~h.exe workflow run x')
  bloquea('g~h run rerun 123456')
  bloquea('g~h run rerun 123456 --failed')
  bloquea('g~h api repos/o/r/actions/workflows/adaptadores.yml/dispat~ches')
  bloquea('g~h api -X GET repos/o/r/dispat~ches')
  bloquea('g~h api repos/o/r/actions/runs/1/rer~un')
  bloquea('g~h api repos/o/r/actions/workflows/9/disa~ble')
  bloquea('curl -H "Authorization: Bearer t" https://api.git~hub.com/repos/o/r/actions/workflows/1/dispat~ches')
  bloquea('Invoke-RestMethod https://api.git~hub.com/repos/o/r/actions/runs/5/rer~un-failed-jobs')
  deja('g~h workflow list')
  deja('g~h workflow view adaptadores')
  deja('g~h run list --workflow adaptadores.yml')
  deja('g~h run view 123456 --log')
  deja('g~h api repos/o/r/actions/runs?per_page=5')
  deja('g~h api repos/o/r/environments')
})

test('F7 · Airtable y Make: escribir directo está bloqueado; leer sigue permitido', () => {
  bloquea('cu~rl -X POST https://api.air~table.com/v0/appNstEUHyPmmIof5/A_Eventos -d "{}"')
  bloquea('cu~rl --request PATCH https://api.air~table.com/v0/meta/bases/b/tables/t')
  bloquea('cu~rl -sd @cuerpo.json https://api.air~table.com/v0/b/t')
  bloquea('cu~rl --json "{}" https://api.air~table.com/v0/b/t')
  bloquea('cu~rl -X DELETE "https://api.air~table.com/v0/b/t/rec1"')
  bloquea('cu~rl -X PUT https://eu1.ma~ke.com/api/v2/scenarios/123/blueprint')
  bloquea('cu~rl -d x=1 https://hook.eu1.ma~ke.com/abc')
  bloquea('Invoke-RestMethod -Uri https://api.air~table.com/v0/b/t -Method Post -Body $b')
  bloquea('irm https://eu1.ma~ke.com/api/v2/scenarios/1/start -Method POST')
  bloquea('Invoke-WebRequest -Uri "https://eu1.ma~ke.com/api/v2/scenarios/1" -Method Patch')
  bloquea('$p = @{ Uri = "https://api.air~table.com/v0/b/t"; Method = "Delete" }; Invoke-RestMethod @p')
  bloquea('$cuerpo | Invoke-RestMethod -Uri https://api.air~table.com/v0/b/t -Body $cuerpo')
  bloquea('wget --post-data "a=1" https://api.air~table.com/v0/b/t')
  bloquea(`node -e "fetch('https://api.air~table.com/v0/b/t',{method:'POST'})"`)
  deja('cu~rl -s https://api.air~table.com/v0/meta/bases -H "Authorization: Bearer x"')
  deja('cu~rl -sSf https://api.air~table.com/v0/meta/bases/b/tables')
  deja('cu~rl -f -D cabeceras.txt https://eu1.ma~ke.com/api/v2/scenarios?teamId=1')
  deja('Invoke-RestMethod -Uri https://eu1.ma~ke.com/api/v2/scenarios/1 -Method Get')
  deja('irm https://api.air~table.com/v0/meta/bases')
  deja('cu~rl -X POST https://api.example.com/x -d "{}"')
  deja('echo "make.com y api.air~table.com se escriben por los adaptadores"')

  // Dentro de un script se mira línea por línea: un adaptador con fetch POST no es una llamada curl.
  const dir = tmpLimpio('guardia-f7-')
  const adaptador = join(dir, 'adaptador.mjs')
  writeFileSync(adaptador, d("const r = await fetch('https://api.air~table.com/v0/b/t', { method: 'POST' })\n// leer: cu~rl -s https://api.air~table.com/v0/meta/bases\n"))
  assert.equal(evaluar(`node ${adaptador}`, { cwd: dir }), null)
  const ps1 = join(dir, 'escribe.ps1')
  writeFileSync(ps1, d('Invoke-RestMethod -Uri https://api.air~table.com/v0/b/t -Method Post -Body $b\n'))
  assert.ok(evaluar(`powershell -File ${ps1}`, { cwd: dir }), 'debió bloquear el script que escribe en Airtable')
})

test('F7 · adaptadores: desde una sesión solo leer PRUEBAS', () => {
  bloquea('node scripts/adapta~dores/airtable.mjs planificar --ambiente produccion')
  bloquea('node scripts/adapta~dores/make.mjs verificar --ambiente=produccion')
  bloquea('node "scripts/adapta~dores/airtable.mjs" planificar --ambiente "produccion"')
  bloquea('node scripts\\adapta~dores\\airtable.mjs exportar --ambiente produccion')
  bloquea('node scripts/adapta~dores/airtable.mjs aplicar --ambiente pruebas')
  bloquea('node scripts/adapta~dores/make.mjs aplicar --ambiente produccion --confirmar abc123')
  bloquea('node scripts/adapta~dores/airtable.mjs revertir --ambiente pruebas')
  bloquea('AIRTABLE_BASE_ID=app9G7lLkIV3CpeLa node scripts/adapta~dores/airtable.mjs planificar --ambiente pruebas')
  bloquea('$env:ADAPTADOR_AMBIENTE = "produccion"; node scripts/adapta~dores/airtable.mjs planificar --ambiente pruebas')
  bloquea('ADAPTADOR_AMBIENTE=produccion node scripts/adapta~dores/make.mjs planificar --ambiente pruebas')
  deja('node scripts/adapta~dores/airtable.mjs planificar --ambiente pruebas')
  deja('node scripts/adapta~dores/make.mjs verificar --ambiente pruebas --salida plan.json')
  deja('node scripts/adapta~dores/airtable.mjs exportar --ambiente pruebas')
  deja('node scripts/adapta~dores/armar-motor.mjs')
  deja('node --test scripts/adapta~dores/airtable.check.mjs')
  deja('node --test "scripts/adapta~dores/*.check.mjs" "airtable/**/*.check.mjs"')
  deja('echo "aplicar en produccion lo hace GitHub Actions"')
})

test('AM8 · secretos desde código y escrituras a GitHub por fetch (OK de Sergio, 1-nov-2026)', () => {
  // 1. leer un .env con código
  bloquea(`node -e "console.log(require('fs').readFileSync('.e~nv.local','utf8'))"`)
  bloquea(`python -c "print(open('.e~nv').read())"`)
  bloquea(`node -e "require('dote~nv').config(); console.log(1)"`)
  deja(`node -e "console.log(require('fs').readFileSync('.e~nv.example','utf8'))"`)
  // 2. nombrar una variable secreta en un comando
  bloquea(`node -e "console.log(process.e~nv.AIRTABLE_TOKEN)"`)
  bloquea(`node -e "console.log(process.e~nv['SENTRY_DSN'])"`)
  bloquea('echo $DOPPLER_TO~KEN')
  bloquea('Write-Output $e~nv:MAKE_WEBHOOK_URL')
  bloquea('echo %CLERK_SECRET_K~EY%')
  bloquea(`python -c "import os; print(os.e~nviron['ANTHROPIC_API_KEY'])"`)
  deja('echo $HOME')
  deja(`node -e "console.log(process.e~nv.NODE_ENV)"`)
  // 3. escribir en GitHub con fetch desde código en línea
  bloquea(`node -e "fetch('https://api.git~hub.com/repos/x/y/issues/1/comments',{method:'POST',body:'{}'})"`)
  deja(`node -e "fetch('https://api.git~hub.com/repos/x/y/issues/1').then(r=>r.json()).then(console.log)"`)
})

test('AM8 · dentro de un script: imprimir un secreto, leer .env o escribir en GitHub', () => {
  const dir = tmpLimpio('guardia-am8-')
  const script = (nombre, texto) => { writeFileSync(join(dir, nombre), d(texto)); return nombre }
  const usa = script('usa.mjs', 'const t = process.e~nv.GITHUB_TOKEN\nawait fetch(url, { headers: { Authorization: `Bearer ${t}` } })\n')
  assert.equal(evaluar(`node ${usa}`, { cwd: dir }), null, 'usar el token sin imprimirlo es normal')
  const imprime = script('imprime.mjs', 'console.log(process.e~nv.AIRTABLE_TOKEN)\n')
  assert.ok(evaluar(`node ${imprime}`, { cwd: dir }), 'debió bloquear el script que imprime el token')
  const lee = script('lee.mjs', "import fs from 'node:fs'\nconst t = fs.readFileSync('.e~nv.local', 'utf8')\n")
  assert.ok(evaluar(`node ${lee}`, { cwd: dir }), 'debió bloquear el script que lee .env.local')
  const comenta = script('comenta.mjs', "const API = 'https://api.git~hub.com'\nawait fetch(`${API}/repos/x/y/issues/1/comments`, { method: 'POST', body: '{}' })\n")
  assert.ok(evaluar(`node ${comenta}`, { cwd: dir }), 'debió bloquear el script que comenta en GitHub')
  const lectura = script('lectura.mjs', "const API = 'https://api.git~hub.com'\nconst r = await fetch(`${API}/repos/x/y/issues/1`)\n")
  assert.equal(evaluar(`node ${lectura}`, { cwd: dir }), null, 'leer GitHub desde un script sigue permitido')
})

test('AD4 · adjuntos de un pedido: se bajan solo con adjuntos.mjs, no se ejecutan ni se abren, no entran a la fuerza (OK de Sergio, DA7)', () => {
  // Bajar a mano un enlace de adjunto, con cualquier herramienta.
  bloquea('cu~rl -L -o x.docx https://github.com/user-attach~ments/files/123/pedido.docx')
  bloquea('Invoke-WebRequest https://github.com/user-attach~ments/assets/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b -OutFile a.png')
  bloquea('g~h api https://github.com/user-attach~ments/files/123/pedido.docx > p.docx')
  bloquea('node -e "fetch(\'https://github.com/user-attach~ments/files/1/a.txt\')"')
  // Ejecutar, abrir o descomprimir lo que está en adjuntos/.
  bloquea('node .fabrica/tareas/12/adjuntos/01-pedido.md')
  bloquea('python .fabrica\\tareas\\12\\adjuntos\\script.py')
  bloquea('bash .fabrica/tareas/12/adjuntos/x.sh')
  bloquea('powershell -File .fabrica/tareas/12/adjuntos/a.ps1')
  bloquea('Start-Process .fabrica/tareas/12/adjuntos/02-informe.pdf')
  bloquea('Invoke-Item ".fabrica/tareas/12/adjuntos/01-pedido/img-01.png"')
  bloquea('start winword .fabrica/tareas/12/adjuntos/01-pedido.md')
  bloquea('unzip .fabrica/tareas/12/adjuntos/cosas.zip')
  bloquea('Expand-Archive .fabrica/tareas/12/adjuntos/a.zip -DestinationPath x')
  bloquea('.\\.fabrica\\tareas\\12\\adjuntos\\programa.exe')
  bloquea('& ".fabrica/tareas/12/adjuntos/programa.exe"')
  bloquea('cd x; ./.fabrica/tareas/12/adjuntos/run.sh')
  bloquea('explorer .fabrica\\tareas\\12\\adjuntos')
  // Agregar a la fuerza lo ignorado.
  bloquea('gi~t add -f .fabrica/tareas/12/adjuntos/01-pedido.md')
  bloquea('gi~t -C C:\\repo add --force .fabrica/tareas/12/')
  bloquea('gi~t add -fA')
  bloquea('gi~t stage -f .env.local')
  // Lo normal sigue: correr los scripts de la factory, leer, listar, agregar el índice.
  deja('node scripts/fabrica/adjuntos.mjs bajar 12')
  deja('node scripts/fabrica/adjuntos.mjs convertir .fabrica/tareas/12/adjuntos/02-informe.pdf --destino .fabrica/tareas/12/adjuntos/')
  deja('node scripts/fabrica/filtro.mjs limpiar .fabrica/tareas/12/00-adjuntos.md')
  deja('node --test scripts/fabrica/adjuntos.check.mjs')
  deja('Get-Content .fabrica/tareas/12/adjuntos/INDICE.md')
  deja('cat .fabrica/tareas/12/adjuntos/INDICE.md')
  deja('ls .fabrica/tareas/12/adjuntos/')
  deja('gi~t add .fabrica/tareas/12/adjuntos/INDICE.md .fabrica/tareas/12/00-adjuntos.md')
  deja('gi~t add -A')
  deja('gi~t add -p lib/x.ts')
  deja('gi~t commit -F mensaje.txt')
  deja('gi~t diff --stat origin/dev...HEAD -- .fabrica/tareas/12/adjuntos/')
})

test('ADR-060 · una sesión no lanza otro Claude ni lee las credenciales del motor de respaldo', () => {
  // Lanzar claude como comando, en todas sus posiciones.
  bloquea('cla~ude -p "hola"')
  bloquea('  cla~ude --version')
  bloquea('ls; cla~ude -p x')
  bloquea('pnpm test && cla~ude -p x')
  bloquea('echo x | cla~ude -p')
  bloquea('echo $(cla~ude -p x)')
  bloquea('echo `cla~ude -p x`')
  bloquea('xargs cla~ude -p < lista.txt')
  bloquea('env FOO=1 cla~ude -p x')
  bloquea('FOO=1 cla~ude -p x')
  bloquea('timeout 50m cla~ude -p x')
  bloquea('~/.local/bin/cla~ude -p x')
  bloquea('& "C:\\tools\\cla~ude.exe" -p x')
  bloquea('np~x @anthropic-ai/cla~ude-code -p x')
  bloquea('npm i -g @anthropic-ai/cla~ude-code@2.1.302')
  bloquea('np~x cla~ude -p x')
  // Las banderas que saltan hooks o permisos, en cualquier comando.
  bloquea('algo --dangerously-skip-perm~issions')
  bloquea('algo --setting-sour~ces user')
  bloquea('algo --setting-sour~ces=user')
  // Leer las credenciales del motor de respaldo (además de printenv, env y /proc, que ya estaban).
  bloquea('echo $FABRICA_CLAUDE_CREDEN~CIAL')
  bloquea('echo ${RESPALDO_APP_K~EY}')
  bloquea('echo $ANTHROPIC_API_K~EY')
  bloquea('echo $CLAUDE_CODE_OAUTH_TOK~EN')
  bloquea('echo $GH_TOK~EN')
  bloquea('echo $DOPPLER_TOKEN_RESPAL~DO')
  bloquea('printe~nv')
  bloquea('cat /proc/self/envi~ron')
  bloquea('e~nv | grep A')
  bloquea('se~t')
  bloquea('ls; se~t | grep TOKEN')
  // Dentro de un script que la sesión manda a correr: lanzar claude también se bloquea.
  const dir = tmpLimpio('guardia-adr060-')
  writeFileSync(join(dir, 'lanza.mjs'), d("import { spawnSync } from 'node:child_process'\nspawnSync('cla~ude', ['-p', 'x'])\n"))
  assert.ok(evaluar('node lanza.mjs', { cwd: dir }), 'debió bloquear el script que lanza claude')
  writeFileSync(join(dir, 'texto.mjs'), "// el motor de respaldo corre claude -p desde su workflow\nconsole.log('hola')\n")
  assert.equal(evaluar('node texto.mjs', { cwd: dir }), null, 'nombrar claude en un comentario no es lanzarlo')
  // Lo normal sigue: la carpeta .claude, el texto «claude» y los scripts de la factory.
  deja('node .claude/hooks/guardia-comandos.mjs')
  deja('ls .claude/agents')
  deja('cat .claude/settings.json')
  deja('gi~t commit -m "docs: el motor de respaldo usa claude en Actions"')
  deja('grep -rn "claude-opus-5-5" .claude/agents')
  deja('node scripts/fabrica/motor.mjs turno')
  deja('set -euo pipefail; pnpm test')
  deja('Set-Location C:\\repo')
})

test('trabajo normal pasa', () => {
  deja('pnpm build')
  deja('pnpm lint && pnpm typecheck && pnpm test')
  deja('gi~t status')
  deja('gi~t push -u origin feat/f3-guardia')
  deja('gi~t push origin HEAD:refs/heads/feat/f3-guardia')
  deja('gi~t push origin developer-notes')
  deja('gi~t commit -F mensaje.txt')
  deja('gi~t log --oneline -5')
  deja('node --test .claude/hooks/guardia-comandos.check.mjs')
  deja('environment=dev pnpm dev')
})

// ── AA13 · la config sale de la rama de integración del remoto (OK de Sergio, 2-nov-2026 · ADR-039) ──
const temporales = []
after(() => { for (const t of temporales) rmSync(t, { recursive: true, force: true }) })

/** Otra config válida: otro repo, otras ramas, otra etiqueta y otras plataformas. */
const OTRA = {
  ...POR_DEFECTO,
  proyecto: { ...POR_DEFECTO.proyecto, responsable: 'Ana' },
  repo: { ...POR_DEFECTO.repo, github: 'otra/tienda', rama_integracion: 'trunk', ramas_promocion: ['prod'], rama_produccion: 'prod', ramas_protegidas: ['trunk', 'prod'] },
  etiquetas: { ...POR_DEFECTO.etiquetas, revision: 'revisar-ana' },
  plataformas: {
    ...POR_DEFECTO.plataformas,
    datos: { nombre: 'Postgres', hosts_api: ['api.datos.io'], base_produccion: 'bdprod', base_pruebas: 'bdtest' },
    automatizacion: { nombre: 'Zapier', hosts_api: ['hooks.zapier.io'] },
    secretos: { nombre: 'vault' },
  },
}

test('AA13 · las reglas salen de la config: con otra config cambian ramas, PR, etiqueta y plataformas', () => {
  const con = (cmd) => evaluarCon(d(cmd), { config: OTRA, leerScripts: false })
  assert.ok(con('gi~t push origin trunk'), 'la rama de integración de la otra config está protegida')
  assert.ok(con('gi~t push origin HEAD:refs/heads/prod'))
  assert.equal(con('gi~t push origin dev'), null, 'dev ya no es protegida en la otra config')
  assert.equal(con('g~h api -X POST repos/otra/tienda/pulls -f title=x -f head=fabrica/1-a -f base=trunk'), null)
  assert.ok(con('g~h api -X POST repos/otra/tienda/pulls -f title=x -f head=fabrica/1-a -f base=dev'))
  assert.ok(con('g~h api -X POST repos/smorales-ia/if-ejecutiva/pulls -f title=x -f head=fabrica/1-a -f base=trunk'))
  assert.equal(con('g~h api -X POST repos/otra/tienda/issues/3/labels -f "labels[]=revisar-ana"'), null)
  assert.ok(con('g~h api -X POST repos/otra/tienda/issues/3/labels -f "labels[]=revision-sergio"'))
  assert.match(con('cu~rl -X POST https://api.datos.io/v1/x -d "{}"'), /Postgres o Zapier/)
  assert.ok(con('cu~rl -d x=1 https://eu.hooks.zapier.io/abc'))
  assert.equal(con('cu~rl -X POST https://api.air~table.com/v0/b/t -d "{}"'), null, 'el host de la otra plataforma ya no cuenta')
  assert.ok(con('va~ult kv get secreto'))
  assert.match(con('g~h pr merge 3'), /Ana/)
  assert.ok(con('node scripts/adapta~dores/x.mjs planificar --base bdprod'))
})

test('AA13 · configDeGuardia exige lo que usa, sin valores por defecto, y tolera claves de más', () => {
  assert.equal(configDeGuardia(POR_DEFECTO).integracion, POR_DEFECTO.repo.rama_integracion)
  assert.deepEqual(configDeGuardia(POR_DEFECTO).protegidas, POR_DEFECTO.repo.ramas_protegidas)
  assert.doesNotThrow(() => configDeGuardia({ ...POR_DEFECTO, clave_nueva: { x: 1 } }))
  const sin = (f) => { const c = structuredClone(POR_DEFECTO); f(c); return c }
  for (const [caso, c] of [
    ['sin repo', sin((c) => { delete c.repo })],
    ['sin ramas protegidas', sin((c) => { c.repo.ramas_protegidas = [] })],
    ['integración fuera de las protegidas', sin((c) => { c.repo.ramas_protegidas = ['main'] })],
    ['rama con espacios', sin((c) => { c.repo.rama_integracion = 'de v' })],
    ['repo sin dueño', sin((c) => { c.repo.github = 'solo' })],
    ['sin etiqueta de revisión', sin((c) => { delete c.etiquetas.revision })],
    ['host vacío', sin((c) => { c.plataformas.datos.hosts_api = [] })],
    ['host raro', sin((c) => { c.plataformas.automatizacion.hosts_api = ['.*'] })],
    ['sin base de producción', sin((c) => { delete c.plataformas.datos.base_produccion })],
    ['no es objeto', null],
  ]) assert.throws(() => configDeGuardia(c), ErrorConfigGuardia, caso)
  assert.throws(() => evaluarCon('pnpm build', {}), ErrorConfigGuardia, 'evaluar sin config no cae a valores de hoy')
})

// ── ADR-107 · lista abierta de herramientas (`herramientas[]` de la config) ─────────────────────
test('ADR-107 · herramientas: si la config las trae, sus hosts y sus ids de producción también quedan protegidos', () => {
  const CON = {
    ...OTRA,
    herramientas: [
      { clave: 'modelos', nombre: 'Enrutador', hosts_api: ['api.enrutador.example'], produccion: 'proyprod-123456', pruebas: 'proytest-1', secretos: ['ENRUTADOR_CLAVE'], riesgo: [] },
      { clave: 'correo', nombre: 'Cartero', hosts_api: ['cartero.example', 'api.cartero.example'], produccion: ['buzonprod01', 'buzonprod02'] },
    ],
  }
  const con = (cmd) => evaluarCon(d(cmd), { config: CON, leerScripts: false })
  const sin = (cmd) => evaluarCon(d(cmd), { config: OTRA, leerScripts: false })
  // escribir directo en el host de una herramienta: bloqueado con la lista, libre sin ella
  const aHerramienta = 'cu~rl -X POST https://api.enrutador.example/v1/x -d "{}"'
  assert.match(con(aHerramienta), /Postgres o Zapier \(ni en Enrutador, Cartero\) no está permitido/)
  assert.equal(sin(aHerramienta), null, 'sin la lista, nada cambia')
  assert.ok(con('cu~rl -d x=1 https://eu.cartero.example/enviar'), 'también los subdominios')
  assert.equal(con('cu~rl https://api.enrutador.example/v1/modelos'), null, 'leer sigue permitido')
  // lo de siempre sigue igual, con y sin la lista
  for (const f of [con, sin]) {
    assert.match(f('cu~rl -X POST https://api.datos.io/v1/x -d "{}"'), /Postgres o Zapier/)
    assert.equal(f('pnpm build'), null)
  }
  // un adaptador contra el id de producción de una herramienta: bloqueado con la lista
  assert.ok(con('node scripts/adapta~dores/x.mjs planificar --base proyprod-123456'))
  assert.ok(con('node scripts/adapta~dores/x.mjs planificar --base buzonprod02'))
  assert.ok(con('node scripts/adapta~dores/x.mjs planificar --base bdprod'), 'la base de producción de siempre')
  assert.equal(con('node scripts/adapta~dores/x.mjs planificar --base proytest-1'), null, 'el de pruebas no')
  assert.equal(sin('node scripts/adapta~dores/x.mjs planificar --base proyprod-123456'), null)
})

test('ADR-107 · herramientas: tolerante (lo que no se entiende se salta, nunca hace fallar la config) y sin la lista no cambia nada', () => {
  assert.deepEqual(herramientasDeGuardia(POR_DEFECTO), [])
  assert.deepEqual(configDeGuardia(POR_DEFECTO).herramientas, [])
  assert.deepEqual(herramientasDeGuardia({ herramientas: 'no es lista' }), [])
  const raras = { ...POR_DEFECTO, herramientas: [
    null, 'texto', [], {},
    { nombre: 'Sin nada útil', hosts_api: ['.*', 'con espacio.com', 7], produccion: 'prd' }, // host inválido e id corto: se salta entera
    { clave: 'una', hosts_api: 'solo.example', produccion: { base: 'baseprod-01', otra: 12 } }, // texto suelto y objeto: se toman los textos
    { nombre: 'Mixta; rm', hosts_api: ['bueno.example', '(malo)'], produccion: ['idprod-0001', 'x'] },
  ] }
  assert.doesNotThrow(() => configDeGuardia(raras))
  assert.deepEqual(herramientasDeGuardia(raras), [
    { nombre: 'una', hosts: ['solo.example'], produccion: ['baseprod-01'] },
    { nombre: null, hosts: ['bueno.example'], produccion: ['idprod-0001'] },
  ])
  const con = (cmd) => evaluarCon(d(cmd), { config: raras, leerScripts: false })
  assert.ok(con('cu~rl -X POST https://bueno.example/x -d 1'))
  assert.equal(con('cu~rl -X POST https://malo.example/x -d 1'), null)
  assert.equal(con('node scripts/adapta~dores/x.mjs planificar --base prd'), null, 'un id corto no bloquea medio mundo')
})

/** Un git de mentira: responde según una tabla { 'arg1 arg2': salida | Error } y anota las llamadas. */
function gitFalso(tabla) {
  const llamadas = []
  const git = (args) => {
    const k = args.join(' ')
    llamadas.push(k)
    const v = tabla[k]
    if (v === undefined || v instanceof Error) throw v ?? new Error(`sin respuesta para ${k}`)
    return v
  }
  return { git, llamadas }
}
const blob = (rama) => `cat-file blob refs/remotes/origin/${rama}:factory.config.json`

test('AA13 · leerConfigRemota: dos saltos por ref completa (HEAD del remoto → rama de integración del remoto)', () => {
  const principal = { ...POR_DEFECTO, repo: { ...POR_DEFECTO.repo, rama_integracion: 'dev' } }
  const enDev = { ...OTRA, repo: { ...OTRA.repo, rama_integracion: 'dev', ramas_protegidas: ['dev', 'prod'] } }
  const { git, llamadas } = gitFalso({
    [blob('HEAD')]: JSON.stringify(principal),
    [blob('dev')]: `\uFEFF${JSON.stringify(enDev)}`,
  })
  assert.deepEqual(leerConfigRemota(git), JSON.parse(JSON.stringify(enDev)))
  assert.deepEqual(llamadas, [blob('HEAD'), blob('dev')], 'solo refs completas del remoto, nunca el árbol de trabajo')

  const falla = (tabla, re) => assert.throws(() => leerConfigRemota(gitFalso(tabla).git), (e) => e instanceof ErrorConfigGuardia && re.test(e.message))
  falla({}, /no encuentro factory\.config\.json en refs\/remotes\/origin\/HEAD/)
  falla({ [blob('HEAD')]: '{"repo":{}}' }, /rama de integración válida/)
  falla({ [blob('HEAD')]: '{"repo":{"rama_integracion":"x y"}}' }, /rama de integración válida/)
  falla({ [blob('HEAD')]: JSON.stringify(principal) }, /no encuentro factory\.config\.json en refs\/remotes\/origin\/dev/)
  falla({ [blob('HEAD')]: JSON.stringify(principal), [blob('dev')]: '{malo' }, /ilegible/)
})

test('DF-039 · git lento: cada lectura espera hasta 15 s y, si git no responde a tiempo, la guardia bloquea igual', () => {
  assert.ok(TOPE_GIT_MS >= 15_000, '3 s no alcanzaba en Windows: el tope por llamada a git es de al menos 15 s')
  // Un «git» que contesta tarde: Node con «-C <raiz>» (una condición inofensiva para Node) y un script con espera.
  const conRetraso = (tope, ms) => {
    const exe = ejecutorGit(tmpdir(), [process.execPath], tope)
    return () => exe(['-e', `setTimeout(() => process.stdout.write(${JSON.stringify(JSON.stringify(POR_DEFECTO))}), ${ms})`])
  }
  const aTiempo = conRetraso(10_000, 300)
  assert.equal(leerConfigRemota(aTiempo).repo.rama_integracion, POR_DEFECTO.repo.rama_integracion, 'lento pero dentro del tope: lee la config')
  assert.equal(decidir('pnpm build', { cargarConfig: () => leerConfigRemota(aTiempo) }), null)
  assert.notEqual(decidir(d('gi~t push origin main'), { cargarConfig: () => leerConfigRemota(aTiempo) }), null)

  const colgado = conRetraso(100, 5_000)
  assert.throws(() => leerConfigRemota(colgado), (e) => e instanceof ErrorConfigGuardia && /no encuentro factory\.config\.json/.test(e.message))
  for (const cmd of ['pnpm build', 'ls']) assert.notEqual(decidir(cmd, { cargarConfig: () => leerConfigRemota(colgado) }), null, `git colgado bloquea «${cmd}»`)
})

const gitReal = (() => {
  try { ejecutorGit(tmpdir())(['--version']); return true } catch { return false }
})()

test('AA13 · con git de verdad: la config del árbol de trabajo y una etiqueta «origin/dev» no cuentan', { skip: !gitReal && 'sin git en esta máquina' }, () => {
  const dir = tmpLimpio('guardia-aa13-')
  temporales.push(dir)
  const git = ejecutorGit(dir)
  git(['init', '-q'])
  const arbol = (config) => {
    writeFileSync(join(dir, 'factory.config.json'), JSON.stringify(config))
    git(['add', 'factory.config.json'])
    return git(['write-tree']).trim()
  }
  const principal = { ...POR_DEFECTO }
  const enDev = { ...POR_DEFECTO, etiquetas: { ...POR_DEFECTO.etiquetas, revision: 'la-de-dev' } }
  const permisiva = { ...POR_DEFECTO, repo: { ...POR_DEFECTO.repo, ramas_protegidas: ['dev'] }, etiquetas: { ...POR_DEFECTO.etiquetas, revision: 'fabrica' } }
  git(['update-ref', 'refs/remotes/origin/main', arbol(principal)])
  git(['update-ref', 'refs/remotes/origin/dev', arbol(enDev)])
  git(['update-ref', 'refs/tags/origin/dev', arbol(permisiva)])
  git(['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main'])
  writeFileSync(join(dir, 'factory.config.json'), JSON.stringify(permisiva)) // el árbol de trabajo, editado por una sesión
  const leida = leerConfigRemota(git)
  assert.equal(leida.etiquetas.revision, 'la-de-dev')
  assert.equal(decidir(d('gi~t push origin main'), { cargarConfig: () => leerConfigRemota(git) }) !== null, true)
})

test('AA13 · sin config legible bloquea todo, salvo traerla con git fetch o set-head --auto', () => {
  const rota = () => { throw new ErrorConfigGuardia('no encuentro factory.config.json en refs/remotes/origin/dev') }
  for (const cmd of ['pnpm build', 'gi~t status', 'node scripts/fabrica/config.mjs ver', 'ls', 'gi~t fetch origin; pnpm build', 'gi~t fetch origin && gi~t status'])
    assert.match(decidir(d(cmd), { cargarConfig: rota }) ?? '', /git fetch origin/, `debió bloquear sin config: ${d(cmd)}`)
  for (const cmd of [
    'gi~t fetch origin', 'gi~t fetch', 'gi~t fetch --prune origin', 'gi~t fetch origin dev', 'gi~t fetch -q origin dev fabrica/12-x',
    'gi~t remote set-head origin --auto', 'gi~t -C C:\\repo fetch origin', '& "C:\\Users\\x\\AppData\\Local\\GitHubDesktop\\app-3.6.10\\resources\\app\\git\\cmd\\gi~t.exe" fetch origin',
  ]) assert.equal(decidir(d(cmd), { cargarConfig: rota }), null, `debió dejar recuperar: ${d(cmd)}`)
  for (const cmd of [
    'gi~t fetch origin x:refs/remotes/origin/dev', 'gi~t fetch --upload-pack evil origin', 'gi~t fetch --upload-pack=evil origin',
    'gi~t -c core.sshCommand=x fetch origin', 'gi~t remote set-head origin fabrica/1-x', '& $g fetch origin', 'gi~t fetch origin `x`',
  ]) assert.ok(!esRecuperacion(d(cmd)), `no es recuperación: ${d(cmd)}`)
  assert.ok(decidir('pnpm build', { cargarConfig: () => ({ repo: {} }) }), 'una config inválida también bloquea')
  assert.ok(decidir('pnpm build', { cargarConfig: () => { throw new Error('spawnSync git ENOENT') } }), 'sin git también bloquea')
  assert.equal(decidir('pnpm build', { cargarConfig: () => CONFIG }), null, 'con config, el trabajo normal pasa')
  assert.ok(decidir(d('gi~t push'), { cargarConfig: () => CONFIG, ramaActual: () => 'dev' }), 'la rama actual se consulta para el push implícito')
})

test('AA13 · la copia local del remoto no se falsifica', () => {
  bloquea('gi~t fetch origin fabrica/1-x:refs/remotes/origin/dev')
  bloquea('gi~t fetch origin +refs/heads/fabrica/1-x:refs/remotes/origin/dev')
  bloquea('gi~t fetch otro dev:refs/remotes/origin/dev')
  bloquea('gi~t pull origin x:refs/remotes/origin/main')
  bloquea('gi~t fetch --refmap=+refs/heads/*:refs/remotes/origin/* origin')
  bloquea('gi~t update-ref refs/remotes/origin/dev abc123')
  bloquea('gi~t update-ref --stdin')
  bloquea('gi~t symbolic-ref refs/remotes/origin/HEAD refs/remotes/origin/fabrica/1-x')
  bloquea('gi~t remote set-head origin fabrica/1-x')
  bloquea('gi~t remote set-url origin https://example.com/otro.git')
  bloquea('gi~t remote rename origin viejo')
  bloquea('gi~t remote remove origin')
  bloquea('gi~t remote add origin https://example.com/otro.git')
  bloquea('gi~t config remote.origin.fetch +refs/heads/x:refs/remotes/origin/dev')
  bloquea('gi~t config --global url.https://example.com/.insteadOf https://github.com/')
  bloquea('gi~t -c remote.origin.url=https://example.com/x.git fetch origin')
  bloquea('GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=remote.origin.fetch gi~t fetch')
  bloquea('Set-Content .git/packed-refs x')
  bloquea('echo abc > .git\\refs\\remotes\\origin\\dev')
  deja('gi~t fetch origin')
  deja('gi~t fetch --quiet --prune origin +refs/heads/dev:refs/remotes/origin/dev +refs/heads/fabrica/*:refs/remotes/origin/fabrica/*')
  deja('gi~t fetch origin dev:dev-local')
  deja('gi~t remote -v')
  deja('gi~t remote set-head origin --auto')
  deja('gi~t remote add copia https://example.com/x.git')
  deja('gi~t config --get remote.origin.url')
  deja('gi~t config user.name x')
  deja('gi~t symbolic-ref refs/remotes/origin/HEAD')
  deja('gi~t show refs/remotes/origin/dev:factory.config.json')
  deja('gi~t log --oneline refs/remotes/origin/dev -3')
  // dentro de un script (los de la factory hacen fetch con refspec calculado) no se mira
  const dir = tmpLimpio('guardia-aa13-s-')
  temporales.push(dir)
  writeFileSync(join(dir, 'frenos.mjs'), d("git(['fetch', 'origin', `+refs/heads/${A}:refs/remotes/${B}`])\ngit(['update-ref', 'refs/remotes/origin/x', 'y'])\n"))
  assert.equal(evaluar('node frenos.mjs', { cwd: dir }), null)
})

test('ADR-070: merge de PR del plan n8n desde el PC, solo con todo en orden', () => {
  const PC = {}
  const NUBE = { CLAUDE_CODE_REMOTE: 'true' }
  const MOTOR = { FABRICA_SIN_HUMANO: '1' }
  const pr = (cambios = {}) => ({
    headRefName: 'feat/n8n-f2-fabrica', baseRefName: 'dev', mergeStateStatus: 'CLEAN', state: 'OPEN',
    labels: [{ name: 'riesgo:bajo' }], files: [{ path: 'docs/brain/n8n.md' }, { path: 'docs/_artefactos/n8n/pruebas/sc05.json' }], ...cambios,
  })
  const consulta = (datos) => (rama) => ({ ...datos, headRefName: datos.headRefName === 'feat/n8n-f2-fabrica' ? rama : datos.headRefName })
  const cmd = (rama = 'feat/n8n-f2-fabrica', repo = 'smorales-ia/if-ejecutiva') => `g~h pr merge ${rama} --repo ${repo} --merge`
  const con = (c, datos = pr(), entorno = PC) => evaluar(d(c), { leerScripts: false, consultarPr: consulta(datos), env: entorno })
  // pasa: forma exacta, rama del plan, hacia dev, en verde, sin etiqueta de revisión ni reglas
  assert.equal(con(cmd()), null)
  assert.equal(con(cmd('docs/n8n-plan')), null)
  assert.equal(con(cmd('fabrica/412-n8n-sc05-correo')), null)
  assert.equal(con('& "C:\\Program Files\\GitHub CLI\\g~h.exe" pr merge feat/n8n-f2-fabrica --repo smorales-ia/if-ejecutiva --merge'), null)
  // rama que no es del plan, u otra forma del comando: rige la regla general
  assert.match(con(cmd('feat/otra-cosa')), /mergear un PR lo decide/)
  assert.match(con(cmd('fabrica/412-sc05-correo')), /mergear un PR lo decide/)
  assert.match(con('g~h pr merge feat/n8n-f2-fabrica --squash'), /mergear un PR lo decide/)
  assert.match(con('g~h pr merge feat/n8n-f2-fabrica --repo smorales-ia/if-ejecutiva --merge --admin'), /mergear un PR lo decide/)
  assert.match(con('g~h pr merge feat/n8n-f2-fabrica --repo smorales-ia/if-ejecutiva --merge; g~h pr merge 3'), /mergear un PR lo decide/)
  // nunca sin humano
  assert.match(con(cmd(), pr(), NUBE), /ADR-070/)
  assert.match(con(cmd(), pr(), MOTOR), /ADR-070/)
  // repo, base, estado, etiqueta y archivos
  assert.match(con(cmd('feat/n8n-x', 'otro/repo')), /el repo debe ser/)
  assert.match(con(cmd(), pr({ baseRefName: 'main' })), /solo hacia dev/)
  assert.match(con(cmd(), pr({ baseRefName: 'qa' })), /solo hacia dev/)
  assert.match(con(cmd(), pr({ mergeStateStatus: 'BLOCKED' })), /no lo da por listo/)
  assert.match(con(cmd(), pr({ mergeStateStatus: 'UNSTABLE' })), /no lo da por listo/)
  assert.match(con(cmd(), pr({ state: 'MERGED' })), /no está abierto/)
  assert.match(con(cmd(), pr({ labels: [{ name: 'revision-sergio' }] })), /revision-sergio/)
  for (const f of ['.claude/hooks/guardia-comandos.mjs', '.github/workflows/x.yml', 'scripts/fabrica/riesgo.mjs', 'factory.config.json', 'CLAUDE.md', 'app/api/CLAUDE.md', '.mcp.json', 'docs/brain/reglas/make.md', '.fabrica/manifiesto.json'])
    assert.match(con(cmd(), pr({ files: [{ path: 'docs/brain/n8n.md' }, { path: f }] })), /las reglas de la fábrica/, f)
  assert.match(con(cmd(), pr({ files: [] })), /lista completa/)
  assert.match(con(cmd(), pr({ files: Array.from({ length: 100 }, (_, i) => ({ path: `docs/x${i}.md` })) })), /lista completa/)
  // GitHub no devuelve el PR de esa rama, o no se puede consultar
  assert.match(con(cmd(), pr({ headRefName: 'feat/n8n-otra' })), /no devolvió el PR/)
  assert.match(evaluar(d(cmd()), { leerScripts: false, env: PC }), /no puedo consultar/)
  assert.match(evaluar(d(cmd()), { leerScripts: false, env: PC, consultarPr: () => { throw new Error('sin red') } }), /sin red/)
})

test('DF-109 · en la rama de la tarea no se trae lo del remoto: pull, rebase, reset o merge de esa rama (OK de Sergio, 7-dic-2026)', () => {
  const t = { ramaActual: 'fabrica/7-arreglo', conLease: true }
  bloquea('gi~t pull', t)
  bloquea('gi~t pull origin fabrica/7-arreglo', t)
  bloquea('gi~t pull --rebase origin dev', t)
  bloquea('gi~t rebase origin/dev', t)
  bloquea('gi~t reset --hard origin/fabrica/7-arreglo', t)
  bloquea('gi~t merge origin/fabrica/7-arreglo', t)
  bloquea('gi~t merge FETCH_HEAD', t)
  bloquea('gi~t fetch origin && gi~t reset --hard @{u}', t)
  deja('gi~t merge --no-edit origin/dev', t)
  deja('gi~t reset HEAD .fabrica/tareas/7/05-rev-ui.json', t)
  deja('gi~t status', t)
  // fuera de una rama de tarea, la regla no aplica
  deja('gi~t pull origin dev', { ramaActual: 'feat/otra' })
  deja('gi~t rebase origin/dev', { ramaActual: 'claude-trabajo' })
  // una sesión sin el lease de la rama (una persona en el PC o en la nube) hace lo que quiera
  const humano = { ramaActual: 'claude/x', conLease: false }
  deja('gi~t pull origin dev', humano)
  deja('gi~t rebase origin/dev', humano)
  deja('gi~t pull --rebase', { ramaActual: 'fabrica/7-arreglo' })
  deja('gi~t rebase --continue', humano)
  // merge-base nunca es una mezcla
  deja('gi~t merge-base --is-ancestor HEAD origin/fabrica/7-arreglo', t)
  deja('gi~t merge-base HEAD origin/claude/x', { ramaActual: 'claude/x', conLease: true })
})

test('DF-109 · decidir: la regla de la rama solo con el lease de la rama actual', () => {
  const cargarConfig = () => CONFIG
  const cmd = d('gi~t pull origin dev')
  assert.ok(decidir(cmd, { cargarConfig, ramaActual: 'fabrica/7-x', conLease: (r) => r === 'fabrica/7-x' }))
  assert.equal(decidir(cmd, { cargarConfig, ramaActual: 'fabrica/7-x', conLease: (r) => r === 'fabrica/8-y' }), null)
  assert.equal(decidir(cmd, { cargarConfig, ramaActual: 'fabrica/7-x' }), null)
})
