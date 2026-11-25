// Portabilidad del producto (Spec RNF-11 · RT-13 · §12.6): ningún archivo del producto nombra a la empresa ni a las
// plataformas del proyecto de origen de la fábrica. Runner de Node, sin dependencias; corre en el gate como
// `pnpm portabilidad:check` (Spec §16.1).
//
// Qué es producto: todo archivo versionado menos (1) los de la fábrica (.fabrica/manifiesto.json), (2) lo que la
// Spec §12.6 deja del lado de la fábrica (factory.config.json, las 4 skills de proyecto, .fabrica/, docs/brain/),
// (3) la Spec, las fuentes históricas (docs/_md, docs/_fuentes) y los planes y asesorías con fecha (docs/_planes), que
// explican de dónde viene cada decisión y hablan de la fábrica y de sus otros proyectos, y (4) las excepciones de abajo,
// cada una con su motivo.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Palabras que un archivo del producto nunca lleva (RT-13). */
export const PROHIBIDAS = [
  ['VProperty', /\bvproperty\b/i],
  ['valueproperty.cl', /valueproperty\.cl/i],
  ['Airtable', /\bairtable\b/i],
  ['Make (el orquestador)', /\bMake\b/],
  ['Clerk', /\bClerk\b/],
]

/** Del lado de la fábrica o históricos: no son producto (Spec §12.6). */
export const NO_PRODUCTO = [
  /^\.fabrica\//, /^docs\/brain\//, /^factory\.config\.json$/, /^docs\/_md\//, /^docs\/_fuentes\//,
  /^\.claude\/skills\/(reglas-proyecto|plataforma-datos|plataforma-automatizacion|stack-app)\//,
  // Planes y asesorías con fecha: historia de cómo se decidió, no producto (los archivos de origen ya están en docs/_fuentes/, D-00).
  /^docs\/_planes\//,
]

/** Excepciones con motivo: { ruta, motivo }. Una excepción que no perdona nada hace fallar la prueba. */
export const EXCEPCIONES = [
  { ruta: 'scripts/producto/portabilidad.check.mjs', motivo: 'esta prueba nombra las palabras que busca' },
  { ruta: '.github/gitleaks.toml', motivo: 'las reglas de secretos de Clerk y Make las exige gitleaks.check.mjs de la fábrica (job «secretos» del gate); detectar más formatos de secreto no daña al producto' },
]

export function archivosDelProducto(raiz = RAIZ) {
  // Versionados y nuevos sin ignorar (un archivo recién creado también es producto); nunca lo ignorado (.env*, data/).
  const r = spawnSync('git', ['-C', raiz, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  assert.equal(r.status, 0, `git ls-files falló: ${r.stderr}`)
  const manifiesto = existsSync(join(raiz, '.fabrica/manifiesto.json'))
    ? JSON.parse(readFileSync(join(raiz, '.fabrica/manifiesto.json'), 'utf8'))
    : { archivos: {}, parciales: {} }
  const fabrica = new Set([...Object.keys(manifiesto.archivos), ...Object.keys(manifiesto.parciales)])
  return r.stdout.split('\0').filter(Boolean).map((x) => x.replace(/\\/g, '/'))
    .filter((x) => !fabrica.has(x) && !NO_PRODUCTO.some((re) => re.test(x)))
    .filter((x) => /\.(md|mjs|js|cjs|ts|tsx|mts|json|yml|yaml|toml|sql|css|txt|html|pine|sh|ps1|example)$|^\.[^/]+$/.test(x))
    .sort()
}

export function hallazgos(texto) {
  const out = []
  String(texto).split(/\r?\n/).forEach((l, i) => {
    for (const [nombre, re] of PROHIBIDAS) if (re.test(l)) out.push({ linea: i + 1, nombre, texto: l.trim().slice(0, 120) })
  })
  return out
}

test('el buscador encuentra las palabras del proyecto de origen y no otras parecidas', () => {
  assert.deepEqual(hallazgos('// make install · makefile · Makefile').map((h) => h.nombre), [], 'el verbo inglés y los Makefile no cuentan')
  assert.deepEqual(hallazgos('webhook de Make firmado').map((h) => h.nombre), ['Make (el orquestador)'])
  assert.deepEqual(hallazgos('AIRTABLE_TOKEN y airtable-client').map((h) => h.nombre), ['Airtable'], 'una por línea y palabra, sin importar mayúsculas')
  assert.deepEqual(hallazgos('https://valueproperty.cl/x').map((h) => h.nombre), ['valueproperty.cl'])
  assert.deepEqual(hallazgos('un clerk de oficina').map((h) => h.nombre), [], 'solo con mayúscula, como el producto')
})

test('ningún archivo del producto nombra a VProperty, Airtable, Make, Clerk ni valueproperty.cl (RT-13)', () => {
  const archivos = archivosDelProducto()
  assert.ok(archivos.length >= 10, `muy pocos archivos del producto: ${archivos.length}`)
  assert.ok(archivos.includes('README.md') && archivos.includes('package.json'), 'README.md y package.json son producto')
  assert.ok(!archivos.includes('factory.config.json') && !archivos.some((a) => a.startsWith('scripts/fabrica/')), 'la fábrica no se revisa aquí')
  const usadas = new Set()
  const sobran = []
  for (const a of archivos) {
    const h = hallazgos(readFileSync(join(RAIZ, a), 'utf8'))
    if (!h.length) continue
    const i = EXCEPCIONES.findIndex((x) => x.ruta === a)
    if (i >= 0) { usadas.add(i); continue }
    for (const x of h) sobran.push(`${a}:${x.linea} «${x.nombre}» · ${x.texto}`)
  }
  assert.deepEqual(sobran, [], `palabras del proyecto de origen en archivos del producto (RT-13):\n${sobran.join('\n')}`)
  const sinUso = EXCEPCIONES.filter((_, i) => !usadas.has(i)).map((x) => x.ruta)
  assert.deepEqual(sinUso, [], 'excepciones que ya no perdonan nada: quítalas')
})
