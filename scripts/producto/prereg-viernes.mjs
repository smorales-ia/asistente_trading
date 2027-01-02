#!/usr/bin/env node
// Aviso del gate (tarea 48): el freno del viernes del motor y el pre-registro tienen que nombrar las mismas clases.
//
//   node scripts/producto/prereg-viernes.mjs [--raiz <carpeta>]
//
// Lee las clases que compara `bloqueaViernes` en packages/radar-core/src/motor/vetos.ts (el texto, sin ejecutar el
// motor) y busca cada una, como palabra entera, en la viñeta «Fin de semana (RN-12, RN-37)» de
// packages/backtest/config/prereg.md (la viñeta entera: hasta la viñeta siguiente o la primera línea en blanco).
// Cada desalineo es una línea «AVISO · prereg-viernes: …». Es aviso, nunca error: la CLI sale siempre con código 0.
// Solo lee; no cambia ningún archivo (cambiar prereg.md cambia el canonical_hash y exige re-firma, RN-25).
// Lo corre `test:hooks` a través de prereg-viernes.check.mjs. Es del producto, no de la fábrica.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const VETOS = 'packages/radar-core/src/motor/vetos.ts'
const PREREG = 'packages/backtest/config/prereg.md'
const ROTULO = '- **Fin de semana (RN-12, RN-37):**'
const NOMBRE_VINETA = 'Fin de semana (RN-12, RN-37)'
const PREFIJO = 'AVISO · prereg-viernes: '

/** Palabra con que la viñeta nombra cada clase frenada (RF-07, RN-12, RN-37 y la propia viñeta). */
const PALABRAS = Object.freeze({ indice: 'índices', oro: 'oro', plata: 'plata' })

/** Índice del carácter que cierra el `abre` que está en `desde` (cuenta anidados), o -1. */
function cierre(texto, desde, abre, cierra) {
  let nivel = 0
  for (let i = desde; i < texto.length; i++) {
    if (texto[i] === abre) nivel++
    else if (texto[i] === cierra && --nivel === 0) return i
  }
  return -1
}

/** Cuerpo (entre llaves) de `function bloqueaViernes`, o `null` si no está. */
function cuerpoBloqueaViernes(texto) {
  const m = /\bfunction\s+bloqueaViernes\s*\(/.exec(texto)
  if (!m) return null
  const finParams = cierre(texto, m.index + m[0].length - 1, '(', ')')
  if (finParams < 0) return null
  const inicio = texto.indexOf('{', finParams)
  if (inicio < 0) return null
  const fin = cierre(texto, inicio, '{', '}')
  return fin < 0 ? null : texto.slice(inicio + 1, fin)
}

/** Clases que compara `bloqueaViernes` con `clase === '<x>'` (o `'<x>' === clase`), en orden y sin repetir. */
export function clasesViernes(textoVetos) {
  const cuerpo = cuerpoBloqueaViernes(String(textoVetos ?? ''))
  if (cuerpo === null) return []
  const out = []
  const re = /\bclase\s*===\s*(['"])(\w+)\1|(['"])(\w+)\3\s*===\s*clase\b/g
  for (const m of cuerpo.matchAll(re)) {
    const c = m[2] ?? m[4]
    if (!out.includes(c)) out.push(c)
  }
  return out
}

/** Texto de la viñeta «Fin de semana (RN-12, RN-37)»: su línea y las de continuación; `null` si no está. */
function vineta(textoPrereg) {
  const lineas = textoPrereg.split(/\r?\n/)
  const i = lineas.findIndex((l) => l.startsWith(ROTULO))
  if (i < 0) return null
  const out = [lineas[i]]
  for (let j = i + 1; j < lineas.length; j++) {
    if (lineas[j].trim() === '' || lineas[j].startsWith('- **')) break
    out.push(lineas[j])
  }
  return out.join('\n')
}

/** ¿Aparece `palabra` como palabra entera (sin letras, dígitos ni «_» pegados), sin distinguir mayúsculas? */
function nombra(texto, palabra) {
  return new RegExp(`(?<![\\p{L}\\p{N}_])${palabra}(?![\\p{L}\\p{N}_])`, 'iu').test(texto)
}

function leer(raiz, ruta) {
  const abs = join(raiz, ruta)
  if (!existsSync(abs)) return { aviso: `${PREFIJO}no se encontró ${ruta}; no se puede comparar el freno del viernes del motor con el pre-registro.` }
  try {
    return { texto: readFileSync(abs, 'utf8').normalize('NFC') }
  } catch (e) {
    return { aviso: `${PREFIJO}no se pudo leer ${ruta} (${e.code ?? e.message}); no se puede comparar el freno del viernes del motor con el pre-registro.` }
  }
}

/** Clases frenadas y avisos; nunca lanza. */
function analizar(raiz) {
  const vetos = leer(raiz, VETOS)
  const prereg = leer(raiz, PREREG)
  const faltan = [vetos.aviso, prereg.aviso].filter(Boolean)
  if (faltan.length) return { clases: [], avisos: faltan }

  const clases = clasesViernes(vetos.texto)
  if (!clases.length)
    return { clases, avisos: [`${PREFIJO}no se encontraron clases en bloqueaViernes de ${VETOS} (¿cambió de forma?); el chequeo no puede comparar con el pre-registro y hay que ajustarlo.`] }

  const texto = vineta(prereg.texto)
  if (texto === null)
    return { clases, avisos: [`${PREFIJO}${PREREG} no tiene una línea que empiece con «${ROTULO}»: no se encuentra la viñeta «${NOMBRE_VINETA}» para compararla con bloqueaViernes de ${VETOS}.`] }

  const avisos = []
  for (const c of clases) {
    const palabra = PALABRAS[c]
    if (!palabra)
      avisos.push(`${PREFIJO}el motor frena el viernes la clase «${c}» (bloqueaViernes, ${VETOS}) y el chequeo no sabe con qué palabra buscarla en la viñeta «${NOMBRE_VINETA}» de ${PREREG}.`)
    else if (!nombra(texto, palabra))
      avisos.push(`${PREFIJO}el motor frena el viernes la clase «${c}» (bloqueaViernes, ${VETOS}), pero la viñeta «${NOMBRE_VINETA}» de ${PREREG} no nombra «${palabra}» (cambiar el pre-registro cambia su canonical_hash, RN-25).`)
  }
  return { clases, avisos }
}

/** Lista de avisos (cada uno empieza con «AVISO · prereg-viernes: »); vacía si el motor y el pre-registro calzan. */
export function revisar({ raiz = RAIZ } = {}) {
  return analizar(raiz).avisos
}

if (process.argv[1] && /prereg-viernes\.mjs$/.test(process.argv[1])) {
  try {
    const args = process.argv.slice(2)
    const k = args.indexOf('--raiz')
    const raiz = k >= 0 && args[k + 1] ? resolve(args[k + 1]) : RAIZ
    const { clases, avisos } = analizar(raiz)
    for (const a of avisos) console.log(a)
    if (!avisos.length) console.log(`prereg-viernes: ok · ${clases.length} clases (${clases.join(', ')})`)
  } catch (e) {
    console.log(`${PREFIJO}el chequeo no pudo terminar (${e.message}).`)
  }
  process.exit(0)
}
