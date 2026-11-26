// PreToolUse (AskUserQuestion): sin nadie que responda (la nube o el motor de respaldo, ADR-060), preguntar
// deja la tanda detenida hasta la mañana. Aquí se bloquea la pregunta (exit 2)
// y se le devuelve a Claude la regla a seguir. En local no hace nada.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { sinHumano } from './sin-humano.mjs'

export const MENSAJE =
  'Prohibido preguntar en una tanda en la nube: no hay nadie para responder. ' +
  'Aplica la decisión ya escrita en la Spec (§3) o en la Actividad de docs/Objetivo.md. ' +
  'Si no está cubierta, marca el bloque BLOQUEADO con la causa en la evidencia y sigue con el siguiente bloque.'

/** Código de salida del hook: 2 (bloquea) sin humano, 0 en el PC. */
export const codigo = (env = process.env) => (sinHumano(env) ? 2 : 0)

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const c = codigo()
  if (c) console.error(MENSAJE)
  process.exit(c)
}
