// Prueba de `gate-paso.mjs` (node --test): el paso `test` corre también `scripts/n8n` (tarea 132 · INT-1 · C14).
// Es del producto, no de la fábrica. Carpetas temporales con archivos inventados; sin red y sin dependencias.
import { strict as assert } from 'node:assert'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import * as gate from './gate-paso.mjs'

function carpeta(t, archivos) {
  const raiz = mkdtempSync(join(tmpdir(), 'gate-paso-n8n-'))
  t.after(() => rmSync(raiz, { recursive: true, force: true }))
  for (const a of archivos) {
    mkdirSync(dirname(join(raiz, a)), { recursive: true })
    writeFileSync(join(raiz, a), '{}\n')
  }
  return raiz
}

const PAQUETE = 'packages/x/package.json'
const FUNCION = 'supabase/functions/ingest/ingest.test.ts'
const PNPM = ['pnpm', '-r', '--if-present', 'run', 'test']
const FUNCIONES = ['pnpm', 'exec', 'vitest', 'run', '--dir', 'supabase/functions']
const N8N = ['pnpm', 'exec', 'vitest', 'run', '--dir', 'scripts/n8n']

test('C14 · el paso test suma scripts/n8n', (t) => {
  const decidir = (archivos) => gate.decidir('test', { raiz: carpeta(t, archivos) })

  assert.deepEqual(decidir([PAQUETE, FUNCION, 'scripts/n8n/notificar.test.mjs']), { comandos: [PNPM, FUNCIONES, N8N] })
  assert.deepEqual(decidir([PAQUETE, FUNCION, 'scripts/n8n/plantillas.test.ts']), { comandos: [PNPM, FUNCIONES, N8N] })
  assert.deepEqual(decidir([PAQUETE, FUNCION]), { comandos: [PNPM, FUNCIONES] })
  assert.deepEqual(decidir([PAQUETE, FUNCION, 'scripts/n8n/plantillas.ts']), { comandos: [PNPM, FUNCIONES] })

  const raiz = carpeta(t, [PAQUETE, 'scripts/n8n/notificar.test.mjs'])
  for (const paso of ['typecheck', 'lint', 'build']) {
    assert.deepEqual(gate.decidir(paso, { raiz }), { comandos: [['pnpm', '-r', '--if-present', 'run', paso]] })
  }
})
