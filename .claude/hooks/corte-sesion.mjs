// StopFailure (DF-109): la API cortó el turno (límite de uso, sobrecarga, credencial…). Existe en la CLI de la nube
// (2.1.42, ensayo del 7-dic-2026): `{ hook_event_name: "StopFailure", error, error_details?, last_assistant_message? }`,
// con `error` ∈ rate_limit · overloaded · authentication_failed · billing_error · server_error · … Es «dispara y olvida»:
// la CLI ignora su salida y su código. Sin humano, nadie va a seguir esa sesión: deja la tarea de la rama en relevo
// (`scripts/fabrica/corte.mjs`), con la hora de reset si el error la trae, para que el relanzador la retome apenas se
// pueda en vez de esperar a que venza el lease. En el PC no hace nada (la persona sigue).
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { marcas } from './lease-marca.mjs'
import { sinHumano } from './sin-humano.mjs'

const LIMITE = new Set(['rate_limit', 'billing_error'])

/** Tipo de corte y reset a partir de la entrada del hook. */
export async function corteDe(entrada, ahora = Date.now()) {
  const { resetDe } = await import('../../scripts/fabrica/corte.mjs')
  const error = String(entrada?.error ?? 'unknown')
  if (LIMITE.has(error)) return { tipo: 'limite', reset: resetDe(`${entrada?.error_details ?? ''} ${entrada?.last_assistant_message ?? ''}`, ahora), error }
  return { tipo: 'api', reset: null, error }
}

async function main() {
  let crudo = ''
  for await (const trozo of process.stdin) crudo += trozo
  try {
    const entrada = JSON.parse(crudo || '{}')
    const raiz = process.env.CLAUDE_PROJECT_DIR || entrada.cwd || process.cwd()
    if (!sinHumano(process.env) || !marcas(raiz).length) process.exit(0) // sin lease tomado, no hay tarea propia que marcar
    const { marcarCorte, motivoDeCorte } = await import('../../scripts/fabrica/corte.mjs')
    const c = await corteDe(entrada)
    const r = marcarCorte({ raiz, motivo: motivoDeCorte(c.tipo, c) })
    console.error(`corte-sesion: ${r.salida}`)
  } catch (e) { console.error(`corte-sesion: no pude marcar el corte (${e?.message ?? e})`) }
  process.exit(0)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
