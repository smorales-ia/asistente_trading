// Pruebas de scripts/fabrica/cerebro.mjs (FB-04 · #894) con el runner de Node, sin dependencias ni red.
// Cada caso arma un repo de mentira en una carpeta temporal (con git local cuando hace falta una base) y corre
// `node scripts/fabrica/cerebro.mjs comprobar --raiz <carpeta> [--base <ref>] --json`. Los números son inventados.
//
// Los prefijos de las citas se arman por partes: esta prueba está en el manifiesto de la fábrica y el comprobador
// la lee a ella también; si trajera una cita escrita entera, fallaría sobre sí misma (S1 de la spec).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { NUCLEO } from '../../.claude/hooks/llave.mjs'
import { huella } from './manifiesto.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = join(RAIZ, 'scripts', 'fabrica', 'cerebro.mjs')

const RO = 'R' + 'O-'
const ADR = 'AD' + 'R-'
const FA = 'F' + 'A-'
const DF = 'D' + 'F-'

// ── Repos de mentira ────────────────────────────────────────────────────────────────────────────
const referencia = (filas) => `# Referencia\n\n## Otra sección\ntexto\n\n## FA que todo agente cumple\n\n| FA | Qué exige |\n|---|---|\n${filas.join('\n')}\n\n## Lo que sigue\n| no cuenta | esta tabla es de otra sección |\n`

const readme = ({ reglas = [`| 90 | ${FA}01 | sí |`, `| 91 | ${FA}02 | no |`], decisiones = ['| 950 | ' + DF + '950 |'] } = {}) =>
  `# Cerebro de la fábrica\n\nQué es y cómo se cita.\n\n## Reglas\n\n| Regla del proyecto | FA | Pasó |\n|---|---|---|\n${reglas.join('\n')}\n\n## Decisiones\n\n| Decisión del proyecto | DF |\n|---|---|\n${decisiones.join('\n')}\n`

const registro = () => JSON.stringify({
  version: 1,
  firmas: {
    'metodo/ro-90': { ro: `${RO}90`, alcance: 'factory', escalon: 'regla', origen: 'siembra', ocurrencias: [] },
    'api/ro-91': { ro: `${RO}91`, alcance: 'proyecto', escalon: 'regla', origen: 'siembra', ocurrencias: [] },
  },
}, null, 2)

/** Un cerebro completo y sano (sin base): lo que C1 espera que salga con 0. */
function completo({ adr = true } = {}) {
  const a = {
    '.fabrica/brain/README.md': readme({ decisiones: adr ? ['| 950 | ' + DF + '950 |'] : [] }),
    '.fabrica/brain/reglas.md': `# Reglas de la fábrica\n\n## comandos\n- **${FA}01 · Primera.** texto\n- **${FA}02 · Segunda.** texto\n`,
    '.claude/skills/fabrica/referencia.md': referencia([`| ${FA}01 | exigencia general |`]),
    'scripts/fabrica/ejemplo.mjs': `// Usa ${FA}01.\nexport const x = 1\n`,
    'docs/brain/reglas/comandos.md': `# Comandos\n\n- **${RO}90 · pasó a ${FA}01 el 2026-11-22.**\n- **${RO}91 · Regla del proyecto.** texto\n  detalle sangrado de la regla\n`,
    '.fabrica/aprendizajes/registro.json': registro(),
  }
  if (adr) {
    a[`.fabrica/brain/decisiones/${DF}950-prueba.md`] = `# ${DF}950 · Prueba\n\ntexto\n`
    a[`docs/brain/decisiones/${ADR}950-prueba.md`] = `# ${ADR}950 · Prueba\n\n→ ${DF}950\n`
  }
  return a
}

const esDelManifiesto = (r) => /^(scripts\/|\.claude\/|\.github\/|\.fabrica\/brain\/)/.test(r)

function escribir(raiz, rel, texto) {
  if (texto === null) { rmSync(join(raiz, rel), { force: true }); return }
  mkdirSync(dirname(join(raiz, rel)), { recursive: true })
  writeFileSync(join(raiz, rel), texto)
}

/** Escribe `.fabrica/manifiesto.json` con los archivos de la factory que hay hoy en la carpeta. */
function escribirManifiesto(raiz, archivos) {
  const rutas = Object.keys(archivos).filter((r) => archivos[r] !== null && esDelManifiesto(r))
  const lista = Object.fromEntries(rutas.sort().map((r) => [r, huella(archivos[r])]))
  escribir(raiz, '.fabrica/manifiesto.json', JSON.stringify({ version: '1.0.0', archivos: lista, parciales: {}, deriva: {} }, null, 2))
}

/** Repo de mentira sin git: `archivos` ({ ruta: texto }) más su manifiesto. */
function repo(archivos) {
  const raiz = tmpLimpio('cerebro-')
  for (const [rel, texto] of Object.entries(archivos)) escribir(raiz, rel, texto)
  escribirManifiesto(raiz, archivos)
  return raiz
}

const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-c', 'user.name=prueba', '-c', 'user.email=prueba@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8' })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
}

/**
 * Repo con git: el estado `base` queda en el commit marcado «base» y encima se aplica `hoy` (una ruta con `null`
 * se borra). El manifiesto de cada estado sale de sus archivos. Devuelve la carpeta.
 */
function repoConBase(base, hoy) {
  const raiz = tmpLimpio('cerebro-git-')
  for (const [rel, texto] of Object.entries(base)) escribir(raiz, rel, texto)
  escribirManifiesto(raiz, base)
  git(raiz, 'init', '-q')
  git(raiz, 'add', '-A')
  git(raiz, 'commit', '-q', '-m', 'base')
  git(raiz, 'tag', 'base')
  const final = { ...base, ...hoy }
  for (const [rel, texto] of Object.entries(hoy)) escribir(raiz, rel, texto)
  for (const rel of Object.keys(base)) if (esDelManifiesto(rel) && !(rel in final)) escribir(raiz, rel, null)
  escribirManifiesto(raiz, final)
  return raiz
}

// ── Correr el comprobador ───────────────────────────────────────────────────────────────────────
function correr(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' })
}

/** `comprobar --raiz <raiz> [extra] --json`: { codigo, ok, problemas }. */
function comprobar(raiz, extra = []) {
  const r = correr(['comprobar', '--raiz', raiz, ...extra, '--json'])
  let salida
  try { salida = JSON.parse(r.stdout) } catch { assert.fail(`el comprobador no imprimió JSON (código ${r.status}):\n${r.stdout}\n${r.stderr}`) }
  return { codigo: r.status, ok: salida.ok, problemas: salida.problemas }
}

const clase = (r, c) => r.problemas.filter((p) => p.clase === c)
const conRuta = (lista, prefijo) => lista.filter((p) => p.ruta.startsWith(prefijo))
const tieneLinea = (p, n) => new RegExp(`\\b${n}\\b`).test(JSON.stringify(p))

// ── C1 ──────────────────────────────────────────────────────────────────────────────────────────
test('FB-04 · C1 · un cerebro completo sale 0 y uno roto sale 1', () => {
  const sano = comprobar(repo(completo()))
  assert.equal(sano.codigo, 0, JSON.stringify(sano.problemas))
  assert.equal(sano.ok, true)
  assert.deepEqual(sano.problemas, [])

  const roto = completo()
  roto['.fabrica/brain/reglas.md'] = null
  const r = comprobar(repo(roto))
  assert.equal(r.codigo, 1, 'sin reglas.md sale 1')
  assert.equal(r.ok, false)
  assert.ok(r.problemas.length > 0, 'dice qué falta')
})

// ── C2 ──────────────────────────────────────────────────────────────────────────────────────────
test('FB-04 · C2 · FA repetida, FA sin tema y DF mal nombrado son formato', () => {
  const casos = [
    ['FA repetida', { '.fabrica/brain/reglas.md': `# Reglas\n\n## comandos\n- **${FA}03 · Una.** texto\n- **${FA}03 · Otra.** texto\n` }, '.fabrica/brain/reglas.md'],
    ['FA sin tema', { '.fabrica/brain/reglas.md': `# Reglas\n\n- **${FA}09 · Huérfana.** texto\n\n## comandos\n- **${FA}01 · Primera.** texto\n` }, '.fabrica/brain/reglas.md'],
    ['DF sin tres dígitos', { '.fabrica/brain/decisiones/DF-7-x.md': `# ${DF}007 · X\n` }, '.fabrica/brain/decisiones/DF-7-x.md'],
    ['DF con otra primera línea', { [`.fabrica/brain/decisiones/${DF}950-prueba.md`]: `Decisión de prueba\n` }, `.fabrica/brain/decisiones/${DF}950-prueba.md`],
  ]
  for (const [nombre, cambio, ruta] of casos) {
    const r = comprobar(repo({ ...completo(), ...cambio }))
    assert.equal(r.codigo, 1, `${nombre}: sale 1`)
    assert.ok(conRuta(clase(r, 'formato'), ruta).length >= 1, `${nombre}: un problema «formato» con su ruta · ${JSON.stringify(r.problemas)}`)
  }
})

// ── C3 ──────────────────────────────────────────────────────────────────────────────────────────
test('FB-04 · C3 · toda regla de la fábrica y toda regla citada tiene su FA', () => {
  const reglasDelProyecto = `# Comandos\n\n- **${RO}90 · Regla de la fábrica.** texto\n- **${RO}91 · Regla citada.** texto\n- **${RO}92 · Solo en una prueba.** texto\n`
  const base = {
    ...completo({ adr: false }),
    'docs/brain/reglas/comandos.md': reglasDelProyecto,
    'scripts/fabrica/ejemplo.mjs': `// Cita ${RO}91.\nexport const x = 1\n`,
    'scripts/fabrica/otro.check.mjs': `// Dato de prueba ${RO}92.\n`,
    'scripts/fabrica/otro2.mjs': `// Número que no es regla ${RO}93.\n`,
  }
  const hoy = {
    'docs/brain/reglas/comandos.md': `# Comandos\n\n- **${RO}90 · pasó a ${FA}01 el 2026-11-22.**\n- **${RO}91 · Regla citada.** texto\n- **${RO}92 · Solo en una prueba.** texto\n`,
    'scripts/fabrica/ejemplo.mjs': `// Cita ${FA}02.\nexport const x = 1\n`,
    'scripts/fabrica/otro.check.mjs': '// Sin citas.\n',
    'scripts/fabrica/otro2.mjs': '// Sin citas.\n',
  }
  const filas = (fila91) => [`| 90 | ${FA}01 | sí |`, ...(fila91 ? [fila91] : [])]
  const sinFila = comprobar(repoConBase(base, { ...hoy, '.fabrica/brain/README.md': readme({ reglas: filas(null), decisiones: [] }) }), ['--base', 'base'])
  assert.equal(sinFila.codigo, 1)
  const faltan = clase(sinFila, 'sin-fa')
  assert.ok(faltan.some((p) => tieneLinea(p, 91)), `sin-fa nombra 91 · ${JSON.stringify(sinFila.problemas)}`)
  assert.ok(!faltan.some((p) => tieneLinea(p, 92) || tieneLinea(p, 93)), 'ni el número de una prueba ni el que no era regla piden FA')

  const conFila = comprobar(repoConBase(base, { ...hoy, '.fabrica/brain/README.md': readme({ reglas: filas(`| 91 | ${FA}02 | no |`), decisiones: [] }) }), ['--base', 'base'])
  assert.equal(conFila.codigo, 0, JSON.stringify(conFila.problemas))
  assert.deepEqual(conFila.problemas, [])

  const rota = comprobar(repoConBase(base, { ...hoy, '.fabrica/brain/README.md': readme({ reglas: filas(`| 91 | ${FA}77 | no |`), decisiones: [] }) }), ['--base', 'base'])
  assert.equal(rota.codigo, 1)
  assert.ok(clase(rota, 'sin-fa').length >= 1, 'una fila hacia una FA que reglas.md no define es sin-fa')
})

// ── C5 ──────────────────────────────────────────────────────────────────────────────────────────
test('FB-04 · C5 · la regla que pasa deja su lápida y la de proyecto no se mueve', () => {
  // La regla 89 (también pasada, con su lápida) prueba que este es el proyecto de origen aunque la 90 esté mal (issue #10).
  const libro = JSON.parse(registro())
  libro.firmas['metodo/ro-89'] = { ro: `${RO}89`, alcance: 'factory', escalon: 'regla', origen: 'siembra', ocurrencias: [] }
  const con = (lineas) => ({
    ...completo(),
    '.fabrica/brain/README.md': readme({ reglas: [`| 89 | ${FA}01 | sí |`, `| 90 | ${FA}01 | sí |`, `| 91 | ${FA}02 | no |`] }),
    '.fabrica/aprendizajes/registro.json': JSON.stringify(libro, null, 2),
    'docs/brain/reglas/comandos.md': `# Comandos\n\n- **${RO}89 · pasó a ${FA}01 el 2026-11-22.**\n${lineas}\n- **${RO}91 · Regla del proyecto.** texto\n`,
  })
  const sano = comprobar(repo(con(`- **${RO}90 · pasó a ${FA}01 el 2026-11-22.**`)))
  assert.equal(sano.codigo, 0, JSON.stringify(sano.problemas))
  assert.deepEqual(clase(sano, 'sin-lapida'), [])

  const malas = {
    'otra FA': `- **${RO}90 · pasó a ${FA}02 el 2026-11-22.**`,
    'sin fecha': `- **${RO}90 · pasó a ${FA}01.**`,
    'con el texto viejo debajo': `- **${RO}90 · pasó a ${FA}01 el 2026-11-22.**\n  Texto viejo de la regla, sangrado.`,
    'regla con su texto entero': `- **${RO}90 · Regla de la fábrica.** texto entero`,
  }
  for (const [nombre, lineas] of Object.entries(malas)) {
    const r = comprobar(repo(con(lineas)))
    assert.equal(r.codigo, 1, `${nombre}: sale 1`)
    assert.ok(clase(r, 'sin-lapida').length >= 1, `${nombre}: sin-lapida · ${JSON.stringify(r.problemas)}`)
  }

  const movida = comprobar(repo({
    ...completo(),
    'docs/brain/reglas/comandos.md': `# Comandos\n\n- **${RO}90 · pasó a ${FA}01 el 2026-11-22.**\n- **${RO}91 · pasó a ${FA}02 el 2026-11-22.**\n`,
  }))
  assert.equal(movida.codigo, 1)
  assert.ok(clase(movida, 'movida-de-proyecto').length >= 1, `movida-de-proyecto · ${JSON.stringify(movida.problemas)}`)
})

// ── C6 y C7 ─────────────────────────────────────────────────────────────────────────────────────
/** Base con un archivo del núcleo que cita el ADR 950 (con archivo) y el 960 (sin archivo: es un dato). */
const baseDeAdr = () => ({
  ...completo({ adr: false }),
  '.claude/hooks/x.mjs': `// Cita ${ADR}950 y ${ADR}960.\nexport const x = 1\n`,
  [`docs/brain/decisiones/${ADR}950-prueba.md`]: `# ${ADR}950 · Prueba\n\ntexto\n`,
})
const hoyDeAdr = (cambio = {}) => ({
  '.fabrica/brain/README.md': readme({ decisiones: ['| 950 | ' + DF + '950 |'] }),
  [`.fabrica/brain/decisiones/${DF}950-prueba.md`]: `# ${DF}950 · Prueba\n\ntexto\n`,
  [`docs/brain/decisiones/${ADR}950-prueba.md`]: `# ${ADR}950 · Prueba\n\n→ ${DF}950\n`,
  ...cambio,
})

test('FB-04 · C6 · todo ADR citado tiene su DF con el mismo número', () => {
  const sinDf = comprobar(repoConBase(baseDeAdr(), hoyDeAdr({ [`.fabrica/brain/decisiones/${DF}950-prueba.md`]: null })), ['--base', 'base'])
  assert.equal(sinDf.codigo, 1)
  assert.ok(clase(sinDf, 'sin-df').some((p) => tieneLinea(p, 950)), `sin ${DF}950 · ${JSON.stringify(sinDf.problemas)}`)

  const sinFila = comprobar(repoConBase(baseDeAdr(), hoyDeAdr({ '.fabrica/brain/README.md': readme({ decisiones: [] }) })), ['--base', 'base'])
  assert.equal(sinFila.codigo, 1)
  assert.ok(clase(sinFila, 'sin-df').some((p) => tieneLinea(p, 950)), `sin fila en «## Decisiones» · ${JSON.stringify(sinFila.problemas)}`)

  const bien = comprobar(repoConBase(baseDeAdr(), hoyDeAdr()), ['--base', 'base'])
  assert.equal(bien.codigo, 0, JSON.stringify(bien.problemas))
  assert.ok(!bien.problemas.some((p) => tieneLinea(p, 960)), 'un número sin archivo ADR no pide DF')
})

test('FB-04 · C7 · el ADR original apunta a su DF', () => {
  const sinFlecha = comprobar(repoConBase(baseDeAdr(), hoyDeAdr({ [`docs/brain/decisiones/${ADR}950-prueba.md`]: `# ${ADR}950 · Prueba\n\ntexto sin flecha\n` })), ['--base', 'base'])
  assert.equal(sinFlecha.codigo, 1)
  assert.ok(conRuta(clase(sinFlecha, 'sin-flecha'), `docs/brain/decisiones/${ADR}950`).length >= 1, `sin-flecha sobre el ADR · ${JSON.stringify(sinFlecha.problemas)}`)

  const conFlecha = comprobar(repoConBase(baseDeAdr(), hoyDeAdr()), ['--base', 'base'])
  assert.equal(conFlecha.codigo, 0, JSON.stringify(conFlecha.problemas))
  assert.deepEqual(clase(conFlecha, 'sin-flecha'), [])
})

// ── C8 ──────────────────────────────────────────────────────────────────────────────────────────
test('FB-04 · C8 · el manifiesto cita solo FA y DF salvo las excepciones por ruta', async () => {
  const citas = {
    'un comentario con ADR': `// uno\n// dos\n// ${ADR}950 aquí\n`,
    'un texto con RO': `// uno\n// dos\nconst t = 'ver ${RO}90'\n`,
  }
  for (const [nombre, texto] of Object.entries(citas)) {
    const r = comprobar(repo({ ...completo(), 'scripts/fabrica/ejemplo.mjs': texto }))
    assert.equal(r.codigo, 1, `${nombre}: sale 1`)
    const vieja = conRuta(clase(r, 'cita-vieja'), 'scripts/fabrica/ejemplo.mjs')
    assert.equal(vieja.length, 1, `${nombre}: una cita-vieja · ${JSON.stringify(r.problemas)}`)
    assert.ok(tieneLinea(vieja[0], 3), `${nombre}: dice la línea 3 · ${JSON.stringify(vieja[0])}`)
  }
  const enlace = comprobar(repo({ ...completo(), '.claude/skills/fabrica/SKILL.md': `# Skill\n\nVer [la decisión](../../../docs/brain/decisiones/${ADR}950-prueba.md).\n` }))
  assert.ok(conRuta(clase(enlace, 'cita-vieja'), '.claude/skills/fabrica/SKILL.md').length >= 1, 'el enlace a docs/brain/decisiones también es cita vieja')

  const exceptuados = {
    ...completo(),
    '.claude/hooks/x.mjs': `// ${ADR}950 y ${RO}90\n`,
    '.github/workflows/capturas.yml': `# ${ADR}950 y ${RO}90\nname: capturas\n`,
    '.claude/agents/x.md': `---\nname: x\ndescription: Cita ${ADR}950\n---\ncuerpo sin citas\n`,
    'scripts/fabrica/ejemplo.mjs': `// Marcas sin dígitos: ${RO}xx y ${ADR}nnn.\nexport const x = 1\n`,
  }
  const sano = comprobar(repo(exceptuados))
  assert.equal(sano.codigo, 0, JSON.stringify(sano.problemas))
  assert.deepEqual(clase(sano, 'cita-vieja'), [])

  const cuerpo = comprobar(repo({ ...exceptuados, '.claude/agents/x.md': `---\nname: x\ndescription: sin citas\n---\ncuerpo con ${ADR}950\n` }))
  assert.ok(conRuta(clase(cuerpo, 'cita-vieja'), '.claude/agents/x.md').length >= 1, 'la cabecera se exceptúa, el cuerpo del agente no')

  const { EXCEPCIONES_CITAS } = await import('./cerebro.mjs')
  assert.ok(EXCEPCIONES_CITAS && typeof EXCEPCIONES_CITAS === 'object', 'exporta EXCEPCIONES_CITAS')
  const rutas = Object.keys(EXCEPCIONES_CITAS)
  for (const ruta of rutas) assert.ok(typeof EXCEPCIONES_CITAS[ruta] === 'string' && EXCEPCIONES_CITAS[ruta].length > 0, `${ruta} lleva su motivo`)
  assert.ok(rutas.includes('.github/workflows/capturas.yml'), 'capturas.yml es excepción por ruta')
  for (const n of NUCLEO.filter((p) => !p.includes('*'))) assert.ok(rutas.includes(n), `el núcleo ${n} sale de NUCLEO`)
  assert.ok(rutas.some((r) => r === '.claude/hooks/**' || r.startsWith('.claude/hooks/')), 'la carpeta de hooks del núcleo también')
})

// ── C9 ──────────────────────────────────────────────────────────────────────────────────────────
test('FB-04 · C9 · una FA o DF citada que no existe es cita rota', () => {
  const casos = [
    ['un archivo del manifiesto con una FA', { 'scripts/fabrica/ejemplo.mjs': `// uno\n// dos ${FA}77\n` }, 'scripts/fabrica/ejemplo.mjs'],
    ['un archivo del manifiesto con una DF', { 'scripts/fabrica/ejemplo.mjs': `// uno\n// dos ${DF}951\n` }, 'scripts/fabrica/ejemplo.mjs'],
    ['una lápida hacia una FA', { 'docs/brain/reglas/comandos.md': `# Comandos\n\n- **${RO}90 · pasó a ${FA}77 el 2026-11-22.**\n- **${RO}91 · Regla del proyecto.** texto\n` }, 'docs/brain/reglas/comandos.md'],
    ['una flecha hacia una DF', { [`docs/brain/decisiones/${ADR}950-prueba.md`]: `# ${ADR}950 · Prueba\n\n→ ${DF}951\n` }, `docs/brain/decisiones/${ADR}950-prueba.md`],
  ]
  for (const [nombre, cambio, ruta] of casos) {
    const r = comprobar(repo({ ...completo(), ...cambio }))
    assert.equal(r.codigo, 1, `${nombre}: sale 1`)
    const rotas = conRuta(clase(r, 'cita-rota'), ruta)
    assert.ok(rotas.length >= 1, `${nombre}: cita-rota con su ruta · ${JSON.stringify(r.problemas)}`)
  }
  assert.ok(tieneLinea(clase(comprobar(repo({ ...completo(), 'scripts/fabrica/ejemplo.mjs': `// uno\n// dos ${FA}77\n` })), 'cita-rota')[0] ?? {}, 2), 'dice la línea')
})

// ── C10 ─────────────────────────────────────────────────────────────────────────────────────────
test('FB-04 · C10 · la tabla corta de FA para todo agente', () => {
  const filas = (n) => Array.from({ length: n }, (_, i) => `| ${FA}0${i % 2 + 1} | exigencia ${i + 1} |`)
  const con = (texto) => ({ ...completo(), '.claude/skills/fabrica/referencia.md': texto })
  const malas = {
    'sin la sección': '# Referencia\n\n## Otra sección\n| x | y |\n',
    '26 líneas de tabla': referencia(filas(24)),
    'sin ninguna fila con FA': referencia(['| nada | sin identificador |']),
    'una fila con una FA no definida': referencia([`| ${FA}01 | bien |`, `| ${FA}77 | no existe |`]),
  }
  for (const [nombre, texto] of Object.entries(malas)) {
    const r = comprobar(repo(con(texto)))
    assert.equal(r.codigo, 1, `${nombre}: sale 1`)
    assert.ok(clase(r, 'tabla-agentes').length >= 1, `${nombre}: tabla-agentes · ${JSON.stringify(r.problemas)}`)
  }
  for (const n of [1, 23]) {
    const r = comprobar(repo(con(referencia(filas(n)))))
    assert.equal(r.codigo, 0, `${n + 2} líneas de tabla con FA definidas sale 0 · ${JSON.stringify(r.problemas)}`)
    assert.deepEqual(clase(r, 'tabla-agentes'), [])
  }
})

// ── C12 ─────────────────────────────────────────────────────────────────────────────────────────
test('FB-04 · C12 · sin el cerebro del proyecto solo revisa el de la fábrica', () => {
  const soloFabrica = () => {
    const a = completo()
    for (const r of Object.keys(a)) if (r.startsWith('docs/') || r === '.fabrica/aprendizajes/registro.json') delete a[r]
    return a
  }
  const sano = comprobar(repo(soloFabrica()))
  assert.equal(sano.codigo, 0, `sin docs/brain ni libro mayor: no pide FA, lápidas ni DF · ${JSON.stringify(sano.problemas)}`)
  assert.deepEqual(sano.problemas, [])

  const vieja = comprobar(repo({ ...soloFabrica(), 'scripts/fabrica/ejemplo.mjs': `// ${ADR}950\n` }))
  assert.equal(vieja.codigo, 1)
  assert.ok(clase(vieja, 'cita-vieja').length >= 1, 'sigue revisando las citas viejas')
  const rota = comprobar(repo({ ...soloFabrica(), 'scripts/fabrica/ejemplo.mjs': `// ${FA}77\n` }))
  assert.ok(clase(rota, 'cita-rota').length >= 1, 'sigue revisando las citas rotas')
  const formato = comprobar(repo({ ...soloFabrica(), '.fabrica/brain/decisiones/DF-7-x.md': '# x\n' }))
  assert.ok(clase(formato, 'formato').length >= 1, 'sigue revisando el formato')
})

// ── C14 · issue #10 ─────────────────────────────────────────────────────────────────────────────
test('FB-04 · C14 · en un proyecto que no es el origen (libro semilla) la tabla no se cruza con sus reglas ni sus ADR', () => {
  const semilla = JSON.stringify({ version: 1, semilla: '2026-12-01', tareas_procesadas: [], firmas: {
    'comandos/ro-01': { ro: `${RO}01`, alcance: 'proyecto', escalon: 'regla', origen: 'siembra', ocurrencias: [] } } }, null, 2)
  const otro = {
    ...completo(),
    '.fabrica/aprendizajes/registro.json': semilla,
    // sus propias reglas 01 y 90 (mismos números que la tabla, otras reglas) y su propia decisión 950 sin flecha
    'docs/brain/reglas/comandos.md': `# Comandos\n\n- **${RO}01 · Gestor de paquetes.** texto\n- **${RO}90 · Otra regla suya.** texto\n`,
    [`docs/brain/decisiones/${ADR}950-prueba.md`]: `# ${ADR}950 · Suya\n\ntexto sin flecha\n`,
  }
  const r = comprobar(repo(otro))
  assert.equal(r.codigo, 0, JSON.stringify(r.problemas))
  // un libro viejo sin marca (sembrado a mano) con la regla 90 de alcance factory, «sí» en la tabla, pero
  // sin la lápida «pasó a» en sus temas: que calce el número no lo hace origen
  const radar = comprobar(repo({ ...otro, '.fabrica/aprendizajes/registro.json': registro() }))
  assert.equal(radar.codigo, 0, JSON.stringify(radar.problemas))
  // el origen lo prueba una lápida «pasó a» de la misma FA que la tabla: entonces sí se mide (otra FA no basta)
  const origen = comprobar(repo({ ...otro, '.fabrica/aprendizajes/registro.json': registro(),
    'docs/brain/reglas/comandos.md': `# Comandos\n\n- **${RO}90 · pasó a ${FA}01 el 2026-11-22.**\n- **${RO}91 · pasó a ${FA}02 el 2026-11-22.**\n` }))
  assert.ok(clase(origen, 'movida-de-proyecto').length >= 1, `el origen sigue midiendo · ${JSON.stringify(origen.problemas)}`)
  assert.ok(clase(origen, 'sin-flecha').length >= 1, 'el origen sigue pidiendo la flecha')
  const otraFa = comprobar(repo({ ...otro, '.fabrica/aprendizajes/registro.json': registro(),
    'docs/brain/reglas/comandos.md': `# Comandos\n\n- **${RO}90 · pasó a ${FA}02 el 2026-11-22.**\n` }))
  assert.equal(clase(otraFa, 'sin-flecha').length, 0, 'una lápida de otra FA no prueba el origen')
  // un libro ilegible (o con BOM) no apaga las comprobaciones en silencio
  const roto = comprobar(repo({ ...completo(), '.fabrica/aprendizajes/registro.json': '{ roto' }))
  assert.equal(roto.codigo, 1)
  assert.ok(clase(roto, 'formato').some((x) => /no es JSON válido/.test(x.detalle ?? JSON.stringify(x))), JSON.stringify(roto.problemas))
  const conBom = comprobar(repo({ ...completo(), '.fabrica/aprendizajes/registro.json': `\uFEFF${registro()}` }))
  assert.equal(conBom.codigo, 0, JSON.stringify(conBom.problemas))
})

// ── C13 ─────────────────────────────────────────────────────────────────────────────────────────
test('FB-04 · C13 · uso incorrecto o base ilegible sale 2', () => {
  const sano = repo(completo())
  const foto = () => JSON.stringify(readdirSync(sano, { recursive: true }).sort())
  const antes = foto()
  const usos = [
    ['--base sin valor', ['comprobar', '--raiz', sano, '--base']],
    ['subcomando desconocido', ['frobnicar', '--raiz', sano]],
    ['sin subcomando', []],
  ]
  for (const [nombre, args] of usos) {
    const r = correr(args)
    assert.equal(r.status, 2, `${nombre}: sale 2 · ${r.stdout}${r.stderr}`)
    assert.match(`${r.stdout}${r.stderr}`, /\S/, `${nombre}: dice qué faltó`)
  }
  const conGit = repoConBase(completo(), {})
  const ilegible = correr(['comprobar', '--raiz', conGit, '--base', 'una-ref-que-no-existe'])
  assert.equal(ilegible.status, 2, `base ilegible: sale 2 · ${ilegible.stdout}${ilegible.stderr}`)
  assert.match(`${ilegible.stdout}${ilegible.stderr}`, /[a-záéíóú]{4,}/i, 'el mensaje está en español')
  assert.equal(foto(), antes, 'no escribe nada')
  assert.ok(existsSync(join(conGit, '.fabrica/brain/README.md')) && readFileSync(join(conGit, '.fabrica/brain/README.md'), 'utf8').includes('Cerebro'), 'el repo queda intacto')
})
