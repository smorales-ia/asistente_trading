// Pruebas de scripts/fabrica/proyecto-minimo.mjs (FB-01) con el runner de Node, sin dependencias ni red.
// Los orígenes de prueba son carpetas temporales inventadas; la config se lee de este repo en tiempo de ejecución.
//
// Contrato que esta prueba espera del script (la spec no fija la forma programática, solo la orden `probar`):
//   - `export const EXCLUSIONES`          objeto { ruta: motivo } con la lista declarada de exclusiones;
//   - `export function armar({ origen, destino })`   arma el proyecto mínimo en la carpeta (ya creada) `destino`;
//   - `export async function probar({ raiz, exclusiones })`  devuelve { codigo, salida } (la misma salida de la orden);
//   - la orden `probar --raiz <origen>` y los procesos de las pruebas reciben la variable
//     FABRICA_PROYECTO_MINIMO=1 y una carpeta temporal (TMPDIR) que cuelga de la carpeta del proyecto mínimo.
//
// Dentro del proyecto mínimo (FABRICA_PROYECTO_MINIMO=1) esta prueba no registra ningún caso: así no arma otro
// proyecto mínimo (C10), y tampoco cuenta como excluida ni suma omitidas.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { configFactory, esOrigenDeLosValores } from './config.mjs'
import { huella } from './manifiesto.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = join(RAIZ, 'scripts', 'fabrica', 'proyecto-minimo.mjs')
const DENTRO = process.env.FABRICA_PROYECTO_MINIMO === '1'

const cargar = () => import('./proyecto-minimo.mjs')
const leerJson = (ruta) => JSON.parse(readFileSync(ruta, 'utf8'))
const manifiestoReal = () => leerJson(join(RAIZ, '.fabrica', 'manifiesto.json'))
const numero = (salida, clave) => {
  const m = new RegExp(`^${clave}: (\\d+)\\s*$`, 'm').exec(salida)
  assert.ok(m, `la salida no trae «${clave}: N»:\n${salida}`)
  return Number(m[1])
}
const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-c', 'user.name=prueba', '-c', 'user.email=prueba@example.invalid', ...args], { cwd, encoding: 'utf8' })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}
const escribir = (raiz, rel, texto) => {
  mkdirSync(dirname(join(raiz, rel)), { recursive: true })
  writeFileSync(join(raiz, rel), texto)
}
const recorrer = (dir, base = dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === '.git') return []
  const abs = join(dir, e.name)
  return e.isDirectory() ? recorrer(abs, base) : [abs.slice(base.length + 1)]
})
const huellas = (raiz) => Object.fromEntries(recorrer(raiz).sort().map((r) => [r, huella(readFileSync(join(raiz, r), 'utf8'))]))

const PASA = "import { test } from 'node:test'\ntest('pasa', () => {})\n"
const FALLA = "import { test } from 'node:test'\nimport assert from 'node:assert/strict'\ntest('falla', () => { assert.equal(1, 2) })\n"
const OMITE = "import { test } from 'node:test'\ntest('pasa', () => {})\ntest('omitido', { skip: true }, () => {})\n"

/** Origen inventado: manifiesto con las pruebas dadas ({ ruta: contenido }), VERSION y la config de este repo. */
function origen(pruebas) {
  const raiz = tmpLimpio('pm-origen-')
  const archivos = {}
  for (const [rel, texto] of Object.entries(pruebas)) { escribir(raiz, rel, texto); archivos[rel] = huella(texto) }
  escribir(raiz, '.fabrica/VERSION', '1.0.0\n')
  escribir(raiz, '.fabrica/manifiesto.json', JSON.stringify({ _leeme: 'inventado', version: '1.0.0', archivos, parciales: {}, deriva: {} }, null, 2) + '\n')
  writeFileSync(join(raiz, 'factory.config.json'), readFileSync(join(RAIZ, 'factory.config.json')))
  return raiz
}
let probarOrigenCache = null
/** `probar` sobre este repo, una sola vez por proceso (tarda minutos): lo comparten FB-01 · C1, FB-02 · C8 e INT-1 · C2. */
const probarOrigen = () => (probarOrigenCache ??= probarCli())
const probarCli = (raiz) => {
  const r = spawnSync('node', [SCRIPT, 'probar', ...(raiz ? ['--raiz', raiz] : [])], { cwd: RAIZ, encoding: 'utf8', timeout: 25 * 60_000, maxBuffer: 64 * 1024 * 1024 })
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}` }
}

if (!DENTRO) {
  test('C1 · probar en este repo sale 0', { timeout: 30 * 60_000 }, () => {
    const { codigo, salida } = probarOrigen()
    const n = numero(salida, 'pruebas')
    const e = numero(salida, 'excluidas')
    numero(salida, 'omitidas')
    const enManifiesto = Object.keys(manifiestoReal().archivos).filter((r) => r.endsWith('.check.mjs')).length
    assert.equal(n + e, enManifiesto, salida)
    assert.doesNotMatch(salida, /^falla:/m, salida)
    assert.equal(codigo, 0, salida)
  })

  test('C2 · una prueba que falla da código 1 y su ruta', () => {
    const raiz = origen({ 'scripts/fabrica/pasa.check.mjs': PASA, 'scripts/fabrica/rota.check.mjs': FALLA })
    const { codigo, salida } = probarCli(raiz)
    assert.equal(codigo, 1, salida)
    assert.match(salida, /^falla: scripts\/fabrica\/rota\.check\.mjs\s*$/m)
    assert.doesNotMatch(salida, /^falla: .*pasa\.check\.mjs/m)
  })

  test('C3 · todas pasan da código 0', () => {
    const raiz = origen({ 'scripts/fabrica/uno.check.mjs': PASA, 'scripts/fabrica/dos.check.mjs': PASA })
    const { codigo, salida } = probarCli(raiz)
    assert.equal(codigo, 0, salida)
    assert.equal(numero(salida, 'pruebas'), 2)
    assert.equal(numero(salida, 'excluidas'), 0)
    assert.equal(numero(salida, 'omitidas'), 0)
  })

  test('C4 · una excluida no corre y se lista con su motivo', async () => {
    const excluida = 'scripts/fabrica/excluida.check.mjs'
    const raiz = origen({ 'scripts/fabrica/uno.check.mjs': PASA, 'scripts/fabrica/dos.check.mjs': PASA, [excluida]: FALLA })
    const { probar } = await cargar()
    const { codigo, salida } = await probar({ raiz, exclusiones: { [excluida]: 'FB-02 · C1 de prueba' } })
    assert.equal(codigo, 0, salida)
    assert.equal(numero(salida, 'pruebas'), 2)
    assert.equal(numero(salida, 'excluidas'), 1)
    assert.match(salida, new RegExp(`^- ${excluida.replace(/\./g, '\\.')} · FB-02 · C1 de prueba\\s*$`, 'm'))
    assert.doesNotMatch(salida, /^falla:/m)
  })

  test('C5 · cada exclusión es del manifiesto y nombra su criterio de FB-02', async () => {
    const { EXCLUSIONES } = await cargar()
    assert.ok(EXCLUSIONES && typeof EXCLUSIONES === 'object', 'el script exporta EXCLUSIONES')
    const archivos = Object.keys(manifiestoReal().archivos)
    for (const [ruta, motivo] of Object.entries(EXCLUSIONES)) {
      assert.ok(ruta.endsWith('.check.mjs'), `${ruta} no termina en .check.mjs`)
      assert.ok(archivos.includes(ruta), `${ruta} no figura en archivos del manifiesto`)
      assert.match(motivo, /FB-02 · C\d/, `motivo de ${ruta}`)
    }
  })

  test('C6 · un caso omitido se cuenta', () => {
    const raiz = origen({ 'scripts/fabrica/omite.check.mjs': OMITE })
    const { codigo, salida } = probarCli(raiz)
    assert.equal(codigo, 0, salida)
    assert.equal(numero(salida, 'omitidas'), 1)
  })

  test('C7 · config propia con otro nombre y otras bases', async () => {
    // FB-02 · C6 (plan §12): el repo y las ramas ya no son los del origen; eso lo prueba «FB-02 C9».
    const { armar } = await cargar()
    const destino = tmpLimpio('pm-armado-')
    armar({ origen: RAIZ, destino })
    const a = leerJson(join(RAIZ, 'factory.config.json'))
    const b = leerJson(join(destino, 'factory.config.json'))
    assert.notEqual(b.proyecto.nombre, a.proyecto.nombre)
    assert.notEqual(b.plataformas.datos.base_produccion, a.plataformas.datos.base_produccion)
    assert.notEqual(b.plataformas.datos.base_pruebas, a.plataformas.datos.base_pruebas)
    const v = spawnSync('node', [join(RAIZ, 'scripts/fabrica/config.mjs'), 'validar', '--raiz', destino], { encoding: 'utf8' })
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
  })

  test('C8 · trae los archivos del manifiesto, sin app ni lib, y es repo git', async () => {
    const { armar } = await cargar()
    const destino = tmpLimpio('pm-armado-')
    armar({ origen: RAIZ, destino })
    const m = manifiestoReal()
    for (const ruta of Object.keys(m.archivos)) {
      assert.ok(existsSync(join(destino, ruta)), `falta ${ruta}`)
      assert.equal(huella(readFileSync(join(destino, ruta), 'utf8')), huella(readFileSync(join(RAIZ, ruta), 'utf8')), `huella de ${ruta}`)
    }
    for (const ruta of Object.keys(m.parciales)) assert.ok(existsSync(join(destino, ruta)), `falta el parcial ${ruta}`)
    assert.ok(existsSync(join(destino, '.fabrica', 'manifiesto.json')))
    assert.ok(existsSync(join(destino, '.fabrica', 'VERSION')))
    assert.equal(existsSync(join(destino, 'app')), false)
    assert.equal(existsSync(join(destino, 'lib')), false)
    assert.equal(git(destino, 'rev-parse', '--is-inside-work-tree'), 'true')
  })

  test('C10 · dentro del proyecto mínimo no arma otro', async () => {
    const { armar, EXCLUSIONES } = await cargar()
    assert.ok(!Object.keys(EXCLUSIONES ?? {}).includes('scripts/fabrica/proyecto-minimo.check.mjs'), 'la prueba de proyecto mínimo no figura en las excluidas')
    const destino = tmpLimpio('pm-armado-')
    armar({ origen: RAIZ, destino })
    const propias = () => readdirSync(tmpdir()).filter((n) => n.startsWith('proyecto-minimo-')).length
    const antes = propias()
    const entorno = { ...process.env, FABRICA_PROYECTO_MINIMO: '1' }
    delete entorno.NODE_TEST_CONTEXT // sin esto el hijo cree que corre dentro del runner y no ejecuta sus pruebas
    const r = spawnSync('node', ['--test', '--test-reporter=tap', 'scripts/fabrica/proyecto-minimo.check.mjs'], {
      cwd: destino, encoding: 'utf8', env: entorno, timeout: 120_000,
    })
    const salida = `${r.stdout}${r.stderr}`
    assert.equal(r.status, 0, salida)
    assert.doesNotMatch(salida, /C\d+ ·/, 'la copia no registra casos propios')
    assert.match(salida, /^# fail 0$/m, salida)
    assert.match(salida, /^# skipped 0$/m, salida)
    assert.ok(propias() <= antes, 'la copia no deja carpetas nuevas en la temporal')
  })

  test('C11 · no escribe fuera de la carpeta temporal y la borra', () => {
    const sumidero = join(tmpLimpio('pm-sumidero-'), 'visto.jsonl')
    const vista = [
      "import { appendFileSync } from 'node:fs'",
      "import { tmpdir } from 'node:os'",
      "import { dirname, join } from 'node:path'",
      "import { test } from 'node:test'",
      "import { fileURLToPath } from 'node:url'",
      "test('vista', () => {",
      "  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..')",
      `  appendFileSync(${JSON.stringify(sumidero)}, JSON.stringify({ tmp: tmpdir(), raiz, marca: process.env.FABRICA_PROYECTO_MINIMO }) + '\\n')`,
      '})',
      '',
    ].join('\n')
    const raiz = origen({ 'scripts/fabrica/vista.check.mjs': vista })
    git(raiz, 'init', '-q')
    git(raiz, 'add', '-A')
    git(raiz, 'commit', '-q', '-m', 'origen')
    const antes = { archivos: recorrer(raiz).sort(), huellas: huellas(raiz), head: git(raiz, 'rev-parse', 'HEAD'), estado: git(raiz, 'status', '--porcelain') }
    const { codigo, salida } = probarCli(raiz)
    assert.equal(codigo, 0, salida)
    assert.deepEqual(recorrer(raiz).sort(), antes.archivos)
    assert.deepEqual(huellas(raiz), antes.huellas)
    assert.equal(git(raiz, 'rev-parse', 'HEAD'), antes.head)
    assert.equal(git(raiz, 'status', '--porcelain'), antes.estado)
    const visto = readFileSync(sumidero, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
    assert.equal(visto.length, 1)
    assert.ok(visto[0].tmp.startsWith(visto[0].raiz + sep), `${visto[0].tmp} no cuelga de ${visto[0].raiz}`)
    assert.equal(visto[0].marca, '1')
    assert.equal(existsSync(visto[0].raiz), false, 'la carpeta del proyecto mínimo sigue existiendo')
  })

  test('C12 · no toca la config global de git', () => {
    assert.ok(existsSync(SCRIPT), 'existe scripts/fabrica/proyecto-minimo.mjs')
    assert.equal(readFileSync(SCRIPT, 'utf8').split('\n').filter((l) => l.includes('--global')).length, 0)
  })

  // ── FB-02 · pruebas que pasan fuera de casa ───────────────────────────────────────────────────
  // Se arma UN proyecto mínimo (con la config propia que escribe `armar`) y se corre ahí cada archivo pedido con el
  // runner de Node, sin lista de exclusiones, para leer el resultado de cada caso.
  let minimoArmado = null
  const minimo = async () => {
    if (!minimoArmado) {
      const { armar, CARPETA_TMP } = await cargar()
      const destino = tmpLimpio('pm-fb02-')
      armar({ origen: RAIZ, destino })
      mkdirSync(join(destino, CARPETA_TMP), { recursive: true })
      minimoArmado = { destino, tmp: join(destino, CARPETA_TMP) }
    }
    return minimoArmado
  }
  const corridas = new Map()
  /** Corre `rel` dentro del proyecto mínimo: { codigo, salida, casos: [{ nombre, estado: 'pasa'|'falla'|'salta', motivo }], fallos, saltados }. */
  const correrEnMinimo = (rel) => {
    if (!corridas.has(rel)) corridas.set(rel, (async () => {
      const { destino, tmp } = await minimo()
      const { MARCA } = await cargar()
      const env = { ...process.env, [MARCA]: '1', TMPDIR: tmp, TMP: tmp, TEMP: tmp }
      for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'NODE_TEST_CONTEXT']) delete env[k]
      const salida = await new Promise((resolver) => {
        let s = ''
        const h = spawn(process.execPath, ['--test', '--test-reporter=tap', rel], { cwd: destino, env })
        h.stdout.on('data', (d) => { s += d })
        h.stderr.on('data', (d) => { s += d })
        h.on('close', (codigo) => resolver({ codigo, s }))
      })
      return resumir(salida.codigo, salida.s)
    })())
    return corridas.get(rel)
  }
  const resumir = (codigo, salida) => {
    const casos = [...salida.matchAll(/^(not )?ok \d+ - (.+?)(?: # SKIP ?(.*))?$/gm)]
      .map((m) => ({ nombre: m[2].replace(/\\([\\#])/g, '$1'), estado: m[1] ? 'falla' : m[0].includes(' # SKIP') ? 'salta' : 'pasa', motivo: (m[3] ?? '').replace(/\\([\\#])/g, '$1') }))
    const cifra = (c) => { const m = new RegExp(`^# ${c} (\\d+)\\s*$`, 'm').exec(salida); return m ? Number(m[1]) : null }
    return { codigo, salida, casos, fallos: cifra('fail'), saltados: cifra('skipped') }
  }
  const sinFallas = (rel, r) => {
    assert.equal(r.codigo, 0, `${rel} no sale 0:\n${r.salida.split('\n').slice(-40).join('\n')}`)
    assert.equal(r.fallos, 0, `${rel} tiene casos fallidos:\n${r.salida.split('\n').slice(-40).join('\n')}`)
    assert.ok(r.casos.length > 0, `${rel} no informó ningún caso`)
  }
  const correrEnOrigen = (rel) => {
    const e = { ...process.env }
    delete e.NODE_TEST_CONTEXT
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', rel], { cwd: RAIZ, encoding: 'utf8', env: e, timeout: 10 * 60_000 })
    return resumir(r.status, `${r.stdout}${r.stderr}`)
  }
  const IGUAL = 'igual al origen ·'

  // 1.1.0: «el origen» es el repo del que salieron los valores por defecto; en el repo propio de la fábrica (su config no
  // es la de POR_DEFECTO) los casos «igual al origen ·» se saltan, y este caso no aplica.
  const SOLO_ORIGEN_VALORES = esOrigenDeLosValores(configFactory()) ? {}
    : { skip: 'fuera del origen de la factory: este repo no es el de los valores por defecto' }
  test('FB-02 C1 · config.check en el origen: todo corre, y hay un grupo «igual al origen ·» aparte', SOLO_ORIGEN_VALORES, () => {
    const r = correrEnOrigen('scripts/fabrica/config.check.mjs')
    assert.equal(r.codigo, 0, r.salida)
    assert.equal(r.fallos, 0, r.salida)
    assert.equal(r.saltados, 0, 'en el origen no se salta ningún caso')
    assert.ok(r.casos.some((c) => c.nombre.startsWith(IGUAL)), 'al menos un caso empieza por «igual al origen ·»')
    assert.ok(r.casos.some((c) => /^factory\.config\.json del repo es válido/.test(c.nombre)), 'caso «factory.config.json del repo es válido…»')
    assert.ok(!r.casos.some((c) => /válido e igual a los valores por defecto/.test(c.nombre)), 'la validez ya no se mezcla con la igualdad')
  })

  test('FB-02 C2 · config.check: fuera del origen solo se saltan los casos "igual al origen"', { timeout: 10 * 60_000 }, async () => {
    const rel = 'scripts/fabrica/config.check.mjs'
    const r = await correrEnMinimo(rel)
    sinFallas(rel, r)
    const del = r.casos.filter((c) => c.nombre.startsWith(IGUAL))
    const resto = r.casos.filter((c) => !c.nombre.startsWith(IGUAL))
    assert.ok(del.length >= 1, 'hay casos «igual al origen ·»')
    for (const c of del) {
      assert.equal(c.estado, 'salta', `«${c.nombre}» debe saltarse fuera del origen`)
      assert.ok(c.motivo.trim().length > 0, `«${c.nombre}» se salta sin motivo`)
    }
    assert.ok(resto.some((c) => /^factory\.config\.json del repo es válido/.test(c.nombre)), 'el caso de validez corre fuera del origen')
    for (const c of resto) assert.equal(c.estado, 'pasa', `«${c.nombre}» debe pasar sin saltarse (estado: ${c.estado})`)
  })

  const OCHO_C3 = ['riesgo', 'base-vigente', 'bateria', 'issue', 'frenos', 'parte-diario', 'recolectar-senales', 'sembrar-registro']
    .map((n) => `scripts/fabrica/${n}.check.mjs`)
  const DOCE = [
    /^cupo con la lista de GitHub/, /^principal: sin issue fijo/, /^principal: revisar no escribe/, /^tarea real #27/,
    /^tareas reales #37 y #74/, /^libro mayor real/, /^línea de comandos: tarea, todas, salud/, /^decisión D2 sobre las reglas/,
  ]
  const pasanSinSaltarse = (casos, re, etiqueta) => {
    const hay = casos.filter((c) => re.test(c.nombre))
    assert.ok(hay.length >= 1, `falta el caso ${etiqueta} (o su nombre nuevo)`)
    for (const c of hay) assert.equal(c.estado, 'pasa', `«${c.nombre}» debe pasar sin saltarse (estado: ${c.estado})`)
  }

  test('FB-02 C4 · las 8 pruebas de C3 pasan con fixtures propios en el proyecto mínimo', { timeout: 15 * 60_000 }, async () => {
    const rs = await Promise.all(OCHO_C3.map(async (rel) => [rel, await correrEnMinimo(rel)]))
    for (const [rel, r] of rs) sinFallas(rel, r)
    const todos = rs.flatMap(([, r]) => r.casos)
    for (const re of DOCE) pasanSinSaltarse(todos, re, String(re))
    const revisar = rs.find(([rel]) => rel.endsWith('/issue.check.mjs'))[1].casos.filter((c) => /revisar:/.test(c.nombre))
    assert.ok(revisar.length >= 5, `issue.check: se esperan 5 casos «revisar: …», hay ${revisar.length}`)
    for (const c of revisar) assert.equal(c.estado, 'pasa', `«${c.nombre}» debe pasar sin saltarse`)
  })

  test('FB-02 C7 · capturas sin robot: se salta con aviso y lo de juguete corre', { timeout: 10 * 60_000 }, async () => {
    const { destino } = await minimo()
    assert.equal(existsSync(join(destino, '.github', 'capturas.json')), false, 'el proyecto mínimo no trae .github/capturas.json')
    const rel = 'scripts/fabrica/capturas.check.mjs'
    const r = await correrEnMinimo(rel)
    sinFallas(rel, r)
    const saltados = r.casos.filter((c) => c.estado === 'salta')
    assert.ok(saltados.length >= 1, 'los casos que leen la config del robot se saltan')
    for (const c of saltados) assert.match(c.motivo, /\.github\/capturas\.json/, `el motivo de «${c.nombre}» nombra el archivo`)
    pasanSinSaltarse(r.casos, /^urlDePagina quita grupos/, '«urlDePagina quita grupos…»')
    pasanSinSaltarse(r.casos, /^contraste WCAG y fondo efectivo/, '«contraste WCAG y fondo efectivo»')
  })

  test('FB-02 C10 · gitleaks sin su toml se salta con aviso', { timeout: 10 * 60_000 }, async () => {
    const { destino } = await minimo()
    assert.equal(existsSync(join(destino, '.github', 'gitleaks.toml')), false, 'el proyecto mínimo no trae .github/gitleaks.toml')
    const rel = 'scripts/fabrica/gitleaks.check.mjs'
    const r = await correrEnMinimo(rel)
    sinFallas(rel, r)
    assert.ok(r.casos.every((c) => c.estado === 'salta'), 'sin el toml todos los casos se saltan')
    for (const c of r.casos) assert.match(c.motivo, /\.github\/gitleaks\.toml/, `el motivo de «${c.nombre}» nombra el archivo`)
    const origen = correrEnOrigen(rel)
    assert.equal(origen.codigo, 0, origen.salida)
    assert.equal(origen.fallos, 0, origen.salida)
  })

  test('FB-02 C9 · el proyecto mínimo tiene otro repo, otras ramas y otros topes que el origen', async () => {
    const { destino } = await minimo()
    const { leerConfig } = await import('./config.mjs')
    const propia = leerConfig({ raiz: destino }).config // lanza si no es válida
    const origenCfg = leerConfig({ raiz: RAIZ }).config
    const claves = [
      ['repo', 'github'], ['repo', 'rama_integracion'], ['repo', 'rama_produccion'], ['repo', 'ramas_promocion'],
      ['frenos', 'tope_pr'], ['frenos', 'tope_revision'], ['commits', 'scope_por_defecto'],
      ['gate', 'completo'], ['gate', 'liviano'], ['riesgo', 'reglas_proyecto'], ['rutas', 'plantillas_produccion'],
    ]
    for (const [a, b] of claves) {
      assert.notDeepEqual(propia[a][b], origenCfg[a][b], `${a}.${b} debe diferir de la config del origen`)
      assert.ok(propia[a][b] !== undefined && propia[a][b] !== null, `${a}.${b} está definido`)
    }
    assert.match(propia.repo.github, /^[^/\s]+\/[^/\s]+$/, 'repo.github con forma dueño/nombre')
    assert.ok(propia.repo.ramas_promocion.length >= 1, 'hay al menos una rama de promoción')
    assert.ok(propia.gate.completo.length >= 1 && propia.gate.liviano.length >= 1, 'gate con pasos')
  })

  test('FB-02 C8 · probar sale 0 con cero excluidas y cero omitidas', { timeout: 30 * 60_000 }, async () => {
    const { EXCLUSIONES } = await cargar()
    assert.deepEqual(Object.keys(EXCLUSIONES ?? {}), [], 'no queda ninguna prueba excluida')
    const fuente = readFileSync(SCRIPT, 'utf8')
    assert.doesNotMatch(fuente, /--test-skip-pattern/, 'el script no salta casos por nombre')
    const m = manifestoPruebas()
    for (const n of ['config', 'portabilidad', 'riesgo', 'base-vigente', 'capturas', 'bateria', 'entorno', 'gitleaks'])
      assert.ok(m.includes(`scripts/fabrica/${n}.check.mjs`), `${n}.check.mjs está en el manifiesto`)
    const { codigo, salida } = probarOrigen()
    assert.doesNotMatch(salida, /^falla:/m, salida)
    assert.equal(codigo, 0, salida)
    assert.equal(numero(salida, 'excluidas'), 0, salida)
    assert.equal(numero(salida, 'pruebas'), m.length, 'corre todas las .check.mjs del manifiesto')
    // los dos casos del origen que antes se saltaban a mano, más los 12 de C4, pasan sin saltarse
    const cuenta = await correrEnMinimo('scripts/fabrica/cuenta.check.mjs')
    const estado = await correrEnMinimo('scripts/fabrica/estado.check.mjs')
    sinFallas('cuenta.check.mjs', cuenta)
    sinFallas('estado.check.mjs', estado)
    pasanSinSaltarse(cuenta.casos, /^scope del commit: el del último commit de la rama, o el por defecto/, '«scope del commit…»')
    pasanSinSaltarse(estado.casos, /^carril con código: no deja omitir pruebas, ni gate liviano, ni faltar revisores/, '«carril con código…»')
    const rs = await Promise.all(OCHO_C3.map((rel) => correrEnMinimo(rel)))
    const todos = rs.flatMap((r) => r.casos)
    for (const re of DOCE) pasanSinSaltarse(todos, re, String(re))
  })

  // ── FB-02 · autoreparación (FA-187): «omitidas» frente a «no aplican» ───────────────────────────────
  const saltado = (motivo) => `import { test } from 'node:test'\ntest('pasa', () => {})\ntest('caso saltado', { skip: ${JSON.stringify(motivo)} }, () => {})\n`
  const REAL_FORMAS = /^(fuera del origen|sin\b|no aplica ·)/

  test('FB-02 C8 · los saltos con un motivo de la lista cerrada cuentan como «no aplican», con su archivo y su motivo', () => {
    const motivos = {
      'scripts/fabrica/fuera.check.mjs': 'fuera del origen de la factory: compara con el origen',
      'scripts/fabrica/sin.check.mjs': 'sin .github/ejemplo.toml: el proyecto no lo instala',
      'scripts/fabrica/noaplica.check.mjs': 'no aplica · falta docs/ejemplo.json',
    }
    const raiz = origen(Object.fromEntries(Object.entries(motivos).map(([r, m]) => [r, saltado(m)])))
    const { codigo, salida } = probarCli(raiz)
    assert.equal(codigo, 0, salida)
    assert.equal(numero(salida, 'no aplican'), 3, salida)
    assert.equal(numero(salida, 'omitidas'), 0, salida)
    for (const [r, m] of Object.entries(motivos)) {
      assert.ok(salida.includes(r), `la salida lista el archivo ${r}:\n${salida}`)
      assert.ok(salida.includes(m), `la salida lista el motivo «${m}»:\n${salida}`)
    }
  })

  test('FB-02 C8 · un caso saltado sin motivo, o con un motivo fuera de la lista, cuenta como omitido', () => {
    const raiz = origen({
      'scripts/fabrica/libre.check.mjs': OMITE,
      'scripts/fabrica/ajeno.check.mjs': saltado('porque sí, es un caso sin explicar'),
    })
    const { codigo, salida } = probarCli(raiz)
    assert.equal(codigo, 0, salida)
    assert.equal(numero(salida, 'omitidas'), 2, salida)
    assert.equal(numero(salida, 'no aplican'), 0, salida)
  })

  test('FB-02 C8 · probar en este repo: cero omitidas y los que no aplican quedan a la vista', { timeout: 30 * 60_000 }, () => {
    const { codigo, salida } = probarOrigen()
    assert.equal(codigo, 0, salida)
    assert.equal(numero(salida, 'excluidas'), 0, salida)
    assert.equal(numero(salida, 'omitidas'), 0, salida)
    assert.ok(numero(salida, 'no aplican') >= 3, salida)
    for (const n of ['config', 'capturas', 'gitleaks'])
      assert.ok(salida.includes(`scripts/fabrica/${n}.check.mjs`), `«no aplican» lista scripts/fabrica/${n}.check.mjs:\n${salida}`)
  })

  test('FB-02 C8 · en el proyecto mínimo todo caso saltado de capturas y gitleaks trae una de las formas de la lista', { timeout: 10 * 60_000 }, async () => {
    for (const rel of ['scripts/fabrica/capturas.check.mjs', 'scripts/fabrica/gitleaks.check.mjs', 'scripts/fabrica/config.check.mjs']) {
      const r = await correrEnMinimo(rel)
      for (const c of r.casos.filter((x) => x.estado === 'salta'))
        assert.match(c.motivo, REAL_FORMAS, `el motivo de «${c.nombre}» (${rel}) empieza por «fuera del origen», «sin» o «no aplica ·»: «${c.motivo}»`)
    }
  })

  // ── INT-1 · la tanda A junta ─────────────────────────────────────────────────────────────────────
  // «La carpeta» = el proyecto mínimo armado desde este repo (con `armar`, sin correr sus pruebas) en una temporal
  // que se borra al terminar el proceso. Todos los datos son inventados; ningún comando toca la red.
  const entornoHijo = () => { const e = { ...process.env }; for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'NODE_TEST_CONTEXT']) delete e[k]; return e }
  const carpetaFresca = async () => {
    const { armar } = await cargar()
    const destino = tmpLimpio('pm-int-')
    armar({ origen: RAIZ, destino })
    return destino
  }
  /** Corre `node <args>` con cwd en `cwd`: { codigo, salida, out, err }. */
  const nodo = (cwd, args) => {
    const r = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: entornoHijo(), timeout: 5 * 60_000, maxBuffer: 64 * 1024 * 1024 })
    return { codigo: r.status, salida: `${r.stdout}${r.stderr}`, out: r.stdout, err: r.stderr }
  }
  const enCarpeta = (dir, rel, ...args) => nodo(dir, [join(dir, rel), ...args])
  const archivosDelManifiesto = () => Object.keys(manifiestoReal().archivos)
  const globAExp = (g) => new RegExp(`^${g.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}$`)

  test('INT-1 · C1 · el proyecto mínimo instala la fábrica con su cerebro y su manifiesto calza', async () => {
    const dir = await carpetaFresca()
    const cerebro = archivosDelManifiesto().filter((r) => r.startsWith('.fabrica/brain/'))
    assert.ok(cerebro.includes('.fabrica/brain/README.md'), 'el manifiesto lista el README del cerebro')
    assert.ok(cerebro.includes('.fabrica/brain/reglas.md'), 'el manifiesto lista reglas.md del cerebro')
    assert.ok(cerebro.some((r) => r.startsWith('.fabrica/brain/decisiones/')), 'el manifiesto lista decisiones del cerebro')
    for (const r of cerebro) assert.ok(existsSync(join(dir, r)), `falta en la carpeta ${r}`)
    assert.equal(existsSync(join(dir, '.fabrica', 'desvios.json')), false, 'la carpeta no trae .fabrica/desvios.json')
    const m = enCarpeta(dir, 'scripts/fabrica/manifiesto.mjs', 'verificar', '--raiz', dir)
    assert.equal(m.codigo, 0, m.salida)
    assert.match(m.out, /^OK · el manifiesto calza/m, m.salida)
    const c = enCarpeta(dir, 'scripts/fabrica/config.mjs', 'validar', '--raiz', dir)
    assert.equal(c.codigo, 0, c.salida)
  })

  test('INT-1 · C2 · en el proyecto mínimo pasan todas las pruebas de la fábrica de la tanda', { timeout: 30 * 60_000 }, () => {
    const { codigo, salida } = probarOrigen()
    assert.doesNotMatch(salida, /^falla:/m, salida)
    assert.equal(codigo, 0, salida)
    assert.equal(numero(salida, 'excluidas'), 0, salida)
    assert.equal(numero(salida, 'omitidas'), 0, salida)
    const pruebas = archivosDelManifiesto().filter((r) => r.endsWith('.check.mjs'))
    assert.equal(numero(salida, 'pruebas'), pruebas.length, salida)
    for (const n of ['sin-rastros', 'cerebro', 'brain-dos-cerebros', 'manifiesto', 'proyecto-minimo'])
      assert.ok(pruebas.includes(`scripts/fabrica/${n}.check.mjs`), `${n}.check.mjs está entre las pruebas del manifiesto`)
  })

  test('INT-1 · C3 · brain:check y el cerebro de la fábrica pasan en el proyecto mínimo', async () => {
    const dir = await carpetaFresca()
    const b = enCarpeta(dir, 'scripts/brain/verificar-brain.mjs', '--repo', dir, '--json')
    assert.equal(b.codigo, 0, b.salida)
    assert.deepEqual(JSON.parse(b.out).errores, [], b.salida)
    const decisiones = join(dir, 'docs', 'brain', 'decisiones')
    const adr = existsSync(decisiones) ? readdirSync(decisiones).filter((n) => n.startsWith('ADR-')) : []
    assert.deepEqual(adr, [], 'la carpeta no trae ningún ADR del origen')
    const c = enCarpeta(dir, 'scripts/fabrica/cerebro.mjs', 'comprobar', '--raiz', dir, '--json')
    assert.equal(c.codigo, 0, c.salida)
    const j = JSON.parse(c.out)
    assert.equal(j.ok, true, c.salida)
    assert.deepEqual(j.problemas, [], c.salida)
  })

  test('INT-1 · C4 · spec:check pasa en el proyecto mínimo con su Spec de juguete', async () => {
    const dir = await carpetaFresca()
    const cfg = leerJson(join(dir, 'factory.config.json'))
    const re = globAExp(cfg.rutas.spec)
    const propias = recorrer(dir).map((r) => r.split(sep).join('/')).filter((r) => re.test(r))
    assert.equal(propias.length, 1, `la carpeta tiene un solo archivo que calza con rutas.spec (${cfg.rutas.spec}): ${propias.join(', ')}`)
    assert.ok(readFileSync(join(dir, propias[0]), 'utf8').split('\n').length < 100, 'la Spec de juguete tiene menos de 100 líneas')
    const reOrigen = globAExp(leerJson(join(RAIZ, 'factory.config.json')).rutas.spec)
    const deOrigen = recorrer(RAIZ.replace(/[\\/]$/, '') + '/docs/_md').map((r) => `docs/_md/${r}`).filter((r) => reOrigen.test(r))
    for (const r of deOrigen) assert.notEqual(propias[0].split('/').pop(), r.split('/').pop(), 'la Spec de juguete no lleva el nombre de la de este repo')
    const check = enCarpeta(dir, 'scripts/brain/spec-mapa.mjs', '--check', '--root', dir)
    assert.equal(check.codigo, 0, check.salida)
    const refs = enCarpeta(dir, 'scripts/brain/spec-mapa.mjs', '--refs', '--root', dir)
    assert.equal(refs.codigo, 0, refs.salida)
    assert.doesNotMatch(refs.salida, /^ERROR/m, refs.salida)
  })

  const informes = (dir, id) => {
    const t = (rel, texto) => escribir(dir, `.fabrica/tareas/${id}/${rel}`, texto)
    return {
      recepcion: () => { t('00-recepcion.md', '# Recepción · ensayo\n\nTarea inventada para probar la fábrica.\n'); t('contexto.md', '# Contexto · ensayo\n\nSolo punteros inventados.\n') },
      spec: () => t('01-spec.md', '# Spec · ensayo\n\nEstado: LISTA\n\n## 4. Archivos a tocar\n| Ruta | Acción | Qué |\n|---|---|---|\n| `scripts/fabrica/ensayo.mjs` | crear | script de ensayo |\n\n## 5. Criterios\n- **C1** · Dado un dato inventado · Cuando se usa · Entonces responde lo esperado\n'),
      pruebas: () => t('02-pruebas.md', '# Pruebas · ensayo\n\nC1 falla con un dato inventado.\n'),
      construccion: () => t('03-construccion.md', '# Construcción · ensayo\n\nEstado: LISTA\n\nC1 cubierto.\n'),
    }
  }
  const estadoCli = (dir, ...args) => enCarpeta(dir, 'scripts/fabrica/estado.mjs', ...args, '--raiz', dir)
  /** Arma una carpeta con la tarea de ensayo 9001 llevada hasta la etapa «gate». */
  const hastaElGate = async () => {
    const dir = await carpetaFresca()
    const cfg = leerJson(join(dir, 'factory.config.json'))
    const rama = `${cfg.repo.prefijos_tarea[0]}/9001-ensayo`
    const ini = estadoCli(dir, 'iniciar', '9001', 'Ensayo de la tanda', rama)
    assert.equal(ini.codigo, 0, ini.salida)
    const w = informes(dir, '9001')
    for (const etapa of ['recepcion', 'spec', 'pruebas', 'construccion']) {
      w[etapa]()
      const a = estadoCli(dir, 'avanzar', '9001', etapa, 'ok')
      assert.equal(a.codigo, 0, `avanzar ${etapa}: ${a.salida}`)
    }
    return { dir, cfg }
  }
  const verEstado = (dir) => JSON.parse(estadoCli(dir, 'ver', '9001', '--json').out)

  test('INT-1 · C5 · una tarea de ensayo llega hasta el gate en el proyecto mínimo', async () => {
    const { dir } = await hastaElGate()
    const e = verEstado(dir)
    assert.equal(e.etapa, 'gate')
    assert.deepEqual(e.historial.map((h) => [h.etapa, h.resultado]),
      [['recepcion', 'iniciada'], ['recepcion', 'ok'], ['spec', 'ok'], ['pruebas', 'ok'], ['construccion', 'ok']])
    const origen = nodo(RAIZ, [join(RAIZ, 'scripts/fabrica/estado.mjs'), 'ver', '9001'])
    assert.notEqual(origen.codigo, 0, 'en este repo no existe la tarea 9001')
    assert.equal(existsSync(join(RAIZ, '.fabrica', 'tareas', '9001')), false, 'la prueba no crea la tarea 9001 en este repo')
  })

  test('INT-1 · C6 · el gate del ensayo se cierra solo con los pasos de la config del proyecto mínimo', async () => {
    const { dir, cfg } = await hastaElGate()
    const pasos = cfg.gate.completo
    assert.ok(pasos.length >= 2, 'el gate completo de la carpeta tiene al menos dos pasos')
    const gate = (nombres) => escribir(dir, '.fabrica/tareas/9001/04-gate.json',
      JSON.stringify({ ok: true, sha: 'ensayo', pasos: nombres.map((nombre) => ({ nombre, ok: true, resumen: 'inventado' })), fecha: new Date().toISOString() }))
    gate(pasos.slice(1))
    const rojo = estadoCli(dir, 'avanzar', '9001', 'gate', 'verde')
    assert.equal(rojo.codigo, 1, rojo.salida)
    assert.match(rojo.err, /faltan los pasos/, rojo.salida)
    assert.ok(rojo.err.includes(pasos[0]), `el error nombra el primer paso «${pasos[0]}»`)
    assert.equal(verEstado(dir).etapa, 'gate')
    gate(pasos)
    const verde = estadoCli(dir, 'avanzar', '9001', 'gate', 'verde')
    assert.equal(verde.codigo, 0, verde.salida)
    assert.equal(verEstado(dir).etapa, 'revision')
  })

  test('INT-1 · C8 · las dos revisiones de citas dejan pasar las mismas excepciones', () => {
    const c = nodo(RAIZ, [join(RAIZ, 'scripts/fabrica/cerebro.mjs'), 'comprobar', '--json'])
    assert.equal(c.codigo, 0, c.salida)
    const j = JSON.parse(c.out)
    assert.equal(j.ok, true, c.salida)
    assert.deepEqual(j.problemas, [], c.salida)
    const b = nodo(RAIZ, [join(RAIZ, 'scripts/brain/verificar-brain.mjs'), '--json'])
    const errores = JSON.parse(b.out).errores
    const citas = errores.filter((h) => ['manifiesto-cita', 'fa-ref', 'df-ref', 'ro-paso'].includes(h.regla))
    assert.deepEqual(citas, [], `brain:check con errores de citas: ${JSON.stringify(citas)}`)
    assert.ok(!errores.some((h) => String(h.archivo).replace(/\\/g, '/') === '.claude/agents/respondedor-ciego.md'), 'respondedor-ciego.md (cabecera con un ADR) no da error')
    assert.equal(b.codigo, 0, b.salida)
  })

  test('INT-1 · C9 · dentro del proyecto mínimo los casos de integración no anidan', async () => {
    const dir = await carpetaFresca()
    const tmp = join(dir, '.tmp')
    mkdirSync(tmp, { recursive: true })
    const propias = () => readdirSync(tmpdir()).filter((n) => n.startsWith('proyecto-minimo-')).length
    const antes = propias()
    const env = { ...entornoHijo(), FABRICA_PROYECTO_MINIMO: '1', TMPDIR: tmp, TMP: tmp, TEMP: tmp }
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'scripts/fabrica/proyecto-minimo.check.mjs'], { cwd: dir, encoding: 'utf8', env, timeout: 120_000 })
    const salida = `${r.stdout}${r.stderr}`
    assert.equal(r.status, 0, salida)
    assert.doesNotMatch(salida, /INT-1 ·/, 'la copia no registra casos INT-1')
    assert.match(salida, /^# fail 0$/m, salida)
    assert.match(salida, /^# skipped 0$/m, salida)
    assert.ok(propias() <= antes, 'la copia no arma otro proyecto mínimo')
    assert.equal(numero(probarOrigen().salida, 'omitidas'), 0, 'probar sigue informando omitidas: 0')
  })
}

function manifestoPruebas() {
  return Object.keys(manifiestoReal().archivos).filter((r) => r.endsWith('.check.mjs')).sort()
}
