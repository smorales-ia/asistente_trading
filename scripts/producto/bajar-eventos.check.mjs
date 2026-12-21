// Prueba de `bajar-eventos.mjs` (node --test, como el resto de los scripts del producto).
//
// Lo que tiene que quedar fijo, porque es la razón de que el script exista: se puede cargar y correr **sin las
// dependencias instaladas** (el PC de Sergio no las instala, FA-46) y sin salir a la red. Si alguien le agrega un
// import que arrastre `yaml`, `radar-core` o el descargador, esta prueba se cae.
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const SCRIPT = join(AQUI, 'bajar-eventos.mjs')
const RAIZ = join(AQUI, '..', '..')

test('el script existe y no importa nada que necesite node_modules', () => {
  assert.ok(existsSync(SCRIPT), 'falta scripts/producto/bajar-eventos.mjs')
  const texto = readFileSync(SCRIPT, 'utf8')
  const externos = [...texto.matchAll(/^import .*? from '([^']+)'/gm)]
    .map((m) => m[1])
    .filter((ruta) => !ruta.startsWith('.') && !ruta.startsWith('node:'))
  assert.deepEqual(externos, [], `importa paquetes que en el PC no están instalados: ${externos.join(', ')}`)
  assert.match(texto, /eventos\/eventos\.ts/, 'tiene que entrar por el módulo de eventos, no por la CLI')
})

test('un evento desconocido sale con código 2 y no sale a la red', () => {
  let codigo = 0
  let salida = ''
  try {
    execFileSync(process.execPath, [SCRIPT, 'pmi'], { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (e) {
    codigo = e.status
    salida = String(e.stderr)
  }
  assert.equal(codigo, 2)
  assert.match(salida, /«pmi» no es un evento/)
})

test('la cadena de módulos carga con un fetch simulado, sin red y sin dependencias', () => {
  // Se corre desde una copia del repo SIN node_modules: si algo del camino necesitara una dependencia, fallaría acá.
  // La copia va con `cpSync` y el guion con `writeFileSync`, no con bash+tar+heredoc: así la prueba corre igual en el
  // PC de Sergio (Windows), que es el único lugar donde el script tiene que funcionar de verdad.
  const fuera = mkdtempSync(join(tmpdir(), 'bajar-eventos-'))
  for (const p of ['packages/backtest/src', 'packages/radar-core/src']) {
    cpSync(join(RAIZ, p), join(fuera, p), { recursive: true })
  }
  const prueba = join(fuera, 'cargar.mjs')
  writeFileSync(
    prueba,
    [
      "import { fileURLToPath } from 'node:url'",
      "import { actualizarEventos } from './packages/backtest/src/eventos/eventos.ts'",
      'const r = await actualizarEventos({',
      "  raiz: fileURLToPath(new URL('./packages/backtest/', import.meta.url)),",
      "  evento: 'cpi',",
      "  fetch: async () => new Response('<html></html>', { status: 200 }),",
      '  sleep: async () => {},',
      '  ahora: () => new Date(),',
      '})',
      "console.log('cargo', r.codigo)",
      "console.log('motivo', r.stderr.split('\\n').join(' | '))",
    ].join('\n'),
  )
  const salida = execFileSync(process.execPath, [prueba], { cwd: fuera, encoding: 'utf8' })
  // código 1 es lo correcto: la página simulada está vacía y no hay respaldo en la copia
  assert.match(salida, /cargo 1/)
  // Y tiene que fallar por eso y no por una ruta mal armada: en Windows `new URL(...).pathname` devuelve «/C:/...»
  // y la cache terminaba en «C:\\C:\\...», así que los tres eventos morían con ENOENT antes de mirar la página.
  assert.doesNotMatch(salida, /ENOENT/, 'la ruta de la cache quedó mal armada (ver fileURLToPath en el script)')
  assert.ok(existsSync(join(fuera, 'packages/backtest/data/raw/eventos')), 'no creó la cache de páginas bajo la raíz')
})

test('el script arma la raíz con fileURLToPath y no con .pathname', () => {
  // La prueba de arriba corre en Linux en el CI, donde `.pathname` es inocuo; esta deja fija la causa en cualquier SO.
  const texto = readFileSync(SCRIPT, 'utf8')
  assert.match(texto, /fileURLToPath\(new URL\('\.\.\/\.\.\/packages\/backtest\/', import\.meta\.url\)\)/)
  assert.doesNotMatch(texto, /import\.meta\.url\)\.pathname/, 'en Windows `.pathname` devuelve «/C:/...» y rompe las rutas')
})
