// `node packages/backtest/src/datos/semilla.ts <fuente...> [--subir]` (issue #69 · RF-18 · Spec §7.1): algunas fuentes
// no se alcanzan desde los servidores de GitHub, así que sus datos se bajan una vez desde el PC de Sergio y se dejan en
// el bucket `datos-mercado` como «semilla»; la corrida (`corrida/datos-mercado.ts`) la baja antes de `descargar`.
// Por qué sigue viva esta puerta: **FRED**. El 429 de Yahoo que la estrenó ya no existe (lo arregló el User-Agent del
// PR #76: la última corrida bajó 786 archivos de Yahoo en Actions sin problema). Lo que no se alcanza es
// `fred.stlouisfed.org`: dos corridas separadas por cinco horas murieron en el mismo punto y con el mismo error —
// `GET https://fred.stlouisfed.org/graph/fredgraph.csv?id=DTWEXBGS: error de red (fetch failed) tras 4 intentos`
// (corridas 49880377423 y 49940654825; desde el PC el mismo pedido responde HTTP 200). No es un código HTTP ni un
// problema del descargador: es la red del runner hacia FRED, así que no se arregla con más reintentos.
//   - Acepta una o más fuentes de `FUENTES`, en cualquier orden y sin repetir, y la palabra `todas` (sola) por las cinco.
//     Un nombre que no está en `FUENTES`, una repetición, `todas` mezclada con otra o una bandera que no es `--subir`
//     salen con código 2 y el texto de uso, sin pedir ni escribir nada.
//   - Baja cada fuente pedida con el mismo `descargar(<fuente>, …)` de RF-03 (mismas rutas, CSV, sha256 y `data/manifest.json`).
//   - Escribe `data/semilla.json`: las entradas del manifiesto local bajo `data/raw/<fuente>/` de **todas** las fuentes
//     pedidas, en el mismo formato de siempre (`textoManifiesto`, ordenado por `path`).
//   - **Supuesto si una fuente falla** (el caso de `dukascopy` desde el PC, que no tiene `node_modules` ni el paquete
//     `dukascopy-node`): no se pierde el trabajo de las que sí bajaron. Se intentan todas las pedidas, se escribe (y con
//     `--subir` se sube) la semilla con lo que haya, y el comando sale con código 1 nombrando la o las fuentes que
//     fallaron. Así una semilla de cuatro fuentes queda en el bucket y la corrida baja la quinta por su cuenta. Solo si
//     fallaron **todas** las pedidas no se escribe ni se sube nada: no hay semilla que dejar.
//   - Con `--subir`: sube cada archivo de la semilla y al final `data/semilla.json` al bucket (x-upsert), con
//     `SUPABASE_URL` y `SUPABASE_SECRET_KEY` del entorno (Doppler, config `dev`). Nunca imprime la clave ni el cuerpo
//     de Storage (RNF-06); sin alguna variable, sale en 1 antes de pedir o escribir nada.
// Corre con Node 22 solo, sin `node_modules`: importa `node:*` y módulos `.ts` del paquete sin dependencias externas.
// Importarlo no corre nada: solo al correrse como programa. Los tests inyectan `fetch`, `sleep` y `ahora` (DE-12, RT-08).
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUCKET_DATOS, FUENTES, RUTA_SEMILLA, subirArchivo } from '../corrida/datos-mercado.ts'
import { crearCliente, ErrorCorrida } from '../corrida/supabase.ts'
import type { Resultado } from '../prereg.ts'
import { descargar } from './descargar.ts'
import type { Dormir } from './http.ts'
import { leerManifiesto, textoManifiesto } from './manifiesto.ts'

/** Atajo por las cinco fuentes de `FUENTES`, en su orden. */
const TODAS = 'todas'
const USO =
  `semilla: uso: node packages/backtest/src/datos/semilla.ts <fuente...> [--subir]\n` +
  `semilla: fuentes: ${FUENTES.join(' ')} | ${TODAS} (las cinco)\n`

/** Prefijo del manifiesto de una fuente (`data/raw/fred/`). */
const prefijo = (fuente: string): string => `data/raw/${fuente}/`

export interface OpcionesSemilla {
  /** Argumentos tras el nombre del comando: `['fred']`, `['todas', '--subir']`, `['fred', 'binance']`. */
  argv: readonly string[]
  /** Carpeta del paquete backtest (donde viven `data/`). */
  raiz: string
  env: Readonly<Record<string, string | undefined>>
  fetch: typeof fetch
  sleep: Dormir
  ahora: () => Date
}

const error = (stdout: string, mensaje: string): Resultado => ({ codigo: 1, stdout, stderr: `semilla: ${mensaje}\n` })

/** Fuentes pedidas en el orden del argumento, o `null` si los argumentos no sirven. */
export function fuentesPedidas(argv: readonly string[]): { fuentes: string[]; subir: boolean } | null {
  const nombres: string[] = []
  let subir = false
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      if (arg !== '--subir' || subir) return null
      subir = true
      continue
    }
    if (nombres.includes(arg)) return null
    nombres.push(arg)
  }
  if (nombres.length === 0) return null
  if (nombres.includes(TODAS)) return nombres.length === 1 ? { fuentes: [...FUENTES], subir } : null
  if (nombres.some((n) => !(FUENTES as readonly string[]).includes(n))) return null
  return { fuentes: nombres, subir }
}

export async function ejecutarSemilla(o: OpcionesSemilla): Promise<Resultado> {
  const pedido = fuentesPedidas(o.argv)
  if (pedido === null) return { codigo: 2, stdout: '', stderr: USO }
  const { fuentes, subir } = pedido

  const cliente = subir ? crearCliente(o.env, o.fetch) : null
  if (typeof cliente === 'string') return error('', cliente)

  let out = ''
  const fallaron: { fuente: string; causa: string }[] = []
  for (const fuente of fuentes) {
    try {
      await descargar(fuente, { raiz: o.raiz, fetch: o.fetch, sleep: o.sleep, ahora: o.ahora })
      out += `semilla: ${fuente} bajada\n`
    } catch (e) {
      const causa = (e as Error).message
      fallaron.push({ fuente, causa })
      out += `semilla: ${fuente} NO se pudo bajar (${causa})\n`
    }
  }
  const causas = fallaron.map((f) => `${f.fuente}: ${f.causa}`).join(' | ')
  const nombresQueFallaron = fallaron.map((f) => f.fuente)
  const bajaron = fuentes.filter((f) => !nombresQueFallaron.includes(f))
  if (bajaron.length === 0) return error(out, `no se pudo bajar ninguna fuente pedida (${causas}); no se escribió ${RUTA_SEMILLA}`)

  const prefijos = fuentes.map(prefijo)
  const entradas = (leerManifiesto(o.raiz) ?? []).filter((e) => prefijos.some((p) => e.path.startsWith(p)))
  const ruta = join(o.raiz, RUTA_SEMILLA)
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, textoManifiesto(entradas))
  out += `semilla: ${entradas.length} archivo(s) de ${bajaron.join(', ')} en ${RUTA_SEMILLA}\n`

  if (cliente !== null) {
    try {
      for (const e of entradas) await subirArchivo(cliente, o.sleep, o.raiz, e.path, 'text/csv')
      await subirArchivo(cliente, o.sleep, o.raiz, RUTA_SEMILLA, 'application/json')
    } catch (e) {
      if (e instanceof ErrorCorrida) return error(out, `${e.message}; ${RUTA_SEMILLA} no quedó en el bucket ${BUCKET_DATOS}`)
      throw e
    }
    out += `semilla: ${entradas.length} archivo(s) y ${RUTA_SEMILLA} subidos al bucket ${BUCKET_DATOS}\n`
  }

  if (fallaron.length > 0)
    return error(
      out,
      `${RUTA_SEMILLA} quedó con ${bajaron.join(', ')}; falló ${nombresQueFallaron.join(', ')} (${causas}): esa(s) fuente(s) hay que sembrarla(s) aparte`,
    )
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
