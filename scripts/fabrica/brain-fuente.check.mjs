// Pruebas de `brain:check` con la carpeta de la fuente de la fábrica (versión 1.1.0). Runner de Node, sin dependencias
// ni red. Cada caso arma un repo de prueba en una carpeta temporal y corre
// `node scripts/brain/verificar-brain.mjs --repo <carpeta> --json`. Los datos son inventados.
//
// En el repo de la fábrica, `rutas.fuente` guarda el producto: sus CLAUDE.md citan el brain del proyecto donde se
// instalan, así que el brain de la raíz no los revisa (los revisa probar-fuente.mjs en un proyecto armado desde ella).
// Los prefijos de las citas se arman por partes, como en brain-dos-cerebros.check.mjs.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const VERIFICADOR = join(RAIZ, 'scripts', 'brain', 'verificar-brain.mjs')
const ADR = 'AD' + 'R-'

function repo(archivos) {
  const raiz = tmpLimpio('brain-fuente-')
  for (const [rel, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, rel)), { recursive: true })
    writeFileSync(join(raiz, rel), texto)
  }
  return raiz
}

function verificar(raiz) {
  const r = spawnSync(process.execPath, [VERIFICADOR, '--repo', raiz, '--json'], { encoding: 'utf8' })
  let salida
  try { salida = JSON.parse(r.stdout) } catch { assert.fail(`el verificador no imprimió JSON (código ${r.status}):\n${r.stdout}\n${r.stderr}`) }
  return [...salida.errores, ...salida.avisos]
}

const CLAUDE_DE_LA_FUENTE = `# Hooks\n\nVer ${ADR}998 y [la decisión](../../docs/brain/decisiones/${ADR}998-inventada.md).\n`
const config = (rutas) => `${JSON.stringify({ version: 1, ...(rutas ? { rutas } : {}) }, null, 2)}\n`
const deLaFuente = (hallazgos, carpeta) => hallazgos.filter((h) => h.archivo?.startsWith(`${carpeta}/`))

test('brain:check · con rutas.fuente no revisa los CLAUDE.md de la fuente', () => {
  for (const fuente of ['fuente', 'producto/fuente/']) {
    const carpeta = fuente.replace(/\/$/, '')
    const h = verificar(repo({ 'factory.config.json': config({ fuente }), [`${carpeta}/.claude/hooks/CLAUDE.md`]: CLAUDE_DE_LA_FUENTE }))
    assert.deepEqual(deLaFuente(h, carpeta), [], fuente)
  }
})

test('brain:check · sin rutas.fuente, el mismo CLAUDE.md sí se revisa (nada cambia para un proyecto)', () => {
  const h = verificar(repo({ 'factory.config.json': config(), 'fuente/.claude/hooks/CLAUDE.md': CLAUDE_DE_LA_FUENTE }))
  const propios = deLaFuente(h, 'fuente')
  assert.ok(propios.some((x) => x.regla === 'adr-ref'), JSON.stringify(propios))
  assert.ok(propios.some((x) => x.regla === 'enlace'), JSON.stringify(propios))
})

test('brain:check · con rutas.fuente, un CLAUDE.md fuera de la fuente se sigue revisando', () => {
  const h = verificar(repo({ 'factory.config.json': config({ fuente: 'fuente' }), 'fuentes/CLAUDE.md': CLAUDE_DE_LA_FUENTE }))
  assert.ok(deLaFuente(h, 'fuentes').some((x) => x.regla === 'adr-ref'), JSON.stringify(h))
})
