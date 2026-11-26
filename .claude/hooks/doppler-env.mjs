// SessionStart: descarga los secretos de Doppler (config dev, base de PRUEBAS) a
// .env.local al iniciar una sesión de Claude Code en la NUBE. En local no hace
// nada. Nunca bloquea la sesión: ante cualquier falla avisa y sale con 0.
// Basado en .claude/hooks/doppler-env.sh de claude/admiring-ramanujan-wayrga
// (a5ee396), reescrito en Node para que el mismo settings.json sirva en Windows.
import { writeFileSync, chmodSync } from 'node:fs'
import { join } from 'node:path'

if (process.env.CLAUDE_CODE_REMOTE !== 'true') process.exit(0)

const token = process.env.DOPPLER_TOKEN
if (!token) {
  console.error('doppler-env: DOPPLER_TOKEN no está en el ambiente; se omite.')
  process.exit(0)
}

try {
  const res = await fetch(
    'https://api.doppler.com/v3/configs/config/secrets/download?format=env',
    { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) },
  )
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const env = await res.text()
  const destino = join(process.env.CLAUDE_PROJECT_DIR ?? process.cwd(), '.env.local')
  writeFileSync(destino, env, { mode: 0o600 })
  chmodSync(destino, 0o600)
  const n = env.split('\n').filter((l) => l.includes('=')).length
  console.log(`doppler-env: .env.local actualizado (${n} variables, config dev).`)
} catch (err) {
  console.error(`doppler-env: no se pudo descargar desde api.doppler.com (${err.message}).`)
}
process.exit(0)
