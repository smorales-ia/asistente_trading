// ¿La auditoría ciega de un PR de la factory vale todavía? (F6 · AM2 · ADR-057). Node puro, sin dependencias.
//
//   node scripts/fabrica/auditoria-vigente.mjs <base> <head> [--git <ruta-a-git>]
//
// Sale del bloque que tenía `.github/workflows/auto-merge.yml` (hasta el 5-nov-2026) para poder probarlo. El
// workflow lo corre desde la rama BASE (nunca desde el PR), igual que riesgo.mjs. Salida JSON en stdout:
//   { estado, motivo, detalles: [texto], archivos: [rutas de 08-auditoria.md] }
// estado:
//   falta     el PR no trae `.fabrica/tareas/<id>/08-auditoria.md`
//   falla     el veredicto no es `VEREDICTO: PASA` (o no se pudo leer)
//   vieja     hubo código después de la auditoría: un commit de código posterior, o una mezcla que no es la que git
//             habría hecho solo (conflicto resuelto a mano, algo metido o sacado a mano, más de dos ramas, o una
//             rama que no es la de integración)
//   mezclada  un mismo commit trae la auditoría y archivos de fuera de la carpeta de su tarea (AM2, 31-oct-2026)
//   pasa      PASA y vigente
//   error     no se pudo revisar (solo la línea de comandos; sale con código 1)
//
// ADR-057 (5-nov-2026, PR #254): una mezcla de la rama de integración posterior a la auditoría NO la deja vieja si
// rehacerla con `git merge-tree --write-tree` da el mismo árbol (sin conflicto y sin cambios a mano). Antes se usaba
// `git diff-tree --cc --name-only`, que lista todo archivo tocado por los dos lados aunque git lo haya juntado solo.
// «Rama de integración» se comprueba sin leer la config: algún padre de la mezcla debe estar ya en <base> (la base
// del PR es la rama de integración); así lo que la mezcla trae ya está en la base y no es código sin auditar.
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { elegirGit } from './riesgo.mjs' // en Windows sin git en el PATH, el de GitHub Desktop

export const VEREDICTO_PASA = 'VEREDICTO: PASA'
export const ESTADOS = ['falta', 'falla', 'vieja', 'mezclada', 'pasa', 'error']
const PATRON_AUDITORIA = '.fabrica/tareas/*/08-auditoria.md'
const SIN_FABRICA = ['.', ':(exclude).fabrica'] // pathspec: todo menos los informes de la factory

/** Primera línea de un texto, sin BOM, sin \r y sin espacios al final (como `head -n 1 | tr -d '\r' | sed`). */
export function primeraLinea(texto) {
  return String(texto).replace(/^﻿/, '').split('\n')[0].replace(/\r/g, '').replace(/\s+$/, '')
}

/** Lanza git y devuelve { status, stdout }; un código fuera de `permitir` es un error (→ estado «error»). */
function crearGit(git, cwd) {
  return (args, permitir = [0]) => {
    const r = spawnSync(git, ['-c', 'core.quotepath=off', ...args], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    if (r.error) throw r.error
    if (!permitir.includes(r.status)) {
      throw new Error(`git ${args[0]} salió con ${r.status}: ${String(r.stderr || '').trim().split('\n')[0]}`)
    }
    return { status: r.status, stdout: r.stdout }
  }
}

const listaZ = (s) => s.split('\0').filter(Boolean)
const corto = (sha) => String(sha).slice(0, 7)

/**
 * Revisa la auditoría del PR base...head en el repo `cwd`. Devuelve { estado, motivo, detalles, archivos }.
 * Lanza si git falla de una forma inesperada (la línea de comandos responde «error»).
 */
export function revisarAuditoria(base, head, { git = elegirGit(), cwd = process.cwd() } = {}) {
  const g = crearGit(git, cwd)
  const esAncestro = (a, b) => g(['merge-base', '--is-ancestor', a, b], [0, 1]).status === 0
  const detalles = []
  const salida = (estado, motivo) => ({ estado, motivo, detalles, archivos })

  const archivos = listaZ(g(['diff', '--name-only', '-z', '--diff-filter=AMR', `${base}...${head}`, '--', PATRON_AUDITORIA]).stdout)
  if (!archivos.length) return salida('falta', 'el PR no trae .fabrica/tareas/<id>/08-auditoria.md')

  let falla = false
  for (const f of archivos) {
    const r = g(['show', `${head}:${f}`], [0, 128])
    if (r.status !== 0) { detalles.push(`${f}: no se pudo leer`); falla = true; continue }
    const primera = primeraLinea(r.stdout)
    detalles.push(`${f} → «${primera}»`)
    if (primera !== VEREDICTO_PASA) falla = true
  }
  if (falla) return salida('falla', `el veredicto no es «${VEREDICTO_PASA}» o no se pudo leer`)

  // ── ¿Vigente? ─────────────────────────────────────────────────────────────────────────────────
  const commits = `${base}..${head}` // en git log, «...» sería la diferencia simétrica: aquí van dos puntos
  // El director trae la rama de integración DESPUÉS del auditor (skill §5.0): ese merge no es código de la tarea; se
  // excluye aquí y abajo se exige que sea el que git habría hecho solo.
  const ultimoCodigo = g(['log', '-1', '--no-merges', '--format=%H', commits, '--', ...SIN_FABRICA]).stdout.trim()
  const ultimaAuditoria = g(['log', '-1', '--format=%H', commits, '--', ...archivos]).stdout.trim()
  const vieja = []
  if (!ultimaAuditoria) vieja.push('no encontré el commit de la auditoría entre la base y la cabeza del PR')
  else if (ultimoCodigo && !esAncestro(ultimoCodigo, ultimaAuditoria))
    vieja.push(`hay cambios de código después de la auditoría (${corto(ultimoCodigo)})`)

  if (ultimaAuditoria) {
    // ^base: un merge que ya está en la rama de integración no es de este PR (faltaba hasta el 5-nov-2026).
    const merges = g(['rev-list', '--merges', `${ultimaAuditoria}..${head}`, `^${base}`]).stdout.split('\n').filter(Boolean)
    for (const m of merges) {
      const padres = g(['rev-list', '--parents', '-n', '1', m]).stdout.trim().split(/\s+/).slice(1)
      if (padres.length > 2) { vieja.push(`la mezcla ${corto(m)} junta ${padres.length} ramas a la vez`); continue }
      if (!padres.some((p) => esAncestro(p, base))) {
        vieja.push(`la mezcla ${corto(m)} trae una rama que no está en la rama de integración`)
        continue
      }
      const mt = g(['merge-tree', '--write-tree', '--no-messages', padres[0], padres[1]], [0, 1])
      if (mt.status === 1) { vieja.push(`la mezcla ${corto(m)} tuvo un conflicto resuelto a mano`); continue }
      const arbol = mt.stdout.split('\n')[0].trim()
      const dif = g(['diff', '--name-only', '-z', arbol, m, '--', ...SIN_FABRICA]).stdout
      if (listaZ(dif).length) {
        vieja.push(`la mezcla ${corto(m)} trae cambios metidos a mano: ${listaZ(dif).slice(0, 10).join(', ')}`)
        continue
      }
      detalles.push(`mezcla ${corto(m)}: limpia (git la rehace igual)`)
    }
  }
  if (vieja.length) {
    detalles.push(...vieja)
    return salida('vieja', vieja[0])
  }

  // ── AM2 (31-oct-2026): la auditoría no viaja en el mismo commit que el código ─────────────────
  // Un commit que toca 08-auditoria.md solo puede tocar la carpeta de su tarea; si no, nadie sabe quién escribió el
  // veredicto. Las mezclas no cuentan.
  const permitidas = archivos.map((f) => f.replace(/08-auditoria\.md$/, ''))
  const mezcladas = []
  for (const c of g(['log', '--format=%H', commits, '--', ...archivos]).stdout.split('\n').filter(Boolean)) {
    const padres = g(['rev-list', '--parents', '-n', '1', c]).stdout.trim().split(/\s+/).slice(1)
    if (padres.length > 1) continue
    const fuera = listaZ(g(['diff-tree', '--no-commit-id', '--name-only', '-r', '-z', c]).stdout)
      .filter((r) => !permitidas.some((p) => r.startsWith(p)))
    if (fuera.length) mezcladas.push(`el commit ${corto(c)} trae la auditoría junto con: ${fuera.slice(0, 10).join(', ')}`)
  }
  if (mezcladas.length) {
    detalles.push(...mezcladas)
    return salida('mezclada', mezcladas[0])
  }
  return salida('pasa', 'auditoría PASA y vigente')
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────
export function principal(argv, { cwd = process.cwd() } = {}) {
  const posicionales = []
  let git
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--git') git = argv[++i]
    else posicionales.push(argv[i])
  }
  if (posicionales.length !== 2) throw new Error('uso: auditoria-vigente.mjs <base> <head> [--git <ruta>]')
  const [base, head] = posicionales
  if (!/^[\w./@^~-]+$/.test(base) || !/^[\w./@^~-]+$/.test(head) || base.startsWith('-') || head.startsWith('-'))
    throw new Error('base o head con caracteres no válidos')
  return revisarAuditoria(base, head, { git: elegirGit({ explicito: git }), cwd })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    console.log(JSON.stringify(principal(process.argv.slice(2)), null, 2))
  } catch (e) {
    const detalle = String(e?.stderr || e?.message || e).trim().split('\n')[0]
    console.log(JSON.stringify({ estado: 'error', motivo: `no pude revisar la auditoría: ${detalle}`, detalles: [], archivos: [] }, null, 2))
    process.exit(1)
  }
}
