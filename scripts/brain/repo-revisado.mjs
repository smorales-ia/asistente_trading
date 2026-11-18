// repo-revisado.mjs — qué repo revisa verificar-brain y en qué rama está. Puro: sin efectos al importarlo.
//
// raizDelScript(urlDelScript) → ruta absoluta de dos carpetas arriba del archivo (scripts/brain/x.mjs → raíz).
// textoRama(dir, git)         → nombre de la rama · «ninguna (HEAD <sha corto>)» · «desconocida».

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function raizDelScript(urlDelScript) {
  return path.resolve(path.dirname(fileURLToPath(urlDelScript)), '..', '..');
}

const gitReal = (args, dir) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });

// Devuelve el stdout sin espacios, o '' si git falla, no responde o lanza.
function pedir(git, args, dir) {
  try {
    const r = git(args, dir);
    if (!r || r.status !== 0 || r.error) return '';
    return String(r.stdout ?? '').trim();
  } catch {
    return '';
  }
}

export function textoRama(dir, git = gitReal) {
  const rama = pedir(git, ['rev-parse', '--abbrev-ref', 'HEAD'], dir);
  if (!rama) return 'desconocida';
  if (rama !== 'HEAD') return rama;
  const sha = pedir(git, ['rev-parse', '--short', 'HEAD'], dir);
  return sha ? `ninguna (HEAD ${sha})` : 'desconocida';
}
