#!/usr/bin/env node
// `pnpm test:hooks` de este repo: corre con el runner de Node todas las pruebas `*.check.mjs` de la fábrica
// (.claude/hooks y scripts/fabrica) y las del producto (scripts/producto), menos las que la fábrica todavía no deja
// pasar aquí. Cada omisión lleva su motivo y su pedido en docs/brain/fabrica.md §Pendientes para la fábrica.
//
//   node scripts/producto/test-hooks.mjs            corre todo
//   node scripts/producto/test-hooks.mjs --lista    solo lista qué corre y qué no
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = process.cwd()
const CARPETAS = ['.claude/hooks', 'scripts/fabrica', 'scripts/producto']

/**
 * Pruebas de la fábrica que no corren en este repo, con su motivo (ruta relativa → motivo). Desde la fábrica 1.1.0
 * (25-nov-2026) no hay ninguna: sus pruebas pasan fuera de su repo de origen (FB-02). Si alguna vez hace falta una,
 * va con su motivo y con el pedido a la fábrica en docs/brain/fabrica.md.
 */
export const EXCLUIDAS = Object.freeze({})

/**
 * Pruebas sueltas (no archivos enteros) que hoy no pueden pasar aquí por algo de la fábrica, con su motivo. Se saltan
 * por nombre con `--test-skip-pattern` de Node; el resto del archivo sí corre. Cada una es un pedido a la fábrica
 * (docs/brain/fabrica.md §Pendientes para la fábrica).
 */
export const PRUEBAS_OMITIDAS = Object.freeze({
  'código de la factory sin palabras del proyecto (salvo las excepciones justificadas)':
    'dos cosas de la fábrica 1.1.0: guardia-comandos.mjs trae la lógica del «plan n8n» de su repo de origen (DF-070) y aquí n8n es la plataforma de automatización del proyecto; y la prueba revisa también los workflows propios del proyecto que el manifiesto declara en «deriva» (supabase-deploy.yml)',
  'INT-1 · C8 · las dos revisiones de citas dejan pasar las mismas excepciones':
    'cerebro.mjs comprobar usa su modo completo (el del repo de origen) en cuanto encuentra docs/brain y un libro mayor, aunque proyecto.es_fabrica sea false: compara la tabla del cerebro de la fábrica con el libro mayor de este proyecto y marca las 81 reglas que pasaron en el origen. Toda copia con cerebro propio cae aquí',
  'ambientes: por defecto qa y production; configurable':
    'recolector-sentry.check.mjs espera que plataformas.errores.ambientes de factory.config.json sea ["qa", "production"], pero lee la config de este repo, que desde el 8-dic-2026 no tiene qa (ADR-004) y vigila solo ["production"]. El resto del archivo corre',
})

// Patrón por nombre sin barras invertidas (NODE_OPTIONS las consume dentro de comillas): cada carácter especial de
// una expresión regular se reemplaza por «.», que calza con él mismo.
const patron = (s) => s.replace(/[.*+?^${}()|[\]\\#"]/g, '.')

export function todas(raiz = RAIZ) {
  const out = []
  for (const c of CARPETAS) {
    let nombres = []
    try { nombres = readdirSync(join(raiz, c)) } catch { continue }
    for (const n of nombres) if (n.endsWith('.check.mjs')) out.push(`${c}/${n}`)
  }
  return out.sort()
}

export function plan(raiz = RAIZ) {
  const lista = todas(raiz)
  const faltan = Object.keys(EXCLUIDAS).filter((r) => !lista.includes(r))
  return { corren: lista.filter((r) => !Object.hasOwn(EXCLUIDAS, r)), excluidas: lista.filter((r) => Object.hasOwn(EXCLUIDAS, r)), faltan }
}

if (process.argv[1] && /test-hooks\.mjs$/.test(process.argv[1])) {
  const p = plan()
  const omitidas = Object.keys(PRUEBAS_OMITIDAS)
  console.log(`test:hooks · ${p.corren.length} archivos · ${p.excluidas.length} excluidos · ${omitidas.length} pruebas sueltas omitidas (motivos en docs/brain/fabrica.md)`)
  for (const r of p.excluidas) console.log(`  excluido · ${r} · ${EXCLUIDAS[r]}`)
  for (const n of omitidas) console.log(`  omitida · «${n}» · ${PRUEBAS_OMITIDAS[n]}`)
  if (p.faltan.length) { console.error(`exclusiones que ya no existen (quítalas de EXCLUIDAS): ${p.faltan.join(', ')}`); process.exit(1) }
  if (process.argv.includes('--lista')) { for (const r of p.corren) console.log(`  corre · ${r}`); process.exit(0) }
  // Los saltos van por NODE_OPTIONS: así también rigen en las pruebas que entorno.check.mjs relanza en un proceso hijo.
  const saltos = omitidas.map((n) => `--test-skip-pattern="^${patron(n)}$"`).join(' ')
  const env = { ...process.env, NODE_OPTIONS: [process.env.NODE_OPTIONS, saltos].filter(Boolean).join(' ') }
  const r = spawnSync(process.execPath, ['--test', ...p.corren], { cwd: RAIZ, stdio: 'inherit', env })
  process.exit(r.status ?? 1)
}
