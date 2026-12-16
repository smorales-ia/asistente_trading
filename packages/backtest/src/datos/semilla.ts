// `node packages/backtest/src/datos/semilla.ts yahoo [--subir]` (issue #69 · RF-18 · Spec §7.1): Yahoo responde 429 a
// los servidores de GitHub, así que los datos de Yahoo se bajan una vez desde el PC y se dejan en el bucket
// `datos-mercado` como «semilla»; la corrida (`corrida/datos-mercado.ts`) la baja antes de `descargar`.
//   - Baja Yahoo con el mismo `descargar('yahoo', …)` de RF-03 (mismas rutas, CSV, sha256 y `data/manifest.json`).
//   - Escribe `data/semilla.json`: las entradas del manifiesto local bajo `data/raw/yahoo/`, en el mismo formato.
//   - Con `--subir`: sube cada archivo de la semilla y al final `data/semilla.json` al bucket (x-upsert), con
//     `SUPABASE_URL` y `SUPABASE_SECRET_KEY` del entorno (Doppler, config `dev`). Nunca imprime la clave ni el cuerpo
//     de Storage (RNF-06); sin alguna variable, sale en 1 antes de pedir o escribir nada.
// Corre con Node 22 solo, sin `node_modules`: importa `node:*` y módulos `.ts` del paquete sin dependencias externas.
// Importarlo no corre nada: solo al correrse como programa. Los tests inyectan `fetch`, `sleep` y `ahora` (DE-12, RT-08).
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUCKET_DATOS, RUTA_SEMILLA, subirArchivo } from '../corrida/datos-mercado.ts'
import { crearCliente, ErrorCorrida } from '../corrida/supabase.ts'
import type { Resultado } from '../prereg.ts'
import { descargar } from './descargar.ts'
import type { Dormir } from './http.ts'
import { leerManifiesto, textoManifiesto } from './manifiesto.ts'

const FUENTE = 'yahoo'
const PREFIJO_YAHOO = `data/raw/${FUENTE}/`
const USO = `semilla: uso: node packages/backtest/src/datos/semilla.ts ${FUENTE} [--subir]\n`

export interface OpcionesSemilla {
  /** Argumentos tras el nombre del comando: `['yahoo']` o `['yahoo', '--subir']`. */
  argv: readonly string[]
  /** Carpeta del paquete backtest (donde viven `data/`). */
  raiz: string
  env: Readonly<Record<string, string | undefined>>
  fetch: typeof fetch
  sleep: Dormir
  ahora: () => Date
}

const error = (stdout: string, mensaje: string): Resultado => ({ codigo: 1, stdout, stderr: `semilla: ${mensaje}\n` })

export async function ejecutarSemilla(o: OpcionesSemilla): Promise<Resultado> {
  const [fuente, ...resto] = o.argv
  const subir = resto.length === 1 && resto[0] === '--subir'
  if (fuente !== FUENTE || (resto.length > 0 && !subir)) return { codigo: 2, stdout: '', stderr: USO }

  const cliente = subir ? crearCliente(o.env, o.fetch) : null
  if (typeof cliente === 'string') return error('', cliente)

  let out = ''
  try {
    await descargar(FUENTE, { raiz: o.raiz, fetch: o.fetch, sleep: o.sleep, ahora: o.ahora })
  } catch (e) {
    return error(out, `no se pudo bajar ${FUENTE} (${(e as Error).message}); no se escribió ${RUTA_SEMILLA}`)
  }
  const entradas = (leerManifiesto(o.raiz) ?? []).filter((e) => e.path.startsWith(PREFIJO_YAHOO))
  const ruta = join(o.raiz, RUTA_SEMILLA)
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, textoManifiesto(entradas))
  out += `semilla: ${entradas.length} archivo(s) de ${FUENTE} en ${RUTA_SEMILLA}\n`
  if (cliente === null) return { codigo: 0, stdout: out, stderr: '' }

  try {
    for (const e of entradas) await subirArchivo(cliente, o.raiz, e.path, 'text/csv')
    await subirArchivo(cliente, o.raiz, RUTA_SEMILLA, 'application/json')
  } catch (e) {
    if (e instanceof ErrorCorrida) return error(out, `${e.message}; ${RUTA_SEMILLA} no quedó en el bucket ${BUCKET_DATOS}`)
    throw e
  }
  out += `semilla: ${entradas.length} archivo(s) y ${RUTA_SEMILLA} subidos al bucket ${BUCKET_DATOS}\n`
  return { codigo: 0, stdout: out, stderr: '' }
}

/** ¿Este archivo es el programa que corrió Node (y no un módulo importado)? */
function esPrograma(): boolean {
  const principal = process.argv[1]
  if (!principal) return false
  try {
    return realpathSync(resolve(principal)) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}

if (esPrograma()) {
  const r = await ejecutarSemilla({
    argv: process.argv.slice(2),
    raiz: join(dirname(fileURLToPath(import.meta.url)), '..', '..'),
    env: process.env,
    fetch: globalThis.fetch,
    sleep: (ms) => new Promise((listo) => setTimeout(listo, ms)),
    ahora: () => new Date(),
  })
  if (r.stdout) process.stdout.write(r.stdout)
  if (r.stderr) process.stderr.write(r.stderr)
  process.exitCode = r.codigo
}
