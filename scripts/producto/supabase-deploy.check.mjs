// Contrato de RF-39 (Spec §4.3 · §12.4 · ADR-004): cómo llega `supabase/` a cada proyecto por GitHub Actions.
// Lee `.github/workflows/supabase-test.yml` y `supabase-deploy.yml` como texto (runner de Node, sin dependencias,
// sin red) y fija lo que no debe cambiar sin querer: el PR solo valida (lint y pgTAP contra la base local, sin
// secretos), el despliegue solo corre desde `dev` y `main`, no hay `qa`, los secretos entran por el environment y, si
// faltan, el job avisa y no despliega. Corre en `pnpm test:hooks`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const leer = (nombre) => readFileSync(join(RAIZ, '.github', 'workflows', nombre), 'utf8')
const TEST = leer('supabase-test.yml')
const DEPLOY = leer('supabase-deploy.yml')
const ARCHIVOS = [['supabase-test.yml', TEST], ['supabase-deploy.yml', DEPLOY]]

/** Las líneas de un workflow sin sus comentarios: fuera las de solo comentario y el « # …» del final de una línea. */
const lineas = (texto) => texto.split('\n').filter((l) => !/^\s*#/.test(l)).map((l) => l.replace(/\s+#\s.*$/, ''))

/** Nombres de los jobs de un workflow, en orden. */
function jobs(texto) {
  const ls = lineas(texto)
  return ls.slice(ls.indexOf('jobs:') + 1).map((l) => /^ {2}([\w-]+):\s*$/.exec(l)?.[1]).filter(Boolean)
}

/** Las líneas de un job: desde `  <nombre>:` hasta el job siguiente o el fin del archivo. */
function job(texto, nombre) {
  const ls = lineas(texto)
  const i = ls.indexOf(`  ${nombre}:`)
  if (i < 0) return []
  const resto = ls.slice(i + 1)
  const fin = resto.findIndex((l) => /^ {0,2}\S/.test(l))
  return [ls[i], ...(fin < 0 ? resto : resto.slice(0, fin))]
}

/** El texto del `run:` de un paso: su línea, o el bloque que sigue a `run: |`. */
function runDe(ls) {
  const i = ls.findIndex((l) => /^\s+(- )?run:/.test(l))
  if (i < 0) return ''
  const valor = ls[i].replace(/^\s+(- )?run:\s*/, '')
  if (valor !== '|') return valor
  const sangria = ls[i].search(/\S/)
  const cuerpo = []
  for (const l of ls.slice(i + 1)) {
    if (l.trim() !== '' && l.search(/\S/) <= sangria) break
    cuerpo.push(l)
  }
  return cuerpo.join('\n')
}

/** Los pasos de un job, cada uno con sus líneas, su `if:` y el texto de su `run:`. */
function pasos(lineasDelJob) {
  const grupos = []
  for (const l of lineasDelJob) {
    if (/^ {6}- /.test(l)) grupos.push([l])
    else if (grupos.length) grupos.at(-1).push(l)
  }
  return grupos.map((ls) => ({ lineas: ls, si: ls.find((l) => /^\s+if:/.test(l)) ?? '', run: runDe(ls) }))
}

/** Los eventos de `on:` con sus `branches:` (cuando las traen en una línea `[a, b]`). */
function disparadores(texto) {
  const ls = lineas(texto)
  const eventos = {}
  let actual = null
  for (const l of ls.slice(ls.indexOf('on:') + 1)) {
    if (/^\S/.test(l)) break
    const evento = /^ {2}([a-z_]+):/.exec(l)
    if (evento) { actual = evento[1]; eventos[actual] = {}; continue }
    const ramas = /^ {4}branches:\s*\[(.*)\]\s*$/.exec(l)
    if (ramas && actual) eventos[actual].branches = ramas[1].split(',').map((x) => x.trim())
  }
  return eventos
}

/** C2 · problemas de la condición del job `desplegar` (lista vacía = cumple). */
function revisarDesplegar(texto) {
  const d = job(texto, 'desplegar')
  if (!d.length) return ['falta el job `desplegar`']
  const si = d.find((l) => /^ {4}if:/.test(l)) ?? ''
  const problemas = []
  for (const pide of ["github.ref_name == 'dev'", "github.ref_name == 'main'", "'push'", "'workflow_dispatch'"])
    if (!si.includes(pide)) problemas.push(`desplegar: su \`if:\` no trae ${pide} (solo se despliega desde dev y main, por push o a mano)`)
  if (si.includes('pull_request')) problemas.push('desplegar: su `if:` nombra pull_request (un PR nunca despliega)')
  return problemas
}

test('C1 · el PR corre db lint contra la base local', () => {
  const ps = pasos(job(TEST, 'pgtap'))
  const donde = (parte) => ps.findIndex((p) => p.run.includes(parte))
  const lint = donde('pnpm supabase db lint')
  assert.ok(lint >= 0, 'el job `pgtap` no tiene un paso con `pnpm supabase db lint`')
  assert.ok(ps[lint].run.includes('--fail-on error'), 'el lint debe dejar el PR en rojo solo con un error (`--fail-on error`)')
  const reset = donde('pnpm supabase db reset')
  assert.ok(reset >= 0 && reset < lint, 'el lint va después de `pnpm supabase db reset`')
  assert.ok(lint < donde('pnpm supabase stop'), 'el lint va antes de `pnpm supabase stop`')
  for (const no of ['--linked', '--db-url', 'secrets.'])
    assert.ok(!ps[lint].run.includes(no), `el lint corre contra la base local: su \`run:\` no puede traer ${no}`)
})

test('C2 · desplegar solo desde dev y main', () => {
  assert.deepEqual(revisarDesplegar(DEPLOY), [])
  const si = job(DEPLOY, 'desplegar').find((l) => /^ {4}if:/.test(l))
  assert.ok(!si.includes('pull_request'))
  // Dato inventado: la condición de antes de RF-39, que dejaba entrar un «Run workflow» lanzado desde otra rama.
  const viejo = ['jobs:', '  validar:', '    name: validar', '  desplegar:', '    name: desplegar', "    if: ${{ github.event_name == 'push' }}", '    needs: validar', ''].join('\n')
  const problemas = revisarDesplegar(viejo)
  assert.ok(problemas.length > 0 && problemas.every((p) => p.includes('desplegar')), 'la condición vieja debe fallar nombrando el job')
  assert.ok(revisarDesplegar('jobs:\n  validar:\n    name: validar\n').some((p) => p.includes('desplegar')))
})

test('C3 · solo dev y main, sin qa', () => {
  const t = disparadores(TEST)
  const d = disparadores(DEPLOY)
  assert.deepEqual(t.pull_request?.branches, ['dev', 'main'])
  assert.deepEqual(d.pull_request?.branches, ['dev', 'main'])
  assert.deepEqual(d.push?.branches, ['dev', 'main'])
  assert.equal('push' in t, false, 'supabase-test.yml no corre en push')
  for (const [nombre, texto] of ARCHIVOS) {
    const ls = lineas(texto)
    assert.deepEqual(ls.filter((l) => /^\s*(branches|environment):/.test(l) && /\bqa\b/.test(l)), [], `${nombre} nombra qa (ADR-004)`)
    assert.ok(!ls.some((l) => l.includes('pull_request_target')), `${nombre} no puede usar pull_request_target`)
  }
})

test('C4 · un PR solo valida', () => {
  const prohibido = ['secrets.', 'environment:', 'supabase link', 'db push', 'functions deploy', '--remote']
  for (const [archivo, nombre, texto] of [['supabase-deploy.yml', 'validar', DEPLOY], ['supabase-test.yml', 'pgtap', TEST]]) {
    const cuerpo = job(texto, nombre).join('\n')
    assert.ok(cuerpo.length > 0, `${archivo} no tiene el job \`${nombre}\``)
    for (const no of prohibido) assert.ok(!cuerpo.includes(no), `${archivo}: el job \`${nombre}\` corre en un PR y trae «${no}»`)
  }
})

test('C5 · secretos por environment y CLI fijada', () => {
  const d = job(DEPLOY, 'desplegar')
  const ambiente = d.find((l) => /^ {4}environment:/.test(l)) ?? ''
  assert.ok(ambiente.includes("github.ref_name == 'main' && 'produccion'"), 'main despliega con el environment `produccion`')

  const env = []
  for (const l of d.slice(d.findIndex((x) => /^ {4}env:\s*$/.test(x)) + 1)) {
    if (!/^ {6}\S/.test(l)) break
    env.push(l)
  }
  for (const secreto of ['SUPABASE_ACCESS_TOKEN', 'SUPABASE_DB_PASSWORD', 'SUPABASE_PROJECT_REF'])
    assert.ok(env.some((l) => l.includes(`secrets.${secreto}`)), `falta secrets.${secreto} en el \`env:\` de desplegar`)
  const fuera = ARCHIVOS.flatMap(([, texto]) => lineas(texto)).filter((l) => l.includes('secrets.') && !env.includes(l))
  assert.deepEqual(fuera, [], 'un secreto solo entra por el bloque `env:` del job desplegar')

  for (const [nombre, texto] of ARCHIVOS) {
    const corridas = jobs(texto).flatMap((j) => pasos(job(texto, j))).flatMap((p) => p.run.split('\n')).map((l) => l.trim()).filter(Boolean)
    assert.ok(corridas.some((l) => l.includes('pnpm supabase ')), `${nombre} no llama a la CLI`)
    for (const l of corridas) {
      assert.ok(!l.includes('${{'), `${nombre}: nada se interpola dentro de un \`run:\` («${l}»)`)
      assert.ok(!l.startsWith('supabase ') && !l.includes('npx supabase') && !l.includes('supabase@latest'), `${nombre}: la CLI se llama siempre \`pnpm supabase\` («${l}»)`)
    }
  }
})

test('C6 · sin secretos avisa y no despliega', () => {
  const ps = pasos(job(DEPLOY, 'desplegar'))
  for (const orden of ['pnpm supabase db push', 'pnpm supabase functions deploy']) {
    const paso = ps.find((p) => p.run.includes(orden))
    assert.ok(paso, `falta el paso con \`${orden}\``)
    assert.ok(paso.si.includes("steps.secretos.outputs.listos == '1'"), `el paso con \`${orden}\` solo corre con los secretos listos`)
  }
  const secretos = ps.find((p) => p.lineas.some((l) => /^\s+id:\s*secretos\s*$/.test(l)))
  assert.ok(secretos, 'falta el paso `id: secretos`')
  const sinSecretos = secretos.run.indexOf('listos=0')
  assert.ok(sinSecretos >= 0 && sinSecretos < secretos.run.indexOf('listos=1'), 'sin secretos el paso escribe listos=0')
  // prd todavía no existe (Spec §12.4): en `main` avisa con un notice, no con un error.
  const enMain = secretos.run.indexOf('"$RAMA" = "main"')
  assert.ok(enMain >= 0, 'el paso mira si la rama es main')
  const ramaMain = secretos.run.slice(enMain, secretos.run.indexOf('else', enMain))
  assert.ok(ramaMain.includes('::notice::'), 'en main, sin secretos, avisa con ::notice::')
})
