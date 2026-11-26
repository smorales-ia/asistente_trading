// Pruebas de .github/gitleaks.toml (F8 · DF-068). Runner de Node, sin dependencias; corre en test:hooks.
//
// Dos partes:
//   1. Siempre: lee el toml como texto y comprueba que ninguna excepción por ruta sea amplia (debe ir con
//      condition = "AND", una sola regla en targetRules y un patrón del secreto) y que sus rutas solo toquen
//      los informes de la factory, nunca código de la app.
//   2. Con el binario de gitleaks (variable GITLEAKS con su ruta, o `gitleaks` en el PATH): arma un repo temporal
//      y comprueba con el detector real que el informe de la factory pasa y que una clave real sigue detectándose,
//      en código de la app y también dentro de un informe. El job `secretos` del gate la corre con el binario
//      verificado y GITLEAKS_OBLIGATORIO=1 (sin binario, falla en vez de saltarse). En el PC se salta.
//
// Las claves de prueba se generan al vuelo (aleatorias): en este archivo no hay nada que gitleaks pueda tomar por
// una clave, así que el job `secretos` no se marca a sí mismo.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const CONFIG = join(RAIZ, '.github', 'gitleaks.toml')
// El toml es del proyecto y no viaja en el manifiesto (FB-02): sin él, cada caso se salta con este motivo en vez de
// caerse al cargar; con él, todo igual que antes.
const HAY_TOML = existsSync(CONFIG)
const TOML = HAY_TOML ? readFileSync(CONFIG, 'utf8') : ''
const SIN_TOML = 'sin .github/gitleaks.toml: este proyecto no trae la config del detector de secretos'
/** Opciones de un caso: sin el toml, se salta con SIN_TOML; con él, `skip` (false o el motivo propio del caso). */
const opciones = (skip = false) => ({ skip: HAY_TOML ? skip : SIN_TOML })

/** Bloques [[allowlists]] del toml, cada uno como texto (hasta el siguiente encabezado `[`). */
export function bloquesAllowlist(t) {
  return t.split(/^(?=\[)/m).filter((b) => /^\[\[allowlists\]\]/.test(b))
}

/** Lista de cadenas literales ''' … ''' de la clave `nombre` (paths, regexes) o de "…" (targetRules). */
export function lista(bloque, nombre) {
  // En una línea («targetRules = ["x"]») o en varias, hasta el «]» que abre su propia línea.
  const m = new RegExp(`^${nombre}\\s*=\\s*\\[(.*)\\]\\s*$`, 'm').exec(bloque) ??
    new RegExp(`^${nombre}\\s*=\\s*\\[([\\s\\S]*?)^\\]`, 'm').exec(bloque)
  if (!m) return []
  return [...m[1].matchAll(/'''([^']*)'''|"([^"]*)"/g)].map((x) => x[1] ?? x[2])
}

const valor = (bloque, nombre) => (new RegExp(`^${nombre}\\s*=\\s*"([^"]*)"`, 'm').exec(bloque) ?? [])[1]

// Rutas que NUNCA pueden quedar exentas (código de la app, la factory, el CI, la config).
const PROTEGIDAS = ['app/api/tasador/route.ts', 'lib/airtable-client.ts', 'components/ui/button.tsx', 'middleware.ts',
  'scripts/fabrica/estado.mjs', '.github/workflows/gate.yml', '.fabrica/manifiesto.json', 'factory.config.json',
  'docs/brain/make.md', '.env.local', 'airtable/scripts/a.js', '.fabrica/tareas/265/../../lib/a.ts',
  '.fabrica/tareas/265/../../docs/brain/make.md', '.fabrica/tareas/828/bloques/3/route.ts']
// Informes de la factory donde se citan módulos de Make (F8: #305 / #265 y la bitácora).
const INFORMES = ['.fabrica/tareas/265/01-spec.md', '.fabrica/tareas/265/08-auditoria.md',
  '.fabrica/tareas/265/aprendizajes/08-auditor-ciego.json', 'docs/aprendizajes.md',
  // Las tandas guardan sus informes por bloque, una carpeta más adentro (#846 · tanda #828).
  '.fabrica/tareas/828/bloques/3/01-spec.md', '.fabrica/tareas/828/bloques/3/aprendizajes/05-rev-codigo.json']

const aleatorio = (n, alfabeto) => [...randomBytes(n)].map((b) => alfabeto[b % alfabeto.length]).join('')
// Token con forma de clave real de Dropbox (15 de [a-z0-9]) que siempre lleva al menos un dígito.
const tokenDropbox = () => aleatorio(13, 'abcdefghijklmnopqrstuvwxyz0123456789') + aleatorio(1, '0123456789') + aleatorio(1, 'abcdefghij')
// Nombre de un módulo de Make armado por partes (en el código no aparece junto a «dropbox»).
const MODULO = ['list', 'Folder', 'Items'].join('')

test('F8: ninguna excepción por ruta es amplia (AND + una regla + patrón del secreto)', opciones(), () => {
  const conRutas = bloquesAllowlist(TOML).filter((b) => lista(b, 'paths').length)
  assert.ok(conRutas.length >= 1, 'falta la excepción de los informes de la factory')
  for (const b of conRutas) {
    assert.equal(valor(b, 'condition'), 'AND', 'una excepción con paths debe llevar condition = "AND"')
    const reglas = lista(b, 'targetRules')
    assert.equal(reglas.length, 1, 'una sola regla por excepción')
    assert.ok(['dropbox-api-token', 'airtable-api-key'].includes(reglas[0]), `regla no prevista: ${reglas[0]}`)
    assert.ok(lista(b, 'regexes').length >= 1, 'debe exigir además un patrón del secreto')
    assert.equal(valor(b, 'regexTarget'), 'secret')
  }
  // Ninguna excepción sin rutas filtra por la línea entera salvo el campo «module» de un blueprint.
  for (const b of bloquesAllowlist(TOML).filter((x) => valor(x, 'regexTarget') === 'line')) {
    for (const re of lista(b, 'regexes')) assert.match(re, /"module"/)
  }
})

test('F8: las rutas exentas son solo informes de la factory, nunca código de la app', opciones(), () => {
  const rutas = bloquesAllowlist(TOML).flatMap((b) => lista(b, 'paths')).map((r) => new RegExp(r))
  for (const p of PROTEGIDAS) assert.ok(!rutas.some((re) => re.test(p)), `${p} no puede quedar exenta`)
  for (const p of INFORMES) assert.ok(rutas.some((re) => re.test(p)), `${p} debería ser un informe de la factory`)
})

test('F8: el patrón del secreto acepta nombres de módulo y rechaza tokens', opciones(), () => {
  const b = bloquesAllowlist(TOML).find((x) => lista(x, 'paths').length)
  const res = lista(b, 'regexes').map((r) => new RegExp(r))
  const calza = (s) => res.some((re) => re.test(s))
  for (const s of ['getFileMetadata', 'createShareLink', 'uploadLargeFile', MODULO]) assert.ok(calza(s), s)
  for (let i = 0; i < 200; i++) assert.ok(!calza(tokenDropbox()))
  for (const s of ['abcdefghijklmno', 'ABCDEFGHIJKLMNO', 'getFile3etadata', 'GetFileMetadata']) assert.ok(!calza(s), s)
})

// ── Con el detector real ────────────────────────────────────────────────────────────────────────────────────
function binario() {
  const candidatos = [process.env.GITLEAKS, 'gitleaks'].filter(Boolean)
  for (const c of candidatos) if (spawnSync(c, ['version'], { encoding: 'utf8' }).status === 0) return c
  return null
}
const GITLEAKS = binario()
const OBLIGATORIO = process.env.GITLEAKS_OBLIGATORIO === '1'

test('F8: el job `secretos` corre estas pruebas con el binario (no se saltan en el CI)', opciones(GITLEAKS || OBLIGATORIO ? false : 'sin gitleaks en este equipo'), () => {
  assert.ok(GITLEAKS, 'GITLEAKS_OBLIGATORIO=1 pero no hay binario de gitleaks')
})

/** Hallazgos [{ archivo, regla }] de gitleaks sobre un repo temporal con estos archivos (un commit). */
function escanear(archivos) {
  const repo = tmpLimpio('fabrica-gitleaks-')
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(repo, ruta)), { recursive: true })
    writeFileSync(join(repo, ruta), texto)
  }
  const git = (...a) => {
    const r = spawnSync('git', ['-c', 'user.name=prueba', '-c', 'user.email=prueba@example.com', '-c', 'commit.gpgsign=false', ...a], { cwd: repo, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
  }
  git('init', '-q')
  git('add', '-A')
  git('commit', '-q', '-m', 'prueba')
  const reporte = join(repo, '..', `${repo.split(/[\\/]/).pop()}.json`)
  const r = spawnSync(GITLEAKS, ['git', '--config', CONFIG, '--no-banner', '--redact', '--exit-code', '0', '--report-format', 'json', '--report-path', reporte, '.'], { cwd: repo, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(readFileSync(reporte, 'utf8')).map((h) => ({ archivo: h.File, regla: h.RuleID }))
}

test('F8: el informe de la factory que cita módulos Dropbox de Make no es un secreto (#305 / #265)', opciones(GITLEAKS ? false : 'sin gitleaks en este equipo'), () => {
  const cita = `Usa \`dropbox:createShareLink\`, \`dropbox:getFileMetadata\` y \`dropbox:${MODULO}\`.\n`
  const hallazgos = escanear({
    '.fabrica/tareas/265/01-spec.md': cita,
    '.fabrica/tareas/265/08-auditoria.md': `VEREDICTO: PASA\n- C3 OK · el escenario llama a dropbox:${MODULO}\n`,
    '.fabrica/tareas/265/aprendizajes/08-auditor-ciego.json': JSON.stringify({ nota: `dropbox:${MODULO}` }),
    'docs/aprendizajes.md': cita,
  })
  assert.deepEqual(hallazgos, [])
})

// Nombre de función (17 letras) y la palabra que dispara la regla de Airtable, armados por partes.
const FUNCION = ['post', 'To', 'Orquestador'].join('')
const AIRTABLE = ['Air', 'table'].join('')
// Clave con forma de la antigua de Airtable (17 de [a-z0-9]) que siempre lleva al menos un dígito.
const claveAirtable = () => ['k', 'e', 'y'].join('') + aleatorio(12, 'abcdefghijklmnopqrstuvwxyz0123456789') + aleatorio(1, '0123456789') + aleatorio(1, 'abcdef')

test('#846: un informe que cita una función junto a la palabra de Airtable no es un secreto; una clave sí', opciones(GITLEAKS ? false : 'sin gitleaks en este equipo'), () => {
  const cita = `(cliente de ${AIRTABLE}, \`${FUNCION}\` o \`fetch\`)\n`
  const clave = claveAirtable()
  const hallazgos = escanear({
    '.fabrica/tareas/828/01-spec-RF-57.md': cita,
    '.fabrica/tareas/828/bloques/3/01-spec.md': cita,
    'docs/aprendizajes.md': cita,
    'lib/notificar.ts': `// cliente de ${AIRTABLE}, ${FUNCION}\n`,
    '.fabrica/tareas/828/03-construccion.md': `${AIRTABLE}: ${clave}\n`,
    '.fabrica/tareas/828/bloques/3/03-construccion.md': `${AIRTABLE}: ${clave}\n`,
  })
  const de = (archivo) => hallazgos.filter((h) => h.archivo === archivo).map((h) => h.regla)
  assert.deepEqual(de('.fabrica/tareas/828/01-spec-RF-57.md'), [])
  assert.deepEqual(de('.fabrica/tareas/828/bloques/3/01-spec.md'), []) // informe de un bloque de tanda
  assert.ok(de('.fabrica/tareas/828/bloques/3/03-construccion.md').includes('airtable-api-key')) // clave real: se detecta
  assert.deepEqual(de('docs/aprendizajes.md'), [])
  assert.ok(de('lib/notificar.ts').includes('airtable-api-key')) // fuera de los informes, ni el camelCase pasa
  assert.ok(de('.fabrica/tareas/828/03-construccion.md').includes('airtable-api-key')) // clave con dígitos: se detecta
})

test('F8: una clave real en código de la app se sigue detectando (y también dentro de un informe)', opciones(GITLEAKS ? false : 'sin gitleaks en este equipo'), () => {
  const t = tokenDropbox()
  const clerk = ['sk', 'live', aleatorio(32, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789')].join('_')
  const hallazgos = escanear({
    'lib/dropbox.ts': `export const dropbox_token = "${t}"\n`,
    'app/api/subir/route.ts': `const dropbox: ${MODULO}\n`,
    'components/clave.tsx': `const clerkKey = "${clerk}"\n`,
    '.fabrica/tareas/265/03-construccion.md': `dropbox_token = "${t}"\nclave: ${clerk}\n`,
  })
  const de = (archivo) => hallazgos.filter((h) => h.archivo === archivo).map((h) => h.regla).sort()
  assert.deepEqual(de('lib/dropbox.ts'), ['dropbox-api-token'])
  assert.deepEqual(de('app/api/subir/route.ts'), ['dropbox-api-token']) // fuera de los informes, ni el camelCase pasa
  assert.ok(de('components/clave.tsx').includes('clerk-secret-key'))
  assert.ok(de('.fabrica/tareas/265/03-construccion.md').includes('dropbox-api-token')) // token real: sí se detecta
  assert.ok(de('.fabrica/tareas/265/03-construccion.md').includes('clerk-secret-key')) // las otras reglas siguen activas
})
