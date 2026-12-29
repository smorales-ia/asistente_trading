#!/usr/bin/env node
// Un paso del gate del producto (Spec §16.1 `gate.completo`): typecheck · lint · test · build · deno:check.
//
//   node scripts/producto/gate-paso.mjs <paso>
//
// Fase 0: el repo todavía no tiene código del producto (packages/* y apps/* están vacíos). Cada paso sale en
// verde con un AVISO claro en vez de fallar por «no hay nada que compilar»; así el gate de la fábrica ya corre
// completo desde el primer PR. En cuanto aparece un paquete con package.json, el paso corre de verdad:
//   typecheck · lint · test · build → `pnpm -r --if-present run <paso>` (cada paquete define el suyo);
//   test → además `pnpm exec vitest run --dir supabase/functions` si hay pruebas de las Edge Functions (RF-21) y
//     `pnpm exec vitest run --dir scripts/n8n` si hay pruebas de los bloques puros de n8n (INT-1 · C14);
//   deno:check → `deno check packages/radar-core/src/mod.ts` (RT-01), solo cuando ese archivo existe, y
//     `deno check [--config <f>/deno.json] supabase/functions/<f>/index.ts` por cada Edge Function (RT-02, RF-21);
//   backtest → la CLI de packages/backtest (`pnpm backtest <orden>`, Spec §2.2), solo cuando ese paquete existe.
// Los comandos de un paso corren en orden y el paso termina en el primero que falla.
// Es del producto, no de la fábrica: no está en .fabrica/manifiesto.json.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = process.cwd()
const PASOS = ['typecheck', 'lint', 'test', 'build', 'deno:check', 'backtest']
const MOD_RADAR_CORE = 'packages/radar-core/src/mod.ts'
const CLI_BACKTEST = 'packages/backtest/package.json'
const FUNCIONES = 'supabase/functions'
const N8N = 'scripts/n8n'

export function paquetes(raiz = RAIZ) {
  const out = []
  for (const carpeta of ['packages', 'apps']) {
    const dir = join(raiz, carpeta)
    if (!existsSync(dir)) continue
    for (const e of readdirSync(dir, { withFileTypes: true }))
      if (e.isDirectory() && existsSync(join(dir, e.name, 'package.json'))) out.push(`${carpeta}/${e.name}`)
  }
  return out.sort()
}

/** Edge Functions con su `index.ts` (`supabase/functions/<f>/`), en orden alfabético. */
export function funciones(raiz = RAIZ) {
  const dir = join(raiz, FUNCIONES)
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(dir, e.name, 'index.ts')))
    .map((e) => e.name)
    .sort()
}

/** ¿Hay alguna prueba `*.test.ts` dentro de `supabase/functions/`? */
export function hayPruebasFunciones(raiz = RAIZ) {
  const buscar = (dir) => {
    if (!existsSync(dir)) return false
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory() && e.name !== 'node_modules' && buscar(join(dir, e.name))) return true
      if (e.isFile() && e.name.endsWith('.test.ts')) return true
    }
    return false
  }
  return buscar(join(raiz, FUNCIONES))
}

/** ¿Hay alguna prueba `*.test.ts` o `*.test.mjs` directamente en `scripts/n8n/` (bloques puros de n8n, Spec §9.3)? */
export function hayPruebasN8n(raiz = RAIZ) {
  const dir = join(raiz, N8N)
  if (!existsSync(dir)) return false
  return readdirSync(dir, { withFileTypes: true }).some((e) => e.isFile() && /\.test\.(ts|mjs)$/.test(e.name))
}

/** Qué hacer con un paso: { comandos: [[...], …] } o { aviso: '…' }. */
export function decidir(paso, { raiz = RAIZ } = {}) {
  if (!PASOS.includes(paso)) throw new Error(`paso desconocido «${paso}»; válidos: ${PASOS.join(', ')}`)
  if (paso === 'backtest') {
    // `pnpm backtest <orden>` (Spec §2.2): la CLI del paquete backtest, cuando exista (Tanda 1, RF-01).
    return existsSync(join(raiz, CLI_BACKTEST))
      ? { comandos: [['pnpm', '--filter', 'backtest', 'run', 'cli', '--', ...process.argv.slice(3)]] }
      : { aviso: `aún no existe ${CLI_BACKTEST} (llega con la Tanda 1, RF-01): nada que correr` }
  }
  if (paso === 'deno:check') {
    const comandos = []
    if (existsSync(join(raiz, MOD_RADAR_CORE))) comandos.push(['deno', 'check', MOD_RADAR_CORE])
    for (const f of funciones(raiz)) {
      const config = `${FUNCIONES}/${f}/deno.json`
      const entrada = `${FUNCIONES}/${f}/index.ts`
      comandos.push(existsSync(join(raiz, config)) ? ['deno', 'check', '--config', config, entrada] : ['deno', 'check', entrada])
    }
    return comandos.length
      ? { comandos }
      : { aviso: `aún no existe ${MOD_RADAR_CORE} ni ninguna Edge Function en ${FUNCIONES}/: deno:check sale en verde sin hacer nada` }
  }
  const comandos = []
  if (paquetes(raiz).length) comandos.push(['pnpm', '-r', '--if-present', 'run', paso])
  if (paso === 'test' && hayPruebasFunciones(raiz)) comandos.push(['pnpm', 'exec', 'vitest', 'run', '--dir', FUNCIONES])
  if (paso === 'test' && hayPruebasN8n(raiz)) comandos.push(['pnpm', 'exec', 'vitest', 'run', '--dir', N8N])
  return comandos.length
    ? { comandos }
    : { aviso: `aún no hay paquetes en packages/* ni apps/* (Fase 0): ${paso} sale en verde sin hacer nada` }
}

/** Corre los comandos en orden; devuelve el código del primero que falla, o 0 si todos pasan. */
export async function correr(comandos, { etiqueta = 'gate-paso' } = {}) {
  for (const c of comandos) {
    console.log(`${etiqueta}: ${c.join(' ')}`)
    const r = spawnSync(c[0], c.slice(1), { stdio: 'inherit', shell: process.platform === 'win32' })
    if (r.error) { console.error(`${etiqueta}: no se pudo correr «${c[0]}» (${r.error.message})`); return 1 }
    const codigo = r.status ?? 1
    if (codigo !== 0) return codigo
  }
  return 0
}

if (process.argv[1] && /gate-paso\.mjs$/.test(process.argv[1])) {
  const paso = process.argv[2]
  let d
  try { d = decidir(paso) } catch (e) { console.error(`gate-paso: ${e.message}`); process.exit(2) }
  if (d.aviso) { console.log(`AVISO · gate-paso ${paso}: ${d.aviso}`); process.exit(0) }
  process.exit(await correr(d.comandos, { etiqueta: `gate-paso ${paso}` }))
}
