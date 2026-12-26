// Entrada de `pnpm backtest <orden>` (Spec §2.2 · `scripts/producto/gate-paso.mjs`). Órdenes: `prereg` (RF-02),
// `descargar <fuente>` y `verificar-datos` (RF-03), `velas` (RF-04), `correr --bloque <bloque>` (RF-10),
// `eventos [--evento fomc|cpi|nfp]` (RF-04 S4: solo el respaldo de `events/*.csv`, sin construir velas),
// `subir <run_id>` (RF-12), `informe [--solo-archivo]` (RF-13), `fixtures` (RF-14), `decidir` (RF-16) y
// `corrida <firmar|automatica|manual|fixtures>` (RF-18 y RF-14, la que corren `backtest-corrida.yml` y
// `backtest-fixtures.yml` y llama a las demás) y `evaluar-redactor <run_id>…` (RF-27: el set del redactor por la Batch API
// de Claude). `descargar`,
// `velas` y `eventos` salen a la red y `subir`, `informe`, `fixtures`, `decidir` y `corrida` hablan con Supabase, y
// `evaluar-redactor` con Claude: solo en Actions o en el PC, nunca en la nube de la fábrica (DE-12, RT-12, RT-08).
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CARPETA_CONFIG } from './config.ts'
import { ejecutarCorrida } from './corrida/orquestar.ts'
import { descargar, type OpcionesDescarga } from './datos/descargar.ts'
import { leerManifiesto } from './datos/manifiesto.ts'
import { verificarDatos } from './datos/verificar-datos.ts'
import { ejecutarDecidir } from './decision/aplicar.ts'
import { actualizarEventos, ejecutarEventos } from './eventos/eventos.ts'
import { ejecutarFixtures } from './equivalencia/fixtures.ts'
import { ejecutarInforme } from './informe/informe.ts'
import { ejecutarCorrer } from './matriz/correr.ts'
import { ejecutarPrereg, type Resultado } from './prereg.ts'
import { ejecutarEvaluarRedactor } from './redactor/evaluar.ts'
import { ejecutarSubir } from './subir.ts'
import { ejecutarVelas } from './velas/construir.ts'

const ORDENES = [
  'prereg', 'descargar', 'verificar-datos', 'velas', 'eventos', 'correr', 'subir', 'informe', 'fixtures', 'decidir', 'corrida',
  'evaluar-redactor',
] as const

/** Carpeta del paquete backtest (donde viven `data/` y `events/`). */
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')

const dormir = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/** `descargar <fuente> [--desde AAAA-MM] [--hasta AAAA-MM] [--simbolo X] [--timeframe tf]`. */
async function ordenDescargar(args: readonly string[]): Promise<Resultado> {
  const [fuente, ...resto] = args
  const banderas: Partial<Pick<OpcionesDescarga, 'desde' | 'hasta' | 'simbolo' | 'timeframe'>> = {}
  for (let i = 0; i < resto.length; i += 2) {
    const clave = resto[i]?.replace(/^--/, '')
    const valor = resto[i + 1]
    if ((clave !== 'desde' && clave !== 'hasta' && clave !== 'simbolo' && clave !== 'timeframe') || valor === undefined)
      return { codigo: 2, stdout: '', stderr: `descargar: opción desconocida «${resto[i] ?? ''}»; válidas: --desde, --hasta, --simbolo, --timeframe\n` }
    banderas[clave] = valor
  }
  try {
    await descargar(fuente ?? '', { raiz: RAIZ, ...banderas, fetch: globalThis.fetch, sleep: dormir, ahora: () => new Date() })
    // Cuántos archivos de la fuente quedaron en el manifiesto. El mensaje de antes decía «al día» pase lo que pase, así
    // que un log de la corrida no dejaba distinguir «bajó todo» de «no había nada que bajar»: con el 429 de Yahoo
    // (PR #76) eso costó una hora de diagnóstico sobre una pista falsa.
    const cuantos = (leerManifiesto(RAIZ) ?? []).filter((e) => e.path.startsWith(`data/raw/${fuente}/`)).length
    return { codigo: 0, stdout: `descargar: ${fuente} listo · ${cuantos} archivo(s) en data/manifest.json\n`, stderr: '' }
  } catch (e) {
    return { codigo: 1, stdout: '', stderr: `${(e as Error).message}\n` }
  }
}

async function ejecutar(orden: string | undefined, resto: readonly string[]): Promise<Resultado | null> {
  switch (orden) {
    case 'prereg':
      return ejecutarPrereg({ argv: resto, env: process.env, fetch: globalThis.fetch })
    case 'descargar':
      return ordenDescargar(resto)
    case 'verificar-datos':
      return verificarDatos({ raiz: RAIZ })
    case 'velas':
      return ejecutarVelas({ raiz: RAIZ, actualizarEventos, fetch: globalThis.fetch, sleep: dormir, ahora: () => new Date() })
    case 'eventos':
      return ejecutarEventos({ argv: resto, raiz: RAIZ, fetch: globalThis.fetch, sleep: dormir, ahora: () => new Date() })
    case 'correr':
      return ejecutarCorrer({ argv: resto, raiz: RAIZ, env: process.env, fetch: globalThis.fetch })
    case 'subir':
      return ejecutarSubir({ argv: resto, results: join(RAIZ, 'results'), config: CARPETA_CONFIG, env: process.env, fetch: globalThis.fetch })
    case 'informe':
      return ejecutarInforme({ argv: resto, raiz: RAIZ, env: process.env, fetch: globalThis.fetch })
    case 'fixtures':
      return ejecutarFixtures({ raizBacktest: RAIZ, raizRadarCore: join(RAIZ, '..', 'radar-core'), env: process.env, fetch: globalThis.fetch })
    case 'decidir':
      return ejecutarDecidir({ results: join(RAIZ, 'results'), config: CARPETA_CONFIG, env: process.env, fetch: globalThis.fetch })
    case 'corrida':
      // `registrar` imprime cada tramo del log apenas pasa: el paso de `backtest-corrida.yml` que corre esta orden es
      // uno solo y dura horas, así que el log no puede esperar al final (un timeout del job se lo llevaría entero).
      return ejecutarCorrida({
        argv: resto,
        raiz: RAIZ,
        env: process.env,
        fetch: globalThis.fetch,
        sleep: dormir,
        ahora: () => new Date(),
        ejecutar: (a) => main(a),
        registrar: (tramo) => void process.stdout.write(tramo),
      })
    case 'evaluar-redactor':
      return ejecutarEvaluarRedactor({ argv: resto, results: join(RAIZ, 'results'), env: process.env, fetch: globalThis.fetch, sleep: dormir })
    default:
      return null
  }
}

async function main(argv: readonly string[]): Promise<number> {
  const args = argv[0] === '--' ? argv.slice(1) : argv
  const [orden, ...resto] = args
  const r = await ejecutar(orden, resto)
  if (r === null) {
    process.stderr.write(`backtest: orden desconocida «${orden ?? ''}»; válidas: ${ORDENES.join(', ')}\n`)
    return 1
  }
  if (r.stdout) process.stdout.write(r.stdout)
  if (r.stderr) process.stderr.write(r.stderr)
  return r.codigo
}

process.exitCode = await main(process.argv.slice(2))
