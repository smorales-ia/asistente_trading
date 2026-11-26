// Pruebas de scripts/fabrica/fichas.mjs (FB-14) con el runner de Node, sin dependencias ni red.
// Los casos de carpeta temporal arman una raíz con una config inventada (proyecto «Tienda Demo») y una
// ficha inventada «demo»; C1, C2, C8 y C12 miran las fichas reales del repo y su manifiesto.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { CARPETAS, leerManifiesto } from './manifiesto.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const temporales = []
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }) })

// El módulo se carga al usarlo: así cada caso falla por su aserción y no todos juntos por el import.
const cargar = () => import('./fichas.mjs')

const CONFIG = {
  version: 1,
  proyecto: { nombre: 'Tienda Demo', producto: 'Tienda de ejemplo', idioma: 'es', responsable: 'Ana Prueba', mencion_github: 'anaprueba' },
  repo: {
    github: 'acme/tienda', rama_integracion: 'desarrollo', ramas_promocion: ['preproduccion', 'principal'],
    rama_produccion: 'principal', ramas_protegidas: ['principal', 'preproduccion', 'desarrollo'], prefijos_tarea: ['fabrica'],
    ramas_bibliotecario: { registro: 'fabrica/bitacora', reglas: 'fabrica/aprendizajes' },
  },
  commits: { tipos: ['feat', 'fix'], scope_por_defecto: 'tda-01' },
  interfaces: [{ id: 'TD-01', nombre: 'Mostrador Central', scope: 'tda-01', capitulo_spec: 1 }],
  plataformas: {
    datos: { nombre: 'BaseEjemplo', hosts_api: ['api.ejemplo-datos.com'], base_produccion: 'baseTiendaProd1', base_pruebas: 'baseTiendaPrue2' },
    automatizacion: { nombre: 'OrqEjemplo', hosts_api: ['orq.tienda-demo.cl'] },
  },
}

const FICHA = {
  version: 1,
  clave: 'demo',
  nombre: 'Demo',
  tipo: 'datos',
  skill: 'plataforma-datos',
  hosts_api: ['api.ejemplo-datos.com'],
  patron_produccion: '^base[A-Za-z0-9]{10}$',
  dominios_nube: ['api.ejemplo-datos.com'],
  secretos: ['DEMO_TOKEN'],
  riesgo: [{ nivel: 'medio', patron: 'lib/**/*demo*', motivo: 'código que habla con la herramienta', excepto_tests: true }],
}

const SKILL = '## Demo\n\nLo general de la herramienta: se escribe por su API.\n'
const gitleaks = (id) => `[[rules]]\nid = "${id}"\ndescription = "Token de demo"\nregex = '''demo_[a-z0-9]{20}'''\n`
const adaptador = (secreto) => `# Modelo de adaptador (DF-019): no corre, es un modelo.
name: Adaptador demo
on:
  push:
    branches: ['<integración>']
permissions:
  contents: read
jobs:
  aplicar:
    runs-on: ubuntu-latest
    steps:
      - run: echo aplicar
        env:
          TOKEN: \${{ secrets.${secreto} }}
`

/** Una raíz temporal con la config inventada y, si `con` es true, la ficha «demo» válida. */
function raizDeJuguete({ con = true } = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'fichas-'))
  temporales.push(raiz)
  const escribir = (rel, t) => { mkdirSync(dirname(join(raiz, rel)), { recursive: true }); writeFileSync(join(raiz, rel), t) }
  escribir('factory.config.json', JSON.stringify(CONFIG, null, 2))
  const ficha = (clave, { secreto, id, extra } = {}) => {
    const s = secreto ?? `${clave.toUpperCase().replaceAll('-', '_')}_TOKEN`
    const nombre = clave[0].toUpperCase() + clave.slice(1)
    const base = clave === 'demo' ? FICHA : { ...FICHA, clave, nombre, hosts_api: [], dominios_nube: [] }
    escribir(`plataformas/${clave}/ficha.json`, JSON.stringify({ ...base, secretos: [s], ...extra }, null, 2))
    escribir(`plataformas/${clave}/skill.md`, `## ${nombre}\n\nLo general de la herramienta.\n`)
    escribir(`plataformas/${clave}/gitleaks.toml`, gitleaks(id ?? `${clave}-token`))
    escribir(`plataformas/${clave}/adaptador.yml`, adaptador(s))
  }
  if (con) ficha('demo')
  const leer = (rel) => readFileSync(join(raiz, rel), 'utf8')
  const cambiarFicha = (cambio) => {
    const obj = JSON.parse(leer('plataformas/demo/ficha.json'))
    const nuevo = cambio(obj)
    escribir('plataformas/demo/ficha.json', JSON.stringify(nuevo ?? obj, null, 2))
  }
  return { raiz, escribir, leer, ficha, cambiarFicha }
}

/** Corre principal de fichas.mjs y devuelve { codigo, salida } con stdout y stderr juntos. */
async function revisar(raiz, extra = []) {
  const { principal } = await cargar()
  let salida = ''
  const codigo = principal(['revisar', '--raiz', raiz, ...extra], { escribir: (t) => { salida += t }, error: (t) => { salida += t } })
  return { codigo, salida }
}

const CARPETAS_ESPERADAS = ['airtable', 'clerk', 'doppler', 'make', 'n8n', 'railway', 'sentry', 'supabase', 'supabase-auth', 'vercel']
const ARCHIVOS = ['ficha.json', 'skill.md', 'gitleaks.toml', 'adaptador.yml']

test('FB-14 · C1 · diez fichas iniciales con sus cuatro archivos', () => {
  const dir = join(RAIZ, 'plataformas')
  assert.ok(existsSync(dir), 'falta la carpeta plataformas/')
  const carpetas = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
  assert.deepEqual(carpetas, CARPETAS_ESPERADAS)
  for (const c of carpetas) for (const a of ARCHIVOS) assert.ok(existsSync(join(dir, c, a)), `falta plataformas/${c}/${a}`)
})

test('FB-14 · C2 · tipo y skill de cada ficha', () => {
  const esperado = {
    airtable: ['datos', 'plataforma-datos'], supabase: ['datos', 'plataforma-datos'],
    make: ['automatizacion', 'plataforma-automatizacion'], n8n: ['automatizacion', 'plataforma-automatizacion'],
    clerk: ['autenticacion', 'stack-app'], 'supabase-auth': ['autenticacion', 'stack-app'],
    doppler: ['secretos', 'stack-app'], sentry: ['errores', 'stack-app'],
    railway: ['hosting', 'stack-app'], vercel: ['hosting', 'stack-app'],
  }
  for (const [clave, [tipo, skill]] of Object.entries(esperado)) {
    const ruta = join(RAIZ, 'plataformas', clave, 'ficha.json')
    assert.ok(existsSync(ruta), `falta ${ruta}`)
    const f = JSON.parse(readFileSync(ruta, 'utf8'))
    assert.equal(f.clave, clave)
    assert.equal(f.tipo, tipo, `tipo de ${clave}`)
    assert.equal(f.skill, skill, `skill de ${clave}`)
  }
})

test('FB-14 · C3 · forma de ficha.json', async () => {
  const { raiz, cambiarFicha } = raizDeJuguete()
  const base = await revisar(raiz)
  assert.equal(base.codigo, 0, base.salida)
  assert.match(base.salida.split('\n')[0], /^OK/)
  const json = await revisar(raiz, ['--json'])
  const obj = JSON.parse(json.salida)
  assert.equal(obj.ok, true)
  assert.deepEqual(obj.fichas, ['demo'])
  assert.deepEqual(obj.problemas, [])

  cambiarFicha((f) => { f._nota = 'una nota' })
  assert.equal((await revisar(raiz)).codigo, 0, 'una clave «_nota» vale')

  const casos = [
    ['sin secretos', 'secretos', (f) => { delete f.secretos }],
    ['clave de más', 'extra', (f) => { f.extra = 1 }],
    ['clave distinta de la carpeta', 'clave', (f) => { f.clave = 'otra' }],
    ['tipo fuera de la lista', 'tipo', (f) => { f.tipo = 'base' }],
    ['skill que no es la del tipo', 'skill', (f) => { f.skill = 'plataforma-datos'; f.tipo = 'hosting' }],
    ['patrón que no compila', 'patron_produccion', (f) => { f.patron_produccion = '([' }],
    ['host con mayúsculas y ruta', 'hosts_api', (f) => { f.hosts_api = ['Api.Ejemplo.com/v0'] }],
    ['secreto mal escrito', 'secretos', (f) => { f.secretos = ['mi-token'] }],
    ['riesgo con nivel bajo', 'nivel', (f) => { f.riesgo = [{ nivel: 'bajo', patron: 'x/**', motivo: 'm', excepto_tests: false }] }],
    ['riesgo sin motivo', 'motivo', (f) => { f.riesgo = [{ nivel: 'alto', patron: 'x/**', excepto_tests: false }] }],
  ]
  for (const [que, campo, cambio] of casos) {
    const r2 = raizDeJuguete()
    r2.cambiarFicha((f) => { cambio(f) })
    const r = await revisar(r2.raiz)
    assert.equal(r.codigo, 1, `${que}: debía salir 1\n${r.salida}`)
    assert.match(r.salida, /plataformas\/demo\/ficha\.json/, que)
    assert.ok(r.salida.includes(campo), `${que}: la salida no nombra «${campo}»\n${r.salida}`)
  }
})

test('FB-14 · C4 · skill.md es una sección lista para la skill', async () => {
  const { raiz, escribir } = raizDeJuguete()
  for (const texto of ['---\nname: demo\n---\n## Demo\n', '# demo\n\nTexto\n']) {
    escribir('plataformas/demo/skill.md', texto)
    const r = await revisar(raiz)
    assert.equal(r.codigo, 1, r.salida)
    assert.match(r.salida, /plataformas\/demo\/skill\.md/)
  }
  escribir('plataformas/demo/skill.md', '\n\n## Demo\n\nTexto\n')
  assert.equal((await revisar(raiz)).codigo, 0)
})

test('FB-14 · C5 · gitleaks.toml es un fragmento con su regla', async () => {
  const malos = [
    'title = "mi proyecto"\n' + gitleaks('demo-token'),
    '[extend]\nuseDefault = true\n' + gitleaks('demo-token'),
    '# solo un comentario\n',
    '[[rules]]\nid = "demo-token"\ndescription = "sin regex"\n',
  ]
  for (const t of malos) {
    const { raiz, escribir } = raizDeJuguete()
    escribir('plataformas/demo/gitleaks.toml', t)
    const r = await revisar(raiz)
    assert.equal(r.codigo, 1, `${t}\n${r.salida}`)
    assert.match(r.salida, /plataformas\/demo\/gitleaks\.toml/)
  }
  const dup = raizDeJuguete()
  dup.ficha('demo-dos', { id: 'demo-token' })
  const rd = await revisar(dup.raiz)
  assert.equal(rd.codigo, 1, rd.salida)
  assert.match(rd.salida, /plataformas\/demo(-dos)?\/gitleaks\.toml/)
  assert.ok(rd.salida.includes('demo-token'))

  const ok = raizDeJuguete()
  ok.escribir('plataformas/demo/gitleaks.toml', '# sin regla propia: sin formato de clave propio\n')
  assert.equal((await revisar(ok.raiz)).codigo, 0)
})

test('FB-14 · C6 · adaptador.yml es un modelo sin datos del proyecto', async () => {
  const bueno = adaptador('DEMO_TOKEN')
  const malos = [
    bueno.replace('# Modelo de adaptador', '# Otra cosa'),
    bueno.replace('jobs:', 'trabajos:'),
    bueno.replace('secrets.DEMO_TOKEN', 'secrets.OTRO_TOKEN'),
    bueno.replace('push:', 'pull_request_target:'),
    bueno.replace("['<integración>']", '[desarrollo]'),
  ]
  for (const t of malos) {
    const { raiz, escribir } = raizDeJuguete()
    escribir('plataformas/demo/adaptador.yml', t)
    const r = await revisar(raiz)
    assert.equal(r.codigo, 1, `${t}\n${r.salida}`)
    assert.match(r.salida, /plataformas\/demo\/adaptador\.yml/)
  }
  const ok = raizDeJuguete()
  ok.escribir('plataformas/demo/adaptador.yml', bueno)
  assert.equal((await revisar(ok.raiz)).codigo, 0)
})

test('FB-14 · C7 · una ficha no nombra un proyecto', async () => {
  const palabras = ['Tienda Demo', 'Ana Prueba', 'acme/tienda', 'baseTiendaProd1', 'mostrador', 'orq.tienda-demo.cl']
  for (const p of palabras) {
    const { raiz, escribir, leer } = raizDeJuguete()
    escribir('plataformas/demo/skill.md', `${leer('plataformas/demo/skill.md')}\nUna línea que dice ${p} sin querer.\n`)
    const r = await revisar(raiz)
    assert.equal(r.codigo, 1, `${p}\n${r.salida}`)
    assert.match(r.salida, /plataformas\/demo\/skill\.md/)
    assert.ok(r.salida.toLowerCase().includes(p.toLowerCase()), `la salida no nombra «${p}»\n${r.salida}`)
  }
  const ok = raizDeJuguete()
  ok.escribir('plataformas/demo/skill.md', `${ok.leer('plataformas/demo/skill.md')}\nSu API es api.ejemplo-datos.com y la herramienta es BaseEjemplo.\n`)
  const r = await revisar(ok.raiz)
  assert.equal(r.codigo, 0, r.salida)
})

test('FB-14 · C8 · las fichas del repo pasan revisar', async () => {
  const r = await revisar(RAIZ)
  assert.equal(r.codigo, 0, r.salida)
  assert.match(r.salida.split('\n')[0], /^OK/)
  assert.match(r.salida.split('\n')[0], /\b10\b/)
})

test('FB-14 · C10 · una respuesta de ficha apunta a una ficha que existe', async () => {
  const { raiz, escribir } = raizDeJuguete()
  const resp = (respuestas) => JSON.stringify({ _leeme: 'respuestas de prueba', version: 1, respuestas })
  escribir('.fabrica/brain/respuestas.json', resp({ 'factory/uno': 'ficha:fantasma', 'factory/dos': 'ficha:demo' }))
  const r = await revisar(raiz)
  assert.equal(r.codigo, 1, r.salida)
  assert.ok(r.salida.includes('factory/uno') && r.salida.includes('fantasma'), r.salida)
  assert.ok(!r.salida.includes('factory/dos'), r.salida)
  escribir('.fabrica/brain/respuestas.json', resp({ 'factory/dos': 'ficha:demo' }))
  assert.equal((await revisar(raiz)).codigo, 0)
})

test('FB-14 · C12 · las fichas viajan en el manifiesto', () => {
  assert.ok(CARPETAS.includes('plataformas'), 'CARPETAS no incluye plataformas')
  const rutas = Object.keys(leerManifiesto(RAIZ).archivos).filter((r) => r.startsWith('plataformas/'))
  assert.equal(rutas.length, 40, `el manifiesto trae ${rutas.length} archivos de fichas`)
})

test('FB-14 · C14 · sin fichas y uso incorrecto', async () => {
  const { raiz } = raizDeJuguete({ con: false })
  const r = await revisar(raiz)
  assert.equal(r.codigo, 0, r.salida)
  assert.match(r.salida, /^OK · sin fichas/)
  const { principal } = await cargar()
  for (const argv of [[], ['borrar']]) {
    let err = ''
    const codigo = principal(argv, { escribir: (t) => { err += t }, error: (t) => { err += t } })
    assert.equal(codigo, 2, `${argv.join(' ')}\n${err}`)
    assert.match(err, /[Uu]so/)
  }
})
