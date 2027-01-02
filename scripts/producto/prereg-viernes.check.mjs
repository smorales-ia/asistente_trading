// Prueba de `prereg-viernes.mjs` (node --test · tarea 48): avisa si el motor frena el viernes una clase que la viñeta
// «Fin de semana (RN-12, RN-37)» del pre-registro no nombra. Es aviso, nunca error. Carpetas temporales con archivos
// inventados; sin red y sin dependencias.
import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = 'scripts/producto/prereg-viernes.mjs'
const VETOS = 'packages/radar-core/src/motor/vetos.ts'
const PREREG = 'packages/backtest/config/prereg.md'
const PREFIJO = 'AVISO · prereg-viernes: '

// Import diferido: así cada caso falla por separado mientras el módulo no exista.
const modulo = () => import('./prereg-viernes.mjs')

function vetos(clases) {
  const condicion = clases.map((c) => `clase === '${c}'`).join(' || ')
  return [
    "export function esSpot(clase: Clase): boolean {",
    "  return clase === 'cripto'",
    '}',
    '',
    '/** `true` si la clase se frena el viernes. */',
    'export function bloqueaViernes(clase: Clase, tiempoCierreVelaUtc: string): boolean {',
    `  return (${condicion}) && diaSemana(diaUtc(tiempoCierreVelaUtc)) === 5`,
    '}',
    '',
    'export function esCfd(clase: Clase): boolean {',
    "  return clase !== 'cripto'",
    '}',
    '',
  ].join('\n')
}

function prereg(...vineta) {
  return [
    '# Pre-registro inventado',
    '',
    '- **Salidas (RN-10, RN-11):** cerrar al cabo de unos días.',
    ...vineta,
    '- **Dirección (RN-14):** largos y cortos en oro; la plata solo de ejemplo.',
    '',
  ].join('\n')
}

const ROTULO = '- **Fin de semana (RN-12, RN-37):**'
const SIN_PLATA = [`${ROTULO} sin llenados nuevos en índices y oro el viernes;`, '  la señal del jueves no se coloca.']
const COMPLETA = [`${ROTULO} sin llenados nuevos en índices, oro`, '  y plata el viernes.']
const TRES = ['indice', 'oro', 'plata']

/** Carpeta temporal con los archivos dados (ruta relativa → contenido). */
function carpeta(t, archivos) {
  const raiz = realpathSync(mkdtempSync(join(tmpdir(), 'prereg-viernes-')))
  t.after(() => rmSync(raiz, { recursive: true, force: true }))
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true })
    writeFileSync(join(raiz, ruta), texto)
  }
  return raiz
}

const desalineada = (t) => carpeta(t, { [VETOS]: vetos(TRES), [PREREG]: prereg(...SIN_PLATA) })

function unAviso(avisos, ...textos) {
  assert.equal(avisos.length, 1, `se esperaba un aviso y salieron: ${JSON.stringify(avisos)}`)
  assert.ok(avisos[0].startsWith(PREFIJO), avisos[0])
  for (const x of textos) assert.ok(avisos[0].includes(x), `el aviso no contiene «${x}»: ${avisos[0]}`)
}

const lineas = (salida) => salida.split(/\r?\n/)

test('C1 · clases de bloqueaViernes', async () => {
  const { clasesViernes } = await modulo()
  assert.deepEqual(clasesViernes(readFileSync(join(RAIZ, VETOS), 'utf8')), TRES)
  assert.deepEqual(clasesViernes(vetos(['indice', 'oro'])), ['indice', 'oro'])
  assert.deepEqual(clasesViernes("export function esCfd(clase) {\n  return clase !== 'cripto' && clase === 'oro'\n}\n"), [])
})

test('C2 · falta una clase en la viñeta', async (t) => {
  const { revisar } = await modulo()
  unAviso(await revisar({ raiz: desalineada(t) }), 'plata', PREREG)
})

test('C2 · falta una clase en la viñeta: la palabra cuenta solo entera y antes de la línea en blanco', async (t) => {
  const { revisar } = await modulo()
  const casos = {
    'dentro de otra palabra': [`${ROTULO} sin llenados en índices y oro, según la plataforma.`],
    'después de una línea en blanco': [...SIN_PLATA, '', 'Nota suelta sobre la plata.', ''],
  }
  for (const [nombre, vineta] of Object.entries(casos)) {
    const raiz = carpeta(t, { [VETOS]: vetos(TRES), [PREREG]: prereg(...vineta) })
    const avisos = await revisar({ raiz })
    assert.equal(avisos.length, 1, `${nombre}: ${JSON.stringify(avisos)}`)
    assert.ok(avisos[0].startsWith(PREFIJO) && avisos[0].includes('plata'), `${nombre}: ${avisos[0]}`)
  }
})

test('C3 · la viñeta se lee entera', async (t) => {
  const { revisar } = await modulo()
  const raiz = carpeta(t, { [VETOS]: vetos(TRES), [PREREG]: prereg(...COMPLETA) })
  assert.deepEqual(await revisar({ raiz }), [])
})

test('C4 · sin la viñeta', async (t) => {
  const { revisar } = await modulo()
  const raiz = carpeta(t, { [VETOS]: vetos(TRES), [PREREG]: prereg('- **Otra regla:** índices, oro y plata.') })
  unAviso(await revisar({ raiz }), 'Fin de semana (RN-12, RN-37)')
})

test('C5 · clase sin palabra conocida', async (t) => {
  const { revisar } = await modulo()
  const raiz = carpeta(t, { [VETOS]: vetos([...TRES, 'forex']), [PREREG]: prereg(...COMPLETA) })
  unAviso(await revisar({ raiz }), 'forex')
})

test('C6 · archivos que faltan o sin clases', async (t) => {
  const { revisar } = await modulo()
  const casos = [
    { nombre: 'sin vetos.ts', archivos: { [PREREG]: prereg(...COMPLETA) }, falta: VETOS },
    { nombre: 'sin prereg.md', archivos: { [VETOS]: vetos(TRES) }, falta: PREREG },
    { nombre: 'sin bloqueaViernes', archivos: { [VETOS]: 'export const x = 1\n', [PREREG]: prereg(...COMPLETA) } },
  ]
  for (const { nombre, archivos, falta } of casos) {
    const avisos = await revisar({ raiz: carpeta(t, archivos) })
    assert.ok(avisos.length >= 1, `${nombre}: sin avisos`)
    for (const a of avisos) assert.ok(a.startsWith(PREFIJO), `${nombre}: ${a}`)
    if (falta) assert.ok(avisos.some((a) => a.includes(falta)), `${nombre}: ${JSON.stringify(avisos)}`)
  }
})

test('C7 · la CLI avisa y sale 0', (t) => {
  const r = spawnSync(process.execPath, [SCRIPT, '--raiz', desalineada(t)], { cwd: RAIZ, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  assert.ok(lineas(r.stdout).some((l) => l.startsWith(PREFIJO) && l.includes('plata')), r.stdout)
})

// Sobre el repo real solo se afirma el código 0: un desalineo avisa en el gate, no lo pone en rojo.
test('C8 · repo real', (t) => {
  const r = spawnSync(process.execPath, [join(RAIZ, SCRIPT)], { cwd: tmpdir(), encoding: 'utf8' })
  for (const l of lineas(r.stdout)) if (l.startsWith('AVISO')) t.diagnostic(l)
  assert.equal(r.status, 0, r.stderr)
})

test('C8 · repo real: sin --raiz la raíz sale de la ubicación del script y la línea ok lista las clases', (t) => {
  const raiz = carpeta(t, { [VETOS]: vetos(TRES), [PREREG]: prereg(...COMPLETA) })
  mkdirSync(dirname(join(raiz, SCRIPT)), { recursive: true })
  copyFileSync(join(RAIZ, SCRIPT), join(raiz, SCRIPT))
  const r = spawnSync(process.execPath, [join(raiz, SCRIPT)], { cwd: tmpdir(), encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  assert.ok(lineas(r.stdout).includes('prereg-viernes: ok · 3 clases (indice, oro, plata)'), r.stdout)
  assert.ok(!r.stdout.includes('AVISO'), r.stdout)
})

test('C10 · el chequeo solo lee', () => {
  const fuente = readFileSync(join(RAIZ, SCRIPT), 'utf8')
  assert.match(fuente, /readFile/)
  assert.doesNotMatch(fuente, /writeFile|appendFile|rmSync|unlink|renameSync/)
})
