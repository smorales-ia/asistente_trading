#!/usr/bin/env node
// Tabla de una tanda para el cuerpo de su PR (T7 · ADR-043): que el responsable revise bloque por bloque sin leer
// miles de líneas. Node puro, sin dependencias.
//
//   node scripts/fabrica/tabla-tanda.mjs <id> [<base> <head>] [--git <ruta>]
//
// Lee la «tanda» de .fabrica/tareas/<id>/estado.json (contrato de estado.mjs, ADR-041: fase, rfs y bloques[] con
// etapa, resultado, vueltas, causa, commit y archivos) y el diff <base>...<head> (por defecto origin/<integración>...HEAD,
// como lo muestra GitHub) y escribe en stdout la sección markdown «Tanda · bloque por bloque»: una fila por bloque con su
// estado, líneas, pruebas y pantallas, otra con lo que el diff cambió fuera de los bloques y el total. En el PR
// reemplaza a la tabla «Bloques» de tanda.md (skill fabrica, pr.md §Tanda). El bloque de integración (INT-1, ADR-043)
// no suma al total de RF: no es una RF de la Spec.
// Las pantallas salen de .github/capturas.json con la misma cuenta que el robot de capturas (ADR-038): 📷 = la ruta
// tiene foto en el comentario del robot en el PR. Los informes de la tarea (.fabrica/tareas/**) no cuentan líneas.
// Códigos: 0 = tabla escrita · 1 = no pudo (la tarea no es una tanda, estado ilegible o git falló), con el motivo.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { leerConfigCapturas, rutasDelCambio } from './capturas.mjs'
import { configFactory } from './config.mjs'
import { cambiosDesdeGit, elegirGit, ES_TEST, leerJson } from './riesgo.mjs'

const RESULTADOS = { listo: '✅ listo', parcial: '⚠️ parcial', bloqueado: '⛔ bloqueado' }
const NO_CUENTA = /^\.fabrica\/tareas\//i
const ES_INTEGRACION = /^INT-/i
const porHacer = (b) => !b.resultado && (!b.etapa || b.etapa === 'spec')
const normalizar = (r) => String(r).trim().replace(/\\/g, '/').replace(/^\.\//, '')
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

/** Texto apto para una celda: una línea, sin «|» que corte la tabla, recortado. */
export function celda(t, largo = 140) {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|')
  return s.length > largo ? `${s.slice(0, largo - 1)}…` : s
}

/** Errores de forma de la tanda ([] = se puede armar la tabla). */
export function erroresDeTanda(tanda) {
  if (!tanda || typeof tanda !== 'object' || Array.isArray(tanda)) return ['el estado.json no trae «tanda»: la tarea no es una tanda']
  if (!Array.isArray(tanda.bloques) || !tanda.bloques.length) return ['la tanda no tiene bloques todavía']
  const e = []
  tanda.bloques.forEach((b, i) => {
    if (!b || typeof b !== 'object') { e.push(`bloques[${i}]: no es un objeto`); return }
    if (!Number.isInteger(b.k)) e.push(`bloques[${i}].k: falta el número del bloque`)
    if (!b.nombre) e.push(`bloques[${i}].nombre: falta`)
    if (b.archivos !== undefined && !Array.isArray(b.archivos)) e.push(`bloques[${i}].archivos: debe ser una lista`)
  })
  return e
}

/** Casos de prueba de un archivo de tests: cada `test(` o `it(` (con .each, .skip, .only…) al inicio de una línea. */
export function contarCasos(texto) {
  return (String(texto ?? '').match(/^\s*(?:it|test)(?:\.(?:each|only|skip|todo|concurrent|fails)\b[^(\n]*)?\(/gm) || []).length
}

function estadoDelBloque(b) {
  const partes = [b.resultado ? (RESULTADOS[b.resultado] ?? `❔ ${b.resultado}`) : porHacer(b) ? '🕓 por hacer' : `⏳ en curso (${b.etapa})`]
  if (b.causa && b.resultado !== 'listo') partes[0] += `: ${b.causa}`
  if (Number(b.vueltas) > 0) partes.push(plural(Number(b.vueltas), 'vuelta', 'vueltas'))
  if (b.commit) partes.push(`\`${String(b.commit).slice(0, 7)}\``)
  return partes.join(' · ')
}

const lineasDe = (cs) => cs.reduce((t, c) => t + (Number(c.agregadas) || 0), 0)
const borradasDe = (cs) => cs.reduce((t, c) => t + (Number(c.borradas) || 0), 0)
const textoLineas = (cs) => (cs.length ? `+${lineasDe(cs)} −${borradasDe(cs)} · ${plural(cs.length, 'archivo', 'archivos')}` : '—')

/**
 * Markdown de la tabla. `cambios` = los del diff ([{ estado, ruta, agregadas, borradas }], como cambiosDesdeGit);
 * `leerArchivo(ruta)` devuelve el texto de un test (o lanza); `capturas` = .github/capturas.json ya leído, o null.
 */
export function armarTabla({ tanda, cambios, leerArchivo = () => '', capturas = null }) {
  const errores = erroresDeTanda(tanda)
  if (errores.length) throw new Error(errores.join(' · '))
  const delCodigo = cambios.map((c) => ({ ...c, ruta: normalizar(c.ruta) })).filter((c) => !NO_CUENTA.test(c.ruta))
  const porRuta = new Map(delCodigo.map((c) => [c.ruta, c]))
  const vivos = (cs) => cs.filter((c) => (c.estado || 'M')[0].toUpperCase() !== 'D')
  const conFoto = capturas ? new Set(rutasDelCambio(vivos(delCodigo).map((c) => c.ruta), capturas).rutas.map((r) => r.ruta)) : null
  const enBloques = new Set()
  const totales = { pruebas: 0, casos: 0, pantallas: new Set(), fotos: new Set(), rfs: new Set() }
  const bloques = [...tanda.bloques].sort((a, b) => a.k - b.k)

  const filas = bloques.map((b) => {
    const archivos = (b.archivos ?? []).map(normalizar)
    archivos.forEach((a) => enBloques.add(a))
    const cs = archivos.map((a) => porRuta.get(a)).filter(Boolean)
    const tests = vivos(cs).filter((c) => ES_TEST.test(c.ruta))
    let casos = 0
    for (const t of tests) { try { casos += contarCasos(leerArchivo(t.ruta)) } catch { /* ilegible: 0 casos */ } }
    totales.pruebas += tests.length
    totales.casos += casos
    ;(b.rfs ?? []).filter((r) => !ES_INTEGRACION.test(r)).forEach((r) => totales.rfs.add(r))
    let pantallas = '—'
    if (capturas) {
      const plan = rutasDelCambio(vivos(cs).map((c) => c.ruta), { ...capturas, max_rutas: 99 })
      const items = plan.rutas.map((r) => {
        totales.pantallas.add(r.ruta)
        if (conFoto.has(r.ruta)) { totales.fotos.add(r.ruta); return `\`${r.ruta}\` 📷` }
        return `\`${r.ruta}\` sin foto`
      })
      for (const p of plan.pendientes) { totales.pantallas.add(p.ruta); items.push(`\`${p.ruta}\` sin foto (${p.motivo})`) }
      for (const s of plan.sinEjemplo) { totales.pantallas.add(s.url); items.push(`\`${s.url}\` sin foto (falta su ejemplo en capturas.json)`) }
      if (items.length) pantallas = items.join(', ')
    }
    return [
      `${b.k} · ${b.nombre}${b.base ? ' (base)' : ''}`,
      (b.rfs ?? []).join(', ') || '—',
      estadoDelBloque(b),
      textoLineas(cs),
      tests.length ? `${plural(tests.length, 'archivo', 'archivos')} · ${plural(casos, 'caso', 'casos')}` : 'sin pruebas',
      pantallas,
    ]
  })

  const fuera = delCodigo.filter((c) => !enBloques.has(c.ruta))
  if (fuera.length) filas.push(['— · fuera de los bloques', '—', 'revisar: ningún bloque lo declara', textoLineas(fuera), '—', '—'])
  filas.push([
    '**Total**', plural(totales.rfs.size, 'RF', 'RF'), '', textoLineas(delCodigo),
    `${plural(totales.pruebas, 'archivo', 'archivos')} · ${plural(totales.casos, 'caso', 'casos')}`,
    capturas ? `${plural(totales.pantallas.size, 'pantalla', 'pantallas')} · ${totales.fotos.size} con foto` : '—',
  ])

  const cuenta = (r) => bloques.filter((b) => (b.resultado ?? null) === r).length
  const pendientes = bloques.filter(porHacer).length
  const L = ['## Tanda · bloque por bloque', '']
  L.push(`**${plural(bloques.length, 'bloque', 'bloques')}**${tanda.fase ? ` · fase **${celda(tanda.fase)}**` : ''} · ✅ ${cuenta('listo')} listos · ⚠️ ${cuenta('parcial')} parciales · ⛔ ${cuenta('bloqueado')} bloqueados · ⏳ ${cuenta(null) - pendientes} en curso${pendientes ? ` · 🕓 ${pendientes} por hacer` : ''}`, '')
  L.push('| Bloque | RF | Estado | Líneas | Pruebas | Pantallas |', '|---|---|---|---|---|---|')
  for (const f of filas) L.push(`| ${f.map((x, i) => (i === 0 && x.startsWith('**') ? x : celda(x, i === 5 ? 400 : 140))).join(' | ')} |`)
  L.push('')
  if (capturas) L.push(`📷 = el robot de capturas (ADR-038) la fotografía en este PR, a lo ancho de un celular y de un computador: fotos y medidas en su comentario «Capturas de pantalla» (hasta ${capturas.max_rutas} rutas por PR). «sin foto» = revisarla en el ambiente de pruebas.`)
  else L.push('Pantallas: no pude leer .github/capturas.json; mira el comentario «Capturas de pantalla» del robot en este PR.')
  if (fuera.length) L.push('', `Fuera de los bloques: ${fuera.slice(0, 8).map((c) => `\`${celda(c.ruta)}\``).join(', ')}${fuera.length > 8 ? ` y ${fuera.length - 8} más` : ''}.`)
  return `${L.join('\n')}\n`
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────
const VALIDO = /^[\w./@^~-]+$/

export function principal(argv, { cwd = process.cwd() } = {}) {
  const pos = []
  let git
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--git') git = argv[++i]
    else pos.push(argv[i])
  }
  if (pos.length !== 1 && pos.length !== 3) throw new Error('uso: tabla-tanda.mjs <id> [<base> <head>] [--git <ruta>]')
  const [id, base = `origin/${configFactory().repo.rama_integracion}`, head = 'HEAD'] = pos
  if (!/^[\w.-]+$/.test(id)) throw new Error('id de tarea con caracteres no válidos')
  if ([base, head].some((x) => !VALIDO.test(x) || x.startsWith('-'))) throw new Error('base o head con caracteres no válidos')
  const ruta = join(cwd, '.fabrica', 'tareas', id, 'estado.json')
  let texto
  try { texto = readFileSync(ruta, 'utf8') } catch { throw new Error(`no encontré .fabrica/tareas/${id}/estado.json`) }
  const estado = leerJson(texto)
  if (!estado) throw new Error(`.fabrica/tareas/${id}/estado.json no es JSON`)
  let capturas = null
  try { capturas = leerConfigCapturas(cwd) } catch { /* sin config: la columna lo dice */ }
  const cambios = cambiosDesdeGit(base, head, elegirGit({ explicito: git }), cwd)
  return armarTabla({ tanda: estado.tanda, cambios, leerArchivo: (r) => readFileSync(join(cwd, r), 'utf8'), capturas })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.stdout.write(principal(process.argv.slice(2)))
  } catch (e) {
    process.stderr.write(`tabla-tanda: ${String(e?.stderr || e?.message || e).trim().split('\n')[0]}\n`)
    process.exit(1)
  }
}
