// `pnpm backtest verificar-datos` (RF-03 · RNF-08): recalcula el sha256 de cada archivo de `data/manifest.json` y
// falla si alguno no calza o falta. Sin manifiesto no hay verificación: también falla (RF-03 S6).
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { leerManifiesto, RUTA_MANIFIESTO, sha256Archivo } from './manifiesto.ts'
import type { Resultado } from '../prereg.ts'

export async function verificarDatos(opciones: { raiz: string }): Promise<Resultado> {
  let entradas
  try {
    entradas = leerManifiesto(opciones.raiz)
  } catch (e) {
    return { codigo: 1, stdout: '', stderr: `verificar-datos: no se pudo leer ${RUTA_MANIFIESTO} (${(e as Error).message})\n` }
  }
  if (entradas === null)
    return { codigo: 1, stdout: '', stderr: `verificar-datos: no hay ${RUTA_MANIFIESTO}; primero corre «pnpm backtest descargar <fuente>»\n` }

  const errores: string[] = []
  for (const e of entradas) {
    const ruta = join(opciones.raiz, e.path)
    if (!existsSync(ruta)) errores.push(`falta ${e.path}`)
    else if (sha256Archivo(ruta) !== e.sha256) errores.push(`el sha256 de ${e.path} no calza con el manifiesto`)
  }
  if (errores.length > 0)
    return {
      codigo: 1,
      stdout: '',
      stderr: errores.map((x) => `verificar-datos: ${x}\n`).join('') + `verificar-datos: ${errores.length} de ${entradas.length} archivos con problemas\n`,
    }
  return { codigo: 0, stdout: `verificar-datos: ${entradas.length} archivos calzan con ${RUTA_MANIFIESTO}\n`, stderr: '' }
}
