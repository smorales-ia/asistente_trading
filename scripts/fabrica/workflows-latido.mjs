// DF-109: ¿qué workflows correrían con un push a las ramas de los leases (`fabrica-latido/<N>`, un commit cada 5 min por
// tarea viva) o al estado del relanzador (`fabrica-relanzador`)? Los de la fábrica traen `branches-ignore` (lo prueba
// workflows.check.mjs); uno propio del proyecto con `on: push` sin filtro de ramas gastaría minutos de Actions con cada
// latido. La instalación y el PR de actualización lo avisan (sin bloquear). Node puro, sin parser de YAML: lee el bloque
// `on:` por sangría, como workflows.check.mjs.
import fs from 'node:fs'
import path from 'node:path'

export const RAMAS_LATIDO = ['fabrica-latido/7', 'fabrica-latido/123', 'fabrica-relanzador']
const sinComentarios = (t) => String(t).split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n')
const bloque = (t, clave) => (new RegExp(`^${clave}:[^\\n]*\\n((?:[ \\t]+[^\\n]*\\n|\\s*\\n)*)`, 'm').exec(t + '\n') ?? [, ''])[1]
/** Patrón de rama de GitHub (`*`, `**`) → RegExp. */
export const patronRama = (g) => new RegExp(`^${g.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*')}$`)
function listaYaml(bloquePush, clave) {
  const m = new RegExp(`^\\s+${clave}:\\s*\\[([^\\]]*)\\]`, 'm').exec(bloquePush)
  if (m) return m[1].split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean)
  const l = new RegExp(`^(\\s+)${clave}:\\s*\\n((?:\\1\\s+- [^\\n]*\\n)*)`, 'm').exec(bloquePush + '\n')
  return l ? [...l[2].matchAll(/- ['"]?([^'"\n]+?)['"]?\s*$/gm)].map((x) => x[1]) : null
}

/** Ramas de latido con las que correría este workflow (vacío = ninguna). `on: [push]` u `on: push` cuentan. */
export function reaccionaALatido(texto) {
  const t = sinComentarios(texto)
  if (/^on:\s*(\[[^\]]*\bpush\b[^\]]*\]|push)\s*$/m.test(t)) return [...RAMAS_LATIDO]
  const on = bloque(t, 'on')
  const m = /^(\s+)push:\s*\n((?:\1\s+[^\n]*\n|\s*\n)*)/m.exec(on + '\n')
  if (!m && !/^\s+push:\s*$/m.test(on)) return []
  const push = m ? m[2] : ''
  const incluye = listaYaml(push, 'branches')
  const excluye = listaYaml(push, 'branches-ignore') ?? []
  return RAMAS_LATIDO.filter((r) => (incluye ? incluye.some((g) => patronRama(g).test(r)) : true) && !excluye.some((g) => patronRama(g).test(r)))
}

/**
 * Workflows de `raiz` que no son de la fábrica (fuera de `archivosFabrica`, o declarados como desvío) y correrían con
 * los latidos. → [nombre de archivo].
 */
export function workflowsQueReaccionan(raiz, { archivosFabrica = {}, desvios = {} } = {}) {
  const dir = path.join(raiz, '.github', 'workflows')
  let nombres = []
  try { nombres = fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n)) } catch { return [] }
  return nombres.filter((n) => {
    const rel = `.github/workflows/${n}`
    if (Object.hasOwn(archivosFabrica, rel) && !Object.hasOwn(desvios, rel)) return false
    try { return reaccionaALatido(fs.readFileSync(path.join(dir, n), 'utf8')).length > 0 } catch { return false }
  }).sort()
}

export const avisoWorkflows = (lista) => lista.length
  ? `Ojo (DF-109): ${lista.length === 1 ? 'el workflow propio' : 'los workflows propios'} ${lista.map((n) => `\`${n}\``).join(', ')} ` +
    `${lista.length === 1 ? 'tiene' : 'tienen'} \`on: push\` sin filtro de ramas: correría${lista.length === 1 ? '' : 'n'} con cada latido de la ` +
    "fábrica (cada 5 min por tarea viva) y gastaría minutos de Actions. Agrega `branches-ignore: ['fabrica-latido/**', 'fabrica-relanzador']` bajo `push:`."
  : null
