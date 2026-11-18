// Pruebas de scripts/producto/supabase-validar.mjs con el runner de Node (sin dependencias); corren en test:hooks.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { revisar } from './supabase-validar.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const temporales = []
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }) })

function repo(archivos) {
  const raiz = mkdtempSync(join(tmpdir(), 'sb-validar-'))
  temporales.push(raiz)
  for (const [rel, t] of Object.entries(archivos)) { mkdirSync(dirname(join(raiz, rel)), { recursive: true }); writeFileSync(join(raiz, rel), t) }
  return raiz
}
const BIEN = 'create table public.x (id uuid primary key);\nalter table public.x enable row level security;\n'

test('el repo real pasa la validación', () => {
  assert.deepEqual(revisar(RAIZ), [])
})

test('detecta config.toml ausente, nombre malo, numeración, vacía, tabla sin RLS y secretos', () => {
  const raiz = repo({
    'supabase/migrations/0001_base.sql': BIEN,
    'supabase/migrations/0003_salto.sql': 'create table public.y (id int);\n',
    'supabase/migrations/malo.sql': '   ',
    'supabase/migrations/0004_clave.sql': 'select \'sb_secret_abcdefghijklmnopqrstuvwxyz0123\';\n',
  })
  const p = revisar(raiz)
  assert.ok(p.some((x) => /config\.toml/.test(x)))
  assert.ok(p.some((x) => /malo\.sql: el nombre/.test(x)))
  assert.ok(p.some((x) => /no correlativa/.test(x)))
  assert.ok(p.some((x) => /«y» se crea sin/.test(x)))
  assert.ok(p.some((x) => /0004_clave\.sql: parece traer un secreto/.test(x)))
})

test('un repo mínimo bien formado no tiene problemas', () => {
  const raiz = repo({ 'supabase/config.toml': 'project_id = "x"\n', 'supabase/migrations/0001_base.sql': BIEN, 'supabase/migrations/0002_mas.sql': 'alter table public.x add column n int;\n' })
  assert.deepEqual(revisar(raiz), [])
})
