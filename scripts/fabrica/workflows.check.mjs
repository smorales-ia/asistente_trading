// Revisión de forma de los workflows de GitHub (.github/workflows/*.yml). Node puro, sin dependencias:
//   node --test scripts/fabrica/workflows.check.mjs
//
// Nació el 1-nov-2026: al quitar una línea de fabrica-disparo.yml quedaron dos claves en la misma línea
// («DISPARO_SIMULAR: … run: node …»). El YAML quedó inválido, GitHub dejó de disparar la factory y el gate
// no lo vio. Sin un parser de YAML (no hay dependencias nuevas), se buscan los errores que sí se pueden ver
// por línea: dos claves pegadas, tabuladores y un bloque `steps` sin `run` ni `uses`.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { reaccionaALatido, workflowsQueReaccionan } from './workflows-latido.mjs'

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '.github', 'workflows')
const CLAVES = '(?:run|uses|with|env|name|if|id|shell|timeout-minutes|environment|runs-on|steps|needs|permissions|concurrency)'
// «clave: valor   otraClave: …» en una misma línea (lo que dejó roto fabrica-disparo.yml).
const CLAVE_PEGADA = new RegExp(`^\\s*-?\\s*[\\w-]+:\\s+\\S.*?\\s{2,}${CLAVES}:(\\s|$)`)

/** Problemas de forma de un workflow (lista vacía = bien). */
export function revisarWorkflow(texto) {
  const p = []
  const lineas = String(texto).split(/\r?\n/)
  let enBloque = null // sangría del `run: |` en curso: dentro de un script no se revisan claves
  lineas.forEach((l, i) => {
    const n = i + 1
    const sangria = l.match(/^\s*/)[0].length
    if (enBloque !== null) {
      if (l.trim() === '' || sangria > enBloque) return
      enBloque = null
    }
    if (/\t/.test(l)) p.push(`línea ${n}: tiene un tabulador (YAML solo admite espacios)`)
    if (CLAVE_PEGADA.test(l)) p.push(`línea ${n}: dos claves en la misma línea («${l.trim().slice(0, 80)}»)`)
    if (/^\s*-?\s*run:\s*[|>][-+]?\s*$/.test(l)) enBloque = sangria
  })
  // cada paso (`- name:` dentro de steps) debe tener `run:` o `uses:` antes del paso siguiente
  const pasos = texto.split(/\n(?=\s*- name:)/).slice(1)
  for (const paso of pasos) {
    const cuerpo = paso.split(/\n\s{0,4}[\w-]+:\s*\n/)[0] // hasta la siguiente clave de nivel job
    if (/^\s*- name:/.test(cuerpo) && !/\n?\s*(run|uses):/.test(cuerpo.split('\n').slice(1).join('\n')) && !/^\s*- name:.*\b(run|uses):/.test(cuerpo))
      p.push(`el paso «${cuerpo.split('\n')[0].replace(/^\s*- name:\s*/, '').slice(0, 60)}» no tiene run ni uses`)
  }
  return p
}

const ENTRE_COMILLAS = /'(?:[^']|'')*'|"(?:[^"\\]|\\.)*"/
const COMILLAS_AL_PRINCIPIO = new RegExp(`^(?:${ENTRE_COMILLAS.source})`)
const COMILLAS_EN_CUALQUIER_PARTE = new RegExp(ENTRE_COMILLAS.source, 'g')

/**
 * Valores que un « #» sin comillas corta (lista vacía = bien). En YAML, un espacio seguido de «#» empieza un comentario
 * dentro de un valor sin comillas: lo que sigue se pierde sin aviso (12-dic-2026: el `run-name` de fabrica-cierre.yml
 * quedó en «${{ … format('cierre del PR», GitHub dio el archivo por inválido y el cierre dejó de correr).
 * Un comentario al final de la línea se acepta si se ve como comentario: «# » con espacio y el valor de antes completo
 * (sin un `${{` abierto). Entre comillas y dentro de un bloque `|` o `>` el «#» es texto.
 */
export function valoresCortados(texto) {
  const p = []
  let bloque = null // columna de la clave que abrió el bloque `|` o `>` en curso
  String(texto).split(/\r?\n/).forEach((l, i) => {
    const sangria = l.match(/^\s*/)[0].length
    if (bloque !== null) {
      if (l.trim() === '' || sangria > bloque) return
      bloque = null
    }
    if (/^\s*(#|$)/.test(l)) return
    const [, guiones, clave] = l.match(/^(\s*(?:- +)*)((?:[\w.-]+|'[^']*'|"[^"]*"):(?:\s+|$))?/)
    const valor = l.slice(guiones.length + (clave?.length ?? 0))
    if (/^[|>][-+\d]*\s*(#.*)?$/.test(valor)) { bloque = clave ? guiones.length : sangria; return }
    // lo que va entre comillas se tapa: al principio del valor o, en una lista o un mapa en línea, en cualquier parte
    const tapar = (x) => '_'.repeat(x.length)
    const v = valor.replace(/^[[{]/.test(valor) ? COMILLAS_EN_CUALQUIER_PARTE : COMILLAS_AL_PRINCIPIO, tapar)
    const corte = v.search(/\s+#/)
    if (corte < 0) return
    const antes = v.slice(0, corte)
    const expresionAbierta = antes.lastIndexOf('${{') > antes.lastIndexOf('}}')
    if (expresionAbierta || !/^\s+#+(\s|$)/.test(v.slice(corte)))
      p.push(`línea ${i + 1}: un « #» sin comillas corta el valor en «${valor.slice(0, corte).slice(-60)}» (pon el valor entre comillas; si es un comentario, escríbelo «# » con espacio)`)
  })
  return p
}

test('detecta dos claves pegadas en una línea y tabuladores (el error de fabrica-disparo.yml del 1-nov)', () => {
  const malo = [
    'jobs:', '  disparo:', '    steps:', '      - name: Encender', '        env:',
    '          DISPARO_SIMULAR: ${{ vars.FABRICA_DISPARO_SIMULAR }}        run: node scripts/fabrica/disparo.mjs',
  ].join('\n')
  assert.ok(revisarWorkflow(malo).some((x) => /dos claves en la misma línea/.test(x)))
  assert.ok(revisarWorkflow('jobs:\n\tgate: x').some((x) => /tabulador/.test(x)))
  assert.ok(revisarWorkflow('jobs:\n  a:\n    steps:\n      - name: Sin nada\n        env:\n          X: y\n').some((x) => /no tiene run ni uses/.test(x)))
})

test('no confunde el texto de un script `run: |` con claves', () => {
  const bien = [
    'jobs:', '  a:', '    steps:', '      - name: Script', '        run: |',
    '          echo "algo: valor   run: no es una clave"', '          gh api x --jq \'.a\'', '      - name: Otro', '        uses: actions/checkout@abc',
  ].join('\n')
  assert.deepEqual(revisarWorkflow(bien), [])
})

// DF-057 (5-nov-2026, PR #254): la vigencia de la auditoría la decide auditoria-vigente.mjs (de la base); el nivel
// efectivo es el mayor entre riesgo.mjs y el juicio de 07-riesgo.json; medio entra solo a la integración, alto nunca.
test('auto-merge.yml: auditoría con auditoria-vigente.mjs, juicio de 07-riesgo.json y auto-merge con bajo o medio (DF-057)', () => {
  const t = readFileSync(join(DIR, 'auto-merge.yml'), 'utf8')
  const codigo = t.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n') // sin comentarios
  assert.match(codigo, /node scripts\/fabrica\/auditoria-vigente\.mjs "\$BASE_SHA" "\$HEAD_SHA"/)
  assert.doesNotMatch(codigo, /diff-tree --cc/)
  assert.doesNotMatch(codigo, /--name-only[^\n]*--cc|--cc[^\n]*--name-only/)
  // el juicio se lee del HEAD como dato y se valida
  assert.match(codigo, /07-riesgo\.json/)
  assert.match(codigo, /git show "\$\{HEAD_SHA\}:\$\{f\}"/)
  assert.match(codigo, /case "\$n" in\s*\n?\s*bajo\|medio\|alto\)/)
  // el nivel efectivo: el mayor; el comentario dice los tres
  assert.match(codigo, /efectivo=\$juicio/)
  assert.match(codigo, /script \$\{NIVEL_SCRIPT\} · juicio \$\{NIVEL_JUICIO\} · efectivo \$\{NIVEL\}/)
  // medio activa el auto-merge; alto nunca
  assert.match(codigo, /"\$NIVEL" = "medio" \]; then elegible=si/)
  assert.doesNotMatch(codigo, /"\$NIVEL" = "alto" \]; then elegible=si/)
  assert.match(codigo, /elif \[ "\$NIVEL" = "alto" \]; then decision="Sin auto-merge: riesgo alto/)
  const alto = codigo.indexOf('elif [ "$NIVEL" = "alto" ]; then decision=')
  const medio = codigo.indexOf('"$NIVEL" = "medio" ]; then elegible=si')
  const checks = codigo.indexOf('"$EXIGE_CHECKS" != "true" ]; then decision=')
  assert.ok(alto > 0 && checks > alto && medio > checks, 'medio se decide después de alto, la etiqueta de revisión y los checks')
  // nada del evento interpolado dentro de run: (la regla del repo)
  let enRun = null
  t.split(/\r?\n/).forEach((l, i) => {
    const sangria = l.match(/^\s*/)[0].length
    if (enRun !== null && l.trim() !== '' && sangria <= enRun) enRun = null
    if (enRun !== null) assert.doesNotMatch(l, /\$\{\{/, `línea ${i + 1}: \${{ … }} dentro de run:`)
    if (/^\s*-?\s*run:\s*[|>][-+]?\s*$/.test(l)) enRun = sangria
  })
})

// DF-107 (llave de tanda): una tanda sigue siendo «alto» y nunca entra sola, salvo la que nombra una llave que está
// en la BASE del PR y solo si el juez de la base (llave.mjs juzgar) dice que todo calza.
test('auto-merge.yml: la llave de tanda se juzga con el script de la base y nunca convierte «alto» en elegible por el nivel (DF-107)', () => {
  const t = readFileSync(join(DIR, 'auto-merge.yml'), 'utf8')
  const codigo = t.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n')
  // el juez sale de la base, mira la llave de la base y recibe todo como datos
  assert.match(codigo, /git cat-file -e "\$\{BASE_SHA\}:\.fabrica\/llave\.json"/)
  assert.match(codigo, /node scripts\/fabrica\/llave\.mjs juzgar "\$BASE_SHA" "\$HEAD_SHA" --rama "\$HEAD_REF" --issue "\$issue" --auditoria "\$\{AUDITORIA:-error\}"/)
  assert.match(codigo, /gh api "repos\/\$REPO\/issues\/\$ids" > "\$issue"/, 'el issue de la tarea se lee de la API, como dato')
  // sin llave en la base o si el juez falla, no aplica (la salida parte en «no aplica»)
  assert.match(codigo, /echo '\{"aplica":false,"entra":false,"en_curso":false,"motivos":\[\]\}' > "\$salida"/)
  assert.match(codigo, /aplica=\$\(jq -r '\.aplica == true' "\$salida" 2>\/dev\/null \|\| echo false\)/)
  assert.match(codigo, /entra=\$\(jq -r '\.aplica == true and \.entra == true' "\$salida" 2>\/dev\/null \|\| echo false\)/)
  // el carril de la llave va después del borrador y antes del camino de siempre
  const borrador = codigo.indexOf('if [ "$ES_BORRADOR" = "true" ]; then')
  const llave = codigo.indexOf('elif [ "$LLAVE_APLICA" = "true" ]; then')
  const alto = codigo.indexOf('elif [ "$NIVEL" = "alto" ]; then decision=')
  assert.ok(borrador > 0 && llave > borrador && alto > llave)
  const carril = codigo.slice(llave, codigo.indexOf('\n          else\n', llave))
  // dentro del carril: entra solo con el juez en «entra», sin la etiqueta de revisión y con el ruleset exigiendo los checks
  assert.match(carril, /if \[ "\$LLAVE_ENTRA" = "true" \]; then/)
  assert.match(carril, /elif \[ "\$TIENE_REVISION" = "true" \]; then decision="Sin auto-merge/)
  assert.match(carril, /elif \[ "\$EXIGE_CHECKS" = "true" \]; then elegible=si/)
  assert.equal((carril.match(/elegible=si/g) ?? []).length, 1, 'una sola puerta de entrada en el carril de la llave')
  // si no entra y no está en curso: etiqueta de revisión y el motivo
  assert.match(carril, /elif \[ "\$LLAVE_EN_CURSO" = "true" \]; then/)
  assert.match(carril, /else\s+poner "\$ETQ_REVISION"\s+TIENE_REVISION=true\s+decision="Sin auto-merge: [^"]*no cumple lo que pide la llave/)
  // el carril no mira el nivel de riesgo (ni lo usa para entrar)
  assert.doesNotMatch(carril, /\$NIVEL/)
  // y el paso que juzga no lleva nada del evento interpolado en su script
  const paso = t.split(/\n(?=\s*- name:)/).find((p) => /Juzgar la llave de tanda/.test(p))
  assert.ok(paso && /if: \$\{\{ steps\.tarea\.outputs\.carril == 'tarea' \}\}/.test(paso))
  assert.doesNotMatch(paso.split('run: |')[1], /\$\{\{/)
})

// ── DF-060 · motor de respaldo y vigía (C13) ──────────────────────────────────────────────────
const sinComentarios = (t) => t.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n')
/** Bloque de nivel superior `clave:` (hasta la siguiente clave sin sangría). */
const bloque = (t, clave) => (new RegExp(`^${clave}:[^\\n]*\\n((?:[ \\t]+[^\\n]*\\n|\\s*\\n)*)`, 'm').exec(t + '\n') ?? [, ''])[1]
/** Pasos del workflow: texto de cada `- name:` hasta el siguiente. */
const pasos = (t) => t.split(/\n(?=\s*- name:)/).slice(1)
/** Env de un paso (las líneas con más sangría que `env:`). */
function envDelPaso(paso) {
  const l = paso.split('\n')
  const i = l.findIndex((x) => /^\s*env:\s*$/.test(x))
  if (i < 0) return ''
  const s = l[i].match(/^\s*/)[0].length
  const out = []
  for (const x of l.slice(i + 1)) { if (x.trim() && x.match(/^\s*/)[0].length <= s) break; out.push(x) }
  return out.join('\n')
}
/** Problemas de `${{ … }}` dentro de un `run: |` (la regla del repo: datos y secretos por `env:`). */
function interpolacionEnRun(t) {
  const p = []
  let enRun = null
  t.split(/\r?\n/).forEach((l, i) => {
    const sangria = l.match(/^\s*/)[0].length
    if (enRun !== null && l.trim() !== '' && sangria <= enRun) enRun = null
    if (enRun !== null && /\$\{\{/.test(l)) p.push(`línea ${i + 1}: \${{ … }} dentro de run:`)
    if (/^\s*-?\s*run:\s*[|>][-+]?\s*$/.test(l)) enRun = sangria
    else if (/^\s*-?\s*run:\s*\S/.test(l) && /\$\{\{/.test(l)) p.push(`línea ${i + 1}: \${{ … }} dentro de run:`)
  })
  return p
}
const PROHIBIDO = [/pull_request_target/, /issue_comment/, /bypassPermissions/, /dangerously-skip-permissions/, /--bare\b/, /RETRY_WATCHDOG/]
const SECRETOS_FUERA_DE_CLAUDE = [/DOPPLER_TOKEN/, /RESPALDO_APP_KEY/, /GITHUB_TOKEN/, /github\.token/]

export function revisarMotor(texto) {
  const p = []
  const t = sinComentarios(texto)
  const on = bloque(t, 'on')
  if (!/^\s+workflow_dispatch:/m.test(on)) p.push('fabrica-motor: se lanza solo con workflow_dispatch')
  for (const ev of ['push', 'pull_request', 'pull_request_target', 'issues', 'issue_comment', 'schedule', 'workflow_run'])
    if (new RegExp(`^\\s+${ev}:`, 'm').test(on)) p.push(`fabrica-motor: no debe dispararse por «${ev}»`)
  if (!/^\s+environment:\s*fabrica-respaldo\s*$/m.test(t)) p.push('fabrica-motor: falta environment: fabrica-respaldo')
  if (!/^concurrency:\s*\n\s+group:\s*fabrica-respaldo\s*\n\s+cancel-in-progress:\s*false/m.test(t)) p.push('fabrica-motor: falta la fila única (concurrency fabrica-respaldo, sin cancelar)')
  for (const re of PROHIBIDO) if (re.test(t)) p.push(`fabrica-motor: aparece ${re.source}`)
  for (const m of t.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) if (!/@[0-9a-f]{40}$/.test(m[1])) p.push(`fabrica-motor: acción sin SHA «${m[1]}»`)
  for (const m of t.matchAll(/timeout-minutes:\s*(\d+)/g)) if (Number(m[1]) > 60) p.push(`fabrica-motor: timeout-minutes ${m[1]} > 60`)
  if (!/timeout-minutes:\s*\d+/.test(t)) p.push('fabrica-motor: falta timeout-minutes')
  // el env del job vale para todos los pasos: ahí no puede ir ningún secreto
  const job = /\n {4}env:\s*\n((?: {6,}[^\n]*\n)+)/.exec(t)?.[1] ?? ''
  if (/secrets\./.test(job)) p.push('fabrica-motor: el env del job no puede tener secretos (llegarían al paso de claude)')
  const conClaude = pasos(t).filter((x) => /(^|\s)claude -p\b/m.test(x))
  if (!conClaude.length) p.push('fabrica-motor: ningún paso corre claude -p')
  for (const paso of conClaude) {
    const nombre = paso.split('\n')[0].replace(/^\s*- name:\s*/, '')
    const env = envDelPaso(paso)
    for (const re of SECRETOS_FUERA_DE_CLAUDE) if (re.test(env)) p.push(`fabrica-motor: el paso «${nombre}» corre claude y recibe ${re.source}`)
    if (!/FABRICA_SIN_HUMANO:\s*'1'/.test(env)) p.push(`fabrica-motor: el paso «${nombre}» no marca FABRICA_SIN_HUMANO`)
  }
  const trabajo = conClaude.find((x) => /--max-budget-usd/.test(x))
  if (!trabajo) p.push('fabrica-motor: falta el paso de trabajo con --max-budget-usd')
  else {
    for (const re of [/--permission-mode acceptEdits/, /--disallowedTools "[^"]*AskUserQuestion/, /--strict-mcp-config/, /timeout [^\n]*claude -p/, /FABRICA_MOTOR:\s*respaldo/, /FABRICA_SESION:/])
      if (!re.test(trabajo)) p.push(`fabrica-motor: al paso de trabajo le falta ${re.source}`)
  }
  p.push(...interpolacionEnRun(texto).map((x) => `fabrica-motor: ${x}`))
  return p
}

export function revisarVigia(texto) {
  const p = []
  const t = sinComentarios(texto)
  const on = bloque(t, 'on')
  // DF-109 · DF-110: cada 30 min (el relanzador), una línea `cron` por pasada; la medición del motor sigue siendo una
  // por hora (la pasada de los :07), elegida por `github.event.schedule`: esa línea tiene que existir tal cual.
  const crones = [...on.matchAll(/cron:\s*'([^']+)'/g)].map((m) => m[1])
  if (!/^\s+schedule:/m.test(on) || crones.join(' | ') !== '7 * * * * | 37 * * * *') p.push('fabrica-vigia: falta el schedule «7 * * * *» y «37 * * * *» (cada 30 min)')
  const pasada = /"\$\{PASADA:-\}" = "([^"]+)"/.exec(t)?.[1]
  if (!pasada || !crones.includes(pasada)) p.push('fabrica-vigia: el paso «¿Toca medir?» no nombra una de las líneas cron (la medición no correría nunca)')
  if (!/PASADA: \$\{\{ github\.event\.schedule \}\}/.test(t)) p.push('fabrica-vigia: la pasada que mide sale de github.event.schedule')
  for (const ev of ['push', 'pull_request', 'pull_request_target', 'issues', 'issue_comment', 'workflow_run'])
    if (new RegExp(`^\\s+${ev}:`, 'm').test(on)) p.push(`fabrica-vigia: no debe dispararse por «${ev}»`)
  const [vigia, relanzar = ''] = t.split(/\n(?=  relanzar:\s*\n)/)
  // El job que corre siempre: sin secretos ni environment (no crea un deployment ni carga secretos en cada pasada).
  if (/secrets\./.test(vigia)) p.push('fabrica-vigia: el job vigia no puede tener secretos (no lleva credencial de Claude)')
  if (/^\s+environment:/m.test(vigia)) p.push('fabrica-vigia: el job vigia no usa environment')
  // El que actúa: solo si el primero dijo disparar, con el environment `fabrica` y solo los secretos del disparo.
  if (!relanzar) p.push('fabrica-vigia: falta el job relanzar')
  else {
    if (!/^\s+needs:\s*vigia\s*$/m.test(relanzar)) p.push('fabrica-vigia: relanzar debe esperar a vigia (needs)')
    if (!/if: \$\{\{ needs\.vigia\.outputs\.disparar == 'true' \}\}/.test(relanzar)) p.push('fabrica-vigia: relanzar solo con disparar == true')
    if (!/^\s+environment:\s*fabrica\s*$/m.test(relanzar)) p.push('fabrica-vigia: relanzar usa el environment fabrica')
    for (const m of relanzar.matchAll(/secrets\.([A-Z_]+)/g))
      if (!/^FABRICA_FIRE_(URL|TOKEN)(_PRO)?$/.test(m[1])) p.push(`fabrica-vigia: relanzar recibe un secreto que no es del disparo (${m[1]})`)
    if (!/node scripts\/fabrica\/relanzador\.mjs actuar/.test(relanzar)) p.push('fabrica-vigia: relanzar no corre relanzador.mjs actuar')
  }
  if (/(^|\s)claude\s+-p\b/m.test(t)) p.push('fabrica-vigia: no corre Claude')
  for (const re of PROHIBIDO) if (re.test(t)) p.push(`fabrica-vigia: aparece ${re.source}`)
  for (const m of t.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) if (!/@[0-9a-f]{40}$/.test(m[1])) p.push(`fabrica-vigia: acción sin SHA «${m[1]}»`)
  const tms = [...t.matchAll(/timeout-minutes:\s*(\d+)/g)].map((m) => Number(m[1]))
  if (tms.length < 2 || tms.some((n) => n > 10)) p.push('fabrica-vigia: timeout-minutes ≤ 10 en cada job')
  if (!/^concurrency:\s*\n\s+group:\s*fabrica-vigia/m.test(t)) p.push('fabrica-vigia: falta concurrency fabrica-vigia')
  if (!/node scripts\/fabrica\/motor\.mjs vigia/.test(vigia)) p.push('fabrica-vigia: no corre motor.mjs vigia')
  if (!/node scripts\/fabrica\/relanzador\.mjs decidir/.test(vigia)) p.push('fabrica-vigia: no corre relanzador.mjs decidir')
  p.push(...interpolacionEnRun(texto).map((x) => `fabrica-vigia: ${x}`))
  return p
}

test('DF-109: ningún workflow `on: push` corre con las ramas de los leases ni con el estado del relanzador', () => {
  for (const f of readdirSync(DIR).filter((x) => /\.ya?ml$/.test(x)))
    assert.deepEqual(reaccionaALatido(readFileSync(join(DIR, f), 'utf8')), [], f)
  // la regla detecta un workflow nuevo sin el filtro
  assert.deepEqual(reaccionaALatido("on:\n  push:\n    paths:\n      - 'x'\njobs:\n"), ['fabrica-latido/7', 'fabrica-latido/123', 'fabrica-relanzador'])
  assert.deepEqual(reaccionaALatido("on:\n  push:\n    branches: [dev, main]\njobs:\n"), [])
  assert.deepEqual(reaccionaALatido("on:\n  push:\n    branches-ignore:\n      - 'fabrica-latido/**'\njobs:\n"), ['fabrica-relanzador'])
  assert.equal(reaccionaALatido('on: [push, pull_request]\njobs:\n').length, 3)
  assert.deepEqual(reaccionaALatido("on:\n  workflow_dispatch:\njobs:\n"), [])
})

test('DF-109: workflowsQueReaccionan solo nombra los propios del proyecto (o los declarados como desvío)', () => {
  const raiz = join(DIR, '..', '..')
  assert.deepEqual(workflowsQueReaccionan(raiz, { archivosFabrica: {} }), [], 'ningún workflow de este repo reacciona')
})

test('DF-109: fabrica-relevo avisa el relevo sin secretos ni environment y lanza el vigía con el issue', () => {
  const t = sinComentarios(readFileSync(join(DIR, 'fabrica-relevo.yml'), 'utf8'))
  assert.doesNotMatch(t, /secrets\./)
  assert.doesNotMatch(t, /^\s+environment:/m)
  assert.match(bloque(t, 'permissions'), /^\s+actions:\s*write/m)
  assert.match(t, /node scripts\/fabrica\/relanzador\.mjs relevo-push/)
  assert.deepEqual(interpolacionEnRun(readFileSync(join(DIR, 'fabrica-relevo.yml'), 'utf8')), [])
})

test('DF-109: fabrica-cierre borra el lease de la tarea al cerrar el PR', () => {
  assert.match(readFileSync(join(DIR, 'fabrica-cierre.yml'), 'utf8'), /git\/refs\/heads\/fabrica-latido\/\$issue/)
})

test('DF-060 (C13): fabrica-motor solo por workflow_dispatch, con environment, fila única, SHAs y sin secretos en el paso de claude', () => {
  assert.deepEqual(revisarMotor(readFileSync(join(DIR, 'fabrica-motor.yml'), 'utf8')), [])
})

test('DF-060 · DF-109 · DF-110: fabrica-vigia cada 30 min, el job que decide sin secretos, el que actúa con el environment, sin Claude y en fila', () => {
  assert.deepEqual(revisarVigia(readFileSync(join(DIR, 'fabrica-vigia.yml'), 'utf8')), [])
})

test('DF-060: fabrica-disparo puede lanzar el motor de respaldo (actions: write)', () => {
  const t = sinComentarios(readFileSync(join(DIR, 'fabrica-disparo.yml'), 'utf8'))
  assert.match(bloque(t, 'permissions'), /^\s+actions:\s*write/m)
})

test('DF-060: las reglas del motor detectan lo prohibido', () => {
  const bueno = readFileSync(join(DIR, 'fabrica-motor.yml'), 'utf8')
  const con = (a, b) => bueno.replace(a, b)
  const hay = (t, re) => revisarMotor(t).some((x) => re.test(x))
  assert.ok(hay(con('on:\n  workflow_dispatch:', 'on:\n  pull_request_target:\n  workflow_dispatch:'), /pull_request_target/))
  assert.ok(hay(con('--permission-mode acceptEdits \\\n            --allowedTools "Bash,', '--permission-mode bypassPermissions \\\n            --allowedTools "Bash,'), /bypassPermissions/))
  assert.ok(hay(con('environment: fabrica-respaldo', 'environment: fabrica'), /environment/))
  assert.ok(hay(con('timeout-minutes: 60', 'timeout-minutes: 300'), /> 60/))
  assert.ok(hay(con('step-security/harden-runner@dc2769abcc0fcfbadfc1df54081c1608579ef6b2', 'step-security/harden-runner@v2'), /sin SHA/))
  // un secreto que no es de Claude, metido en el paso de trabajo
  assert.ok(hay(con("          FABRICA_MOTOR: respaldo\n          FABRICA_SESION:", "          FABRICA_MOTOR: respaldo\n          DOPPLER_TOKEN: ${{ secrets.DOPPLER_TOKEN_RESPALDO }}\n          FABRICA_SESION:"), /recibe DOPPLER_TOKEN/))
  assert.ok(hay(con('      REPO: ${{ github.repository }}\n', '      REPO: ${{ github.repository }}\n      CLAVE: ${{ secrets.FABRICA_CLAUDE_CREDENCIAL }}\n'), /env del job/))
  assert.ok(hay(con('run: node scripts/fabrica/token-app.mjs', 'run: echo ${{ secrets.RESPALDO_APP_KEY }}'), /dentro de run/))
  const vigia = readFileSync(join(DIR, 'fabrica-vigia.yml'), 'utf8')
  assert.ok(revisarVigia(vigia.replace('GITHUB_TOKEN: ${{ github.token }}', 'CLAVE: ${{ secrets.FABRICA_CLAUDE_CREDENCIAL }}')).some((x) => /secretos/.test(x)))
  // DF-110: si cambia la línea cron de la pasada que mide y no el paso, la medición no correría nunca
  assert.ok(revisarVigia(vigia.replace("cron: '7 * * * *'", "cron: '8 * * * *'")).some((x) => /schedule/.test(x)))
  assert.ok(revisarVigia(vigia.replace('= "7 * * * *"', '= "22 * * * *"')).some((x) => /no nombra una de las líneas cron/.test(x)))
})

test('detecta un valor cortado por un « #» sin comillas (el run-name de fabrica-cierre.yml del 12-dic-2026)', () => {
  for (const malo of [
    "run-name: ${{ github.event_name == 'workflow_dispatch' && format('cierre del PR #{0} (a mano)', inputs.pr) || github.event.pull_request.title }}",
    "          TITULO: ${{ format('PR # {0}', inputs.pr) }}",
    '    name: cierre del PR #7',
    '      - name: Avisar en #general',
    '      - issue #7',
    "    branches: ['a #b', c #d]",
    'jobs:\n  a:\n    if: >-\n      x #y\n    name: PR #7', // después de un bloque se sigue revisando
    '    steps:\n      - run: |\n          x #y\n        name: PR #7',
  ]) assert.equal(valoresCortados(malo).length, 1, malo)
  for (const bien of [
    'run-name: "${{ format(\'cierre del PR #{0}\', inputs.pr) }}"',
    "    name: 'it''s el PR #7' # comentario",
    '        run: |\n          echo "PR #7" #pegado\n\n          x #y',
    "    if: >-\n      contains(github.event.issue.title, 'PR #7')",
    '  contents: write # borrar la rama',
    '  group: x-${{ inputs.pr }} # uno por PR (#7)',
    "    branches: ['a #b', \"c #d\"] # dos",
    '        uses: dueno/accion@abc#def',
    '  #comentario en su propia línea',
  ]) assert.deepEqual(valoresCortados(bien), [], bien)
})

test('ningún workflow del repo tiene un valor cortado por un « #» sin comillas', () => {
  for (const f of readdirSync(DIR).filter((x) => /\.ya?ml$/.test(x)))
    assert.deepEqual(valoresCortados(readFileSync(join(DIR, f), 'utf8')), [], f)
})

test('todos los workflows del repo están bien formados', () => {
  const archivos = readdirSync(DIR).filter((f) => /\.ya?ml$/.test(f))
  assert.ok(archivos.length >= 6)
  for (const f of archivos) assert.deepEqual(revisarWorkflow(readFileSync(join(DIR, f), 'utf8')), [], f)
})
