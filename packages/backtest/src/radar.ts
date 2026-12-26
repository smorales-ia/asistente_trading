// Entrada de `pnpm radar <orden>` (RF-30 · Spec §4.3): órdenes del radar que corren en la terminal, fuera de la base.
// Orden: `paridad --pine <csv>` (el Pine de E5 contra los fixtures de radar-core, RNF-01). Solo lee archivos locales.
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ejecutarParidad } from './paridad/pine.ts'
import type { Resultado } from './prereg.ts'

const ORDENES = ['paridad'] as const

/** Raíz de `packages/radar-core` (donde viven `fixtures/series/` y `fixtures/e5/`). */
const RAIZ_RADAR_CORE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'radar-core')

async function ejecutar(orden: string | undefined, resto: readonly string[]): Promise<Resultado | null> {
  switch (orden) {
    case 'paridad':
      return ejecutarParidad({ argv: resto, raizRadarCore: RAIZ_RADAR_CORE })
    default:
      return null
  }
}

async function main(argv: readonly string[]): Promise<number> {
  const args = argv[0] === '--' ? argv.slice(1) : argv
  const [orden, ...resto] = args
  const r = await ejecutar(orden, resto)
  if (r === null) {
    process.stderr.write(`radar: orden desconocida «${orden ?? ''}»; válidas: ${ORDENES.join(', ')}\n`)
    return 1
  }
  if (r.stdout) process.stdout.write(r.stdout)
  if (r.stderr) process.stderr.write(r.stderr)
  return r.codigo
}

process.exitCode = await main(process.argv.slice(2))
