// Pruebas de remoto-al-dia.mjs (ADR-052): node --test (pnpm test:hooks). Sin dependencias.
//
// Reproduce el arranque de una rutina en la nube: un clon sin refs/remotes/origin/HEAD ni la rama de
// integración del remoto. Antes del hook, la guardia bloquea el primer comando (y el arreglo encadenado);
// después, pasa. Los comandos de ejemplo llevan una «~» en la palabra clave (ver guardia-comandos.check.mjs).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { POR_DEFECTO } from '../../scripts/fabrica/config.mjs'
import { ErrorConfigGuardia, decidir, ejecutorGit, leerConfigRemota } from './guardia-comandos.mjs'
import { AVISO_SIN_CONFIG, PASOS, actua, prepararRemoto } from './remoto-al-dia.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(AQUI, '..', '..')
const d = (s) => s.replaceAll('~', '')
const temporales = []
after(() => { for (const t of temporales) rmSync(t, { recursive: true, force: true }) })

test('sin config hace los dos pasos que la guardia permite, en orden; con config no va a la red', () => {
  const llamadas = []
  let lista = false
  const git = () => { if (!lista) throw new ErrorConfigGuardia('no encuentro factory.config.json en refs/remotes/origin/HEAD'); return JSON.stringify(POR_DEFECTO) }
  const gitRed = (args) => { llamadas.push(args.join(' ')); if (args[0] === 'remote') lista = true }
  assert.equal(prepararRemoto({ git, gitRed }), 'preparado')
  assert.deepEqual(llamadas, ['fetch origin --quiet', 'remote set-head origin --auto'])
  assert.deepEqual(PASOS.map((p) => p.join(' ')), llamadas)

  assert.equal(prepararRemoto({ git, gitRed: () => { throw new Error('no debió ir a la red') } }), 'ya-estaba')
})

test('si la red falla no lanza: dice «sin-config» y el aviso explica la recuperación uno por uno', () => {
  const git = () => { throw new Error('no encuentro') }
  assert.equal(prepararRemoto({ git, gitRed: () => { throw new Error('sin red') } }), 'sin-config')
  assert.match(AVISO_SIN_CONFIG, /git fetch origin/)
  assert.match(AVISO_SIN_CONFIG, /set-head origin --auto/)
  assert.match(AVISO_SIN_CONFIG, /cada uno solo/)
})

const gitReal = (() => {
  try { ejecutorGit(tmpdir())(['--version']); return true } catch { return false }
})()

test('con git de verdad: el clon de la rutina pasa de bloqueado a listo', { skip: !gitReal && 'sin git en esta máquina' }, () => {
  const base = mkdtempSync(join(tmpdir(), 'remoto-al-dia-'))
  temporales.push(base)
  const carpeta = (n) => { const p = join(base, n); mkdirSync(p); return p }
  const fuente = carpeta('fuente')
  const g = ejecutorGit(fuente)
  const commit = ['-c', 'user.name=prueba', '-c', 'user.email=prueba@example.com', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'config']
  g(['init', '-q'])
  g(['symbolic-ref', 'HEAD', 'refs/heads/main'])
  writeFileSync(join(fuente, 'factory.config.json'), JSON.stringify(POR_DEFECTO))
  g(['add', 'factory.config.json'])
  g(commit)
  g(['branch', 'dev'])
  const remoto = join(base, 'remoto.git')
  g(['clone', '-q', '--bare', fuente, remoto])

  // Como el clon de la nube: con el remoto configurado, pero sin sus refs (ni origin/HEAD ni origin/dev).
  const clon = carpeta('clon')
  const git = ejecutorGit(clon)
  git(['init', '-q'])
  git(['remote', 'add', 'origin', remoto])
  const conConfig = (cmd) => decidir(d(cmd), { cargarConfig: () => leerConfigRemota(git), cwd: clon })

  // Antes: lo que se vio en las corridas del 3 y 4-nov.
  assert.match(conConfig('cat .claude/skills/fabrica/reanudador.md && gi~t status') ?? '', /no encuentro factory\.config\.json en refs\/remotes\/origin\/HEAD/)
  assert.ok(conConfig('gi~t fetch origin && gi~t remote set-head origin --auto'), 'encadenados, la guardia no los deja pasar')

  assert.equal(prepararRemoto({ git, gitRed: git }), 'preparado')

  // Después: los primeros comandos de las dos rutinas pasan a la primera.
  assert.equal(conConfig('cat .claude/skills/fabrica/reanudador.md && gi~t status && gi~t log --oneline -3'), null)
  assert.equal(conConfig('node scripts/fabrica/issue.mjs revisar 200; echo EXIT=$?'), null)
  assert.equal(conConfig('pnpm build'), null)
  // Y la guardia sigue igual de estricta.
  assert.ok(conConfig('gi~t push origin dev'))
  assert.equal(prepararRemoto({ git, gitRed: () => { throw new Error('no debió ir a la red') } }), 'ya-estaba')
})

test('actúa sin humano (nube o motor de respaldo, ADR-060); en el PC y en el gate (GITHUB_ACTIONS) no', () => {
  assert.equal(actua({ CLAUDE_CODE_REMOTE: 'true' }), true)
  assert.equal(actua({ FABRICA_SIN_HUMANO: '1' }), true)
  assert.equal(actua({}), false)
  assert.equal(actua({ GITHUB_ACTIONS: 'true' }), false)
})

test('fuera de la nube no hace nada y sale con 0', () => {
  const r = spawnSync(process.execPath, [join(AQUI, 'remoto-al-dia.mjs')], {
    encoding: 'utf8', env: { ...process.env, CLAUDE_CODE_REMOTE: '', FABRICA_SIN_HUMANO: '' },
  })
  assert.equal(r.status, 0)
  assert.equal(r.stdout, '')
})

test('settings.json lo corre al iniciar la sesión, con tiempo para la red y sin bloquear si falla', () => {
  const settings = JSON.parse(readFileSync(join(RAIZ, '.claude', 'settings.json'), 'utf8'))
  const hooks = settings.hooks.SessionStart.flatMap((grupo) => grupo.hooks)
  const h = hooks.find((x) => x.command.includes('remoto-al-dia.mjs'))
  assert.ok(h, 'falta remoto-al-dia.mjs en SessionStart')
  assert.ok(h.timeout >= 60, 'el fetch necesita tiempo')
  assert.equal(h.onFailure, undefined)
})
