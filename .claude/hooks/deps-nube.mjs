// SessionStart (#570 · RO-138): en la NUBE, si falta node_modules, corre `pnpm install --frozen-lockfile` antes
// del primer test, para que «vitest: not found» no se confunda con un rojo (lección tests/rojo-sin-node-modules).
// En el PC del responsable no hace nada (solo con CLAUDE_CODE_REMOTE=true, como doppler-env.mjs): allá no se compila.
// Nunca bloquea la sesión: ante cualquier falla avisa y sale con 0 (sin `onFailure`).
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const COMANDO = ['pnpm', ['install', '--frozen-lockfile']]
export const TOPE_MS = 280_000 // menos que el timeout del hook en settings.json (300 s)

/** Lo que hace el hook. `existe` y `correr` se inyectan en las pruebas. Devuelve { accion, motivo }. */
export function principal({ env = process.env, existe = existsSync, correr = spawnSync, log = console.log, aviso = console.error } = {}) {
  if (env.CLAUDE_CODE_REMOTE !== 'true') return { accion: 'nada', motivo: 'no es la nube' }
  const raiz = env.CLAUDE_PROJECT_DIR || process.cwd()
  if (!existe(join(raiz, 'package.json'))) return { accion: 'nada', motivo: 'sin package.json' }
  if (existe(join(raiz, 'node_modules'))) return { accion: 'nada', motivo: 'node_modules ya está' }
  const [cmd, args] = COMANDO
  const r = correr(cmd, args, { cwd: raiz, stdio: ['ignore', 'ignore', 'pipe'], timeout: TOPE_MS, shell: false })
  if (r?.error || r?.status !== 0) {
    const porque = r?.error ? String(r.error.message || r.error).split('\n')[0] : `salió con ${r?.status}`
    aviso(`deps-nube: pnpm install --frozen-lockfile falló (${porque.slice(0, 200)}); córrelo antes del primer test (RO-138).`)
    return { accion: 'fallo', motivo: porque }
  }
  log('deps-nube: dependencias instaladas (pnpm install --frozen-lockfile).')
  return { accion: 'instalado', motivo: 'faltaba node_modules' }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { principal() } catch (e) { console.error(`deps-nube: ${String(e?.message || e).split('\n')[0]}`) }
  process.exit(0)
}
