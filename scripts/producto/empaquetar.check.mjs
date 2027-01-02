// Pruebas de scripts/producto/empaquetar.mjs con el runner de Node (sin dependencias); corren en test:hooks.
// Spec §12.6 regla 4 (RNF-11): el paquete trae solo el producto, se llama `asistente-trading-<versión>.zip` y lleva
// `docs/INSTALL.md`. El zip se revisa leyendo su propio directorio central, sin desempaquetar con otra herramienta.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { inflateRawSync } from 'node:zlib'

import { FUERA, NOMBRE, OBLIGATORIOS, crc32, empaquetar, esDeLaFabrica, reparto, version, zip } from './empaquetar.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const temporales = []
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }) })

function carpeta(prefijo) {
  const d = mkdtempSync(join(tmpdir(), prefijo))
  temporales.push(d)
  return d
}

/** Un repo de mentira, con git de verdad: `empaquetar` lista los archivos con `git ls-files`. */
function repo(archivos) {
  const raiz = carpeta('empaquetar-')
  for (const [rel, t] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, rel)), { recursive: true })
    writeFileSync(join(raiz, rel), t)
  }
  const git = (...args) => execFileSync('git', ['-C', raiz, ...args], { stdio: 'pipe' })
  git('init', '-q')
  git('config', 'user.email', 'prueba@ejemplo.invalid')
  git('config', 'user.name', 'prueba')
  git('add', '-A')
  git('commit', '-qm', 'inicio')
  return raiz
}

/** Nombres de las entradas de un zip, leídos del directorio central (el final del archivo). */
function entradasDelZip(buf) {
  const fin = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  assert.ok(fin > 0, 'el zip no tiene fin de directorio central')
  const cuantas = buf.readUInt16LE(fin + 10)
  let p = buf.readUInt32LE(fin + 16)
  const nombres = []
  for (let i = 0; i < cuantas; i++) {
    assert.equal(buf.readUInt32LE(p), 0x02014b50, 'cabecera central mal formada')
    const largoNombre = buf.readUInt16LE(p + 28)
    nombres.push(buf.toString('utf8', p + 46, p + 46 + largoNombre))
    p += 46 + largoNombre + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32)
  }
  return nombres
}

/** Contenido de una entrada, leído por su cabecera local. */
function leerDelZip(buf, nombre) {
  let p = 0
  while (p < buf.length && buf.readUInt32LE(p) === 0x04034b50) {
    const largoNombre = buf.readUInt16LE(p + 26)
    const largoExtra = buf.readUInt16LE(p + 28)
    const comprimido = buf.readUInt32LE(p + 18)
    const actual = buf.toString('utf8', p + 30, p + 30 + largoNombre)
    const datos = buf.subarray(p + 30 + largoNombre + largoExtra, p + 30 + largoNombre + largoExtra + comprimido)
    if (actual === nombre) return inflateRawSync(datos)
    p += 30 + largoNombre + largoExtra + comprimido
  }
  throw new Error(`el zip no trae «${nombre}»`)
}

test('el CRC32 da el valor conocido de una cadena de prueba', () => {
  // Valor canónico de CRC-32 para «123456789» (0xCBF43926), el mismo que usan zip y gzip.
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926)
  assert.equal(crc32(Buffer.alloc(0)), 0)
})

test('el zip que arma se puede volver a leer, entrada por entrada', () => {
  const buf = zip([
    { nombre: 'x/uno.txt', datos: Buffer.from('hola, ¿cómo estás?') },
    { nombre: 'x/dos.txt', datos: Buffer.alloc(0) },
  ])
  assert.deepEqual(entradasDelZip(buf), ['x/uno.txt', 'x/dos.txt'])
  assert.equal(leerDelZip(buf, 'x/uno.txt').toString('utf8'), 'hola, ¿cómo estás?')
  assert.equal(leerDelZip(buf, 'x/dos.txt').length, 0)
})

test('deja fuera el manifiesto de la fábrica, .fabrica/, docs/brain/ y factory.config.json', () => {
  const fabrica = new Set(['.claude/hooks/guardia.mjs', '.claude/settings.json'])
  for (const x of [...fabrica, '.fabrica/manifiesto.json', 'docs/brain/INDICE.md', 'factory.config.json']) {
    assert.equal(esDeLaFabrica(x, fabrica), true, `${x} no debería viajar`)
  }
  for (const x of ['docs/INSTALL.md', 'package.json', 'supabase/migrations/0001_base.sql', 'pine/e5_radar.pine',
    '.github/workflows/supabase-deploy.yml', 'docs/brainstorm.md']) {
    assert.equal(esDeLaFabrica(x, fabrica), false, `${x} sí debería viajar`)
  }
  assert.deepEqual([...FUERA], ['.fabrica/', 'docs/brain/', 'factory.config.json'], 'la lista de exclusión es la de la Spec §12.6 regla 4')
})

test('en un repo de mentira arma el zip con solo el producto y con docs/INSTALL.md', () => {
  const raiz = repo({
    'package.json': '{"name":"asistente-trading","version":"1.2.3"}\n',
    'docs/INSTALL.md': '# Instalar\n',
    'supabase/config.toml': 'project_id = "x"\n',
    'supabase/migrations/0001_base.sql': 'create table public.x (id int);\n',
    'pine/e5_radar.pine': '//@version=6\n',
    '.fabrica/manifiesto.json': JSON.stringify({ archivos: { '.claude/hooks/guardia.mjs': 'sha256-x' }, parciales: { '.claude/settings.json': ['x'] } }),
    '.claude/hooks/guardia.mjs': 'export const x = 1\n',
    '.claude/settings.json': '{}\n',
    'docs/brain/INDICE.md': '# Índice\n',
    'factory.config.json': '{}\n',
  })
  const salida = carpeta('empaquetar-dist-')
  const r = empaquetar({ raiz, salida })

  assert.equal(r.prefijo, 'asistente-trading-1.2.3')
  assert.ok(r.archivo.endsWith('asistente-trading-1.2.3.zip'), `nombre del zip: ${r.archivo}`)
  assert.deepEqual(r.fuera, ['.claude/hooks/guardia.mjs', '.claude/settings.json', '.fabrica/manifiesto.json', 'docs/brain/INDICE.md', 'factory.config.json'])
  assert.deepEqual(r.dentro, ['docs/INSTALL.md', 'package.json', 'pine/e5_radar.pine', 'supabase/config.toml', 'supabase/migrations/0001_base.sql'])

  const buf = readFileSync(r.archivo)
  assert.deepEqual(entradasDelZip(buf), r.dentro.map((x) => `asistente-trading-1.2.3/${x}`))
  assert.equal(leerDelZip(buf, 'asistente-trading-1.2.3/docs/INSTALL.md').toString('utf8'), '# Instalar\n')
})

test('no escribe nada si falta docs/INSTALL.md', () => {
  const raiz = repo({ 'package.json': '{"version":"0.1.0"}\n', 'supabase/config.toml': 'project_id = "x"\n' })
  assert.throws(() => empaquetar({ raiz, salida: carpeta('empaquetar-vacio-') }), /docs\/INSTALL\.md/)
})

test('el mismo repo da dos veces el mismo archivo (reproducible)', () => {
  const archivos = { 'package.json': '{"version":"9.9.9"}\n', 'docs/INSTALL.md': '# Instalar\n', 'supabase/config.toml': 'project_id = "x"\n' }
  const uno = empaquetar({ raiz: repo(archivos), salida: carpeta('empaquetar-r1-') })
  const dos = empaquetar({ raiz: repo(archivos), salida: carpeta('empaquetar-r2-') })
  assert.deepEqual(readFileSync(uno.archivo), readFileSync(dos.archivo))
})

test('en este repo el reparto deja el producto dentro y la fábrica fuera', () => {
  const { dentro, fuera } = reparto(RAIZ)
  assert.ok(dentro.length > 100, `muy pocos archivos del producto: ${dentro.length}`)
  assert.ok(fuera.length > 100, `muy pocos archivos de la fábrica: ${fuera.length}`)
  for (const x of OBLIGATORIOS) assert.ok(dentro.includes(x), `${x} tiene que viajar (Spec §12.6 regla 4)`)
  for (const x of ['factory.config.json', '.fabrica/manifiesto.json', 'docs/brain/INDICE.md', 'scripts/fabrica/riesgo.mjs']) {
    assert.ok(fuera.includes(x), `${x} no tiene que viajar`)
  }
  for (const x of ['supabase/seed.sql', 'pine/e5_radar.pine', 'scripts/tv-sim.ts', 'infra/n8n/README.md',
    'n8n/workflows/prd/RD-notificar.json', 'scripts/producto/empaquetar.mjs']) {
    assert.ok(dentro.includes(x), `${x} es producto y tiene que viajar`)
  }
  assert.ok(!dentro.some((x) => x.startsWith('.fabrica/') || x.startsWith('docs/brain/')), 'nada de .fabrica/ ni docs/brain/ viaja')
  assert.equal(version(RAIZ), JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8')).version)
  assert.equal(NOMBRE, 'asistente-trading')
})
