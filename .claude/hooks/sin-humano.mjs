// ¿Corre una sesión sin nadie que responda? (ADR-060 · motor de respaldo)
// Sí en la nube de Claude Code (CLAUDE_CODE_REMOTE=true, la pone la plataforma) y en el motor de respaldo de
// GitHub Actions (FABRICA_SIN_HUMANO=1: la pone el paso `claude` de fabrica-motor.yml, o el responsable en el
// entorno de su PC cuando no va a estar frente a la pantalla, DF-111 · FA-189). Nunca se mira
// GITHUB_ACTIONS: el gate corre las pruebas de los hooks en Actions y ahí sí deben comportarse como en el PC.
// La usan nube-sin-preguntas, nube-sin-permisos, cierre-director y remoto-al-dia. doppler-env y
// memoria-pendiente siguen mirando solo CLAUDE_CODE_REMOTE.
export const SENAL = 'FABRICA_SIN_HUMANO'

export function sinHumano(env = process.env) {
  return env?.CLAUDE_CODE_REMOTE === 'true' || env?.[SENAL] === '1'
}
