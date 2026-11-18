// Adaptador de entrada del robot de capturas (C5 · ADR-038) para la plataforma de autenticación Clerk.
// Node puro, sin dependencias. Otro proyecto trae el suyo con estas mismas cuatro exportaciones y lo nombra
// en .github/capturas.json → entrada.adaptador.
//
// Sin contraseña: con la clave secreta de la instancia de DESARROLLO se pide a la API de Clerk un pase de un
// solo uso («sign-in token», 10 minutos) para el usuario de prueba; en el navegador, la página de entrada lo
// canjea con la librería de Clerk que ya cargó (estrategia «ticket») y deja la sesión abierta.
// Una clave de producción (sk_live_…) se rechaza antes de llamar a nada.

/** Expresión que se evalúa en la página de entrada: verdadera cuando la librería ya cargó. */
export const LISTO = '!!(window.Clerk && window.Clerk.loaded && window.Clerk.client)'

/** Expresión: verdadera si hay una sesión abierta en el navegador. */
export const SESION_ABIERTA = '!!(window.Clerk && window.Clerk.user)'

/** Variable de entorno con la clave secreta (la misma que usa la app). */
export const VARIABLE_CLAVE = 'CLERK_SECRET_KEY'

/** null si la clave sirve; si no, el motivo (sin mostrar la clave). */
export function revisarClave(clave) {
  if (!clave) return `falta ${VARIABLE_CLAVE}`
  if (/^sk_live_/.test(clave)) return 'la clave es de producción: el robot solo entra a la instancia de desarrollo'
  if (!/^sk_test_[A-Za-z0-9]+$/.test(clave)) return 'la clave no tiene la forma de una clave de desarrollo (sk_test_…)'
  return null
}

/**
 * Pide el pase de un solo uso. Devuelve el pase (texto). Lanza un Error con un motivo legible, nunca con la
 * clave ni el pase.
 */
export async function crearPase({ env = process.env, usuario, fetch = globalThis.fetch } = {}) {
  const clave = env[VARIABLE_CLAVE]
  const mal = revisarClave(clave)
  if (mal) throw new Error(mal)
  if (!/^user_[A-Za-z0-9]+$/.test(usuario ?? '')) throw new Error('el usuario de prueba no tiene la forma user_…')
  let r
  try {
    r = await fetch('https://api.clerk.com/v1/sign_in_tokens', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: usuario, expires_in_seconds: 600 }),
    })
  } catch {
    throw new Error('no pude hablar con la API de autenticación (red)')
  }
  if (!r.ok) throw new Error(`la API de autenticación no dio el pase (HTTP ${r.status})`)
  const cuerpo = await r.json().catch(() => ({}))
  if (typeof cuerpo.token !== 'string' || !cuerpo.token) throw new Error('la API de autenticación respondió sin pase')
  return cuerpo.token
}

/** Expresión asíncrona que canjea el pase en la página de entrada. Resuelve 'ok' o el estado en que quedó. */
export function guionDeEntrada(pase) {
  return `(async () => {
    const c = window.Clerk
    const intento = await c.client.signIn.create({ strategy: 'ticket', ticket: ${JSON.stringify(String(pase))} })
    if (intento.status !== 'complete') return 'estado ' + intento.status
    await c.setActive({ session: intento.createdSessionId })
    return 'ok'
  })()`
}
