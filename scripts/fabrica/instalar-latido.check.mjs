// DF-109 en los proyectos: un proyecto nuevo (`instalar.mjs nuevo`) y uno que se actualiza desde una versión anterior
// (sin latido, con una tarea viva y cosas propias) quedan con el latido, el lease y el relanzador instalados, sin pasos
// a mano y sin perder lo suyo. Sin red; carpetas temporales desde la fábrica donde vive esta prueba.
//   node --test "scripts/fabrica/instalar-latido*.check.mjs"
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { leerConfig } from './config.mjs'
import { instalar, principal } from './instalar.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const fichas = (() => {
  try { return readdirSync(join(RAIZ, 'plataformas'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort().slice(0, 2) } catch { return [] }
})()
const salto = fichas.length >= 2 ? false : 'sin fichas de plataforma suficientes en la carpeta'
const leer = (raiz, rel) => readFileSync(join(raiz, rel), 'utf8')
const json = (raiz, rel) => JSON.parse(leer(raiz, rel))
const comandos = (s, evento) => (s.hooks?.[evento] ?? []).flatMap((g) => (g.hooks ?? []).map((h) => `${g.matcher ?? ''}|${h.command}`))

function nuevo() {
  const destino = tmpLimpio('instalar-latido-')
  const codigo = principal(['nuevo', '--nombre', 'Ensayo Latido', '--repo', 'acme-demo/latido', '--plataformas', fichas.join(','), '--destino', destino, '--desde', RAIZ],
    { escribir: () => {}, error: () => {} })
  assert.equal(codigo, 0)
  return destino
}

function revisarInstalado(destino) {
  const s = json(destino, '.claude/settings.json')
  assert.ok(comandos(s, 'PreToolUse').includes('*|node .claude/hooks/latido.mjs'), 'latido en PreToolUse')
  assert.ok(comandos(s, 'PostToolUse').includes('*|node .claude/hooks/latido.mjs'), 'latido en PostToolUse')
  assert.ok(comandos(s, 'StopFailure').includes('|node .claude/hooks/corte-sesion.mjs'), 'StopFailure')
  for (const rel of ['.claude/hooks/latido.mjs', '.claude/hooks/lease-marca.mjs', '.claude/hooks/corte-sesion.mjs', 'scripts/fabrica/latido.mjs',
    'scripts/fabrica/relanzador.mjs', 'scripts/fabrica/corte.mjs', '.github/workflows/fabrica-relevo.yml']) assert.ok(leer(destino, rel).length > 0, rel)
  assert.match(leer(destino, '.github/workflows/fabrica-vigia.yml'), /cron: '37 \* \* \* \*'/)
  for (const rel of ['scripts/fabrica/cierre-pendiente.mjs', '.github/workflows/fabrica-cierre.yml']) assert.ok(leer(destino, rel).length > 0, rel)
  // Las claves nuevas de la config salen de los valores por defecto: el proyecto no tiene que agregarlas.
  const v = leerConfig({ raiz: destino }).config.motores.vigia
  assert.deepEqual([v.latido_min, v.vence_min, v.redisparo_min], [5, 20, 25])
}

test('proyecto nuevo: latido, lease y relanzador instalados, con los valores por defecto', { skip: salto }, () => {
  revisarInstalado(nuevo())
})

test('actualización desde una versión sin latido: se instala todo y no se pisa nada propio', { skip: salto }, () => {
  const destino = nuevo()
  // Lo dejamos como un proyecto de 1.1.0: settings.json sin los hooks nuevos y con permisos propios, un workflow
  // personalizado declarado como desvío, la config con sus valores propios y una tarea viva en curso.
  const s = json(destino, '.claude/settings.json')
  for (const ev of ['PreToolUse', 'PostToolUse']) s.hooks[ev] = s.hooks[ev].filter((g) => g.matcher !== '*')
  delete s.hooks.StopFailure
  s.permissions = { ...(s.permissions ?? {}), allow: [...(s.permissions?.allow ?? []), 'Bash(make *)'] }
  s.propia = { del: 'proyecto' }
  writeFileSync(join(destino, '.claude/settings.json'), JSON.stringify(s, null, 2) + '\n')
  const vigiaPropio = `${leer(destino, '.github/workflows/fabrica-parte.yml')}\n# propio del proyecto\n`
  writeFileSync(join(destino, '.github/workflows/fabrica-parte.yml'), vigiaPropio)
  writeFileSync(join(destino, '.fabrica/desvios.json'), JSON.stringify({ '.github/workflows/fabrica-parte.yml': 'horario propio del proyecto' }, null, 2) + '\n')
  const cfg = json(destino, 'factory.config.json')
  cfg.frenos = { ...(cfg.frenos ?? {}), tope_pr: 7 }
  writeFileSync(join(destino, 'factory.config.json'), JSON.stringify(cfg, null, 2) + '\n')
  const configAntes = leer(destino, 'factory.config.json')
  mkdirSync(join(destino, '.fabrica/tareas/41'), { recursive: true })
  const tarea = JSON.stringify({ id: '41', titulo: 'viva', rama: 'fabrica/41-viva', etapa: 'construccion', vueltas: 1, historial: [] }, null, 2)
  writeFileSync(join(destino, '.fabrica/tareas/41/estado.json'), tarea)
  writeFileSync(join(destino, '.fabrica/VERSION'), '1.1.0\n')

  instalar({ desde: RAIZ, raiz: destino })

  revisarInstalado(destino)
  const d = json(destino, '.claude/settings.json')
  assert.ok(d.permissions.allow.includes('Bash(make *)'), 'los permisos propios se conservan')
  assert.deepEqual(d.propia, { del: 'proyecto' }, 'las claves propias se conservan')
  assert.equal(leer(destino, '.github/workflows/fabrica-parte.yml'), vigiaPropio, 'el desvío declarado no se pisa')
  assert.equal(leer(destino, 'factory.config.json'), configAntes, 'la config del proyecto no se toca')
  assert.equal(leer(destino, '.fabrica/tareas/41/estado.json'), tarea, 'la tarea en curso no se toca')
  assert.equal(leer(destino, '.fabrica/VERSION').trim(), leer(RAIZ, '.fabrica/VERSION').trim())
})

test('un workflow propio con `on: push` sin filtro de ramas se avisa al instalar y en el PR de actualización (sin bloquear)', { skip: salto }, async () => {
  const { planear } = await import('./instalar.mjs')
  const { cuerpoPR } = await import('./actualizar.mjs')
  const destino = nuevo()
  writeFileSync(join(destino, '.github/workflows/propio.yml'), "name: propio\non:\n  push:\n    paths: ['src/**']\njobs:\n  x:\n    runs-on: ubuntu-24.04\n    steps:\n      - run: echo hola\n")
  const p = planear({ desde: RAIZ, raiz: destino })
  assert.ok(p.salida.some((l) => /propio\.yml/.test(l) && /branches-ignore/.test(l)), p.salida.join('\n'))
  const cuerpo = cuerpoPR({ actual: '1.1.0', nueva: '1.1.3', lecciones: { fa: [], respuestas: [] }, avisos: ['aviso de prueba'] })
  assert.match(cuerpo, /## Revisar en este proyecto\n\n- aviso de prueba/)
  assert.doesNotMatch(cuerpoPR({ actual: '1.1.0', nueva: '1.1.3', lecciones: { fa: [], respuestas: [] } }), /Revisar/)
})
