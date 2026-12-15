// Pruebas de scripts/fabrica/instalar.mjs (FB-15 · DF-107) con el runner de Node, sin dependencias, sin red y con
// datos inventados: la fábrica de origen, el destino y las fichas se arman en carpetas temporales.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

import { leerConfig, principal as configPrincipal, SKILLS_PROYECTO } from './config.mjs'
import { CUERPO_METODOLOGIA, MARCAS_CLAUDE, METODOLOGIA, principal } from './instalar.mjs'
import { huella, huellaParcial, leerManifiesto, principal as manifiestoPrincipal } from './manifiesto.mjs'
import { principal as sembrarPrincipal } from './sembrar-registro.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const escribirEn = (raiz, rel, texto) => {
  mkdirSync(dirname(join(raiz, rel)), { recursive: true })
  writeFileSync(join(raiz, rel), texto)
}
const leer = (raiz, rel) => readFileSync(join(raiz, rel), 'utf8')
const json = (v) => `${JSON.stringify(v, null, 2)}\n`
const silencio = { escribir: () => {}, error: () => {} }

/** Huella de cada archivo de una carpeta (ruta → huella), sin la carpeta de git. */
function foto(raiz) {
  const out = {}
  const recorrer = (rel) => {
    for (const e of readdirSync(join(raiz, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name
      if (e.name === '.git') continue
      if (e.isDirectory()) recorrer(r)
      else out[r] = huella(readFileSync(join(raiz, r), 'utf8'))
    }
  }
  recorrer('')
  return out
}

// ── Fábrica de origen inventada ────────────────────────────────────────────────────────────────
const SETTINGS_ORIGEN = { env: { ORIGEN: '1' }, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo origen' }] }] }, permissions: { allow: ['origen'] } }
const DERIVADO = 'scripts/fabrica/propio.mjs'

const FICHAS = {
  uno: {
    ficha: {
      version: 1, clave: 'uno', nombre: 'Uno', tipo: 'datos', skill: 'plataforma-datos',
      hosts_api: ['api.uno-ensayo.test'], patron_produccion: null,
      dominios_nube: ['api.uno-ensayo.test', '*.uno-cdn.test'], secretos: ['UNO_TOKEN'],
      riesgo: [{ nivel: 'alto', patron: 'uno/**', motivo: 'datos de ensayo', excepto_tests: false }],
    },
    skill: '## Uno\n\nSección de ensayo sobre la herramienta uno.\n',
    gitleaks: '[[rules]]\nid = "uno-token"\ndescription = "Token de uno"\nregex = \'\'\'uno_[a-z]{10}\'\'\'\nkeywords = ["uno_"]\n',
  },
  dos: {
    ficha: {
      version: 1, clave: 'dos', nombre: 'Dos', tipo: 'automatizacion', skill: 'plataforma-automatizacion',
      hosts_api: ['api.dos-ensayo.test'], patron_produccion: null,
      dominios_nube: ['api.dos-ensayo.test'], secretos: ['DOS_CLAVE', 'DOS_FIRMA'],
      riesgo: [{ nivel: 'medio', patron: 'dos/**', motivo: 'flujos de ensayo', excepto_tests: true }],
    },
    skill: '## Dos\n\nSección de ensayo sobre la herramienta dos.\n',
    gitleaks: '[[rules]]\nid = "dos-clave"\ndescription = "Clave de dos"\nregex = \'\'\'dos_[a-z]{10}\'\'\'\nkeywords = ["dos_"]\n',
  },
}

/** Fábrica de origen: manifiesto con su versión 9.9.9, un archivo en `deriva`, un workflow, respuestas, settings y dos fichas. */
function armarOrigen() {
  const raiz = tmpLimpio('instalar-origen-')
  escribirEn(raiz, '.fabrica/VERSION', '9.9.9\n')
  escribirEn(raiz, 'scripts/fabrica/uno.mjs', 'export const uno = 1\n')
  escribirEn(raiz, DERIVADO, 'export const propio = 1\n')
  escribirEn(raiz, '.github/workflows/flujo.yml', 'name: flujo\n')
  escribirEn(raiz, '.fabrica/brain/respuestas.json', json({ respuestas: [] }))
  escribirEn(raiz, METODOLOGIA, '# Metodología de ensayo\n')
  const settings = json(SETTINGS_ORIGEN)
  escribirEn(raiz, '.claude/settings.json', settings)
  for (const [clave, f] of Object.entries(FICHAS)) {
    escribirEn(raiz, `plataformas/${clave}/ficha.json`, json(f.ficha))
    escribirEn(raiz, `plataformas/${clave}/skill.md`, f.skill)
    escribirEn(raiz, `plataformas/${clave}/gitleaks.toml`, f.gitleaks)
  }
  const claves = ['env', 'hooks']
  escribirEn(raiz, '.fabrica/manifiesto.json', json({
    version: '9.9.9', archivos: {}, parciales: { '.claude/settings.json': { claves, huella: huellaParcial(settings, claves) } },
    deriva: { [DERIVADO]: 'es del proyecto' },
  }))
  assert.equal(manifiestoPrincipal(['generar', '--raiz', raiz], silencio), 0)
  return raiz
}

/** Destino inventado: factory.config.json de una copia, más lo que pida cada caso. */
function armarDestino(config = { proyecto: { es_fabrica: false } }) {
  const raiz = tmpLimpio('instalar-destino-')
  escribirEn(raiz, 'factory.config.json', json(config))
  return raiz
}

function instalar(origen, destino, extra = []) {
  let salida = ''
  let errores = ''
  const codigo = principal(['--desde', origen, '--raiz', destino, ...extra], { escribir: (t) => { salida += t }, error: (t) => { errores += t } })
  return { codigo, salida, errores, todo: salida + errores }
}

function verificar(raiz) {
  let salida = ''
  const codigo = manifiestoPrincipal(['verificar', '--raiz', raiz], { escribir: (t) => { salida += t }, error: (t) => { salida += t } })
  return { codigo, salida }
}

const ocurrencias = (texto, parte) => texto.split(parte).length - 1

test('C1 · copia los archivos del manifiesto y la versión', () => {
  const origen = armarOrigen()
  const destino = armarDestino()
  const r = instalar(origen, destino)
  assert.equal(r.codigo, 0, r.todo)
  const m = leerManifiesto(origen)
  const rutas = Object.keys(m.archivos)
  assert.ok(rutas.includes('.fabrica/brain/respuestas.json') && rutas.includes('scripts/fabrica/uno.mjs') && rutas.includes('.github/workflows/flujo.yml'))
  for (const ruta of rutas) {
    assert.ok(existsSync(join(destino, ruta)), `falta en el destino: ${ruta}`)
    assert.equal(huella(leer(destino, ruta)), m.archivos[ruta], `huella distinta: ${ruta}`)
  }
  assert.equal(leer(destino, '.fabrica/VERSION').trim(), '9.9.9')
  assert.ok(!existsSync(join(destino, DERIVADO)), 'lo que el origen tiene en deriva no se copia')
  assert.equal(verificar(destino).codigo, 0)
})

test('C2 · respeta config, skills de proyecto, brain y desvíos', () => {
  const origen = armarOrigen()
  const destino = armarDestino()
  const config = leerConfig({ raiz: destino }).config
  const propios = {
    'factory.config.json': leer(destino, 'factory.config.json'),
    [config.rutas.indice]: 'índice propio del destino\n',
    [`${config.rutas.decisiones.replace(/\/$/, '')}/${'AD' + 'R'}-900-propia.md`]: '# decisión propia\n',
    '.fabrica/desvios.json': json({ 'scripts/fabrica/otro.mjs': 'motivo inventado' }),
  }
  for (const skill of SKILLS_PROYECTO) propios[`.claude/skills/${skill}/SKILL.md`] = `skill propia ${skill}\n`
  for (const [rel, t] of Object.entries(propios)) escribirEn(destino, rel, t)
  const r = instalar(origen, destino)
  assert.equal(r.codigo, 0, r.todo)
  for (const [rel, t] of Object.entries(propios)) assert.equal(leer(destino, rel), t, `cambió lo propio: ${rel}`)
  assert.ok(existsSync(join(destino, 'scripts/fabrica/uno.mjs')), 'gemelo de presencia: lo de la fábrica sí se instaló')
})

test('C3 · parcial: claves de la fábrica del origen, permissions del destino', () => {
  const origen = armarOrigen()
  const destino = armarDestino()
  escribirEn(destino, '.claude/settings.json', json({ permissions: { allow: ['propio'] }, hooks: { Stop: [] }, otra: 'x' }))
  const r = instalar(origen, destino)
  assert.equal(r.codigo, 0, r.todo)
  const s = JSON.parse(leer(destino, '.claude/settings.json'))
  assert.deepEqual(s.hooks, SETTINGS_ORIGEN.hooks)
  assert.deepEqual(s.env, SETTINGS_ORIGEN.env)
  assert.deepEqual(s.permissions, { allow: ['propio'] })
  assert.equal(s.otra, 'x', 'las demás claves del destino se conservan')
})

test('C4 · un desvío declarado no se pisa', () => {
  const origen = armarOrigen()
  const destino = armarDestino()
  escribirEn(destino, 'scripts/fabrica/uno.mjs', 'export const uno = 999 // ajuste local\n')
  escribirEn(destino, '.fabrica/desvios.json', json({ 'scripts/fabrica/uno.mjs': 'ajuste local de ensayo' }))
  const r = instalar(origen, destino)
  assert.equal(r.codigo, 0, r.todo)
  assert.equal(leer(destino, 'scripts/fabrica/uno.mjs'), 'export const uno = 999 // ajuste local\n')
  const v = verificar(destino)
  assert.equal(v.codigo, 0, v.salida)
  assert.match(v.salida, /scripts\/fabrica\/uno\.mjs/)
  assert.match(v.salida, /ajuste local de ensayo/)
})

test('C5 · regenera el manifiesto y conserva la deriva del destino', () => {
  const origen = armarOrigen()
  const destino = armarDestino()
  const claves = ['env', 'hooks']
  escribirEn(destino, '.fabrica/manifiesto.json', json({
    version: '1.0.0', archivos: {}, parciales: { '.claude/settings.json': { claves, huella: huellaParcial('{}', claves) } },
    deriva: { '.github/workflows/propio.yml': 'workflow del proyecto' },
  }))
  escribirEn(destino, '.github/workflows/propio.yml', 'name: propio del destino\n')
  const r = instalar(origen, destino)
  assert.equal(r.codigo, 0, r.todo)
  const v = verificar(destino)
  assert.equal(v.codigo, 0, v.salida)
  const m = leerManifiesto(destino)
  assert.equal(m.version, '9.9.9')
  assert.ok(Object.hasOwn(m.deriva, '.github/workflows/propio.yml'))
  assert.ok(!Object.hasOwn(m.archivos, '.github/workflows/propio.yml'))
  assert.equal(leer(destino, '.github/workflows/propio.yml'), 'name: propio del destino\n')
})

/** Destino listo para --plataformas: una entrada `uno` con valores del proyecto, skills y gitleaks con texto propio. */
function destinoConHerramientas() {
  const destino = armarDestino({
    proyecto: { es_fabrica: false },
    herramientas: [{ clave: 'uno', nombre: 'Uno del proyecto', hosts_api: ['viejo.uno-ensayo.test'], produccion: 'ensayoProd01', pruebas: 'ensayoPru01', secretos: ['VIEJO_SECRETO'], riesgo: [] }],
  })
  escribirEn(destino, '.claude/skills/plataforma-datos/SKILL.md', '---\nname: plataforma-datos\n---\nTexto previo de datos.\n')
  escribirEn(destino, '.claude/skills/plataforma-automatizacion/SKILL.md', '---\nname: plataforma-automatizacion\n---\nTexto previo de automatización.\n')
  escribirEn(destino, '.github/gitleaks.toml', 'title = "propio"\n')
  return destino
}

test('C6 · correrlo dos veces no cambia nada', () => {
  const origen = armarOrigen()
  const destino = destinoConHerramientas()
  const a = instalar(origen, destino, ['--plataformas', 'uno,dos'])
  assert.equal(a.codigo, 0, a.todo)
  const antes = foto(destino)
  const b = instalar(origen, destino, ['--plataformas', 'uno,dos'])
  assert.equal(b.codigo, 0, b.todo)
  assert.deepEqual(foto(destino), antes)
})

test('C7 · compone herramientas[] sin pisar valores del proyecto', () => {
  const origen = armarOrigen()
  const destino = destinoConHerramientas()
  const antes = JSON.parse(leer(destino, 'factory.config.json'))
  const r = instalar(origen, destino, ['--plataformas', 'uno,dos'])
  assert.equal(r.codigo, 0, r.todo)
  const despues = JSON.parse(leer(destino, 'factory.config.json'))
  assert.deepEqual(despues.herramientas.map((h) => h.clave).sort(), ['dos', 'uno'], 'una entrada por clave')
  for (const h of despues.herramientas) {
    const f = FICHAS[h.clave].ficha
    assert.deepEqual(h.hosts_api, f.hosts_api, `hosts_api de ${h.clave}`)
    assert.deepEqual(h.secretos, f.secretos, `secretos de ${h.clave}`)
    assert.deepEqual(h.riesgo, f.riesgo, `riesgo de ${h.clave}`)
  }
  const uno = despues.herramientas.find((h) => h.clave === 'uno')
  assert.equal(uno.produccion, 'ensayoProd01')
  assert.equal(uno.pruebas, 'ensayoPru01')
  const { herramientas: _a, ...restoAntes } = antes
  const { herramientas: _b, ...restoDespues } = despues
  assert.deepEqual(restoDespues, restoAntes, 'el resto de la config queda igual')
  assert.equal(configPrincipal(['validar', '--raiz', destino], silencio), 0)
})

test('C8 · secciones de skills y regla de gitleaks una sola vez', () => {
  const origen = armarOrigen()
  const destino = destinoConHerramientas()
  const previo = { datos: leer(destino, '.claude/skills/plataforma-datos/SKILL.md'), auto: leer(destino, '.claude/skills/plataforma-automatizacion/SKILL.md'), gitleaks: leer(destino, '.github/gitleaks.toml') }
  for (let i = 0; i < 2; i++) assert.equal(instalar(origen, destino, ['--plataformas', 'uno,dos']).codigo, 0)
  const datos = leer(destino, '.claude/skills/plataforma-datos/SKILL.md')
  const auto = leer(destino, '.claude/skills/plataforma-automatizacion/SKILL.md')
  const gitleaks = leer(destino, '.github/gitleaks.toml')
  assert.ok(datos.startsWith(previo.datos) && auto.startsWith(previo.auto) && gitleaks.startsWith(previo.gitleaks), 'el texto anterior queda completo al principio')
  assert.equal(ocurrencias(datos, FICHAS.uno.skill.trim()), 1)
  assert.equal(ocurrencias(auto, FICHAS.dos.skill.trim()), 1)
  assert.equal(ocurrencias(gitleaks, 'id = "uno-token"'), 1)
  assert.equal(ocurrencias(gitleaks, 'id = "dos-clave"'), 1)
})

test('C9 · imprime dominios de nube y nombres de secretos', () => {
  const origen = armarOrigen()
  const destino = destinoConHerramientas()
  const r = instalar(origen, destino, ['--plataformas', 'uno,dos'])
  assert.equal(r.codigo, 0, r.todo)
  for (const f of Object.values(FICHAS))
    for (const x of [...f.ficha.dominios_nube, ...f.ficha.secretos]) assert.ok(r.salida.includes(x), `la salida no nombra ${x}`)
})

test('C10 · --sin-workflows deja fuera .github/workflows', () => {
  const origen = armarOrigen()
  const destino = armarDestino()
  escribirEn(destino, '.github/workflows/propio.yml', 'name: propio del destino\n')
  const r = instalar(origen, destino, ['--sin-workflows'])
  assert.equal(r.codigo, 0, r.todo)
  assert.equal(leer(destino, '.github/workflows/propio.yml'), 'name: propio del destino\n')
  assert.ok(!existsSync(join(destino, '.github/workflows/flujo.yml')), 'el workflow del origen no se instala')
  assert.equal(huella(leer(destino, 'scripts/fabrica/uno.mjs')), leerManifiesto(origen).archivos['scripts/fabrica/uno.mjs'])
  const v = verificar(destino)
  assert.equal(v.codigo, 0, v.salida)
})

test('C11 · un error no escribe nada en el destino', () => {
  const casos = [
    ['a · ficha que no existe', () => {}, ['--plataformas', 'no-existe'], 'no-existe'],
    ['b · origen sin manifiesto', (origen) => rmSync(join(origen, '.fabrica/manifiesto.json')), [], 'manifiesto'],
    ['c · archivo que no calza con su huella', (origen) => writeFileSync(join(origen, 'scripts/fabrica/uno.mjs'), 'export const uno = 2 // cambiado\n'), [], 'scripts/fabrica/uno.mjs'],
  ]
  for (const [nombre, preparar, extra, nombra] of casos) {
    const origen = armarOrigen()
    preparar(origen)
    const destino = armarDestino()
    escribirEn(destino, 'app/propio.txt', 'del destino\n')
    const antes = foto(destino)
    const r = instalar(origen, destino, extra)
    assert.equal(r.codigo, 1, `${nombre}: ${r.todo}`)
    assert.ok(r.todo.includes(nombra), `${nombre}: el error no nombra «${nombra}»: ${r.todo}`)
    assert.deepEqual(foto(destino), antes, `${nombre}: el destino cambió`)
  }
})

test('C13 · siembra el libro mayor si falta (una lección por RO, de proyecto) y nunca toca uno que ya existe (issue #10)', () => {
  const origen = armarOrigen()
  const RO = 'R' + 'O-'
  const destino = armarDestino()
  escribirEn(destino, 'docs/brain/reglas/comandos.md', `# Comandos\n\n- **${RO}01 · Gestor de paquetes.** texto\n- **${RO}03 · Cambios a reglas.** texto\n`)
  const r = instalar(origen, destino)
  assert.equal(r.codigo, 0, r.todo)
  assert.match(r.salida, /Libro mayor sembrado: \.fabrica\/aprendizajes\/registro\.json \(2 /)
  const libro = JSON.parse(leer(destino, '.fabrica/aprendizajes/registro.json'))
  assert.deepEqual(Object.keys(libro.firmas).sort(), ['comandos/ro-01', 'comandos/ro-03'])
  assert.ok(Object.values(libro.firmas).every((f) => f.alcance === 'proyecto' && f.origen === 'siembra'))
  assert.deepEqual([libro.tareas_procesadas, libro.sesiones_procesadas, libro.barrido, libro.lapidas], [[], [], {}, {}])
  assert.equal(sembrarPrincipal(['--raiz', destino, '--comprobar']).codigo, 0)
  assert.equal(verificar(destino).codigo, 0, 'el libro mayor no es de la fábrica: el manifiesto sigue calzando')
  // ya existe: ni otra corrida ni una RO nueva lo tocan (lo escribe solo el bibliotecario)
  const propio = '{ "version": 1, "firmas": { "a/b": { "x": 1 } } }\n'
  writeFileSync(join(destino, '.fabrica/aprendizajes/registro.json'), propio)
  escribirEn(destino, 'docs/brain/reglas/tests.md', `- **${RO}09 · Otra.** texto\n`)
  const otra = instalar(origen, destino)
  assert.equal(otra.codigo, 0, otra.todo)
  assert.doesNotMatch(otra.salida, /Libro mayor sembrado/)
  assert.equal(leer(destino, '.fabrica/aprendizajes/registro.json'), propio)
})

test('C14 · CLAUDE.md importa la metodología una sola vez; sin CLAUDE.md lo crea con el título (DF-112)', () => {
  const origen = armarOrigen()
  // (a) sin CLAUDE.md: nace con el título del proyecto y la sección
  const nuevo = armarDestino({ proyecto: { nombre: 'Ensayo', es_fabrica: false } })
  assert.equal(instalar(origen, nuevo).codigo, 0)
  const creado = leer(nuevo, 'CLAUDE.md')
  assert.ok(creado.startsWith('# CLAUDE.md — Ensayo\n'), creado)
  assert.ok(creado.includes(MARCAS_CLAUDE[0]) && creado.includes(MARCAS_CLAUDE[1]) && creado.includes('@.fabrica/metodologia.md'), creado)
  assert.equal(leer(nuevo, METODOLOGIA), '# Metodología de ensayo\n', 'la metodología llega como archivo del manifiesto')
  // (b) con CLAUDE.md propio: el texto anterior queda entero al principio y la sección va una sola vez tras dos corridas
  const destino = armarDestino()
  const previo = '# CLAUDE.md — Mío\n\n## Cómo trabajar\n1. Lo mío.\n'
  escribirEn(destino, 'CLAUDE.md', previo)
  for (let i = 0; i < 2; i++) assert.equal(instalar(origen, destino).codigo, 0)
  const texto = leer(destino, 'CLAUDE.md')
  assert.ok(texto.startsWith(previo), 'el texto anterior queda completo al principio')
  assert.equal(ocurrencias(texto, CUERPO_METODOLOGIA), 1)
  assert.equal(ocurrencias(texto, MARCAS_CLAUDE[0]), 1)
  // (c) un CLAUDE.md con CRLF conserva su fin de línea
  const crlf = armarDestino()
  escribirEn(crlf, 'CLAUDE.md', '# Con CRLF\r\n')
  assert.equal(instalar(origen, crlf).codigo, 0)
  assert.ok(!/[^\r]\n/.test(leer(crlf, 'CLAUDE.md')), 'todas las líneas terminan en CRLF')
})

test('C12 · uso', () => {
  for (const argv of [[], ['--otra'], ['--desde', armarOrigen(), '--otra']]) {
    let errores = ''
    const codigo = principal(argv, { escribir: () => {}, error: (t) => { errores += t } })
    assert.equal(codigo, 2, `argv ${JSON.stringify(argv)}`)
    assert.match(errores, /Uso:/)
  }
})
