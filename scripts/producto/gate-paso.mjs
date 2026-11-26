#!/usr/bin/env node
// Un paso del gate del producto (Spec §16.1 `gate.completo`): typecheck · lint · test · build · deno:check.
//
//   node scripts/producto/gate-paso.mjs <paso>
//
// Fase 0: el repo todavía no tiene código del producto (packages/* y apps/* están vacíos). Cada paso sale en
// verde con un AVISO claro en vez de fallar por «no hay nada que compilar»; así el gate de la fábrica ya corre
// completo desde el primer PR. En cuanto aparece un paquete con package.json, el paso corre de verdad:
//   typecheck · lint · test · build → `pnpm -r --if-present run <paso>` (cada paquete define el suyo);
//   deno:check → `deno check packages/radar-core/src/mod.ts` (RT-01), solo cuando ese archivo existe;
//   backtest → la CLI de packages/backtest (`pnpm backtest <orden>`, Spec §2.2), solo cuando ese paquete existe.
// Es del producto, no de la fábrica: no está en .fabrica/manifiesto.json.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = process.cwd()
const PASOS = ['typecheck', 'lint', 'test', 'build', 'deno:check', 'backtest']
const MOD_RADAR_CORE = 'packages/radar-core/src/mod.ts'
const CLI_BACKTEST = 'packages/backtest/package.json'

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

/** Qué hacer con un paso: { comando: [...] } o { aviso: '…' }. */
export function decidir(paso, { raiz = RAIZ } = {}) {
  if (!PASOS.includes(paso)) throw new Error(`paso desconocido «${paso}»; válidos: ${PASOS.join(', ')}`)
  if (paso === 'backtest') {
    // `pnpm backtest <orden>` (Spec §2.2): la CLI del paquete backtest, cuando exista (Tanda 1, RF-01).
    return existsSync(join(raiz, CLI_BACKTEST))
      ? { comando: ['pnpm', '--filter', 'backtest', 'run', 'cli', '--', ...process.argv.slice(3)] }
      : { aviso: `aún no existe ${CLI_BACKTEST} (llega con la Tanda 1, RF-01): nada que correr` }
  }
  if (paso === 'deno:check') {
    return existsSync(join(raiz, MOD_RADAR_CORE))
      ? { comando: ['deno', 'check', MOD_RADAR_CORE] }
      : { aviso: `aún no existe ${MOD_RADAR_CORE} (llega con el bloque 1 de la Tanda 1, RF-01): deno:check sale en verde sin hacer nada` }
  }
  const p = paquetes(raiz)
  return p.length
    ? { comando: ['pnpm', '-r', '--if-present', 'run', paso] }
    : { aviso: `aún no hay paquetes en packages/* ni apps/* (Fase 0): ${paso} sale en verde sin hacer nada` }
}

if (process.argv[1] && /gate-paso\.mjs$/.test(process.argv[1])) {
  const paso = process.argv[2]
  let d
  try { d = decidir(paso) } catch (e) { console.error(`gate-paso: ${e.message}`); process.exit(2) }
  if (d.aviso) { console.log(`AVISO · gate-paso ${paso}: ${d.aviso}`); process.exit(0) }
  console.log(`gate-paso ${paso}: ${d.comando.join(' ')}`)
  const r = spawnSync(d.comando[0], d.comando.slice(1), { stdio: 'inherit', shell: process.platform === 'win32' })
  if (r.error) { console.error(`gate-paso ${paso}: no se pudo correr «${d.comando[0]}» (${r.error.message})`); process.exit(1) }
  process.exit(r.status ?? 1)
}
