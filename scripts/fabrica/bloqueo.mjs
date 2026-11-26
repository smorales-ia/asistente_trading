// Cuándo un informe o una spec de la factory se DECLARA bloqueado (#651). Un solo criterio para estado.mjs (avanzar
// y las specs de la tanda), avance.mjs (el aviso al issue) e issues-pedidos.mjs (la recepción que pide separar).
//
// Se declara con una línea que EMPIEZA con «BLOQUEADO» o «Estado: BLOQUEADO» (mayúsculas; con o sin viñeta,
// negrita o comentario HTML alrededor). Dos excepciones, porque una spec LISTA se saltó entera en la tanda #644:
// - la continuación con sangría de una viñeta (una línea con sangría que sigue a una viñeta o a otra continuación)
//   es texto cortado, nunca una declaración;
// - si el texto tiene una línea «Estado: …» que no dice BLOQUEADO (p. ej. «Estado: LISTA»), una línea suelta que
//   empieza con «BLOQUEADO» en prosa («BLOQUEADO con esa causa…») no lo bloquea. Sí lo bloquea la forma del
//   protocolo, «BLOQUEADO: <causa>» o «BLOQUEADO — <causa>»: la plantilla trae «Estado: LISTA» y la pide como primera
//   línea, y un redactor que la olvide no puede dejar pasar una spec bloqueada.

/** Línea que empieza con «BLOQUEADO» o «Estado: BLOQUEADO» (el criterio de siempre, sin mirar el contexto). */
export const RE_LINEA_BLOQUEADO = /^\s*(?:[-*>]\s*)?(?:\*\*)?(?:[Ee]stado:\s*)?(?:\*\*)?\s*BLOQUEADO\b/
/** La forma del protocolo: «BLOQUEADO: <causa>» o «BLOQUEADO — <causa>» (también «**BLOQUEADO:**», «- BLOQUEADO –»). */
const RE_DECLARACION = /^\s*(?:[-*>]\s*)?(?:\*\*)?\s*BLOQUEADO\b(?:\*\*)?\s*[:—–-]/
/** Línea «Estado: <PALABRA EN MAYÚSCULAS>» (LISTA, EN CURSO, BLOQUEADO…); «Estado: creada» es prosa de la Spec. */
const RE_ESTADO = /^\s*(?:[-*>]\s*)?(?:\*\*)?[Ee]stado:\s*(?:\*\*)?\s*`?([A-ZÁÉÍÓÚÑ]{2,}(?:\s+[A-ZÁÉÍÓÚÑ]{2,})*)\b/
/** Viñeta o punto numerado («- x», «* x», «+ x», «1. x», «2) x»). */
const RE_VINETA = /^\s*(?:[-*+]|\d+[.)])\s+\S/

/**
 * Las líneas del texto que cuentan como declaración, con su tipo: { linea, estado } donde `estado` es el valor de una
 * línea «Estado: …» (o null). Se saltan las continuaciones con sangría de una viñeta.
 */
function declaraciones(texto) {
  const salida = []
  let enVineta = false // la línea anterior es una viñeta o una continuación suya
  for (const l of String(texto ?? '').replace(/^﻿/, '').split(/\r?\n/)) {
    if (!l.trim()) { enVineta = false; continue }
    const vineta = RE_VINETA.test(l)
    if (!vineta && enVineta && /^\s/.test(l)) continue // continuación: texto cortado, no declara nada
    enVineta = vineta
    const estado = RE_ESTADO.exec(l)?.[1] ?? null
    if (estado || RE_LINEA_BLOQUEADO.test(l)) salida.push({ linea: l, estado })
  }
  return salida
}

/**
 * La línea con que el texto se declara bloqueado (la primera, en orden: de ella sale la causa), o null si no lo hace.
 * Con una línea «Estado: …» que no dice BLOQUEADO, solo cuenta la forma del protocolo («BLOQUEADO: …» / «BLOQUEADO — …»).
 */
export function lineaBloqueo(texto) {
  const d = declaraciones(texto)
  const esEstadoBloqueado = (x) => x.estado !== null && /^BLOQUEADO\b/.test(x.estado)
  // «Estado: BLOQUEADO» bloquea, y entonces vale cualquier línea BLOQUEADO (como siempre)
  const manda = d.some(esEstadoBloqueado) || !d.some((x) => x.estado !== null)
  const primera = d.find((x) => esEstadoBloqueado(x) || (x.estado === null && (manda || RE_DECLARACION.test(x.linea))))
  return primera ? primera.linea : null
}

/** true si el texto se declara bloqueado (ver lineaBloqueo). */
export const declaraBloqueo = (texto) => lineaBloqueo(texto) !== null
