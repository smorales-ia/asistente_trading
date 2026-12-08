#!/usr/bin/env node
// PR de la factory al día con la rama de integración (F9 · F10 · F14 · DF-066). Node puro, sin dependencias.
//
//   node scripts/fabrica/al-dia.mjs decidir --prs <archivo.json> [--evento push|pr|etiqueta] [--etiqueta <nombre>]
//                                           [--puede-gate si|no] [--cambios <archivo.txt>]
//
// Lo corre `.github/workflows/fabrica-al-dia.yml`, que junta los datos de cada PR abierto hacia la rama de integración
// (con `gh api`) y aplica lo que este script decide. El script no habla con GitHub: solo decide, así se prueba sin red.
//
// Por qué (6-nov-2026):
//   F9  · los PR terminados que esperan al responsable quedaban 9 commits atrás de la rama de integración: el CI del PR
//         no probaba la mezcla con lo último.
//   F10 · los PR borrador no muestran «Update branch»: actualizar uno exigía git en el PC del responsable.
//   F14 · un PR con conflicto contra la rama de integración no corre el gate (GitHub no arma el commit de mezcla) y
//         nadie lo avisaba: parecía una falla de GitHub.
//   F11 · (DF-067) un arreglo de la propia fábrica (pruebas de hooks, config del CI) no llegaba a las tareas que ya
//         estaban bloqueadas: seguían con la versión vieja y su PR rojo hasta que alguien mezclaba a mano. Con
//         `--cambios` (los archivos que trajo el push a la integración), si alguno es de la fábrica (`RUTAS_FABRICA`),
//         también se actualizan los PR de tareas bloqueadas y se repite su gate.
//
// Entrada (`--prs`): lista de { numero, titulo, borrador, rama, sha, etiquetas[], mergeable (true|false|null),
//   estado_mezcla (mergeable_state de GitHub), atras (commits de la integración que el PR no tiene), etapa (la de
//   `.fabrica/tareas/<id>/estado.json` en la cabeza del PR, o null si el PR no trae una carpeta de tarea) }.
// Salida (stdout): JSON [{ numero, accion, motivo, poner[], quitar[], comentario }]; código 0 · 1 error · 2 uso.
//   accion: nada · actualizar (mezclar la integración con la API «update-branch» y lanzar el gate) · reintentar
//   (GitHub todavía calcula si hay conflicto) · conflicto (avisar y etiquetar) · avisar (solo comentario).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { configFactory } from './config.mjs'

const CFG = configFactory()
export const INTEGRACION = CFG.repo.rama_integracion
export const ETQ_ACTUALIZAR = CFG.etiquetas.actualizar_rama
export const ETQ_CONFLICTO = CFG.etiquetas.conflicto
export const MARCA = '<!-- fabrica-al-dia -->'
// Solo se actualiza sola una tarea que el director ya cerró: si sigue en curso, un push a su rama le haría rechazar
// el suyo («otro motor tomó la tarea», SKILL.md §2). Con la etiqueta, también una bloqueada (la pide el responsable).
export const ETAPAS_SOLA = ['cerrada']
export const ETAPAS_CON_ETIQUETA = ['cerrada', 'bloqueada']
// F11 · DF-067: lo que es «la propia fábrica». Un push a la integración que toca algo de aquí se lleva también a las
// tareas bloqueadas (su director ya terminó: nadie empuja a su rama), para que su gate corra con el arreglo.
export const RUTAS_FABRICA = ['.claude/', '.github/', 'scripts/fabrica/', 'factory.config.json']
export const ETAPAS_FABRICA = ['cerrada', 'bloqueada']

/** Archivos del push que son de la fábrica (F11 · DF-067). */
export function cambiosDeFabrica(archivos) {
  return [...new Set((archivos ?? []).map((a) => String(a).trim().replace(/^\.\//, '')).filter(Boolean))]
    .filter((a) => RUTAS_FABRICA.some((r) => (r.endsWith('/') ? a.startsWith(r) : a === r)))
}

class ErrorUso extends Error {}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

/**
 * Decide qué hacer con un PR. `evento`: push (avanzó la integración) · pr (abrió o cambió el PR) · etiqueta.
 * `fabrica`: archivos de la fábrica que trajo el push (`cambiosDeFabrica`); con alguno, una tarea bloqueada también se
 * actualiza (F11).
 */
export function decidirPR(pr, { evento = 'push', etiqueta = null, puedeGate = false, fabrica = [] } = {}) {
  const etiquetas = new Set(pr.etiquetas ?? [])
  const res = (accion, motivo, { poner = [], quitar = [], comentario = null } = {}) =>
    ({ numero: pr.numero, accion, motivo, poner, quitar: quitar.filter((e) => etiquetas.has(e)), comentario })
  const pidio = evento === 'etiqueta' && etiqueta === ETQ_ACTUALIZAR
  if (evento === 'etiqueta' && !pidio) return res('nada', `etiqueta «${etiqueta ?? ''}»: no es la de actualizar`)
  if (pr.etapa === null || pr.etapa === undefined) {
    return pidio
      ? res('avisar', 'no es un PR de una tarea de la fábrica', { quitar: [ETQ_ACTUALIZAR],
        comentario: `${MARCA}\n**Rama al día** · este PR no trae una carpeta de tarea de la fábrica: actualízalo con el botón «Update branch» de GitHub (si es borrador, primero «Ready for review»).` })
      : res('nada', 'no es un PR de una tarea de la fábrica')
  }
  if (pr.mergeable === null || pr.mergeable === undefined || pr.estado_mezcla === 'unknown')
    return res('reintentar', 'GitHub todavía calcula si el PR choca con la rama de integración')

  if (pr.estado_mezcla === 'dirty' || pr.mergeable === false) {
    return res('conflicto', `conflicto con ${INTEGRACION}`, {
      poner: etiquetas.has(ETQ_CONFLICTO) ? [] : [ETQ_CONFLICTO], quitar: [ETQ_ACTUALIZAR],
      comentario: [
        MARCA,
        `**Conflicto con ${INTEGRACION}** · este PR choca con cambios que ya entraron a \`${INTEGRACION}\`.`,
        '',
        `Por eso **no corren las pruebas automáticas** (\`gate\` y \`secretos\`): GitHub no las lanza mientras haya conflicto. No es una falla de GitHub.`,
        '',
        `La fábrica lo intenta resolver sola en la próxima vuelta del Reanudador (\`scripts/fabrica/mezcla.mjs\`: cuando los dos lados solo agregaron líneas). Si no puede, el PR queda con la etiqueta \`${ETQ_CONFLICTO}\` para que lo revises.`,
      ].join('\n'),
    })
  }

  const atras = Number(pr.atras ?? 0)
  const quitarViejas = [ETQ_CONFLICTO, ETQ_ACTUALIZAR]
  if (atras <= 0) {
    const resuelto = etiquetas.has(ETQ_CONFLICTO) || pidio
    return res('nada', `al día con ${INTEGRACION}`, { quitar: quitarViejas,
      comentario: resuelto ? `${MARCA}\n**Rama al día** · el PR ya tiene todo lo de \`${INTEGRACION}\` y no tiene conflictos.` : null })
  }
  const porFabrica = evento === 'push' && fabrica.length > 0
  const permitidas = pidio ? ETAPAS_CON_ETIQUETA : porFabrica ? ETAPAS_FABRICA : ETAPAS_SOLA
  if (!permitidas.includes(pr.etapa)) {
    return pidio
      ? res('avisar', `la tarea sigue en curso (etapa ${pr.etapa})`, { quitar: [ETQ_ACTUALIZAR],
        comentario: `${MARCA}\n**Rama al día** · la tarea sigue en curso (etapa \`${pr.etapa}\`): no se toca su rama para no pisar el trabajo de la fábrica. El director mezcla \`${INTEGRACION}\` antes de abrir o cerrar el PR.` })
      : res('nada', `${plural(atras, 'commit', 'commits')} atrás, pero la tarea sigue en curso (etapa ${pr.etapa})`)
  }
  // DF-109: si una sesión todavía late en el lease de la tarea, su rama no se toca (un push ajeno le rechazaría el suyo).
  if (pr.lease_vivo === true) return res(pidio ? 'avisar' : 'nada', 'una sesión de la fábrica todavía trabaja la tarea (lease vivo)', pidio ? { quitar: [ETQ_ACTUALIZAR],
    comentario: `${MARCA}\n**Rama al día** · una sesión de la fábrica todavía trabaja esta tarea: no se toca su rama ahora. Vuelve a poner la etiqueta en unos minutos.` } : {})
  if (!puedeGate) {
    return res('avisar', 'el gate no se puede lanzar solo todavía', { quitar: [ETQ_ACTUALIZAR],
      comentario: `${MARCA}\n**Rama atrasada** · le faltan ${plural(atras, 'commit', 'commits')} de \`${INTEGRACION}\`. Todavía no se actualiza sola: falta que la mejora DF-066 (gate lanzable por la fábrica) llegue a \`${CFG.repo.rama_produccion}\`.` })
  }
  const comentario = `${MARCA}\n**Rama al día** · se mezclaron ${plural(atras, 'commit', 'commits')} de \`${INTEGRACION}\` en este PR y se lanzaron de nuevo las pruebas automáticas (\`gate\` y \`secretos\`) sobre la mezcla.`
  if (pr.etapa === 'bloqueada' && !pidio) {
    const lista = fabrica.slice(0, 5).map((a) => `\`${a}\``).join(', ') + (fabrica.length > 5 ? ` y ${fabrica.length - 5} más` : '')
    return res('actualizar', `${plural(atras, 'commit', 'commits')} atrás de ${INTEGRACION}; entró un arreglo de la fábrica (F11)`, {
      quitar: quitarViejas,
      comentario: [comentario, '',
        `Esta tarea está **bloqueada** y a \`${INTEGRACION}\` entró un cambio de la propia fábrica (${lista}): por eso se trajo también aquí.`,
        `Si el bloqueo venía de una prueba o de la configuración de la fábrica y ahora las pruebas quedan en verde, no era un problema del pedido: no cierres este PR. Una sesión la desbloquea (\`estado.mjs desbloquear\`, DF-108) y la fábrica sigue desde donde quedó, sin rehacer lo hecho. Si sigue en rojo, el motivo del bloqueo sigue en pie.`,
      ].join('\n') })
  }
  return res('actualizar', `${plural(atras, 'commit', 'commits')} atrás de ${INTEGRACION}`, { quitar: quitarViejas, comentario })
}

/** Decide sobre todos los PR de la lista. */
export function decidir(prs, opciones = {}) {
  if (!Array.isArray(prs)) throw new ErrorUso('--prs debe ser una lista JSON')
  return prs.map((pr) => {
    if (!Number.isInteger(pr?.numero)) throw new ErrorUso('cada PR necesita un «numero» entero')
    return decidirPR(pr, opciones)
  })
}

const intentarLeer = (ruta) => { try { return fs.readFileSync(ruta, 'utf8') } catch { return '' } }

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────
export function principal(argv) {
  const [orden, ...resto] = argv
  const o = { prs: null, evento: 'push', etiqueta: null, 'puede-gate': 'no', cambios: null }
  for (let i = 0; i < resto.length; i++) {
    const a = resto[i]
    if (!['--prs', '--evento', '--etiqueta', '--puede-gate', '--cambios'].includes(a)) throw new ErrorUso(`opción desconocida «${a}»`)
    const v = resto[++i]
    if (v === undefined) throw new ErrorUso(`falta el valor de ${a}`)
    o[a.slice(2)] = v
  }
  if (orden !== 'decidir' || !o.prs) throw new ErrorUso('uso: al-dia.mjs decidir --prs <archivo.json> [--evento push|pr|etiqueta] [--etiqueta <nombre>] [--puede-gate si|no] [--cambios <archivo.txt>]')
  if (!['push', 'pr', 'etiqueta'].includes(o.evento)) throw new ErrorUso('--evento debe ser push, pr o etiqueta')
  if (!['si', 'no'].includes(o['puede-gate'])) throw new ErrorUso('--puede-gate debe ser si o no')
  const prs = JSON.parse(fs.readFileSync(o.prs, 'utf8'))
  // --cambios: un archivo por línea (los del push a la integración). Si no se puede leer, como si no trajera ninguno.
  const fabrica = o.cambios ? cambiosDeFabrica(intentarLeer(o.cambios).split(/\r?\n/)) : []
  return decidir(prs, { evento: o.evento, etiqueta: o.etiqueta, puedeGate: o['puede-gate'] === 'si', fabrica })
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(JSON.stringify(principal(process.argv.slice(2)), null, 2))
  } catch (err) {
    if (err instanceof ErrorUso) { console.error(`Uso incorrecto: ${err.message}`); process.exitCode = 2 }
    else { console.error(`ERROR: ${err.message}`); process.exitCode = 1 }
  }
}
