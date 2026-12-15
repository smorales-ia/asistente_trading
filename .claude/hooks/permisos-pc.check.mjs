// Pruebas de los permisos del PC que trae la fábrica (DF-111 · FA-189, versión 1.1.13): node --test (pnpm test:hooks).
// Solo en el repo de la fábrica (`proyecto.es_fabrica` y `rutas.fuente` presente), sobre el producto: `permissions` es lo
// propio de cada proyecto (DF-028) y en una copia (los proyectos, el proyecto mínimo) el caso «no aplica».
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(AQUI, '..', '..')
const leerJson = (ruta) => JSON.parse(readFileSync(ruta, 'utf8').replace(/^﻿/, ''))
const config = existsSync(join(RAIZ, 'factory.config.json')) ? leerJson(join(RAIZ, 'factory.config.json')) : {}
const esFabrica = config?.proyecto?.es_fabrica === true
const FUENTE = String(config?.rutas?.fuente || '').replace(/\/+$/, '')
const SETTINGS_FUENTE = FUENTE ? join(RAIZ, FUENTE, '.claude', 'settings.json') : null
// El motivo del salto empieza con «no aplica · <archivo>» (FORMAS_NO_APLICA de proyecto-minimo.mjs): una copia de la
// fábrica no trae rutas.fuente ni la carpeta de la fuente, y permissions ahí es del proyecto.
const skip = esFabrica && SETTINGS_FUENTE && existsSync(SETTINGS_FUENTE)
  ? false
  : 'no aplica · fuente/.claude/settings.json: solo el repo de la fábrica guarda la fuente (rutas.fuente); permissions es lo propio de cada proyecto'
const permisos = () => leerJson(SETTINGS_FUENTE).permissions

test('PC · allow trae lo que una sesión sola necesita, en Bash y en PowerShell', { skip }, () => {
  const { allow } = permisos()
  for (const c of ['pnpm', 'git', 'node', 'gh pr create', 'gh pr view', 'gh pr checks', 'gh issue create', 'gh run list'])
    for (const t of ['Bash', 'PowerShell']) assert.ok(allow.includes(`${t}(${c} *)`), `${t}(${c} *)`)
  assert.ok(allow.includes('Edit(/**)'), 'Edit(/**): todo archivo del proyecto (rige también para Write)')
  assert.ok(!allow.some((r) => /^(Bash|PowerShell)\(gh (pr merge|api|workflow)/.test(r)), 'ni merge, ni API, ni lanzar workflows')
  assert.ok(!allow.some((r) => /\bgh \*\)$/.test(r)), 'nunca «gh *» entero')
})

test('PC · deny sigue cerrando merge, push a protegidas y secretos, también en PowerShell y para Edit', { skip }, () => {
  const { deny } = permisos()
  for (const c of ['gh pr merge *', 'git push --force *', 'git push -f *', 'git push origin main*', 'git push origin dev*', 'git push * *:main*', 'doppler *'])
    for (const t of ['Bash', 'PowerShell']) assert.ok(deny.includes(`${t}(${c})`), `${t}(${c})`)
  for (const r of ['Read(./.env)', 'Read(./.env.*)', 'Edit(**/.env*)', 'Bash(cat .env*)', 'PowerShell(Get-Content .env*)']) assert.ok(deny.includes(r), r)
})

test('PC · ask (no deny) para lo que FA-140 pide con OK en el mismo turno: .claude/ y .github/', { skip }, () => {
  const { ask, deny } = permisos()
  for (const r of ['Edit(/.claude/**)', 'Edit(/.github/**)']) {
    assert.ok(ask.includes(r), r)
    assert.ok(!deny.includes(r), `${r} no va en deny: un deny no se abre con un OK`)
  }
})
