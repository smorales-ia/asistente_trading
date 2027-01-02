#!/usr/bin/env node
// Empaqueta el producto sin la fábrica (Spec §12.6 regla 4 · RNF-11 · DE-09): genera
// `dist/asistente-trading-<versión>.zip` con solo el producto e incluye `docs/INSTALL.md`.
//
//   node scripts/producto/empaquetar.mjs [--lista] [--salida <carpeta>] [--raiz <carpeta>]
//
// `--lista` no escribe nada: imprime qué entraría y qué queda fuera, para revisar antes de generar.
//
// Qué queda fuera (la lista de exclusión de la Spec §12.6 regla 4, literal): el manifiesto de la fábrica
// (`.fabrica/manifiesto.json`: sus `archivos` y sus `parciales`) más `.fabrica/`, `docs/brain/` y
// `factory.config.json`. Lo que el manifiesto declara en `deriva` es del producto aunque viva en una carpeta de la
// fábrica (ahí lo dice el propio manifiesto) y no está entre sus `archivos`, así que viaja.
//
// Solo viajan archivos **versionados** (`git ls-files --cached`): nunca lo ignorado (`.env*`, `node_modules/`,
// `dist/`, `packages/backtest/data/`), así ningún secreto ni dato descargado entra al paquete.
//
// Sin dependencias: el zip se escribe aquí mismo (deflate de `node:zlib`), porque el producto no agrega paquetes y
// en Windows no hay `zip`. Las entradas van ordenadas y con fecha fija: el mismo código da el mismo archivo.
import { deflateRawSync } from 'node:zlib'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Fuera del paquete además del manifiesto (Spec §12.6 regla 4). Carpetas con `/` al final; archivos exactos. */
export const FUERA = Object.freeze(['.fabrica/', 'docs/brain/', 'factory.config.json'])

/** Lo que el paquete tiene que traer sí o sí; si falta, no se genera nada (Spec §12.6 reglas 4 y 5). */
export const OBLIGATORIOS = Object.freeze(['docs/INSTALL.md', 'package.json', 'supabase/config.toml'])

/** Nombre del producto en el zip (Spec §12.6 regla 4: `asistente-trading-<versión>.zip`). */
export const NOMBRE = 'asistente-trading'

/** Versión del producto: la de `package.json` (una sola fuente). */
export function version(raiz = RAIZ) {
  const v = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8')).version
  if (typeof v !== 'string' || !v) throw new Error('package.json sin «version»')
  return v
}

/** Rutas de la fábrica según su manifiesto (`archivos` + `parciales`). Sin manifiesto, el conjunto vacío. */
export function rutasDeLaFabrica(raiz = RAIZ) {
  const ruta = join(raiz, '.fabrica', 'manifiesto.json')
  if (!existsSync(ruta)) return new Set()
  const m = JSON.parse(readFileSync(ruta, 'utf8'))
  return new Set([...Object.keys(m.archivos ?? {}), ...Object.keys(m.parciales ?? {})])
}

/** ¿Esta ruta queda fuera del paquete? */
export function esDeLaFabrica(ruta, deLaFabrica) {
  if (deLaFabrica.has(ruta)) return true
  return FUERA.some((x) => (x.endsWith('/') ? ruta.startsWith(x) : ruta === x))
}

/** Archivos versionados del repo, con barras normales. */
export function versionados(raiz = RAIZ) {
  const r = spawnSync('git', ['-C', raiz, 'ls-files', '-z', '--cached'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (r.status !== 0) throw new Error(`git ls-files falló: ${r.stderr}`)
  return r.stdout.split('\0').filter(Boolean).map((x) => x.replace(/\\/g, '/')).sort()
}

/** `{ dentro, fuera }`: qué viaja y qué no. */
export function reparto(raiz = RAIZ) {
  const deLaFabrica = rutasDeLaFabrica(raiz)
  const dentro = []
  const fuera = []
  for (const ruta of versionados(raiz)) (esDeLaFabrica(ruta, deLaFabrica) ? fuera : dentro).push(ruta)
  return { dentro, fuera }
}

// El zip, a mano (sin dependencias).

const TABLA_CRC = (() => {
  const t = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[i] = c >>> 0
  }
  return t
})()

export function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = TABLA_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

// Fecha fija en formato MS-DOS (1-ene-2027, 00:00) para que el paquete sea reproducible.
const HORA_DOS = 0
const FECHA_DOS = ((2027 - 1980) << 9) | (1 << 5) | 1

/**
 * Arma el zip con `entradas` (`[{ nombre, datos }]`, ya ordenadas). Deflate por entrada, sin ZIP64: el producto tiene
 * ~mil archivos y ninguno cerca de 4 GB; si alguna vez pasa, esto falla en vez de escribir un zip inválido.
 */
export function zip(entradas) {
  if (entradas.length > 0xffff) throw new Error(`demasiados archivos para un zip sin ZIP64: ${entradas.length}`)
  const locales = []
  const central = []
  let offset = 0
  for (const { nombre, datos } of entradas) {
    const nombreBuf = Buffer.from(nombre, 'utf8')
    if (datos.length > 0xffffffff) throw new Error(`${nombre}: demasiado grande para un zip sin ZIP64`)
    const comprimido = deflateRawSync(datos, { level: 9 })
    const crc = crc32(datos)

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)           // versión necesaria
    local.writeUInt16LE(0x0800, 6)       // bandera: nombres en UTF-8
    local.writeUInt16LE(8, 8)            // método: deflate
    local.writeUInt16LE(HORA_DOS, 10)
    local.writeUInt16LE(FECHA_DOS, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(comprimido.length, 18)
    local.writeUInt32LE(datos.length, 22)
    local.writeUInt16LE(nombreBuf.length, 26)
    local.writeUInt16LE(0, 28)           // sin campo extra
    locales.push(local, nombreBuf, comprimido)

    const cabecera = Buffer.alloc(46)
    cabecera.writeUInt32LE(0x02014b50, 0)
    cabecera.writeUInt16LE(20, 4)        // versión con que se creó
    cabecera.writeUInt16LE(20, 6)
    cabecera.writeUInt16LE(0x0800, 8)
    cabecera.writeUInt16LE(8, 10)
    cabecera.writeUInt16LE(HORA_DOS, 12)
    cabecera.writeUInt16LE(FECHA_DOS, 14)
    cabecera.writeUInt32LE(crc, 16)
    cabecera.writeUInt32LE(comprimido.length, 20)
    cabecera.writeUInt32LE(datos.length, 24)
    cabecera.writeUInt16LE(nombreBuf.length, 28)
    cabecera.writeUInt16LE(0, 30)        // extra
    cabecera.writeUInt16LE(0, 32)        // comentario
    cabecera.writeUInt16LE(0, 34)        // disco
    cabecera.writeUInt16LE(0, 36)        // atributos internos
    cabecera.writeUInt32LE((0o100644 << 16) >>> 0, 38) // permisos de archivo normal (sin signo: no cabe en int32)
    cabecera.writeUInt32LE(offset, 42)
    central.push(cabecera, nombreBuf)

    offset += local.length + nombreBuf.length + comprimido.length
  }
  const cd = Buffer.concat(central)
  const fin = Buffer.alloc(22)
  fin.writeUInt32LE(0x06054b50, 0)
  fin.writeUInt16LE(0, 4)
  fin.writeUInt16LE(0, 6)
  fin.writeUInt16LE(entradas.length, 8)
  fin.writeUInt16LE(entradas.length, 10)
  fin.writeUInt32LE(cd.length, 12)
  fin.writeUInt32LE(offset, 16)
  fin.writeUInt16LE(0, 20)
  return Buffer.concat([...locales, cd, fin])
}

// Generar el paquete.

/**
 * Escribe `<salida>/asistente-trading-<versión>.zip` y devuelve `{ archivo, prefijo, dentro, fuera, bytes }`.
 * Dentro del zip todo cuelga de `asistente-trading-<versión>/`, para que al descomprimir no se desparrame.
 */
export function empaquetar({ raiz = RAIZ, salida = join(RAIZ, 'dist') } = {}) {
  const v = version(raiz)
  const { dentro, fuera } = reparto(raiz)
  const faltan = OBLIGATORIOS.filter((x) => !dentro.includes(x))
  if (faltan.length) throw new Error(`el paquete no puede salir sin: ${faltan.join(', ')} (Spec §12.6 regla 4)`)

  const prefijo = `${NOMBRE}-${v}`
  const entradas = dentro.map((ruta) => ({ nombre: `${prefijo}/${ruta}`, datos: readFileSync(join(raiz, ruta)) }))
  const buf = zip(entradas)

  mkdirSync(salida, { recursive: true })
  const archivo = join(salida, `${prefijo}.zip`)
  writeFileSync(archivo, buf)
  return { archivo, prefijo, dentro, fuera, bytes: statSync(archivo).size }
}

if (process.argv[1] && /empaquetar\.mjs$/.test(process.argv[1])) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined }
  const raiz = arg('--raiz') ?? RAIZ
  try {
    if (process.argv.includes('--lista')) {
      const { dentro, fuera } = reparto(raiz)
      console.log(`empaquetar · ${NOMBRE}-${version(raiz)} · ${dentro.length} archivos del producto · ${fuera.length} fuera (fábrica)`)
      for (const x of dentro) console.log(`  va    · ${x}`)
      for (const x of fuera) console.log(`  fuera · ${x}`)
    } else {
      const r = empaquetar({ raiz, salida: arg('--salida') ?? join(raiz, 'dist') })
      console.log(`empaquetar · ${r.archivo}`)
      console.log(`  ${r.dentro.length} archivos del producto · ${r.fuera.length} fuera (fábrica) · ${(r.bytes / 1024).toFixed(0)} KB`)
      console.log('  incluye docs/INSTALL.md, que explica la instalación sin la fábrica (Spec §12.6 regla 5)')
    }
  } catch (e) {
    console.error(`empaquetar: ${e.message}`)
    process.exit(1)
  }
}
