// Huellas de lo que decide el resultado de un bloque (RF-18 · RN-25 · RO-01 · ADR-005). Son las que hacen que un
// bloque guardado se pueda reusar: si cambia cualquiera, el bloque se corre de nuevo.
//   - `huellaCodigo`: el código que decide números — `packages/radar-core/src/**` (motor, indicadores, riesgo,
//     estadística) y `packages/backtest/src/**` (matriz, velas, informe) — sin sus tests ni sus fixtures. Un arreglo en
//     el motor entre dos corridas invalida los bloques anteriores: un informe no puede mezclar dos implementaciones.
//   - `huellaDatos`: `data/manifest.json`, que ya identifica cada archivo descargado por su sha256. Si el manifiesto
//     cambió, las velas pueden ser otras y los bloques anteriores no valen.
// El pre-registro va aparte (`hashPrereg`, parámetros y criterios). Las tres juntas son la identidad del trabajo.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { RUTA_MANIFIESTO, sha256, sha256Archivo } from '../datos/manifiesto.ts'

/** Carpetas de código que deciden resultados, relativas a la raíz del paquete backtest. */
export const CARPETAS_CODIGO = [join('src'), join('..', 'radar-core', 'src')] as const
const SIN_HUELLA = ['.test.ts', '.check.mjs']
const CARPETAS_FUERA = new Set(['__fixtures__', 'fixtures', 'node_modules'])

/** Archivos de una carpeta, recursivo, en orden, sin tests ni fixtures. */
export function archivosDeCodigo(carpeta: string): string[] {
  if (!existsSync(carpeta) || !statSync(carpeta).isDirectory()) return []
  const salida: string[] = []
  for (const d of readdirSync(carpeta, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const ruta = join(carpeta, d.name)
    if (d.isDirectory()) {
      if (!CARPETAS_FUERA.has(d.name)) salida.push(...archivosDeCodigo(ruta))
    } else if (d.isFile() && !SIN_HUELLA.some((s) => d.name.endsWith(s))) {
      salida.push(ruta)
    }
  }
  return salida
}

/**
 * Huella del código que decide resultados: sha256 de la lista de `<ruta relativa>\0<sha256 del archivo>`, en orden.
 * Una carpeta que no está (p. ej. `radar-core` fuera del monorepo) no rompe la huella: suma su nombre y nada más, así
 * la huella sigue siendo estable y comparable entre dos corridas del mismo árbol.
 */
export function huellaCodigo(raiz: string): string {
  const partes: string[] = []
  for (const carpeta of CARPETAS_CODIGO) {
    const base = join(raiz, carpeta)
    const archivos = archivosDeCodigo(base)
    if (archivos.length === 0) {
      partes.push(`${carpeta}\u0000sin-carpeta`)
      continue
    }
    for (const archivo of archivos) {
      partes.push(`${carpeta}${sep}${relative(base, archivo)}\u0000${sha256Archivo(archivo)}`)
    }
  }
  return sha256(partes.join('\n'))
}

/** Huella de los datos descargados: el manifiesto entero. Sin manifiesto, cadena vacía (todavía no hay datos). */
export function huellaDatos(raiz: string): string {
  const ruta = join(raiz, RUTA_MANIFIESTO)
  return existsSync(ruta) ? sha256(readFileSync(ruta)) : ''
}
