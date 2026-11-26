// Pruebas de scripts/fabrica/actualizar.mjs, de la acción .github/actions/actualizar y del workflow
// fabrica-actualizar.yml (FB-17 · DF-107) con el runner de Node, sin dependencias, sin red y con datos inventados:
// la fábrica y el proyecto se arman en carpetas temporales; la acción y el workflow se prueban por su texto
// (solo corren en GitHub).
//   node --test scripts/fabrica/actualizar.check.mjs
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { leerConfig } from './config.mjs'
import { tmpLimpio } from './tmp-limpio.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const RUTA_SCRIPT = 'scripts/fabrica/actualizar.mjs'
const RUTA_ACCION = '.github/actions/actualizar/action.yml'
// La acción vive en el repo de la fábrica. Desde la 1.1.0 viaja en el manifiesto (así publicar la deja en la raíz del
// repo de la fábrica junto con los scripts que llama); una copia de antes no la trae y ahí estos casos no aplican.
const SIN_ACCION = { skip: !existsSync(join(RAIZ, RUTA_ACCION)) && 'no aplica · falta .github/actions/actualizar/action.yml: esta copia es de antes de que la acción viajara en el manifiesto' }
const RUTA_WORKFLOW = '.github/workflows/fabrica-actualizar.yml'

// El módulo se importa dentro de cada caso: así su falta rompe solo los casos que lo usan y los de la acción y el
// workflow fallan por su propia razón.
const modulo = () => import('./actualizar.mjs')

const escribirEn = (raiz, rel, texto) => {
  mkdirSync(dirname(join(raiz, rel)), { recursive: true })
  writeFileSync(join(raiz, rel), texto)
}
const json = (v) => `${JSON.stringify(v, null, 2)}\n`
const leerRepo = (rel) => readFileSync(join(RAIZ, rel), 'utf8')

/** Config de un proyecto inventado: repo «acme/demo», fábrica «acme/fabrica», prefijo «tarea», integración «integra». */
const configDemo = (extra = {}) => ({
  repo_fabrica: 'acme/fabrica',
  repo: {
    github: 'acme/demo',
    rama_integracion: 'integra',
    ramas_promocion: ['main'],
    rama_produccion: 'main',
    ramas_protegidas: ['main', 'integra'],
    prefijos_tarea: ['tarea'],
    ramas_bibliotecario: { registro: 'tarea/bitacora', reglas: 'tarea/aprendizajes' },
  },
  commits: { tipos: ['feat', 'fix', 'chore'], scope_por_defecto: 'demo' },
  ...extra,
})

/** Una carpeta con su VERSION y, si se pide, su config, reglas y respuestas. */
function carpeta(prefijo, { version, config, reglas, respuestas, manifiesto } = {}) {
  const raiz = tmpLimpio(prefijo)
  if (version !== undefined) escribirEn(raiz, '.fabrica/VERSION', `${version}\n`)
  if (config) escribirEn(raiz, 'factory.config.json', json(config))
  if (reglas) escribirEn(raiz, '.fabrica/brain/reglas.md', reglas)
  if (respuestas) escribirEn(raiz, '.fabrica/brain/respuestas.json', json({ _leeme: 'x', version: 1, respuestas }))
  if (manifiesto) escribirEn(raiz, '.fabrica/manifiesto.json', json({ version: manifiesto, archivos: {}, parciales: {}, deriva: {} }))
  return raiz
}

const REGLAS_DOS = '# Reglas\n\n- **FA-1 · Uno** primer texto.\n- **FA-2 · Dos** segundo texto.\n'
const REGLAS_UNA = '# Reglas\n\n- **FA-1 · Uno** primer texto.\n'

function correr(principal, argv) {
  let salida = ''
  let errores = ''
  const codigo = principal(argv, { escribir: (t) => { salida += t }, error: (t) => { errores += t } })
  return { codigo, salida, errores }
}

test('C1 · con versión nueva decide actualizar y arma la rama con el prefijo de la config', async () => {
  const { decidir, principal } = await modulo()
  const fabrica = carpeta('act-fab-', { version: '1.1.0' })
  const proyecto = carpeta('act-proy-', { version: '1.0.0', config: configDemo() })
  const d = decidir({ fabrica, proyecto })
  assert.equal(d.actualizar, true)
  assert.equal(d.actual, '1.0.0')
  assert.equal(d.nueva, '1.1.0')
  assert.equal(d.rama, 'tarea/actualiza-1.1.0')
  assert.equal(d.integracion, 'integra')
  assert.equal(d.scope, 'demo')
  assert.ok(d.motivo.includes('1.0.0 → 1.1.0'), d.motivo)
  // por la línea de comandos: el mismo JSON y salida 0
  const r = correr(principal, ['decidir', '--fabrica', fabrica, '--proyecto', proyecto])
  assert.equal(r.codigo, 0)
  const impreso = JSON.parse(r.salida)
  assert.equal(impreso.actualizar, true)
  assert.equal(impreso.rama, 'tarea/actualiza-1.1.0')
  assert.equal(impreso.integracion, 'integra')
  assert.equal(impreso.scope, 'demo')
})

test('C2 · sin versión nueva no actualiza (comparación numérica)', async () => {
  const { compararVersiones, decidir } = await modulo()
  const fabrica = carpeta('act-fab-', { version: '1.1.0' })
  for (const version of ['1.1.0', '1.2.0']) {
    const proyecto = carpeta('act-proy-', { version, config: configDemo() })
    const d = decidir({ fabrica, proyecto })
    assert.equal(d.actualizar, false, `proyecto en ${version}`)
    assert.ok(d.motivo.includes('al día'), d.motivo)
  }
  assert.equal(compararVersiones('1.10.0', '1.9.0'), 1)
  assert.equal(compararVersiones('1.9.0', '1.10.0'), -1)
  assert.equal(compararVersiones('1.2.3', '1.2.3'), 0)
  // gemelo de presencia: 1.10.0 en la fábrica sí es una versión nueva frente a 1.9.0
  const nueva = carpeta('act-fab-', { version: '1.10.0' })
  const vieja = carpeta('act-proy-', { version: '1.9.0', config: configDemo() })
  assert.equal(decidir({ fabrica: nueva, proyecto: vieja }).actualizar, true)
})

test('C3 · la fuente de la fábrica no se actualiza; una copia sin las claves sí', async () => {
  const { decidir } = await modulo()
  const fabrica = carpeta('act-fab-', { version: '1.1.0' })
  const fuente = carpeta('act-fuente-', {
    version: '1.0.0',
    config: configDemo({ repo: { ...configDemo().repo, github: 'acme/fabrica' } }),
  })
  const d = decidir({ fabrica, proyecto: fuente })
  assert.equal(d.actualizar, false)
  assert.ok(d.motivo.includes('fuente de la fábrica'), d.motivo)
  // una copia: su config no trae repo_fabrica ni es_fabrica, y su repo es otro
  const copia = carpeta('act-copia-', { version: '1.0.0', config: { repo: { github: 'acme/demo' } } })
  assert.equal(decidir({ fabrica, proyecto: copia }).actualizar, true)
})

test('C4 · una versión ausente o mala sale 1 sin decidir', async () => {
  const { principal } = await modulo()
  const fabrica = carpeta('act-fab-', { version: '1.1.0' })
  for (const proyecto of [carpeta('act-sin-', { config: configDemo() }), carpeta('act-mala-', { version: 'uno', config: configDemo() })]) {
    const r = correr(principal, ['decidir', '--fabrica', fabrica, '--proyecto', proyecto])
    assert.equal(r.codigo, 1)
    assert.ok(r.errores.includes('.fabrica/VERSION'), r.errores)
    assert.match(r.errores, /proyecto/i)
    assert.equal(r.salida, '', 'no se imprime ningún JSON')
  }
  // la de la fábrica también nombra de cuál es
  const sinVersion = carpeta('act-fab-sin-')
  const bueno = carpeta('act-proy-', { version: '1.0.0', config: configDemo() })
  const r = correr(principal, ['decidir', '--fabrica', sinVersion, '--proyecto', bueno])
  assert.equal(r.codigo, 1)
  assert.ok(r.errores.includes('.fabrica/VERSION'), r.errores)
  assert.match(r.errores, /fábrica/i)
  assert.equal(r.salida, '')
})

test('C5 · el cuerpo del PR lista las lecciones nuevas de la versión', async () => {
  const { lecciones, principal } = await modulo()
  const fabrica = carpeta('act-fab-', { version: '1.1.0', reglas: REGLAS_DOS, respuestas: { 'a/b': 'FA-2', 'c/d': 'es tuya' } })
  const proyecto = carpeta('act-proy-', { version: '1.0.0', config: configDemo(), reglas: REGLAS_UNA, respuestas: { 'a/b': 'FA-2' } })
  const salida = join(carpeta('act-salida-'), 'cuerpo.md')
  const r = correr(principal, ['cuerpo', '--fabrica', fabrica, '--proyecto', proyecto, '--salida', salida])
  assert.equal(r.codigo, 0, r.errores)
  const texto = readFileSync(salida, 'utf8')
  const lineas = texto.split(/\r?\n/)
  assert.ok(texto.startsWith('Actualiza la fábrica de la versión 1.0.0 a la 1.1.0.'), texto)
  assert.ok(lineas.includes('## Lecciones de esta versión'), texto)
  assert.ok(lineas.includes('- FA-2 · Dos'), texto)
  assert.ok(lineas.includes('- c/d → es tuya'), texto)
  assert.ok(!texto.includes('FA-1'), 'FA-1 ya la tenía el proyecto')
  assert.ok(!texto.includes('a/b'), 'a/b ya la tenía el proyecto con el mismo valor')
  // la misma cuenta, por la función
  const l = lecciones({ fabrica, proyecto })
  assert.equal(l.fa.length, 1)
  assert.equal(l.fa[0].titulo, 'Dos')
  assert.deepEqual(l.respuestas, [{ firma: 'c/d', respuesta: 'es tuya' }])
  // gemelo de presencia: una respuesta que el proyecto tiene con otro valor también es nueva
  const otro = carpeta('act-proy-', { version: '1.0.0', config: configDemo(), reglas: REGLAS_UNA, respuestas: { 'a/b': 'es tuya' } })
  const salida2 = join(carpeta('act-salida-'), 'cuerpo.md')
  assert.equal(correr(principal, ['cuerpo', '--fabrica', fabrica, '--proyecto', otro, '--salida', salida2]).codigo, 0)
  const lineas2 = readFileSync(salida2, 'utf8').split(/\r?\n/)
  assert.ok(lineas2.includes('- a/b → FA-2'), lineas2.join('\n'))
})

test('C6 · sin lecciones nuevas lo dice en una línea', async () => {
  const { principal } = await modulo()
  const respuestas = { 'a/b': 'FA-2' }
  const fabrica = carpeta('act-fab-', { version: '1.1.0', reglas: REGLAS_DOS, respuestas })
  const igual = carpeta('act-igual-', { version: '1.0.0', config: configDemo(), reglas: REGLAS_DOS, respuestas })
  const salida = join(carpeta('act-salida-'), 'cuerpo.md')
  assert.equal(correr(principal, ['cuerpo', '--fabrica', fabrica, '--proyecto', igual, '--salida', salida]).codigo, 0)
  const lineas = readFileSync(salida, 'utf8').split(/\r?\n/)
  const i = lineas.indexOf('## Lecciones de esta versión')
  assert.ok(i >= 0, lineas.join('\n'))
  assert.deepEqual(lineas.slice(i + 1).filter((l) => l.trim() !== ''), ['Sin lecciones nuevas en esta versión.'])
  // un proyecto sin reglas.md: todas las FA de la fábrica son nuevas
  const sinReglas = carpeta('act-sinreglas-', { version: '1.0.0', config: configDemo(), respuestas })
  const salida2 = join(carpeta('act-salida-'), 'cuerpo.md')
  assert.equal(correr(principal, ['cuerpo', '--fabrica', fabrica, '--proyecto', sinReglas, '--salida', salida2]).codigo, 0)
  const lineas2 = readFileSync(salida2, 'utf8').split(/\r?\n/)
  assert.ok(lineas2.includes('- FA-1 · Uno'), lineas2.join('\n'))
  assert.ok(lineas2.includes('- FA-2 · Dos'), lineas2.join('\n'))
  assert.ok(!lineas2.includes('Sin lecciones nuevas en esta versión.'))
})

test('C7 · comprobar exige la versión nueva en VERSION y en el manifiesto', async () => {
  const { comprobar, principal } = await modulo()
  const fabrica = carpeta('act-fab-', { version: '1.1.0' })
  const manifiestoViejo = carpeta('act-p1-', { version: '1.1.0', config: configDemo(), manifiesto: '1.0.0' })
  const r1 = correr(principal, ['comprobar', '--fabrica', fabrica, '--proyecto', manifiestoViejo])
  assert.equal(r1.codigo, 1)
  assert.ok(r1.errores.includes('el instalador no dejó la versión 1.1.0'), r1.errores)
  assert.ok(r1.errores.includes('.fabrica/manifiesto.json'), r1.errores)
  const versionVieja = carpeta('act-p2-', { version: '1.0.0', config: configDemo(), manifiesto: '1.1.0' })
  const r2 = correr(principal, ['comprobar', '--fabrica', fabrica, '--proyecto', versionVieja])
  assert.equal(r2.codigo, 1)
  assert.ok(r2.errores.includes('el instalador no dejó la versión 1.1.0'), r2.errores)
  assert.ok(r2.errores.includes('.fabrica/VERSION'), r2.errores)
  const bueno = carpeta('act-p3-', { version: '1.1.0', config: configDemo(), manifiesto: '1.1.0' })
  assert.equal(correr(principal, ['comprobar', '--fabrica', fabrica, '--proyecto', bueno]).codigo, 0)
  assert.equal(comprobar({ fabrica, proyecto: bueno }), null)
  assert.ok(comprobar({ fabrica, proyecto: manifiestoViejo }), 'con el manifiesto viejo da un motivo')
})

/** Las líneas de un workflow o acción, sin comentarios completos. */
const lineasDe = (texto) => texto.split(/\r?\n/)

test('C8 · el workflow se dispara cada semana y a mano', () => {
  const lineas = lineasDe(leerRepo(RUTA_WORKFLOW))
  const cuenta = lineas.filter((l) => /^\s*(schedule|workflow_dispatch|- cron):/.test(l))
  assert.equal(cuenta.length, 3, cuenta.join('\n'))
  assert.equal(lineas.filter((l) => /^\s*schedule:/.test(l)).length, 1)
  assert.equal(lineas.filter((l) => /^\s*workflow_dispatch:/.test(l)).length, 1)
  assert.equal(lineas.filter((l) => /^\s*- cron:/.test(l)).length, 1)
})

/** El bloque `permissions:` del nivel raíz del workflow: clave → valor. */
function permisosDe(texto) {
  const lineas = lineasDe(texto)
  const i = lineas.findIndex((l) => /^permissions:\s*$/.test(l))
  if (i < 0) return null
  const out = {}
  for (const l of lineas.slice(i + 1)) {
    if (/^\S/.test(l)) break
    const m = /^\s+([\w-]+):\s*(\S+)/.exec(l)
    if (m) out[m[1]] = m[2]
  }
  return out
}

test('C9 · solo el token del workflow y tres permisos', SIN_ACCION, () => {
  const workflow = leerRepo(RUTA_WORKFLOW)
  const accion = leerRepo(RUTA_ACCION)
  assert.ok(!/secrets\./.test(workflow), 'el workflow no nombra secretos')
  assert.ok(!/secrets\./.test(accion), 'la acción no nombra secretos')
  assert.ok(/^\s*token:\s*\$\{\{\s*github\.token\s*\}\}/m.test(workflow), 'pasa token: ${{ github.token }} a la acción')
  assert.deepEqual(permisosDe(workflow), { contents: 'write', 'pull-requests': 'write', actions: 'write' })
})

test('C10 · el workflow llama la acción del repo de la fábrica de la config', () => {
  const { config } = leerConfig({ raiz: RAIZ })
  const workflow = leerRepo(RUTA_WORKFLOW)
  const usos = lineasDe(workflow).map((l) => /^\s*(?:-\s*)?uses:\s*(\S+)/.exec(l)?.[1]).filter(Boolean)
  const accion = usos.filter((u) => u.includes('/.github/actions/actualizar@'))
  assert.equal(accion.length, 1, usos.join('\n'))
  const [ruta, ref] = accion[0].split('@')
  assert.equal(ruta, `${config.repo_fabrica}/.github/actions/actualizar`)
  assert.ok(ref && ref.trim().length > 0, 'trae un ref')
  assert.ok(/persist-credentials:\s*false/.test(workflow), 'el checkout no deja credenciales')
  assert.ok(/fetch-depth:\s*0/.test(workflow), 'trae todo el historial')
})

/** Las líneas de la acción como comandos: sin comentarios y con las continuaciones «\» unidas. */
function comandosDe(texto) {
  const out = []
  let pendiente = ''
  for (const crudo of lineasDe(texto)) {
    if (/^\s*#/.test(crudo)) continue
    const l = crudo.replace(/\s+$/, '')
    if (l.endsWith('\\')) { pendiente += `${l.slice(0, -1)} `; continue }
    out.push(pendiente + l)
    pendiente = ''
  }
  return out
}

const indice = (lineas, re, desde = 0) => {
  for (let i = desde; i < lineas.length; i++) if (re.test(lineas[i])) return i
  return -1
}

test('C11 · decide, instala sin workflows, comprueba, sube, abre el PR y lanza el gate, en ese orden', SIN_ACCION, () => {
  const l = comandosDe(leerRepo(RUTA_ACCION))
  const iDecidir = indice(l, /actualizar\.mjs"?\s+decidir/)
  assert.ok(iDecidir >= 0, 'corre actualizar.mjs decidir')
  const iRemoto = indice(l, /ls-remote|show-ref|rev-parse --verify|git fetch[^\n]*origin/, iDecidir + 1)
  assert.ok(iRemoto > iDecidir, 'pregunta al remoto si la rama ya existe, después de decidir')
  const iCuerpo = indice(l, /actualizar\.mjs"?\s+cuerpo/, iRemoto + 1)
  assert.ok(iCuerpo > iRemoto, 'arma el cuerpo, después de preguntar al remoto')
  const iInstalar = indice(l, /instalar\.mjs/, iCuerpo + 1)
  assert.ok(iInstalar > iCuerpo, 'corre el instalador, después del cuerpo')
  assert.ok(l[iInstalar].includes('--sin-workflows'), l[iInstalar])
  assert.ok(l[iInstalar].includes('--desde'), l[iInstalar])
  const iComprobar = indice(l, /actualizar\.mjs"?\s+comprobar/, iInstalar + 1)
  assert.ok(iComprobar > iInstalar, 'comprueba, después de instalar')
  const iPush = indice(l, /\bgit\b.*\bpush\b/, iComprobar + 1)
  assert.ok(iPush > iComprobar, 'sube la rama, después de comprobar')
  const iPr = indice(l, /gh pr create/, iPush + 1)
  assert.ok(iPr > iPush, 'abre el PR, después de subir')
  assert.ok(l[iPr].includes('--base'), l[iPr])
  assert.ok(l[iPr].includes('--body-file'), l[iPr])
  const iGate = indice(l, /actions\/workflows\/gate\.yml\/dispatches/, iPr + 1)
  assert.ok(iGate > iPr, 'lanza el gate, después de abrir el PR')
  // ningún push se fuerza
  for (const p of l.filter((x) => /\bgit\b.*\bpush\b/.test(x))) {
    assert.ok(!p.includes('--force'), p)
    assert.ok(!p.includes(' -f '), p)
    assert.ok(!/--force-with-lease/.test(p), p)
  }
})

test('C12 · sin versión nueva, con la rama ya propuesta o sin cambios termina en verde sin subir nada', SIN_ACCION, () => {
  const l = comandosDe(leerRepo(RUTA_ACCION))
  const iDecidir = indice(l, /actualizar\.mjs"?\s+decidir/)
  const iInstalar = indice(l, /instalar\.mjs/)
  const iComprobar = indice(l, /actualizar\.mjs"?\s+comprobar/)
  const iPush = indice(l, /\bgit\b.*\bpush\b/, Math.max(iComprobar, 0) + 1)
  assert.ok(iDecidir >= 0 && iInstalar > iDecidir && iComprobar > iInstalar && iPush > iComprobar, 'la acción trae sus pasos')
  const salidasCero = (desde, hasta) => l.slice(desde + 1, hasta).filter((x) => /\bexit 0\b/.test(x)).length
  assert.ok(salidasCero(iDecidir, iInstalar) >= 2, 'entre decidir e instalar: una salida 0 sin versión nueva y otra con la rama ya propuesta')
  assert.ok(salidasCero(iComprobar, iPush) >= 1, 'entre comprobar y el push: una salida 0 sin cambios')
  const texto = l.join('\n')
  assert.ok(texto.includes('nada que cambiar'), 'avisa que no hay nada que cambiar')
  assert.ok(/ya está propuesta la versión/.test(texto), 'avisa que la versión ya está propuesta')
  const error = l.find((x) => x.includes('::error::') && x.includes('Allow GitHub Actions to create and approve pull requests'))
  assert.ok(error, 'el error del PR nombra el ajuste del repo')
})

/** Los bloques `run:` de una acción: cada línea que corre algo. */
function bloquesRun(texto) {
  const lineas = lineasDe(texto)
  const out = []
  for (let i = 0; i < lineas.length; i++) {
    const m = /^(\s*)(?:-\s*)?run:\s*(.*)$/.exec(lineas[i])
    if (!m) continue
    if (m[2] && !/^[|>][+-]?\s*$/.test(m[2])) { out.push(m[2]); continue }
    const sangria = m[1].length
    for (let j = i + 1; j < lineas.length; j++) {
      if (lineas[j].trim() === '') { out.push(''); continue }
      if (lineas[j].search(/\S/) <= sangria) break
      out.push(lineas[j])
    }
  }
  return out
}

test('C13 · los datos entran por env y la acción es compuesta', SIN_ACCION, () => {
  const accion = leerRepo(RUTA_ACCION)
  const run = bloquesRun(accion)
  assert.ok(run.length > 0, 'la acción tiene bloques run')
  for (const linea of run) assert.ok(!linea.includes('${{'), `interpola dentro de run: ${linea}`)
  assert.ok(/^\s*using:\s*composite\s*$/m.test(accion), 'using: composite')
  assert.ok(/^inputs:\s*\n\s+token:\s*\n(?:\s+.*\n)*?\s+required:\s*true/m.test(accion), 'entrada token obligatoria')
  assert.ok(/\benv:/.test(accion), 'los datos entran por env:')
})

test('C14 · la acción no nombra ningún proyecto', SIN_ACCION, () => {
  const { config } = leerConfig({ raiz: RAIZ })
  const [dueno, nombreRepo] = config.repo.github.split('/')
  const accion = leerRepo(RUTA_ACCION)
  // En el repo de la fábrica (1.1.0) su nombre y el de su repo son la palabra «fábrica», que la acción usa con razón:
  // ahí solo se mira que no nombre el repo entero ni a su dueño.
  const esLaFabrica = config.repo.github === config.repo_fabrica
  const nombres = esLaFabrica ? [config.repo.github, dueno] : [config.repo.github, dueno, nombreRepo, config.proyecto.nombre]
  for (const nombre of nombres)
    assert.ok(!accion.toLowerCase().includes(nombre.toLowerCase()), `la acción nombra al proyecto («${nombre}»)`)
})

test('C16 · el script no ejecuta código ni lanza procesos', () => {
  const texto = leerRepo(RUTA_SCRIPT)
  assert.ok(texto.length > 0, 'el script existe')
  assert.ok(!/child_process|eval\(|new Function|import\(|node:vm/.test(texto), 'sin formas de ejecutar código')
})
