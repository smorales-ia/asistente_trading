// Ayudantes de las PRUEBAS de la llave de tanda (ADR-107): una llave de mentira y un repo git temporal con sus
// «refs del remoto». No lo usa ningún hook ni script en producción; vive aquí porque lo comparten las pruebas del
// candado y las de la llave, y un archivo de pruebas no se importa desde otro (sus pruebas correrían dos veces).
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { POR_DEFECTO } from '../../scripts/fabrica/config.mjs'
import { tmpLimpio } from '../../scripts/fabrica/tmp-limpio.mjs'
import { ejecutorGit } from './guardia-comandos.mjs'
import { ARCHIVO_LLAVE, PERMISOS, lineaDeLlave } from './llave.mjs'

export const INTEGRACION = POR_DEFECTO.repo.rama_integracion
const PRODUCCION = POR_DEFECTO.repo.rama_produccion
export const PREFIJO = POR_DEFECTO.repo.prefijos_tarea[0]
export const RAMA_DE_PRUEBA = `${PREFIJO}/900-tanda-de-prueba`
export const HOY = '2026-03-01'

/** Una llave de mentira, vigente el día HOY. */
export const LLAVE = Object.freeze({
  id: 'tanda-de-prueba-20260101',
  autorizo: 'Ana · 1-ene-2026 · PLAN_DE_PRUEBA',
  vence: '2026-06-30',
  requisitos: 'docs/_planes/PLAN_DE_PRUEBA.md',
  tandas: ['A · primera', 'B · segunda', 'C · tercera'],
  abre: [...PERMISOS],
})

export const gitReal = (() => { try { ejecutorGit(tmpdir())(['--version']); return true } catch { return false } })()
/** Para `{ skip: sinGit }`: las pruebas con git de verdad se saltan donde no hay git. */
export const sinGit = !gitReal && 'sin git en esta máquina'
/** Identidad para los commits de prueba (este repo temporal no tiene ninguna). */
export const AUTOR = ['-c', 'user.name=prueba', '-c', 'user.email=prueba@example.invalid', '-c', 'commit.gpgsign=false']

export function escribir(dir, rel, texto) {
  mkdirSync(dirname(join(dir, rel)), { recursive: true })
  writeFileSync(join(dir, rel), texto)
}

/** issue.md como lo deja issue.mjs; con `letra`, lleva en la cabecera la línea de la llave. */
export const issueMd = (numero, letra, id = LLAVE.id) => [`# Issue #${numero} · Tanda: prueba`, '', '- **Etiquetas:** x',
  ...(letra ? [lineaDeLlave(id, letra)] : []), '- **Recibido:** 2026-03-01T00:00:00Z', '', '## Cuerpo (literal)', '', '```text', 'Requisitos: FB-01', '```', ''].join('\n')

/** Carpeta de una tanda viva: estado.json (con `extra` encima) e issue.md con la línea de la llave. */
export const tareaDeTanda = (numero, rama, letra, extra = {}) => ({
  [`.fabrica/tareas/${numero}/estado.json`]: JSON.stringify({ id: String(numero), rama, etapa: 'construccion', tanda: { fase: 'construccion', bloques: [] }, ...extra }),
  [`.fabrica/tareas/${numero}/issue.md`]: issueMd(numero, letra),
})

/**
 * Repo de prueba: un commit «remoto» (la config, la llave si se pide y lo de `remoto`) al que apuntan las refs del
 * remoto, y encima la rama de trabajo con lo que diga `arbol` (sin commitear: es el árbol de trabajo de la sesión).
 * → { dir, git, base } (base = el commit del remoto).
 */
export function repoDePrueba({ llaveRemota = LLAVE, rama = RAMA_DE_PRUEBA, remoto = {}, arbol = {}, prefijo = 'llave-' } = {}) {
  const dir = tmpLimpio(prefijo)
  const git = ejecutorGit(dir)
  git(['init', '-q'])
  escribir(dir, 'factory.config.json', JSON.stringify(POR_DEFECTO))
  if (llaveRemota) escribir(dir, ARCHIVO_LLAVE, typeof llaveRemota === 'string' ? llaveRemota : JSON.stringify(llaveRemota))
  for (const [rel, texto] of Object.entries(remoto)) escribir(dir, rel, texto)
  git(['add', '-A'])
  git([...AUTOR, 'commit', '-q', '-m', 'remoto'])
  const base = git(['rev-parse', 'HEAD']).trim()
  git(['update-ref', `refs/remotes/origin/${INTEGRACION}`, base])
  git(['update-ref', `refs/remotes/origin/${PRODUCCION}`, base])
  git(['symbolic-ref', 'refs/remotes/origin/HEAD', `refs/remotes/origin/${PRODUCCION}`])
  git(['checkout', '-q', '-b', rama])
  for (const [rel, texto] of Object.entries(arbol)) escribir(dir, rel, texto)
  return { dir, git, base }
}

/** Commit de todo lo que hay en el árbol (para armar el «PR» de una prueba). → sha. */
export function commitear(git, mensaje) {
  git(['add', '-A'])
  git([...AUTOR, 'commit', '-q', '--allow-empty', '-m', mensaje])
  return git(['rev-parse', 'HEAD']).trim()
}
