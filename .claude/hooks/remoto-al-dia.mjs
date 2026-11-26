// SessionStart (solo sin humano: la NUBE o el motor de respaldo, ADR-060): deja el remoto como lo espera la
// guardia antes del primer comando (ADR-052).
//
// La guardia lee factory.config.json de refs/remotes/origin/HEAD y de la rama de integración del remoto
// (ADR-039). El clon nuevo de una rutina llega sin esas refs, así que el primer comando de cada vuelta
// chocaba con la guardia y la rutina se recuperaba a prueba y error (2 a 4 comandos bloqueados).
// Este hook corre los dos únicos comandos que la guardia ya deja pasar sin config («git fetch origin» y
// «git remote set-head origin --auto»), y solo si la config no se puede leer. No le da a la sesión ningún
// permiso nuevo: no toca la guardia ni el árbol de trabajo. Nunca bloquea: ante cualquier falla, avisa y sale con 0.
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { REMOTO, ejecutorGit, leerConfigRemota, reglasDe } from './guardia-comandos.mjs'
import { sinHumano } from './sin-humano.mjs'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Los pasos, en orden: traer las ramas del remoto y fijar su HEAD. */
export const PASOS = [
  ['fetch', REMOTO, '--quiet'],
  ['remote', 'set-head', REMOTO, '--auto'],
]

/**
 * `git(args)` es el ejecutor rápido (lectura de la config); `gitRed(args)` el de los pasos, con más tiempo
 * porque van a la red. Devuelve «ya-estaba», «preparado» o «sin-config». Nunca lanza.
 */
export function prepararRemoto({ git, gitRed }) {
  const legible = () => {
    try { reglasDe(leerConfigRemota(git)); return true } catch { return false }
  }
  if (legible()) return 'ya-estaba'
  for (const paso of PASOS) {
    try { gitRed(paso) } catch { /* sigue: el siguiente paso o la lectura final dirán si sirvió */ }
  }
  return legible() ? 'preparado' : 'sin-config'
}

export const AVISO_SIN_CONFIG =
  `remoto-al-dia: no pude preparar el remoto. Antes de otro comando corre «git fetch ${REMOTO}» y después ` +
  `«git remote set-head ${REMOTO} --auto», cada uno solo en su comando (encadenados, la guardia los bloquea).`

/** ¿Le toca actuar? Solo sin humano (la nube o el motor de respaldo); en el PC y en el gate, no. */
export const actua = (env = process.env) => sinHumano(env)

function main() {
  if (!actua()) return
  const gitRed = (args) =>
    execFileSync('git', ['-C', RAIZ, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 })
  const resultado = prepararRemoto({ git: ejecutorGit(RAIZ), gitRed })
  if (resultado === 'preparado') console.log('remoto-al-dia: remoto preparado para la guardia (fetch y HEAD del remoto).')
  if (resultado === 'sin-config') console.log(AVISO_SIN_CONFIG)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main() } catch (e) { console.error(`remoto-al-dia: ${e?.message ?? e}`) }
  process.exit(0)
}
