// Entrada de `pnpm backtest <orden>` (Spec §2.2 · `scripts/producto/gate-paso.mjs`). Hoy solo la orden `prereg` (RF-02);
// las demás (descargar, velas, correr, informe, fixtures, subir) llegan con sus RF.
import { ejecutarPrereg } from './prereg.ts'

const ORDENES = ['prereg'] as const

async function main(argv: readonly string[]): Promise<number> {
  const args = argv[0] === '--' ? argv.slice(1) : argv
  const [orden, ...resto] = args
  if (orden === 'prereg') {
    const r = await ejecutarPrereg({ argv: resto, env: process.env, fetch: globalThis.fetch })
    if (r.stdout) process.stdout.write(r.stdout)
    if (r.stderr) process.stderr.write(r.stderr)
    return r.codigo
  }
  process.stderr.write(`backtest: orden desconocida «${orden ?? ''}»; válidas: ${ORDENES.join(', ')}\n`)
  return 2
}

process.exitCode = await main(process.argv.slice(2))
