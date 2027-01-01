// RF-37 · Sentry del servidor del dashboard (Spec §2.2: `@sentry/nextjs`; RNF-06). Next.js llama a `register()` al
// arrancar cada runtime de servidor (`nodejs` y `edge`). Sin `SENTRY_DSN` no inicia ni manda nada. El ambiente sale de
// `VERCEL_ENV` (Sentry vigila solo `production`, Spec §16.1). Sin trazas ni datos personales, y todo evento pasa por
// `limpiarEvento`: a Sentry no llegan payloads, secretos ni precios. Sin Sentry en el navegador.
import * as Sentry from '@sentry/nextjs'
import { limpiarEvento } from './lib/observabilidad'

export async function register(): Promise<void> {
  const dsn = process.env['SENTRY_DSN'] ?? ''
  if (dsn === '') return
  const runtime = process.env['NEXT_RUNTIME']
  if (runtime !== 'nodejs' && runtime !== 'edge') return
  Sentry.init({
    dsn,
    environment: process.env['VERCEL_ENV'] || 'development',
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend: limpiarEvento,
  })
}

/** Errores de los Server Components, Route Handlers y Server Actions (Next.js `onRequestError`). */
export const onRequestError = Sentry.captureRequestError
