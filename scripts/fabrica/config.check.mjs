// Pruebas de scripts/fabrica/config.mjs con el runner de Node (sin dependencias). Corre en test:hooks.
// Dos grupos (FB-02 · C1):
//   - «la config es válida y la leen los scripts»: corre en todo proyecto y compara contra la config que lee de
//     su propia raíz (C), no contra los valores por defecto. Cada script usa la config (sus exports = C).
//   - «igual al origen · …»: que factory.config.json y los valores por defecto sean IGUALES a lo que la factory
//     usa hoy escrito a mano (AA10 · DF-028), y lo que sigue literal (`on: branches` y los `if:` de job,
//     adaptadores, la skill reglas-proyecto, package.json, la Spec). En el origen corre entero; fuera del
//     origen (otro proyecto con la factory copiada) se salta con su motivo.
// «Estoy en el origen» = la config dice `proyecto.es_fabrica` y `repo_fabrica` es su propio `repo.github` (S4).
// La guardia lee la config desde AA13 (DF-039), de la rama de integración del remoto.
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
  ARCHIVO, ErrorConfig, POR_DEFECTO, SKILLS_PROYECTO, combinar, configFactory, esOrigenDeLosValores, leerConfig, principal, scopeDe,
  sinNotas, validar, valor,
} from './config.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const texto = (rel) => readFileSync(join(RAIZ, rel), 'utf8')
const D = POR_DEFECTO
/** La config de este repo, la que leen sus scripts (en el origen es igual a D: lo prueba «igual al origen ·»). */
const C = leerConfig({ raiz: RAIZ }).config
// Desde la 1.1.0 la fábrica vive en su propio repo, con su config propia: los casos «igual al origen ·» comparan con el
// repo del que salieron los valores por defecto (repo.github de POR_DEFECTO), así que solo corren ahí.
const EN_ORIGEN = esOrigenDeLosValores(C)
/** Opciones de un caso «igual al origen ·»: fuera del origen se salta con su motivo. */
const SOLO_ORIGEN = EN_ORIGEN ? {} : {
  skip: `fuera del origen de la factory (repo ${C.repo.github}, la factory viene de ${C.repo_fabrica}; los valores por defecto son los de ${D.repo.github}): compara con los valores y archivos del origen`,
}

const temporales = []
function repo(contenido) {
  const r = mkdtempSync(join(tmpdir(), 'config-'))
  temporales.push(r)
  if (contenido !== undefined) writeFileSync(join(r, ARCHIVO), typeof contenido === 'string' ? contenido : JSON.stringify(contenido))
  return r
}
after(() => temporales.forEach((r) => rmSync(r, { recursive: true, force: true })))

// ── El archivo del repo ─────────────────────────────────────────────────────────────────────────
test('factory.config.json del repo es válido y es la config que leen los scripts', () => {
  const crudo = JSON.parse(texto(ARCHIVO))
  assert.deepEqual(validar(crudo), [])
  const { config, origen } = leerConfig({ raiz: RAIZ })
  assert.equal(origen, 'archivo')
  assert.deepEqual(config, combinar(D, sinNotas(crudo)))
  assert.deepEqual(configFactory(), config, 'los scripts de este repo leen esta misma config')
})

// Claves nuevas que viven solo como valor por defecto en config.mjs (plan de la llave §12: factory.config.json está
// cerrado para la tanda; un proyecto las escribe si quiere otro valor). FB-03: rutas.pantallas y motores.red_respaldo.
const SOLO_POR_DEFECTO = [['rutas', 'pantallas'], ['motores', 'red_respaldo']]
const sinSoloPorDefecto = (c) => {
  const r = structuredClone(c)
  for (const [a, b] of SOLO_POR_DEFECTO) if (r[a]) delete r[a][b]
  return r
}

test('igual al origen · factory.config.json es igual a los valores por defecto (no cambia nada)', SOLO_ORIGEN, () => {
  const crudo = JSON.parse(texto(ARCHIVO))
  assert.deepEqual(sinSoloPorDefecto(sinNotas(crudo)), sinSoloPorDefecto(sinNotas(D)))
  assert.deepEqual(C, D)
  for (const [a, b] of SOLO_POR_DEFECTO) assert.ok(Object.hasOwn(D[a], b), `${a}.${b} existe en POR_DEFECTO`)
})

// ── Los scripts leen la config (en el origen, la config = los literales de hoy) ─────────────────
test('repo y ramas: issue.mjs, crear-issues y la guardia las leen de la config', () => {
  assert.equal(C.repo.github, REPO)
  assert.equal(RAMA_REGLAS, C.repo.ramas_bibliotecario.reglas)
  assert.deepEqual(configDeGuardia(C).protegidas, C.repo.ramas_protegidas)
  for (const f of ['scripts/fabrica/estado.mjs', 'scripts/fabrica/frenos.mjs', 'scripts/fabrica/alcance.mjs', 'scripts/fabrica/riesgo.mjs'])
    assert.ok(texto(f).includes('configFactory()'), `${f} lee la config`)
})

test('riesgo: las reglas del proyecto de la config van al final y solo suben el riesgo', () => {
  const n = C.riesgo.reglas_proyecto.length
  // Después de las del proyecto, `riesgo.mjs` suma las de cada herramienta de `herramientas[]` (FB-13): no son de esta lista.
  const deHerramientas = (C.herramientas ?? []).flatMap((h) => h.riesgo ?? []).length
  assert.deepEqual(REGLAS.slice(REGLAS.length - deHerramientas - n, REGLAS.length - deHerramientas).map(([nivel, patron, motivo]) => ({ nivel, patron, motivo })),
    C.riesgo.reglas_proyecto.map(({ nivel, patron, motivo }) => ({ nivel, patron, motivo })))
  for (const r of C.riesgo.reglas_proyecto) {
    const ejemplo = r.patron.replace(/\*\*\/?/g, 'x/').replace(/\*/g, 'x')
    assert.equal(reglaDeRuta(ejemplo)?.nivel, r.nivel, ejemplo)
  }
})

test('guardia de comandos: lee de la config el repo, la rama de integración, la etiqueta y las plataformas (AA13)', () => {
  const g = configDeGuardia(C)
  assert.equal(g.repo, C.repo.github)
  assert.equal(g.integracion, C.repo.rama_integracion)
  assert.equal(g.revision, C.etiquetas.revision)
  assert.equal(g.datos.baseProduccion, C.plataformas.datos.base_produccion)
  assert.deepEqual([...g.datos.hosts, ...g.automatizacion.hosts], [...C.plataformas.datos.hosts_api, ...C.plataformas.automatizacion.hosts_api])
  const t = texto('.claude/hooks/guardia-comandos.mjs')
  assert.ok(t.includes('leerConfigRemota(ejecutorGit(RAIZ))'), 'el hook lee la config del remoto')
  assert.ok(!/readFileSync\([^)]*ARCHIVO_CONFIG/.test(t), 'la guardia nunca lee la config del árbol de trabajo')
})

test('igual al origen · workflows: ramas, etiquetas y bases de hoy', SOLO_ORIGEN, () => {
  const ramas = `branches: [${[D.repo.rama_integracion, ...D.repo.ramas_promocion].join(', ')}]`
  assert.ok(texto('.github/workflows/gate.yml').includes(ramas), 'gate.yml')
  for (const f of ['.github/workflows/auto-merge.yml', '.github/workflows/fabrica-cierre.yml', '.github/workflows/fabrica-al-dia.yml', '.github/workflows/fabrica-parte.yml'])
    assert.ok(texto(f).includes(`branches: [${D.repo.rama_integracion}]`), f)
  const alDia = texto('.github/workflows/fabrica-al-dia.yml').split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n')
  for (const p of D.repo.prefijos_tarea) assert.ok(alDia.includes(`head.ref, '${p}/')`), `fabrica-al-dia.yml prefijo ${p}`)
  // El `if:` del job es literal (GitHub lo evalúa antes del checkout): debe calzar con la config.
  const auto = texto('.github/workflows/auto-merge.yml')
  for (const p of D.repo.prefijos_tarea) assert.ok(auto.includes(`head.ref, '${p}/')`), `auto-merge.yml prefijo ${p}`)
  const cierre = texto('.github/workflows/fabrica-cierre.yml')
  // DF-075: el cierre acepta todos los prefijos de tarea (las ramas claude/* solo si traen su estado.json).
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

test('skill fabrica: lee repo, rama del PR y scopes de la config (AA12 · DF-032)', () => {
  const s = texto('.claude/skills/fabrica/SKILL.md')
  const r = texto('.claude/skills/fabrica/referencia.md')
  assert.ok(s.includes('node scripts/fabrica/config.mjs ver'), 'el director lee la config al empezar')
  assert.ok(s.includes('repos/<repo>/pulls') && s.includes('base=<integración>'), 'PR con los valores de la config')
  for (const clave of ['repo.github', 'repo.rama_integracion', 'repo.rama_produccion', 'repo.prefijos_tarea', 'commits.scope_por_defecto', 'proyecto.responsable'])
    assert.ok(r.includes(`\`${clave}`), `referencia.md: falta ${clave}`)
  assert.ok(r.includes('`interfaces`'), 'referencia.md: scope por interfaz')
})

test('igual al origen · skill reglas-proyecto y CLAUDE.md: scopes y tipos de commit de la config', SOLO_ORIGEN, () => {
  // El scope por interfaz que nombra la skill de proyecto es el de la config.
  const reglas = texto('.claude/skills/reglas-proyecto/SKILL.md')
  assert.ok(reglas.includes(`\`${scopeDe(D, 'IF-04')}\` para el Visador`) && reglas.includes(`\`${D.commits.scope_por_defecto}\` para todo lo demás`), 'reglas-proyecto: scopes')
  assert.ok(texto('CLAUDE.md').includes(`\`${D.commits.tipos.join('` · `')}\``), 'CLAUDE.md tipos de commit')
})

test('etiquetas, frenos y gate: iguales a disparo, issue, issues-pedidos, recolector, estado, frenos, riesgo y alcance', () => {
  assert.equal(C.etiquetas.disparo, ETIQUETA_DISPARO)
  assert.equal(C.etiquetas.disparo, ETIQUETA_ISSUE)
  assert.equal(C.etiquetas.disparo, ETIQUETA_FABRICA)
  assert.equal(C.etiquetas.pausa, ETIQUETA_PAUSA)
  assert.equal(C.etiquetas.origen_bibliotecario, ORIGEN_BIBLIOTECARIO)
  assert.equal(C.etiquetas.origen_sentry, ORIGEN_SENTRY)
  assert.equal(C.etiquetas.parte_diario, ETIQUETA_PARTE.name)
  assert.equal(C.etiquetas.revision, ETIQUETA_REVISION)
  assert.equal(C.proyecto.mencion_github, MENCION_POR_DEFECTO)
  assert.deepEqual(C.plataformas.errores.ambientes, AMBIENTES_POR_DEFECTO)
  assert.equal(C.frenos.tope_pr, TOPE_PR)
  assert.equal(C.frenos.max_vueltas, MAX_VUELTAS)
  assert.equal(C.frenos.max_retomas, MAX_RETOMAS)
  assert.equal(C.frenos.limite_lineas_riesgo, LIMITE_LINEAS)
  assert.deepEqual(C.gate.completo, PASOS_COMPLETOS)
  assert.deepEqual(C.gate.liviano, PASOS_LIVIANOS)
})

test('igual al origen · frenos.tope_revision es 10 (DF-063)', SOLO_ORIGEN, () => {
  assert.equal(D.frenos.tope_revision, 10) // DF-063: cola de PR que esperan a Sergio
  assert.equal(C.frenos.tope_revision, 10)
})

// DF-107: gate.yml es del núcleo y no nombra pasos del proyecto. Lee la lista y el entorno de cada paso de
// factory.config.json (con jq, directo del archivo); cada paso es un script de package.json.
test('gate.yml: los pasos y su entorno salen de factory.config.json; ningún paso del proyecto queda escrito en el workflow', () => {
  const gate = texto('.github/workflows/gate.yml')
  const codigo = gate.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n')
  assert.match(codigo, /jq -r --arg m "\$MODO" '\(\.gate\[\$m\] \/\/ \[\]\)\[\]' factory\.config\.json/)
  assert.match(codigo, /\(\.gate\.entorno \/\/ \[\]\)\[\] \| select\(\.paso == \$p\)/)
  assert.match(codigo, /pnpm run "\$paso"/)
  assert.match(codigo, /config\.mjs ver --clave "gate\.\$MODO"/, 'sin la clave en el archivo, los pasos por defecto del lector')
  // Fuera lo propio del proyecto: el generador de tipos del framework, la clave ficticia y los pasos uno por uno.
  assert.ok(!/next typegen/.test(codigo), 'gate.yml ya no corre el generador de tipos por su nombre')
  assert.ok(!/pk_test_/.test(gate) && !/PUBLISHABLE_KEY/.test(gate), 'la clave ficticia vive en gate.entorno de la config')
  for (const p of new Set([...C.gate.completo, ...C.gate.liviano])) assert.ok(!new RegExp(`run:\\s*pnpm (?:run |exec )?${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(codigo), `gate.yml no nombra el paso ${p}`)
  assert.ok(C.gate.liviano.every((p) => C.gate.completo.includes(p)), 'lo liviano es parte de lo completo')
})

// DF-144: el nombre de los dos jobs del gate es una EXPRESIÓN («gate» y «secretos» en un pull_request o un
// workflow_dispatch; «gate (push)» y «secretos (push)» en un push, que así no traba ninguna promoción). El riesgo es
// mudo: un typo en la rama del pull_request dejaría a TODOS los PR esperando para siempre un contexto requerido que
// nadie publica, sin una sola pista en pantalla. Por eso esta prueba compara la línea `name:` ENTERA, letra por letra,
// contra el valor exacto de cada job. No se relaja ni se hace tolerante: es la única defensa contra ese error.
test('gate.yml: el nombre de cada job es la expresión exacta por evento (DF-144)', () => {
  const lineas = texto('.github/workflows/gate.yml').split(/\r?\n/)
  for (const job of ['gate', 'secretos']) {
    const i = lineas.indexOf(`  ${job}:`)
    assert.notEqual(i, -1, `gate.yml: falta el job «${job}»`)
    // La primera clave `name:` del job (los comentarios del medio no cuentan), y que siga dentro del job.
    const n = lineas.findIndex((l, k) => k > i && /^ {4}name:/.test(l))
    assert.ok(n > i, `gate.yml: el job «${job}» no declara name:`)
    assert.ok(!lineas.slice(i + 1, n).some((l) => /^ {2}\S/.test(l)), `gate.yml: el name: encontrado no es del job «${job}»`)
    assert.equal(lineas[n], `    name: \${{ github.event_name == 'push' && '${job} (push)' || '${job}' }}`)
  }
})

test('igual al origen · package.json trae cada paso del gate y el entorno es el del build', SOLO_ORIGEN, () => {
  // Cada paso de la config existe como script de package.json (el gate corre «pnpm run <paso>»).
  const scripts = JSON.parse(texto('package.json')).scripts
  for (const p of new Set([...D.gate.completo, ...D.gate.liviano])) assert.equal(typeof scripts[p], 'string', `package.json no tiene el script «${p}»`)
  // El entorno de hoy: una sola variable pública, la del build; y el liviano no necesita ninguna.
  assert.deepEqual(D.gate.entorno.map((v) => [v.paso, v.variable]), [['build', 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY']])
  assert.ok(D.gate.entorno.every((v) => !D.gate.liviano.includes(v.paso)))
  assert.ok(D.gate.liviano.every((p) => D.gate.completo.includes(p)), 'lo liviano es parte de lo completo')
})

test('gate de la config: nombres de script válidos y entorno solo con variables públicas', () => {
  const con = (gate) => validar({ gate }).join(' | ')
  assert.equal(con({ completo: ['typecheck', 'deno:check', 'build'], liviano: ['typecheck'], entorno: [{ paso: 'build', variable: 'APP_URL_PUBLICA', valor: 'https://ejemplo.invalid' }] }), '')
  assert.match(con({ completo: ['build; rm -rf /'] }), /gate\.completo\[0\]: nombre de script inválido/)
  assert.match(con({ liviano: ['$(x)'] }), /gate\.liviano\[0\]: nombre de script inválido/)
  assert.match(con({ entorno: [{ paso: 'no-existe', variable: 'X', valor: 'y' }] }), /no es un paso del gate/)
  assert.match(con({ entorno: [{ paso: 'build', variable: 'minuscula', valor: 'y' }] }), /nombre de variable inválido/)
  for (const reservada of ['PATH', 'NODE_OPTIONS', 'GITHUB_TOKEN', 'RUNNER_TEMP', 'LD_PRELOAD'])
    assert.match(con({ entorno: [{ paso: 'build', variable: reservada, valor: 'y' }] }), /inválido o reservado/, reservada)
  for (const secreta of ['MI_API_KEY', 'DB_PASSWORD', 'ALGO_SECRET', 'UN_TOKEN_X'])
    assert.match(con({ entorno: [{ paso: 'build', variable: secreta, valor: 'y' }] }), /nombre de secreto/, secreta)
  assert.match(con({ entorno: [{ paso: 'build', variable: 'X', valor: 'a\nb' }] }), /una sola línea/)
  assert.match(con({ entorno: [{ paso: 'build', variable: 'X' }] }), /gate\.entorno\[0\]\.valor: falta/)
})

// DF-107: dos claves que las tandas de la llave necesitan en el archivo y no pueden escribir (el archivo está cerrado
// para todos los agentes). Hoy nadie las lee: no cambian ningún comportamiento.
test('igual al origen · proyecto.es_fabrica y repo_fabrica en el archivo: este repo es la fuente de la factory', SOLO_ORIGEN, () => {
  const crudo = JSON.parse(texto(ARCHIVO))
  assert.equal(crudo.proyecto.es_fabrica, true, 'este repo es hoy la fuente de la factory')
  assert.equal(crudo.repo_fabrica, D.repo.github, 'y se publica desde aquí mismo')
})

test('proyecto.es_fabrica y repo_fabrica: con su forma, y otro proyecto puede decir lo suyo', () => {
  const copia = leerConfig({ raiz: repo({ proyecto: { es_fabrica: false }, repo_fabrica: 'acme/fabrica' }) }).config
  assert.deepEqual([copia.proyecto.es_fabrica, copia.repo_fabrica, copia.proyecto.nombre], [false, 'acme/fabrica', D.proyecto.nombre])
  assert.match(validar({ proyecto: { es_fabrica: 'sí' } }).join(), /proyecto\.es_fabrica: se esperaba boolean/)
  assert.match(validar({ repo_fabrica: 'sin-barra' }).join(), /repo_fabrica: debe ser «dueño\/repo»/)
  assert.match(validar({ repo_fabrica: 7 }).join(), /repo_fabrica: se esperaba string/)
})

test('igual al origen · la Spec: una sola en la ruta configurada (lo mismo que exige brain:check)', SOLO_ORIGEN, () => {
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

test('motores (DF-060): sin el bloque rigen los de por defecto; ver --clave lee un valor anidado', () => {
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
  assert.deepEqual(correr(['ver', '--raiz', RAIZ, '--clave', 'repo.rama_integracion']), { c: 0, out: `${C.repo.rama_integracion}\n`, err: '' })
  assert.equal(correr(['ver', '--raiz', RAIZ, '--clave', 'repo.ramas_promocion']).out, `${JSON.stringify(C.repo.ramas_promocion)}\n`)
  assert.deepEqual(JSON.parse(correr(['ver', '--raiz', RAIZ]).out), sinNotas(C))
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
