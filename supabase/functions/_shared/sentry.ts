// RF-37 · Sentry en las Edge Functions (solo Deno; Spec §2.2: `npm:@sentry/deno`, misma versión que `@sentry/nextjs` del
// dashboard, spec RF-37 S5). Sin `SENTRY_DSN` no inicia ni manda nada. `SENTRY_ENVIRONMENT` separa `production` de lo
// demás (Spec §16.1: Sentry vigila solo production). Todo evento pasa por `limpiarEvento` antes de salir: sin payloads,
// secretos ni precios (RNF-06). Sin trazas ni datos personales.
import * as Sentry from 'npm:@sentry/deno@10.78.2'
import { limpiarEvento } from './observabilidad.ts'

export type Capturar = (error: unknown, contexto: { funcion: string }) => Promise<void> | void

/** Inicia Sentry para la función y devuelve cómo capturar un error (para `conObservabilidad`). */
export function iniciarSentry(funcion: string): Capturar {
  const dsn = Deno.env.get('SENTRY_DSN') ?? ''
  if (dsn === '') return () => undefined
  Sentry.init({
    dsn,
    environment: Deno.env.get('SENTRY_ENVIRONMENT') ?? 'development',
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend: (evento) => limpiarEvento(evento),
    beforeBreadcrumb: () => null,
  })
  Sentry.setTag('funcion', funcion)
  Sentry.setTag('runtime', 'deno')
  return async (error, contexto) => {
    Sentry.captureException(error, { tags: { funcion: contexto.funcion } })
    await Sentry.flush(2000)
  }
}

interface RuntimeEdge {
  waitUntil(trabajo: Promise<unknown>): void
}

/** Mantiene vivo el trabajo de fondo después de responder, con `EdgeRuntime.waitUntil` si el runtime lo trae. */
export function esperarFondo(trabajo: Promise<unknown>): void {
  const runtime = (globalThis as { EdgeRuntime?: RuntimeEdge }).EdgeRuntime
  runtime?.waitUntil(trabajo)
}
