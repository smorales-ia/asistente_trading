// Pruebas de scripts/fabrica/config.mjs con el runner de Node (sin dependencias). Corre en test:hooks.
// Lo principal: que factory.config.json y los valores por defecto sean IGUALES a lo que la factory usa hoy
// escrito a mano (AA10 · ADR-028). Si alguien cambia un literal en un script sin cambiar la config (o al
// revés), esta prueba falla. Desde AA11 (ADR-031) los scripts y workflows leen la config: aquí quedan las
// comparaciones de lo que sigue literal (`on: branches` y los `if:` de job, adaptadores) y la prueba de que
// cada script usa la config (sus exports = la config). La guardia la lee desde AA13 (ADR-039), de la rama de
// integración del remoto.
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { PASOS_COMPLETOS, PASOS_LIVIANOS } from './alcance.mjs'
import { RAMA_REGLAS } from './crear-issues.mjs'
import { ETIQUETA as ETIQUETA_DISPARO, ETIQUETA_PAUSA } from './disparo.mjs'
import { MAX_RETOMAS, MAX_VUELTAS } from './estado.mjs'
import { TOPE_PR } from './frenos.mjs'
import { ETIQUETA as ETIQUETA_ISSUE, REPO } from './issue.mjs'
import { ETIQUETA_FABRICA, ETIQUETA_ORIGEN as ORIGEN_BIBLIOTECARIO } from './issues-pedidos.mjs'
import { AMBIENTES_POR_DEFECTO, ETIQUETA_ORIGEN as ORIGEN_SENTRY } from './recolector-sentry.mjs'
import { ETIQUETA_PARTE, ETIQUETA_REVISION, MENCION_POR_DEFECTO } from './parte-diario.mjs'
import { LIMITE_LINEAS, REGLAS, reglaDeRuta } from './riesgo.mjs'
import { FIJAS } from '../../.claude/hooks/candado.mjs'
import { configDeGuardia } from '../../.claude/hooks/guardia-comandos.mjs'
import {
  ARCHIVO, ErrorConfig, POR_DEFECTO, SKILLS_PROYECTO, combinar, leerConfig, principal, scopeDe, sinNotas, validar, valor,
} from './config.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const texto = (rel) => readFileSync(join(RAIZ, rel), 'utf8')
const D = POR_DEFECTO

const temporales = []
function repo(contenido) {
  const r = mkdtempSync(join(tmpdir(), 'config-'))
  temporales.push(r)
  if (contenido !== undefined) writeFileSync(join(r, ARCHIVO), typeof contenido === 'string' ? contenido : JSON.stringify(contenido))
  return r
}
after(() => temporales.forEach((r) => rmSync(r, { recursive: true, force: true })))

// ── El archivo del repo ─────────────────────────────────────────────────────────────────────────
test('factory.config.json del repo es válido e igual a los valores por defecto (no cambia nada)', () => {
  const crudo = JSON.parse(texto(ARCHIVO))
  assert.deepEqual(validar(crudo), [])
  assert.deepEqual(sinNotas(crudo), sinNotas(D))
  const { config, origen } = leerConfig({ raiz: RAIZ })
  assert.equal(origen, 'archivo')
  assert.deepEqual(config, D)
})

// ── Los valores por defecto = los literales de hoy ──────────────────────────────────────────────
test('repo y ramas: issue.mjs, crear-issues y la guardia las leen de la config', () => {
  assert.equal(D.repo.github, REPO)
  assert.equal(RAMA_REGLAS, D.repo.ramas_bibliotecario.reglas)
  assert.deepEqual(configDeGuardia(D).protegidas, D.repo.ramas_protegidas)
  for (const f of ['scripts/fabrica/estado.mjs', 'scripts/fabrica/frenos.mjs', 'scripts/fabrica/alcance.mjs', 'scripts/fabrica/riesgo.mjs'])
    assert.ok(texto(f).includes('configFactory()'), `${f} lee la config`)
})

test('riesgo: las reglas del proyecto de la config van al final y solo suben el riesgo', () => {
  const n = D.riesgo.reglas_proyecto.length
  assert.deepEqual(REGLAS.slice(-n).map(([nivel, patron, motivo]) => ({ nivel, patron, motivo })),
    D.riesgo.reglas_proyecto.map(({ nivel, patron, motivo }) => ({ nivel, patron, motivo })))
  for (const r of D.riesgo.reglas_proyecto) {
    const ejemplo = r.patron.replace(/\*\*\/?/g, 'x/').replace(/\*/g, 'x')
    assert.equal(reglaDeRuta(ejemplo)?.nivel, r.nivel, ejemplo)
  }
})

test('guardia de comandos: lee de la config el repo, la rama de integración, la etiqueta y las plataformas (AA13)', () => {
  const g = configDeGuardia(leerConfig({ raiz: RAIZ }).config)
  assert.equal(g.repo, D.repo.github)
  assert.equal(g.integracion, D.repo.rama_integracion)
  assert.equal(g.revision, D.etiquetas.revision)
  assert.equal(g.datos.baseProduccion, D.plataformas.datos.base_produccion)
  assert.deepEqual([...g.datos.hosts, ...g.automatizacion.hosts], [...D.plataformas.datos.hosts_api, ...D.plataformas.automatizacion.hosts_api])
  const t = texto('.claude/hooks/guardia-comandos.mjs')
  assert.ok(t.includes('leerConfigRemota(ejecutorGit(RAIZ))'), 'el hook lee la config del remoto')
  assert.ok(!/readFileSync\([^)]*ARCHIVO_CONFIG/.test(t), 'la guardia nunca lee la config del árbol de trabajo')
})

test('workflows: ramas, etiquetas y bases de hoy', () => {
  const ramas = `branches: [${[D.repo.rama_integracion, ...D.repo.ramas_promocion].join(', ')}]`
  assert.ok(texto('.github/workflows/gate.yml').includes(ramas), 'gate.yml')
  for (const f of ['.github/workflows/auto-merge.yml', '.github/workflows/fabrica-cierre.yml'])
    assert.ok(texto(f).includes(`branches: [${D.repo.rama_integracion}]`), f)
  // El `if:` del job es literal (GitHub lo evalúa antes del checkout): debe calzar con la config.
  const auto = texto('.github/workflows/auto-merge.yml')
  for (const p of D.repo.prefijos_tarea) assert.ok(auto.includes(`head.ref, '${p}/')`), `auto-merge.yml prefijo ${p}`)
  const cierre = texto('.github/workflows/fabrica-cierre.yml')
  // ADR-075: el cierre acepta todos los prefijos de tarea (las ramas claude/* solo si traen su estado.json).
  for (const p of D.repo.prefijos_tarea) assert.ok(cierre.includes(`head.ref, '${p}/')`), `fabrica-cierre.yml prefijo ${p}`)
  assert.ok(cierre.includes(`!= '${D.repo.ramas_bibliotecario.registro}'`) && cierre.includes(`!= '${D.repo.ramas_bibliotecario.reglas}'`))
  for (const f of ['fabrica-disparo.yml', 'fabrica-adjuntos.yml'])
    assert.ok(texto(`.github/workflows/${f}`).includes(`github.event.label.name == '${D.etiquetas.disparo}'`), f)
  // Lo demás lo leen en un paso con config.mjs ver --clave (AA11).
  for (const [f, claves] of [
    ['auto-merge.yml', ['repo.rama_integracion', 'repo.ramas_bibliotecario.registro', 'proyecto.responsable', 'etiquetas.disparo', 'etiquetas.revision', 'etiquetas.riesgo']],
    ['fabrica-cierre.yml', ['repo.rama_integracion', 'repo.prefijos_tarea', 'etiquetas.en_integracion', 'etiquetas.disparo', 'etiquetas.riesgo']],
    ['fabrica-issues.yml', ['repo.rama_integracion']],
    ['fabrica-parte.yml', ['repo.rama_integracion']],
    ['gate.yml', ['repo.rama_integracion']],
  ]) for (const k of claves) assert.ok(texto(`.github/workflows/${f}`).includes(`config.mjs ver --clave ${k}`) || texto(`.github/workflows/${f}`).includes(`cfg ${k}`), `${f}: lee ${k}`)
  const adapt = texto('.github/workflows/adaptadores.yml')
  assert.ok(adapt.includes(D.plataformas.datos.base_pruebas) && adapt.includes(D.plataformas.datos.base_produccion), 'adaptadores.yml bases')
  assert.ok(adapt.includes(`refs/heads/${D.repo.rama_produccion}`), 'adaptadores.yml producción')
})

test('skill fabrica: lee repo, rama del PR y scopes de la config (AA12 · ADR-032)', () => {
  const s = texto('.claude/skills/fabrica/SKILL.md')
  const r = texto('.claude/skills/fabrica/referencia.md')
  assert.ok(s.includes('node scripts/fabrica/config.mjs ver'), 'el director lee la config al empezar')
  assert.ok(s.includes('repos/<repo>/pulls') && s.includes('base=<integración>'), 'PR con los valores de la config')
  for (const clave of ['repo.github', 'repo.rama_integracion', 'repo.rama_produccion', 'repo.prefijos_tarea', 'commits.scope_por_defecto', 'proyecto.responsable'])
    assert.ok(r.includes(`\`${clave}`), `referencia.md: falta ${clave}`)
  assert.ok(r.includes('`interfaces`'), 'referencia.md: scope por interfaz')
  // El scope por interfaz que nombra la skill de proyecto es el de la config.
  const reglas = texto('.claude/skills/reglas-proyecto/SKILL.md')
  assert.ok(reglas.includes(`\`${scopeDe(D, 'IF-04')}\` para el Visador`) && reglas.includes(`\`${D.commits.scope_por_defecto}\` para todo lo demás`), 'reglas-proyecto: scopes')
  assert.ok(texto('CLAUDE.md').includes(`\`${D.commits.tipos.join('` · `')}\``), 'CLAUDE.md tipos de commit')
})

test('etiquetas, frenos y gate: iguales a disparo, issue, issues-pedidos, recolector, estado, frenos, riesgo y alcance', () => {
  assert.equal(D.etiquetas.disparo, ETIQUETA_DISPARO)
  assert.equal(D.etiquetas.disparo, ETIQUETA_ISSUE)
  assert.equal(D.etiquetas.disparo, ETIQUETA_FABRICA)
  assert.equal(D.etiquetas.pausa, ETIQUETA_PAUSA)
  assert.equal(D.etiquetas.origen_bibliotecario, ORIGEN_BIBLIOTECARIO)
  assert.equal(D.etiquetas.origen_sentry, ORIGEN_SENTRY)
  assert.equal(D.etiquetas.parte_diario, ETIQUETA_PARTE.name)
  assert.equal(D.etiquetas.revision, ETIQUETA_REVISION)
  assert.equal(D.proyecto.mencion_github, MENCION_POR_DEFECTO)
  assert.deepEqual(D.plataformas.errores.ambientes, AMBIENTES_POR_DEFECTO)
  assert.equal(D.frenos.tope_pr, TOPE_PR)
  assert.equal(D.frenos.tope_revision, 10) // ADR-063: cola de PR que esperan a Sergio
  assert.equal(D.frenos.max_vueltas, MAX_VUELTAS)
  assert.equal(D.frenos.max_retomas, MAX_RETOMAS)
  assert.equal(D.frenos.limite_lineas_riesgo, LIMITE_LINEAS)
  assert.deepEqual(D.gate.completo, PASOS_COMPLETOS)
  assert.deepEqual(D.gate.liviano, PASOS_LIVIANOS)
})

test('la Spec: una sola en la ruta configurada (lo mismo que exige brain:check)', () => {
  const [carpeta, patron] = [dirname(D.rutas.spec), D.rutas.spec.split('/').pop()]
  const re = new RegExp(`^${patron.replace('.', '\\.').replace('*', '.+')}$`)
  const specs = readdirSync(join(RAIZ, carpeta)).filter((f) => re.test(f))
  assert.equal(specs.length, 1, specs.join(', '))
  for (const k of ['spec_mapa', 'indice', 'reglas_proyecto', 'decisiones']) assert.ok(existsSync(join(RAIZ, D.rutas[k])), k)
})

test('el archivo de config es riesgo alto y está bajo el candado del constructor', () => {
  assert.ok(REGLAS.some(([nivel, patron]) => nivel === 'alto' && patron === ARCHIVO), 'riesgo.mjs')
  assert.ok(FIJAS.some(([patron]) => patron === ARCHIVO), 'candado.mjs FIJAS')
})

// ── El lector ───────────────────────────────────────────────────────────────────────────────────
test('sin archivo rigen los valores por defecto, congelados', () => {
  const { config, origen } = leerConfig({ raiz: repo() })
  assert.equal(origen, 'por-defecto')
  assert.equal(config, POR_DEFECTO)
  assert.ok(Object.isFrozen(config.repo.ramas_protegidas))
  assert.throws(() => { config.repo.github = 'otro/repo' })
})

test('un archivo parcial combina: objetos clave a clave, listas reemplazan, notas se ignoran', () => {
  const { config } = leerConfig({ raiz: repo({ _nota: 'x', frenos: { tope_pr: 3 }, commits: { tipos: ['feat', 'fix'] } }) })
  assert.equal(config.frenos.tope_pr, 3)
  assert.equal(config.frenos.max_vueltas, D.frenos.max_vueltas)
  assert.deepEqual(config.commits.tipos, ['feat', 'fix'])
  assert.equal(config.commits.scope_por_defecto, D.commits.scope_por_defecto)
  assert.equal(config._nota, undefined)
  assert.deepEqual(combinar({ a: { b: 1, c: 2 } }, { a: { c: 3 } }), { a: { b: 1, c: 3 } })
})

test('otro proyecto: cambia repo, ramas y scope sin tocar código', () => {
  const otro = {
    repo: { github: 'acme/tienda', rama_integracion: 'develop', ramas_promocion: ['main'], rama_produccion: 'main',
      ramas_protegidas: ['main', 'develop'] },
    commits: { scope_por_defecto: 'tienda' },
    interfaces: [{ id: 'WEB', nombre: 'Tienda web', scope: 'web', capitulo_spec: 1 }],
  }
  const { config } = leerConfig({ raiz: repo(otro) })
  assert.equal(config.repo.rama_integracion, 'develop')
  assert.equal(scopeDe(config, 'WEB'), 'web')
  assert.equal(scopeDe(config, 'IF-04'), 'tienda')
  assert.equal(valor(config, 'repo.github'), 'acme/tienda')
})

test('inválido → ErrorConfig, nunca los valores por defecto', () => {
  const casos = [
    ['{ roto', /ilegible/],
    [[], /raíz del archivo/],
    [{ repositorio: 'x/y' }, /repositorio: clave desconocida/],
    [{ repo: { ramas: ['dev'] } }, /repo\.ramas: clave desconocida/],
    [{ frenos: { tope_pr: '5' } }, /frenos\.tope_pr: se esperaba number/],
    [{ frenos: { tope_pr: 0 } }, /entero ≥ 1/],
    [{ frenos: { max_vueltas: 2.5 } }, /entero ≥ 1/],
    [{ repo: { github: 'sin-barra' } }, /dueño\/repo/],
    [{ repo: { github: '  ' } }, /vacío/],
    [{ repo: { rama_integracion: 'develop' } }, /debe estar en repo\.ramas_protegidas/],
    [{ repo: { ramas_protegidas: ['main'] } }, /rama_integracion: «dev» debe estar/],
    [{ repo: { rama_integracion: 'dev; rm' } }, /nombre de rama inválido/],
    [{ repo: { prefijos_tarea: ['dev'] } }, /es una rama protegida/],
    [{ repo: { prefijos_tarea: ['tareas'] } }, /no empieza con un prefijo de tarea/],
    [{ repo: { ramas_protegidas: [] } }, /lista está vacía/],
    [{ commits: { scope_por_defecto: 'CU 002' } }, /scope inválido/],
    [{ interfaces: [{ id: 'IF-02', nombre: 'x' }] }, /interfaces\[0\]\.scope: falta/],
    [{ interfaces: [{ id: 'A', nombre: 'a', scope: 'a', capitulo_spec: 1 }, { id: 'A', nombre: 'b', scope: 'b', capitulo_spec: 2 }] }, /id repetido/],
    [{ interfaces: [{ id: 'A', nombre: 'a', scope: 'a', capitulo_spec: 1 }, { id: 'B', nombre: 'b', scope: 'b', capitulo_spec: 1 }] }, /capitulo_spec repetido/],
    [{ riesgo: { reglas_proyecto: [{ nivel: 'bajo', patron: 'x/**', motivo: 'm', excepto_tests: false }] } }, /nunca baja el riesgo/],
    [{ riesgo: { reglas_proyecto: [{ nivel: 'alto', patron: '../x', motivo: 'm', excepto_tests: false }] } }, /sin «\.\.»/],
    [{ rutas: { alias_fuentes: [{ patron: '(', raiz: 'X' }] } }, /expresión regular inválida/],
    [{ rutas: { alias_fuentes: [{ patron: 'X v1', raiz: 'X' }] } }, /grupo de la versión/],
    [{ version: 2 }, /solo existe la 1/],
    [{ motores: { vigia: { issue_sin_rama_h: 0 } } }, /motores\.vigia\.issue_sin_rama_h: debe ser un entero ≥ 1/],
    [{ motores: { respaldo: { minutos_por_corrida: 2.5 } } }, /motores\.respaldo\.minutos_por_corrida: debe ser un entero/],
    [{ motores: { respaldo: { otra: 1 } } }, /motores\.respaldo\.otra: clave desconocida/],
    [{ motores: { etiqueta_respaldo: 'con espacio' } }, /etiqueta inválido/],
    [{ motores: { workflow_respaldo: 'motor' } }, /«\.yml»/],
    [{ motores: { respaldo: { version_cli: 'latest' } } }, /versión exacta/],
    ['{"__proto__": {"x": 1}}', /no permitida/],
  ]
  for (const [contenido, motivo] of casos) {
    const raiz = repo(contenido)
    assert.throws(() => leerConfig({ raiz }), (e) => e instanceof ErrorConfig && motivo.test(e.message), JSON.stringify(contenido))
  }
})

test('motores (ADR-060): sin el bloque rigen los de por defecto; ver --clave lee un valor anidado', () => {
  const { config } = leerConfig({ raiz: repo({ frenos: { tope_pr: 3 } }) })
  assert.deepEqual(config.motores, D.motores)
  assert.equal(D.motores.etiqueta_respaldo, 'fabrica-motor-respaldo')
  assert.equal(D.motores.respaldo.modelo, 'claude-opus-5-5')
  const parcial = leerConfig({ raiz: repo({ motores: { vigia: { tarea_quieta_h: 8 } } }) }).config
  assert.equal(parcial.motores.vigia.tarea_quieta_h, 8)
  assert.equal(parcial.motores.vigia.issue_sin_rama_h, D.motores.vigia.issue_sin_rama_h)
  let out = ''
  assert.equal(principal(['ver', '--raiz', RAIZ, '--clave', 'motores.respaldo.modelo'], { escribir: (t) => { out += t }, error: () => {} }), 0)
  assert.equal(out, 'claude-opus-5-5\n')
})

test('las 4 skills de proyecto tienen nombre fijo (no están en la config)', () => {
  assert.deepEqual(SKILLS_PROYECTO, ['reglas-proyecto', 'plataforma-datos', 'plataforma-automatizacion', 'stack-app'])
  assert.deepEqual(validar({ skills: {} }), ['skills: clave desconocida'])
})

test('línea de comandos: ver, ver --clave, validar y errores', () => {
  const correr = (argv) => { let out = ''; let err = ''; const c = principal(argv, { escribir: (t) => { out += t }, error: (t) => { err += t } }); return { c, out, err } }
  assert.deepEqual(correr(['ver', '--raiz', RAIZ, '--clave', 'repo.rama_integracion']), { c: 0, out: `${D.repo.rama_integracion}\n`, err: '' })
  assert.equal(correr(['ver', '--raiz', RAIZ, '--clave', 'repo.ramas_promocion']).out, `${JSON.stringify(D.repo.ramas_promocion)}\n`)
  assert.deepEqual(JSON.parse(correr(['ver', '--raiz', RAIZ]).out), sinNotas(D))
  assert.equal(correr(['ver', '--raiz', RAIZ, '--clave', 'no.existe']).c, 1)
  assert.match(correr(['validar', '--raiz', RAIZ]).out, /válido/)
  assert.match(correr(['validar', '--raiz', repo()]).out, /valores por defecto/)
  const malo = correr(['validar', '--raiz', repo({ frenos: { tope_pr: -1 } })])
  assert.equal(malo.c, 1)
  assert.match(malo.err, /tope_pr/)
  assert.equal(correr(['otra']).c, 2)
  assert.equal(correr(['ver', '--raiz']).c, 2)
  assert.equal(correr(['ver', '--nada', 'x']).c, 2)
})
