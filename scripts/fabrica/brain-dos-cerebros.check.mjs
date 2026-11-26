// Pruebas de FB-05 (#894): `brain:check` entiende los dos cerebros (el del proyecto y el de la fábrica).
// Runner de Node, sin dependencias ni red. Cada caso arma un repo de prueba en una carpeta temporal y corre
// `node scripts/brain/verificar-brain.mjs --repo <carpeta> --json`. Los datos son inventados.
//
// Los prefijos de las citas se arman por partes: esta prueba está en el manifiesto de la fábrica y `brain:check` la
// revisa a ella también; si trajera una cita escrita entera, fallaría sobre sí misma (S1 de la spec).
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { huella } from './manifiesto.mjs'
import { armar } from './proyecto-minimo.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const VERIFICADOR = join(RAIZ, 'scripts', 'brain', 'verificar-brain.mjs')

const RO = 'R' + 'O-'
const ADR = 'AD' + 'R-'
const FA = 'F' + 'A-'
const DF = 'D' + 'F-'

/** Escribe `archivos` ({ ruta: texto }) en una carpeta temporal nueva y la devuelve. */
function repo(archivos) {
  const raiz = tmpLimpio('brain-dos-cerebros-')
  for (const [rel, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, rel)), { recursive: true })
    writeFileSync(join(raiz, rel), texto)
  }
  return raiz
}

/** `.fabrica/manifiesto.json` con las rutas dadas (el contenido de cada una se toma de `archivos`). */
function manifiesto(archivos, rutas) {
  const lista = Object.fromEntries(rutas.map((r) => [r, huella(archivos[r])]))
  return JSON.stringify({ version: '1.0.0', archivos: lista, parciales: {}, deriva: {} }, null, 2)
}

/** Corre el verificador sobre `raiz`: { codigo, errores, avisos, info }. */
function verificar(raiz) {
  const r = spawnSync(process.execPath, [VERIFICADOR, '--repo', raiz, '--json'], { encoding: 'utf8' })
  let salida
  try { salida = JSON.parse(r.stdout) } catch { assert.fail(`el verificador no imprimió JSON (código ${r.status}):\n${r.stdout}\n${r.stderr}`) }
  return { codigo: r.status, errores: salida.errores, avisos: salida.avisos, info: salida.info }
}

const de = (lista, regla) => lista.filter((h) => h.regla === regla)
const rutasDe = (lista) => (lista ?? []).map((e) => (typeof e === 'string' ? e : e.archivo ?? e.ruta))

/** Repo base de C1: cerebro de la fábrica con una FA y una DF, y un tema del proyecto que las cita. */
function baseDeUno(extra = {}, temaDelProyecto = `# Tema\n\nCita ${FA}03 y ${DF}039.\n`) {
  return {
    '.fabrica/brain/reglas.md': `# Reglas de la fábrica\n\n## comandos\n- **${FA}03** · Regla de prueba\n`,
    '.fabrica/brain/decisiones/DF-039-prueba.md': `# ${DF}039 · Prueba\n\nEstado: vigente\n`,
    'docs/brain/tema.md': temaDelProyecto,
    ...extra,
  }
}

test('C1 · FA y DF definidas solo en el cerebro de la fábrica cuentan', () => {
  const r = verificar(repo(baseDeUno()))
  assert.deepEqual(de(r.errores, 'fa-ref'), [], 'la FA definida en .fabrica/brain/reglas.md existe')
  assert.deepEqual(de(r.errores, 'df-ref'), [], 'la DF definida en .fabrica/brain/decisiones existe')
})

test('C2 · cita a una FA o DF que no existe es error', () => {
  const r = verificar(repo(baseDeUno({}, `# Tema\n\nCita ${FA}03 y ${DF}039.\nTambién ${FA}04 y ${DF}040.\n`)))
  const fa = de(r.errores, 'fa-ref').filter((h) => h.archivo === 'docs/brain/tema.md')
  const df = de(r.errores, 'df-ref').filter((h) => h.archivo === 'docs/brain/tema.md')
  assert.equal(fa.length, 1, `una fa-ref: ${JSON.stringify(r.errores)}`)
  assert.match(fa[0].msg, new RegExp(`${FA}04`))
  assert.equal(df.length, 1, `una df-ref: ${JSON.stringify(r.errores)}`)
  assert.match(df[0].msg, new RegExp(`${DF}040`))
  assert.equal(r.codigo, 1)
})

test('C3 · una cita FA rota en un archivo del manifiesto es error', () => {
  const archivos = baseDeUno({ 'scripts/fabrica/ejemplo.mjs': `// Cita ${FA}04, que nadie define.\nexport const x = 1\n` })
  archivos['.fabrica/manifiesto.json'] = manifiesto(archivos, ['scripts/fabrica/ejemplo.mjs'])
  const r = verificar(repo(archivos))
  const rotas = de(r.errores, 'fa-ref').filter((h) => h.archivo === 'scripts/fabrica/ejemplo.mjs')
  assert.equal(rotas.length, 1, `fa-ref del archivo del manifiesto: ${JSON.stringify(r.errores)}`)
  assert.match(rotas[0].msg, new RegExp(`${FA}04`))
})

test('C4 · cita RO o ADR dentro de un archivo del manifiesto es error', () => {
  const archivos = {
    'scripts/fabrica/ejemplo.mjs': `// Texto con ${RO}12 dentro.\nexport const x = 1\n`,
    '.claude/agents/ejemplo.md': `Texto con ${ADR}008 dentro.\n`,
    'docs/brain/tema.md': `# Tema\n\nFuera del manifiesto, también cita ${RO}12.\n`,
  }
  archivos['.fabrica/manifiesto.json'] = manifiesto(archivos, ['scripts/fabrica/ejemplo.mjs', '.claude/agents/ejemplo.md'])
  const r = verificar(repo(archivos))
  const citas = de(r.errores, 'manifiesto-cita')
  assert.deepEqual(citas.map((h) => h.archivo).sort(), ['.claude/agents/ejemplo.md', 'scripts/fabrica/ejemplo.mjs'])
  assert.ok(!citas.some((h) => h.archivo === 'docs/brain/tema.md'), 'el archivo fuera del manifiesto no cuenta')
  assert.equal(r.codigo, 1)
})

test('C5 · el núcleo y las excepciones declaradas por ruta no cuentan', () => {
  const archivos = {
    '.claude/hooks/ejemplo.mjs': `// ${RO}12\nexport const x = 1\n`,
    'scripts/fabrica/llave.mjs': `// ${ADR}008\nexport const x = 1\n`,
    '.github/workflows/capturas.yml': `# ${RO}12\nname: capturas\n`,
    '.fabrica/brain/README.md': `# Cerebro\n\n${ADR}008 y ${RO}12 por definición.\n`,
  }
  const rutas = Object.keys(archivos)
  archivos['.fabrica/manifiesto.json'] = manifiesto(archivos, rutas)
  const r = verificar(repo(archivos))
  assert.deepEqual(de(r.errores, 'manifiesto-cita'), [])
  assert.deepEqual(rutasDe(r.info.manifiesto?.exceptuados).sort(), [...rutas].sort(), 'info.manifiesto.exceptuados lista las cuatro')
})

test('C6 · cita del núcleo a un ADR ausente es aviso, no error', () => {
  const archivos = {
    '.claude/hooks/CLAUDE.md': `# Hooks\n\nVer ${ADR}008 y [la guardia](../../docs/brain/decisiones/${ADR}008-guardia.md).\n`,
  }
  archivos['.fabrica/manifiesto.json'] = manifiesto(archivos, ['.claude/hooks/CLAUDE.md'])
  const r = verificar(repo(archivos))
  assert.deepEqual(r.errores.filter((h) => h.archivo === '.claude/hooks/CLAUDE.md'), [], 'ningún error de ese archivo')
  assert.ok(de(r.avisos, 'excepcion-nucleo').some((h) => h.archivo === '.claude/hooks/CLAUDE.md'), `aviso excepcion-nucleo: ${JSON.stringify(r.avisos)}`)
})

/** Repo de C7 y C8: una lápida en metodo.md, la FA que define el cerebro de la fábrica y un tema que cita la RO. */
function conLapida(faDeLaLapida) {
  return repo({
    'docs/brain/reglas/metodo.md': `- **${RO}01** · pasó a ${FA}${faDeLaLapida} el 2026-11-22\n`,
    '.fabrica/brain/reglas.md': `# Reglas de la fábrica\n\n## comandos\n- **${FA}03** · Regla de prueba\n`,
    'docs/brain/tema.md': `# Tema\n\nCita ${RO}01.\n`,
  })
}

test('C7 · la lápida pasó a FA cuenta como definida', () => {
  const r = verificar(conLapida('03'))
  assert.deepEqual(de(r.errores, 'ro-ref'), [], 'citar la RO movida no es ro-ref')
  assert.deepEqual(de(r.errores, 'ro-paso'), [])
  assert.deepEqual(de(r.avisos, 'ro-salto').filter((h) => h.msg.includes(`${RO}01`)), [], 'su número no es un salto')
  assert.equal(r.info.ro?.definidas, 0, 'la lápida no suma a las definidas')
  assert.equal(r.info.ro?.pasadas?.length, 1, `info.ro.pasadas: ${JSON.stringify(r.info.ro)}`)
})

test('C8 · lápida hacia una FA que no existe es error', () => {
  const r = verificar(conLapida('09'))
  const paso = de(r.errores, 'ro-paso')
  assert.equal(paso.length, 1, `ro-paso: ${JSON.stringify(r.errores)}`)
  assert.match(paso[0].msg, new RegExp(`${FA}09`))
  assert.equal(r.codigo, 1)
})

test('C9 · en el proyecto mínimo pasa sin ADR ni RO heredados', () => {
  const destino = tmpLimpio('brain-dos-cerebros-minimo-')
  armar({ origen: RAIZ, destino })
  const r = verificar(destino)
  assert.deepEqual(r.errores, [], 'sin errores en el proyecto mínimo')
  assert.equal(r.codigo, 0)
})

test('C10 · avisa cuando un tema pasa de 150 líneas', () => {
  const relleno = (n) => Array.from({ length: n }, (_, i) => `relleno ${i + 1}`).join('\n')
  // «justo» = título + 149 líneas = 150; «largo» = título + 150 líneas = 151 (más la línea final vacía, si se cuenta).
  const reglas = `# Reglas de la fábrica\n\n## justo\n- **${FA}01** · Regla\n${relleno(148)}\n## largo\n- **${FA}02** · Regla\n${relleno(149)}\n`
  const r = verificar(repo({ '.fabrica/brain/reglas.md': reglas }))
  const temas = de(r.avisos, 'fa-tema')
  assert.equal(temas.length, 1, `una sola fa-tema: ${JSON.stringify(r.avisos)}`)
  assert.match(temas[0].msg, /largo/)
  assert.doesNotMatch(temas[0].msg, /justo/)
})
