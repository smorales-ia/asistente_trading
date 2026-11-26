// Carpetas temporales para las pruebas (*.check.mjs) que se borran solas cuando termina el proceso, pase o
// falle la prueba. Node puro, sin dependencias.
//
//   import { tmpLimpio } from './tmp-limpio.mjs'
//   const raiz = tmpLimpio('fabrica-estado-')   // en vez de mkdtempSync(join(tmpdir(), 'fabrica-estado-'))
//
// Por qué: `pnpm test:hooks` corre cientos de veces al día y cada mkdtemp sin borrar se quedaba en %TEMP%.
// En 6 días se juntaron 12 276 carpetas (unos 200 000 archivos) y Windows pasó de 3 s a 224 s para cargar
// el perfil al iniciar sesión (4-nov-2026). `node --test` corre cada archivo en su propio proceso: al salir
// ese proceso se borra todo lo que creó.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const creadas = new Set()
let enganchado = false

function borrarTodas() {
  for (const dir of creadas) {
    // Un error al borrar no debe tapar el resultado de las pruebas.
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 3 }) } catch { /* se intenta con la siguiente */ }
  }
  creadas.clear()
}

/** Crea una carpeta temporal `<tmp>/<prefijo>XXXXXX` que se borra al terminar el proceso. */
export function tmpLimpio(prefijo) {
  if (!enganchado) { process.on('exit', borrarTodas); enganchado = true }
  const dir = mkdtempSync(join(tmpdir(), prefijo))
  creadas.add(dir)
  return dir
}
