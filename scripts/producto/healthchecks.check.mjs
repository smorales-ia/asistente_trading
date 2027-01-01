#!/usr/bin/env node
// RF-37 C19 y C20 · ningún cron del producto sin su check de healthchecks.io. Sin red: solo lee el repo.
// Es del producto, no de la fábrica. `node --test scripts/producto/healthchecks.check.mjs`.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const RAIZ = fileURLToPath(new URL('../../', import.meta.url))
const INVENTARIO = 'infra/healthchecks/checks.json'

/** Cron sin check a propósito, con su motivo (spec RF-37 §7). */
export const SIN_CHECK = Object.freeze({
  reintentar_notificaciones: 'P2',
  'RD-despertador': 'P1',
})

const archivos = (dir, filtro) => (existsSync(dir) ? readdirSync(dir).filter(filtro).sort() : [])

/** Problemas del repo en `raiz`; `[]` = cada cron tiene su check y cada workflow nombra la variable de su ping. */
export function revisar(raiz) {
  const problemas = []
  let checks = []
  try {
    checks = JSON.parse(readFileSync(join(raiz, INVENTARIO), 'utf8'))
  } catch {
    problemas.push(`${INVENTARIO}: falta o no es JSON`)
  }
  const checkDe = (fuente) => checks.find((c) => c.fuente?.includes(fuente))

  const migraciones = join(raiz, 'supabase', 'migrations')
  for (const archivo of archivos(migraciones, (f) => f.endsWith('.sql'))) {
    const sql = readFileSync(join(migraciones, archivo), 'utf8').replace(/--.*$/gm, '')
    for (const m of sql.matchAll(/cron\.schedule\s*\(/g)) {
      const nombre = sql.slice(m.index + m[0].length).match(/^\s*'([^']+)'/)?.[1]
      if (!nombre) problemas.push(`${archivo}: un cron.schedule sin nombre literal, no se puede leer`)
      else if (!checkDe(nombre) && !Object.hasOwn(SIN_CHECK, nombre)) problemas.push(`cron ${nombre}: sin check`)
    }
  }

  const flujos = join(raiz, 'n8n', 'workflows', 'pruebas')
  for (const archivo of archivos(flujos, (f) => /^RD-.*\.json$/.test(f))) {
    const texto = readFileSync(join(flujos, archivo), 'utf8')
    const nombre = archivo.replace(/\.json$/, '')
    if (!JSON.parse(texto).nodes.some((n) => n.type === 'n8n-nodes-base.scheduleTrigger')) continue
    if (Object.hasOwn(SIN_CHECK, nombre)) continue
    const check = checkDe(nombre)
    if (!check) problemas.push(`workflow ${nombre}: sin check`)
    else if (!texto.includes(check.variable)) problemas.push(`workflow ${nombre}: no nombra ${check.variable}`)
  }
  return problemas
}

// Tarea 152 · RF-37: `aviso` = canal con que avisa el check (§4.6 RF-37 P5: correo, no alarma).
const fila = (nombre, fuente, job, cron, tz, gracia_min, variable, vault) => ({
  nombre, fuente, job, cron, tz, gracia_min, aviso: 'correo', variable, vault,
})

const ESPERADO = [
  fila('vencer-senales', ['vencer_senales'], 'vencer_senales', '*/15 * * * *', 'UTC', 30,
    'HEALTHCHECKS_PING_VENCER_SENALES', 'healthchecks_vencer_senales'),
  fila('guardian', ['lanzar_guardian_2110_utc', 'lanzar_guardian_2210_utc'], 'guardian', '10 17 * * 1-5',
    'America/New_York', 30, 'HEALTHCHECKS_PING_GUARDIAN', 'healthchecks_guardian'),
  fila('refrescar-metricas', ['refrescar_metricas'], 'refrescar_metricas', '0 6 1 * *', 'UTC', 60,
    'HEALTHCHECKS_PING_REFRESCAR_METRICAS', 'healthchecks_refrescar_metricas'),
  fila('rd-watchdog', ['RD-watchdog'], null, '*/15 20 * * 1-5', 'America/Santiago', 10,
    'HEALTHCHECKS_PING_RD_WATCHDOG', null),
  fila('rd-semana', ['RD-semana'], null, '30 19 * * 0', 'America/Santiago', 60, 'HEALTHCHECKS_PING_RD_SEMANA', null),
  fila('rd-informe', ['RD-informe'], null, '0 7 1 * *', 'America/Santiago', 1500, 'HEALTHCHECKS_PING_RD_INFORME', null),
]

test('C19 · un check por cron con su ventana', () => {
  assert.ok(existsSync(join(RAIZ, INVENTARIO)), `falta ${INVENTARIO}`)
  const texto = readFileSync(join(RAIZ, INVENTARIO), 'utf8')
  const checks = JSON.parse(texto)
  assert.deepEqual(checks, ESPERADO)
  for (const c of checks) if (c.job !== null) assert.equal(c.vault, `healthchecks_${c.job}`)
  assert.doesNotMatch(texto, /http|hc-ping|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
})

/** Carpeta temporal con forma de repo (inventario vacío más los archivos dados). */
function temporal(extra) {
  const raiz = mkdtempSync(join(tmpdir(), 'healthchecks-'))
  for (const [ruta, texto] of Object.entries({ [INVENTARIO]: '[]', ...extra })) {
    mkdirSync(join(raiz, ruta, '..'), { recursive: true })
    writeFileSync(join(raiz, ruta), texto)
  }
  return raiz
}

test('C20 · ningún cron sin su check', () => {
  assert.deepEqual(revisar(RAIZ), [])
  const casos = [
    [{ 'supabase/migrations/0001_x.sql': "select cron.schedule('cron_nuevo', '0 1 * * *', $$select 1$$);\n" }, 'cron_nuevo'],
    [{ 'supabase/migrations/0002_y.sql': "select cron.schedule(job_name := 'x', schedule := '0 1 * * *');\n" }, '0002_y.sql'],
    [{ 'n8n/workflows/pruebas/RD-otro.json': '{"nodes":[{"type":"n8n-nodes-base.scheduleTrigger"}]}' }, 'RD-otro'],
  ]
  for (const [extra, nombrado] of casos) {
    const raiz = temporal(extra)
    try {
      const problemas = revisar(raiz)
      assert.equal(problemas.length, 1, problemas.join(' · '))
      assert.match(problemas[0], new RegExp(nombrado.replace('.', '\\.')))
    } finally {
      rmSync(raiz, { recursive: true, force: true })
    }
  }
})

test('RF-37 · C1 · 30 min de gracia en vencer_senales, aviso por correo y watchdog de 19:30 a 21:00', () => {
  const texto = readFileSync(join(RAIZ, INVENTARIO), 'utf8')
  const checks = JSON.parse(texto)
  assert.equal(checks.length, 6)
  for (const c of checks) {
    assert.deepEqual(Object.keys(c).sort(), Object.keys(ESPERADO[0]).sort(), c.nombre)
    assert.equal(c.aviso, 'correo', c.nombre)
    if (c.job !== null) assert.equal(c.vault, `healthchecks_${c.job}`)
  }
  assert.deepEqual(checks, ESPERADO)
  assert.doesNotMatch(texto, /http|hc-ping|pushover|emergency|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
})

test('RF-37 · C2 · el cron refrescar_metricas de RF-28 tiene su check', () => {
  const inventario = readFileSync(join(RAIZ, INVENTARIO), 'utf8')
  const conCron = (nombre) => temporal({
    [INVENTARIO]: inventario,
    'supabase/migrations/0099_x.sql': `select cron.schedule('${nombre}', '0 6 1 * *', $$select public.refrescar_metricas()$$);\n`,
  })
  for (const [nombre, esperados] of [['refrescar_metricas', 0], ['refrescar_metricas_mes', 1]]) {
    const raiz = conCron(nombre)
    try {
      const problemas = revisar(raiz)
      assert.equal(problemas.length, esperados, problemas.join(' · '))
      if (esperados > 0) assert.match(problemas[0], /refrescar_metricas_mes/)
    } finally {
      rmSync(raiz, { recursive: true, force: true })
    }
  }
  assert.deepEqual(revisar(RAIZ), [])
})
