// Prueba de `gate-paso.mjs` (node --test): el gate corre también las Edge Functions (tarea 132 · RF-21 · C15 y C16).
// Carpetas temporales con archivos inventados; sin red y sin dependencias.
import { strict as assert } from 'node:assert'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import * as gate from './gate-paso.mjs'

function carpeta(t, archivos) {
  const raiz = mkdtempSync(join(tmpdir(), 'gate-paso-'))
  t.after(() => rmSync(raiz, { recursive: true, force: true }))
  for (const a of archivos) {
    mkdirSync(dirname(join(raiz, a)), { recursive: true })
    writeFileSync(join(raiz, a), '{}\n')
  }
  return raiz
}

const CORE = 'packages/radar-core/src/mod.ts'
const FUNCION = ['supabase/functions/ingest/index.ts', 'supabase/functions/ingest/deno.json']
const CHECK_CORE = ['deno', 'check', CORE]
const CHECK_INGEST = ['deno', 'check', '--config', 'supabase/functions/ingest/deno.json', 'supabase/functions/ingest/index.ts']

test('C15 · deno:check suma las Edge Functions', (t) => {
  const ambos = carpeta(t, [CORE, ...FUNCION])
  assert.deepEqual(gate.decidir('deno:check', { raiz: ambos }), { comandos: [CHECK_CORE, CHECK_INGEST] })
  const soloFuncion = carpeta(t, FUNCION)
  assert.deepEqual(gate.decidir('deno:check', { raiz: soloFuncion }), { comandos: [CHECK_INGEST] })
  const sinDeno = carpeta(t, ['supabase/functions/detectar/index.ts'])
  assert.deepEqual(gate.decidir('deno:check', { raiz: sinDeno }), {
    comandos: [['deno', 'check', 'supabase/functions/detectar/index.ts']],
  })
  const vacia = gate.decidir('deno:check', { raiz: carpeta(t, []) })
  assert.equal(typeof vacia.aviso, 'string')
  assert.equal(vacia.comandos, undefined)
})

test('C16 · test suma las pruebas de las Edge Functions', async (t) => {
  const PAQUETE = 'packages/x/package.json'
  const PRUEBA = 'supabase/functions/ingest/ingest.test.ts'
  const PNPM = ['pnpm', '-r', '--if-present', 'run', 'test']
  const VITEST = ['pnpm', 'exec', 'vitest', 'run', '--dir', 'supabase/functions']
  assert.deepEqual(gate.decidir('test', { raiz: carpeta(t, [PAQUETE, PRUEBA]) }), { comandos: [PNPM, VITEST] })
  assert.deepEqual(gate.decidir('test', { raiz: carpeta(t, [PRUEBA]) }), { comandos: [VITEST] })
  assert.deepEqual(gate.decidir('test', { raiz: carpeta(t, [PAQUETE]) }), { comandos: [PNPM] })
  const raiz = carpeta(t, [PAQUETE, PRUEBA])
  for (const paso of ['typecheck', 'lint', 'build']) {
    assert.deepEqual(gate.decidir(paso, { raiz }), { comandos: [['pnpm', '-r', '--if-present', 'run', paso]] })
  }

  assert.equal(typeof gate.correr, 'function', 'gate-paso.mjs no exporta correr(comandos)')
  const sale = (n) => ['node', '-e', `process.exit(${n})`]
  assert.equal(await gate.correr([sale(0), sale(3), sale(5)]), 3)
  assert.equal(await gate.correr([sale(0)]), 0)
})
