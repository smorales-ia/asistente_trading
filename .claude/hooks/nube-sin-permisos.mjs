// PermissionRequest (AM9 · ADR-027): en la NUBE nadie aprueba permisos, así que un pedido de permiso
// deja la corrida esperando a un humano que no llega. Aquí se niega al tiro y se le dice a Claude qué
// hacer. Vale igual en el motor de respaldo de GitHub Actions (FABRICA_SIN_HUMANO=1, ADR-060).
// En el PC no hace nada (sale 0 sin decidir: aparece el diálogo de siempre).
// Ojo: este evento NO acepta `exit 2` para negar; se niega con el JSON `decision.behavior = "deny"`.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { sinHumano } from './sin-humano.mjs'

export const MENSAJE =
  'En la nube nadie aprueba permisos (AM9): este paso quedó negado. No lo reintentes por otra vía. ' +
  'Si la tarea no puede seguir sin él, márcala BLOQUEADA con la causa (skill fabrica §Bloqueo) y anota el ' +
  'permiso negado en tu rastro (09-director.json, «operacion»).'

/** Salida del hook: el JSON que niega en la nube, o null (no decide) fuera de ella. */
export function decidir(env = process.env) {
  if (!sinHumano(env)) return null
  return {
    hookSpecificOutput: {
      hookEventName: 'PermissionRequest',
      decision: { behavior: 'deny', message: MENSAJE, interrupt: false },
    },
  }
}

async function main() {
  // La entrada no se usa (se niega todo en la nube), pero se consume para no cortar la tubería.
  for await (const _ of process.stdin) { /* nada */ }
  const salida = decidir()
  if (salida) process.stdout.write(JSON.stringify(salida))
  process.exit(0)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
